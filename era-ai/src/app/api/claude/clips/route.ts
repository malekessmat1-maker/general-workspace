import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { claudeRpc } from "@/lib/claude/server";
import { jsonError } from "@/lib/http";
import { rankTranscriptClips } from "@/lib/clip-ranking";
import { transcriptSchema } from "@/lib/claude/transcript";

/** Reuses the authenticated customer's already-transcribed source. No new AI charge. */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const url = new URL(req.url);
  const id = url.searchParams.get("jobId");
  if (!id || !z.uuid().safeParse(id).success) return jsonError(400, "Valid jobId required.");
  const target = Number(url.searchParams.get("seconds") ?? 45);
  const seconds = Number.isFinite(target) ? Math.max(15, Math.min(75, target)) : 45;
  try {
    const raw = await claudeRpc<unknown>("server_claude_job_transcript", { p_job_id: id, p_user_id: account.id });
    if (!raw) return NextResponse.json({ clips: [], status: "no-transcript" }, { headers: { "Cache-Control": "private, no-store" } });
    const parsed = transcriptSchema.safeParse(raw);
    if (!parsed.success) return jsonError(422, "We couldn't read the recorded transcript.");
    const clips = rankTranscriptClips(parsed.data.segments, seconds);
    return NextResponse.json({ clips, status: "ready", methodology: "Explainable transcript-based heuristic; scores are not predicted views." }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError(503, "Clip suggestions are unavailable right now.");
  }
}
