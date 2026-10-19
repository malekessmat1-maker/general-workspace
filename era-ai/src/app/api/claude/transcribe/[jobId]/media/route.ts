import { z } from "zod";
import { claudeRpc } from "@/lib/claude/server";
import { hashToken } from "@/lib/claude/service";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";

export const maxDuration = 300;

/**
 * The footage for a job being transcribed, for its sandbox only: the request must carry the job's
 * one-time token, and only while the job waits for its transcript.
 */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/transcribe/[jobId]/media">) {
  const { jobId } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!z.uuid().safeParse(jobId).success || !token) return jsonError(404, "Not found.");
  const media = await claudeRpc<{ user_id: string; key: string } | null>("server_claude_transcript_media", { p_job_id: jobId, p_token_hash: hashToken(token) }).catch(() => null);
  if (!media || !media.key?.startsWith(`uploads/${media.user_id}/`)) return jsonError(404, "Not found.");
  const file = await openStoredFile(media.key);
  if (!file) return jsonError(404, "The footage is no longer stored.");
  return new Response(file.stream, { headers: { "Content-Type": file.contentType, "Cache-Control": "private, no-store" } });
}
