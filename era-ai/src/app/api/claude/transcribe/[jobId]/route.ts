import { after, NextResponse } from "next/server";
import { z } from "zod";
import { stopSandbox } from "@/lib/claude/sandbox";
import { getClaudeService } from "@/lib/claude/server";
import { callbackSchema } from "@/lib/claude/transcript";
import { jsonError, readJson } from "@/lib/http";

export const maxDuration = 300;

/**
 * The sandbox reports a job's transcript (or why it failed). Authorised by the job's one-time token.
 * Era stores the transcript on the job, then makes the Claude call in this request.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/claude/transcribe/[jobId]">) {
  const { jobId } = await ctx.params;
  const token = req.headers.get("authorization")?.match(/^Bearer ([A-Za-z0-9_-]{20,100})$/)?.[1];
  if (!z.uuid().safeParse(jobId).success || !token) return jsonError(404, "Not found.");
  const service = getClaudeService();
  if (!service) return jsonError(503, "Claude is off."); // the sandbox retries
  let parsed;
  try {
    parsed = callbackSchema.safeParse(await readJson(req, 4_000_000));
  } catch {
    return jsonError(400, "Invalid body.");
  }
  const body = parsed.success ? parsed.data : { ok: false as const, error: "The transcript wasn't in the expected format." };
  const done = await service.completeTranscript(jobId, token, body);
  if (!done) return jsonError(404, "Not found.");
  after(() => stopSandbox(done.sandbox));
  return NextResponse.json({ ok: true, status: done.job.status });
}
