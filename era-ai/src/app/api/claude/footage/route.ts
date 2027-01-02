import { get } from "@vercel/blob";
import { getAccount } from "@/lib/account";
import { claudeRpc } from "@/lib/claude/server";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";
import { jsonError } from "@/lib/http";
import { storageFor } from "@/lib/storage";
import { openStoredFile } from "@/lib/storage/read";
import { blobConfigured } from "@/lib/storage/blob";
import { isRowId } from "@/lib/ids";
import { clipKeyFor } from "@/lib/claude/clips";
import { brollKeyFor } from "@/lib/claude/broll";

/**
 * The footage of one of the customer's exports, for the chat's player. Supports byte ranges, so the player can
 * seek and only downloads what it plays. Only the owner's own upload (uploads/<their id>/…) is ever served.
 * An export of several main clips: `&clip=<n>` (0-based) is the n-th clip; `&broll=<n>` is the n-th b-roll video.
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const params = new URL(req.url).searchParams;
  const jobId = params.get("jobId");
  if (!isRowId(jobId)) return jsonError(400, "Say which export.");
  const job = await createSupabaseClaudeStore(claudeRpc).getJob(jobId!, account.id).catch(() => null);
  const main = job?.input.media?.key;
  // `&broll=<n>`: the n-th of the customer's own b-roll on this plan (an export's or a revision's).
  const brollParam = params.get("broll");
  const key =
    brollParam !== null
      ? brollKeyFor(account.id, job?.input, brollParam)?.key ?? null
      : job && main
        ? clipKeyFor({ user_id: account.id, key: main }, job.input, params.get("clip"))?.key
        : null;
  if (!job || !key || !key.startsWith(`uploads/${account.id}/`)) return jsonError(404, "That footage was not found.");

  const range = req.headers.get("range");
  if (blobConfigured()) {
    const res = await get(key, { access: "private", ...(range ? { headers: { range } } : {}) }).catch(() => null);
    if (!res || res.statusCode !== 200) return jsonError(404, "That footage is no longer stored.");
    const headers = new Headers({ "Content-Type": res.blob.contentType || "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
    const contentRange = res.headers.get("content-range");
    const length = res.headers.get("content-length");
    if (contentRange) headers.set("Content-Range", contentRange);
    if (length) headers.set("Content-Length", length);
    return new Response(res.stream, { status: contentRange ? 206 : 200, headers });
  }
  // R2 / S3: byte ranges too (without them the player can't seek, and the editor can't read a clip's length).
  const ok = range && /^bytes=\d*-\d*$/.test(range) ? range : null;
  for (const d of storageFor()) {
    if (ok && d.openRange) {
      const part = await d.openRange(key, ok).catch(() => null);
      if (!part) continue;
      const headers = new Headers({ "Content-Type": part.contentType || "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600" });
      if (part.size !== null) headers.set("Content-Length", String(part.size));
      if (part.contentRange) headers.set("Content-Range", part.contentRange);
      return new Response(part.stream, { status: part.contentRange ? 206 : 200, headers });
    }
    const size = await d.objectSize(key).catch(() => null);
    if (size === null) continue;
    const whole = await d.open(key).catch(() => null);
    if (!whole) continue;
    return new Response(whole.stream, {
      headers: { "Content-Type": whole.contentType, "Content-Length": String(size), "Accept-Ranges": d.openRange ? "bytes" : "none", "Cache-Control": "private, max-age=3600" },
    });
  }
  const stored = await openStoredFile(key);
  if (!stored) return jsonError(404, "That footage is no longer stored.");
  return new Response(stored.stream, { headers: { "Content-Type": stored.contentType, "Cache-Control": "private, max-age=3600" } });
}
