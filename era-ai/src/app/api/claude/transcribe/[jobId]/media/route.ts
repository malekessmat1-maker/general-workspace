import { claudeRpc } from "@/lib/claude/server";
import { hashToken } from "@/lib/claude/service";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";
import { isRowId } from "@/lib/ids";
import { clipKeyFor } from "@/lib/claude/clips";

export const maxDuration = 300;

/**
 * The footage for a job being transcribed, for its sandbox only: the request must carry the job's
 * one-time token, and only while the job waits for its transcript.
 *
 * An export of several main clips: `?clip=<n>` (0-based) is the n-th clip, and every answer says how many clips there
 * are (`X-Era-Clips`) and the clip's file name (`X-Era-Clip-Name`, URI-encoded), so the sandbox joins them in order.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/transcribe/[jobId]/media">) {
  const { jobId } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!isRowId(jobId) || !token) return jsonError(404, "Not found.");
  const media = await claudeRpc<{ user_id: string; key: string } | null>("server_claude_transcript_media", { p_job_id: jobId, p_token_hash: hashToken(token) }).catch(() => null);
  if (!media || !media.key?.startsWith(`uploads/${media.user_id}/`)) return jsonError(404, "Not found.");
  // The token checked out: the job's other clips (if any) come from its input.
  const job = await createSupabaseClaudeStore(claudeRpc).getJob(jobId, media.user_id).catch(() => null);
  const clip = clipKeyFor(media, job?.input ?? null, new URL(req.url).searchParams.get("clip"));
  if (!clip) return jsonError(404, "Not found.");
  const file = await openStoredFile(clip.key);
  if (!file) return jsonError(404, "The footage is no longer stored.");
  return new Response(file.stream, {
    headers: { "Content-Type": file.contentType, "Cache-Control": "private, no-store", "X-Era-Clips": String(clip.count), "X-Era-Clip-Name": encodeURIComponent(clip.name) },
  });
}
