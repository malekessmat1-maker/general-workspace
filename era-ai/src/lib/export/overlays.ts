import "server-only";
import type { RenderSpec } from "../../../sandbox/render/src/types";
import { base64 } from "@/lib/box/encoding";
import { presignJobUpload } from "@/lib/box/presign";
import { boxCall, outputBucket } from "@/lib/box/requests";
import { boxDriverName, dockerBoxSettings, modalBoxSettings } from "@/lib/box/select";
import { storageFor } from "@/lib/storage";
import { openStoredFile } from "@/lib/storage/read";
import { TarReader } from "./tar";
import { overlaySceneIndexes, type OverlayEntry } from "./timeline";

/**
 * The editable project's transparent overlays: each motion graphic and text pop of a finished render as its own
 * ProRes 4444 .mov with alpha, drawn by Era Box (render.mjs --overlays) only when a customer exports a project, and
 * kept next to the render as one tar (results/<user>/overlays/<render>.tar, manifest.json first). A small record beside
 * it says a job is under way or failed. The job reports to /api/editor/overlays/<render>?u=<user> with a token that is
 * an HMAC of the user and render under ERA_BOX_SECRET, so the callback needs no database.
 */

const STARTED_FRESH_MS = 12 * 60_000;
const JOB_TIMEOUT_S = 15 * 60;

export const overlaysKey = (userId: string, renderId: string) => `results/${userId}/overlays/${renderId}.tar`;
const recordKey = (userId: string, renderId: string) => `results/${userId}/overlays/${renderId}.json`;

export type OverlayState = "none" | "preparing" | "ready" | "failed" | "unavailable";
export type { OverlayEntry };

function boxSettings() {
  const driver = boxDriverName();
  if (driver === "vercel") return null;
  const s = driver === "modal" ? modalBoxSettings() : dockerBoxSettings();
  return "error" in s ? null : s;
}

/** Whether this render's edit has anything to draw as an overlay (motion graphics or text pops without media). */
export const wantsOverlays = (spec: RenderSpec) => !spec.launch && overlaySceneIndexes(spec).length > 0;

async function hmacHex(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The overlay job's one token for this user and render (null when Era Box isn't configured). */
export async function overlayToken(userId: string, renderId: string): Promise<string | null> {
  const s = boxSettings();
  return s ? hmacHex(s.secret, `era-overlays:${userId}:${renderId}`) : null;
}

export function sameToken(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function objectSize(key: string): Promise<number | null> {
  for (const d of storageFor()) {
    const n = await d.objectSize(key).catch(() => null);
    if (n !== null) return n;
  }
  return null;
}

async function readRecord(key: string): Promise<{ state?: string; at?: number; error?: string } | null> {
  const f = await openStoredFile(key).catch(() => null);
  if (!f) return null;
  try {
    return JSON.parse(await new Response(f.stream).text());
  } catch {
    return null;
  }
}

export async function writeOverlayRecord(userId: string, renderId: string, data: { state: "started" | "failed" | "done"; error?: string }) {
  await storageFor()[0]?.putRecord(recordKey(userId, renderId), { ...data, at: Date.now() });
}

/** Where this render's overlays are. */
export async function overlayState(userId: string, renderId: string): Promise<OverlayState> {
  if (!boxSettings() || !outputBucket()) return "unavailable";
  if ((await objectSize(overlaysKey(userId, renderId))) !== null) return "ready";
  const r = await readRecord(recordKey(userId, renderId));
  if (r?.state === "failed") return "failed";
  if (r?.state === "started" && typeof r.at === "number" && Date.now() - r.at < STARTED_FRESH_MS) return "preparing";
  return "none";
}

/** Starts the overlay job for a finished render (its spec as rendered). Returns the new state. */
export async function startOverlays(userId: string, renderId: string, spec: RenderSpec, origin: string): Promise<OverlayState> {
  const s = boxSettings();
  const bucket = outputBucket();
  const token = await overlayToken(userId, renderId);
  if (!s || !bucket || !token) return "unavailable";
  const key = overlaysKey(userId, renderId);
  const upload = await presignJobUpload(bucket, { key, contentType: "application/x-tar", expiresInSeconds: 30 * 60 });
  const base = (s.callbackBase ?? origin).replace(/\/$/, "");
  const file = (path: string, text: string) => ({ path, data: base64(new TextEncoder().encode(text)) });
  const request = {
    name: `render-ovl-${renderId}-${Date.now().toString(36)}`.slice(0, 107),
    kind: "render",
    timeoutSeconds: JOB_TIMEOUT_S,
    files: [file("spec.json", JSON.stringify(spec)), file("overlays.json", "{}")],
    env: {
      CALLBACK_URL: `${base}/api/editor/overlays/${renderId}?u=${encodeURIComponent(userId)}`,
      JOB_TOKEN: token,
      UPLOAD_URL: upload.url,
      UPLOAD_KEY: upload.key,
      UPLOAD_CONTENT_TYPE: upload.contentType,
    },
  };
  const { status, data } = await boxCall<{ error?: string }>(s.url, s.secret, "POST", "/v1/jobs", request, 60_000);
  if (status !== 202 && status !== 200) {
    console.error("[export/overlays] Era Box refused the job:", status, data?.error ?? "");
    await writeOverlayRecord(userId, renderId, { state: "failed", error: `Era Box ${status}` }).catch(() => undefined);
    return "failed";
  }
  await writeOverlayRecord(userId, renderId, { state: "started" });
  return "preparing";
}

/** The tar's manifest (its first entry) and a reader positioned after it, or null. */
export async function openOverlays(userId: string, renderId: string): Promise<{ overlays: OverlayEntry[]; reader: TarReader } | null> {
  const f = await openStoredFile(overlaysKey(userId, renderId)).catch(() => null);
  if (!f) return null;
  const reader = new TarReader(f.stream as ReadableStream<Uint8Array>);
  const manifest = await reader.next("manifest.json");
  if (!manifest) return null;
  try {
    const m = JSON.parse(await new Response(manifest).text()) as { overlays?: OverlayEntry[] };
    return { overlays: (m.overlays ?? []).filter((o) => /^overlay-\d+\.mov$/.test(o.file)), reader };
  } catch {
    return null;
  }
}
