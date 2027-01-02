import "server-only";
import { randomUUID } from "node:crypto";
import { decryptKey, encryptKey } from "@/lib/claude/byok";
import { renderStore } from "@/lib/render/server";
import { effectiveStatus } from "@/lib/render/status";
import { getStorage, storageFor } from "@/lib/storage";
import { serverRpc } from "@/lib/supabase/server";
import type { Source } from "./api";
import { needsRefresh, refreshTokens, type Creds, type Tokens } from "./oauth";
import { PLATFORM_DEFS, enabledPlatforms, type Platform } from "./platforms";

/** Connected accounts on the server: sealing tokens, keeping them fresh, and the files they post or import. */

/** The 32-byte key that seals tokens: SOCIAL_TOKEN_KEY, else BYOK_ENCRYPTION_KEY (both base64). */
export function sealKey(env: Record<string, string | undefined> = process.env): Buffer | null {
  for (const name of ["SOCIAL_TOKEN_KEY", "BYOK_ENCRYPTION_KEY"]) {
    const raw = env[name]?.trim();
    if (!raw) continue;
    const buf = Buffer.from(raw, "base64");
    if (buf.length === 32) return buf;
  }
  return null;
}

export const offered = (): Platform[] => enabledPlatforms(process.env, Boolean(sealKey()));

export function credsFor(p: Platform): Creds | null {
  const d = PLATFORM_DEFS[p];
  const id = process.env[d.env.id]?.trim();
  const secret = process.env[d.env.secret]?.trim();
  return id && secret ? { id, secret } : null;
}

export function siteUrl(req: Request): string {
  const env = (process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  return /^https?:\/\//.test(env) ? env : new URL(req.url).origin;
}

/** Seals with the account's id bound in, so a sealed token copied to another account won't open. */
const aad = (userId: string, p: Platform) => `social:${p}:${userId}`;

export type SocialAccount = { platform: Platform; account_id: string; account_name: string; avatar_url: string | null; scopes: string[]; connected_at: string };
export type SocialPost = { id: string; platform: Platform; render_id: string; title: string; privacy: string; status: string; publish_at: string | null; remote_id: string | null; url: string | null; error: string | null; created_at: string; updated_at: string };

export function listSocial(userId: string) {
  return serverRpc<{ accounts: SocialAccount[]; posts: SocialPost[] }>("server_social_list", { p_user_id: userId });
}

export async function saveAccount(userId: string, p: Platform, profile: { id: string; name: string; avatar: string | null }, t: Tokens): Promise<void> {
  const key = sealKey();
  if (!key) throw new Error("Connected accounts aren't set up.");
  await serverRpc("server_social_save", {
    p_user_id: userId, p_platform: p, p_account_id: profile.id, p_account_name: profile.name, p_avatar_url: profile.avatar, p_scopes: t.scopes,
    p_access_sealed: encryptKey(t.access, key, aad(userId, p)), p_refresh_sealed: t.refresh ? encryptKey(t.refresh, key, aad(userId, p)) : null, p_expires_at: t.expiresAt,
  });
}

/** The account's tokens, refreshed (and saved) first when they're about to expire. Null when not connected. */
export async function tokensFor(userId: string, p: Platform): Promise<{ account: SocialAccount; tokens: Tokens } | null> {
  const key = sealKey();
  const creds = credsFor(p);
  if (!key || !creds) return null;
  const row = await serverRpc<(SocialAccount & { access_sealed: string; refresh_sealed: string | null; expires_at: string | null }) | null>("server_social_tokens", { p_user_id: userId, p_platform: p });
  if (!row) return null;
  const access = decryptKey(row.access_sealed, key, aad(userId, p));
  if (!access) throw new Error(`Reconnect ${PLATFORM_DEFS[p].name}: its saved sign-in can't be read.`);
  const refresh = row.refresh_sealed ? decryptKey(row.refresh_sealed, key, aad(userId, p)) : null;
  let tokens: Tokens = { access, refresh, expiresAt: row.expires_at, scopes: row.scopes };
  if (needsRefresh(p, tokens)) {
    tokens = await refreshTokens(p, creds, tokens);
    await saveAccount(userId, p, { id: row.account_id, name: row.account_name, avatar: row.avatar_url }, tokens);
  }
  return { account: row, tokens };
}

export function deleteAccount(userId: string, p: Platform) {
  return serverRpc("server_social_delete", { p_user_id: userId, p_platform: p });
}

/** A finished render of this customer's, as something a platform can receive. Null when it isn't theirs or is gone. */
export async function renderSource(userId: string, renderId: string): Promise<Source | null> {
  const row = await renderStore().getRender(renderId, userId).catch(() => null);
  if (!row || !row.output_key || row.mock || effectiveStatus(row) !== "done") return null;
  if (!row.output_key.startsWith(`results/${userId}/renders/`)) return null;
  const key = row.output_key;
  for (const d of storageFor()) {
    const size = await d.objectSize(key).catch(() => null);
    if (size === null) continue;
    return {
      size,
      contentType: "video/mp4",
      open: async () => {
        const o = await d.open(key);
        if (!o) throw new Error("The video file is no longer stored.");
        return o.stream;
      },
      range: d.openRange
        ? async (start, end) => {
            const o = await d.openRange!(key, `bytes=${start}-${end}`);
            if (!o) throw new Error("The video file is no longer stored.");
            return o.stream;
          }
        : undefined,
      publicUrl: d.readUrl ? () => d.readUrl!(key, 3600) : undefined,
    };
  }
  return null;
}

const MAX_IMPORT = 500 * 1024 * 1024;

/**
 * Copies one of the customer's own videos from a platform file link (Instagram's media_url) into their uploads,
 * the same place /api/uploads puts footage, and returns its key. Only https links on the platform's media hosts.
 */
export async function importToUploads(userId: string, fileUrl: string, name: string, f: typeof fetch = fetch): Promise<string> {
  const u = new URL(fileUrl);
  if (u.protocol !== "https:" || !/(^|\.)(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)) throw new Error("That video can't be imported.");
  const store = getStorage();
  if (!store) throw new Error("Uploads aren't available right now.");
  const res = await f(fileUrl, { redirect: "follow" });
  if (!res.ok || !res.body) throw new Error(`The platform didn't send the video (${res.status}).`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_IMPORT) throw new Error("That video is too large to import (over 500 MB).");
  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength > MAX_IMPORT) throw new Error("That video is too large to import (over 500 MB).");
  const day = new Date().toISOString().slice(0, 10);
  const safe = name.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "video";
  const key = `uploads/${userId}/${day}/${randomUUID().slice(0, 8)}-${safe}.mp4`;
  await store.put(key, buf, res.headers.get("content-type")?.startsWith("video/") ? res.headers.get("content-type")! : "video/mp4");
  return key;
}
