import "server-only";
import { serverRpc } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";
import { getStorage, storageFor } from "@/lib/storage";
import { renderStore } from "@/lib/render/server";
import { effectiveStatus } from "@/lib/render/status";
import { FPS } from "@/lib/render/spec";
import { grantCookie, grantValid, linkToken, randomId, sha256Hex, TOKEN } from "./tokens";

/**
 * Review links on the server: every database call goes through the token-gated gateway (convex/rpc/review.ts), and
 * every reviewer request is checked here (token, expiry, password grant) before it reaches the database or storage.
 */

/** The HMAC key for link tokens and unlock cookies: derived from ERA_SERVER_TOKEN (never sent anywhere). */
export function reviewSecret(): string {
  const s = process.env.ERA_SERVER_TOKEN;
  if (!s || s.length < 16) throw new Error("ERA_SERVER_TOKEN is not configured");
  return s;
}

export const reviewUrl = (token: string) => `${siteUrl().replace(/\/$/, "")}/review/${token}`;

export async function shareUrl(nonce: string): Promise<string> {
  return reviewUrl(await linkToken(reviewSecret(), nonce));
}

export type ReviewVersion = { index: number; label: string; duration: number | null; aspect: string | null; fps: number; added_at: string };
export type ReviewSummary = {
  id: string; title: string; decision: "open" | "approved" | "changes"; decision_by: string | null; decision_note: string | null; decided_at: string | null;
  versions: ReviewVersion[]; has_password: boolean; expires_at: string | null; revoked: boolean; allow_download: boolean; workspace_id: string | null;
  created_at: string; updated_at: string;
};
export type OpenedLink = ReviewSummary & {
  password_salt: string | null; password_hash: string | null; locked: boolean; video_keys: string[]; member: boolean; viewer: string | null; can_manage: boolean;
};

const MAX_COPY_BYTES = 95 * 1024 * 1024;

/**
 * Copies a finished render to a durable key for review (renders are deleted after 24 hours; review copies stay until
 * the link is deleted). Checks the render is the customer's and done. Returns the version to store.
 */
export async function reviewCopy(userId: string, renderId: string, linkRef: string, index: number, label: string) {
  const row = await renderStore().getRender(renderId, userId);
  if (!row || !row.output_key || row.mock) return { ok: false as const, status: 404, error: "That video wasn't found." };
  if (effectiveStatus(row) !== "done") return { ok: false as const, status: 410, error: "This video has expired. Render it again (free), then share it." };
  if (!row.output_key.startsWith(`results/${userId}/renders/`)) return { ok: false as const, status: 404, error: "That video wasn't found." };
  const storage = getStorage();
  if (!storage) return { ok: false as const, status: 503, error: "Storage isn't available right now." };
  let bytes: Uint8Array | null = null;
  for (const d of storageFor()) {
    const size = await d.objectSize(row.output_key).catch(() => null);
    if (size === null) continue;
    if (size > MAX_COPY_BYTES) return { ok: false as const, status: 413, error: "This video is too large to share for review yet (over 95 MB)." };
    const opened = await d.open(row.output_key).catch(() => null);
    if (opened) {
      bytes = new Uint8Array(await new Response(opened.stream).arrayBuffer());
      break;
    }
  }
  if (!bytes) return { ok: false as const, status: 404, error: "The video file is no longer stored. Render it again, then share it." };
  const safeUser = userId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
  const safeLink = linkRef.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
  const key = `reviews/${safeUser}/${safeLink}/v${index + 1}-${randomId(9)}.mp4`;
  await storage.put(key, bytes, "video/mp4");
  return {
    ok: true as const,
    version: { label: label || `Version ${index + 1}`, video_key: key, render_ref: row.id, duration: row.duration_s, aspect: row.aspect, fps: FPS, bytes: bytes.byteLength },
  };
}

export async function removeVideos(keys: readonly string[]): Promise<void> {
  if (!keys.length) return;
  for (const d of storageFor()) await d.remove(keys).catch(() => undefined);
}

/**
 * A reviewer's request: the link (by token), whether they may see it (no password, or a valid unlock cookie), and
 * the signed-in viewer if they're on the link's team. null when the link doesn't exist, expired or was revoked.
 */
export async function openForReviewer(token: string, cookies: { get(name: string): { value: string } | undefined }, userId: string | null) {
  if (!TOKEN.test(token)) return null;
  const hash = await sha256Hex(token);
  const link = await serverRpc<OpenedLink | null>("server_review_open", { p_token_hash: hash, p_user_id: userId }).catch(() => null);
  if (!link) return null;
  const unlocked = !link.password_hash || link.member || (await grantValid(reviewSecret(), hash, link.password_hash, cookies.get(grantCookie(hash))?.value));
  return { link, hash, unlocked };
}

/** What a reviewer's browser may see of a link: no keys, no password material. */
export function publicLink(l: OpenedLink, token: string) {
  return {
    title: l.title, decision: l.decision, decision_by: l.decision_by, decision_note: l.decision_note, decided_at: l.decided_at, versions: l.versions,
    allow_download: l.allow_download, expires_at: l.expires_at, viewer: l.viewer, can_manage: l.can_manage,
    videoBase: `/api/review/link/${token}/video`,
  };
}

const plainTitle = (t: string) => t.replace(/[\r\n]+/g, " ").slice(0, 120);

/** Emails about a review. Best effort: a failure is logged, never shown to the reviewer. */
export async function notifyReview(kind: "comment" | "mention" | "decision", to: string, a: { title: string; who: string; text?: string | null; url: string }) {
  const subject =
    kind === "decision" ? `${a.who} ${a.text === "approved" ? "approved" : "requested changes on"} “${plainTitle(a.title)}”`
      : kind === "mention" ? `${a.who} mentioned you on “${plainTitle(a.title)}”`
        : `New comments on “${plainTitle(a.title)}”`;
  const lines =
    kind === "decision"
      ? [`${a.who} ${a.text === "approved" ? "approved" : "requested changes on"} “${a.title}”.`]
      : [`${a.who} commented on “${a.title}”:`, "", (a.text ?? "").slice(0, 1000)];
  const body = [...lines, "", `Open the review: ${a.url}`, "", "— Era AI"].join("\n");
  try {
    if (!(await sendEmail(to, subject, body))) console.info(`[review] ${kind} email not sent (no mail provider)`);
  } catch (err) {
    console.error("[review] email failed:", (err as Error).message);
  }
}
