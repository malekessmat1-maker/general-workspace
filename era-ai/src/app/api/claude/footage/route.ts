import { get } from "@vercel/blob";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { claudeRpc } from "@/lib/claude/server";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";
import { blobConfigured } from "@/lib/storage/blob";

/**
 * The footage of one of the customer's exports, for the chat's player. Supports byte ranges, so the player can
 * seek and only downloads what it plays. Only the owner's own upload (uploads/<their id>/…) is ever served.
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const jobId = new URL(req.url).searchParams.get("jobId");
  if (!z.uuid().safeParse(jobId).success) return jsonError(400, "Say which export.");
  const job = await createSupabaseClaudeStore(claudeRpc).getJob(jobId!, account.id).catch(() => null);
  const key = job?.input.media?.key;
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
  const stored = await openStoredFile(key);
  if (!stored) return jsonError(404, "That footage is no longer stored.");
  return new Response(stored.stream, { headers: { "Content-Type": stored.contentType, "Cache-Control": "private, max-age=3600" } });
}
