import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { dnaBrief, parseDna } from "@/lib/dna";
import { readRecord } from "@/lib/storage/records";
import { JOB_KINDS, JOB_TYPES } from "@/lib/claude/models";
import { publicJob, refusalResponse } from "@/lib/claude/public";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { getStorage } from "@/lib/storage";
import { referencePrefix, resolveVideoType } from "@/lib/storage/config";

export const maxDuration = 300;

const bodySchema = z
  .object({
    kind: z.enum(JOB_KINDS).default("other"),
    type: z.enum(JOB_TYPES),
    parentJobId: z.uuid().optional(),
    prompt: z.string().trim().min(3, "Describe the edit.").max(8_000),
    transcript: z.string().max(200_000).optional(),
    frames: z.array(z.url({ protocol: /^https$/ })).max(24).optional(),
    allowDowngrade: z.boolean().optional(),
    dnaId: z.string().regex(/^dna_[a-z0-9]{6,24}$/).optional(),
    /** An uploaded video (from /api/uploads): transcribed in the job's sandbox, then edited. Exports only. */
    media: z.object({ key: z.string().regex(/^uploads\/[\w\-/.]+$/).max(300), name: z.string().max(255).optional() }).optional(),
  })
  .refine((b) => (b.type === "revision") === Boolean(b.parentJobId), { message: "A revision needs parentJobId (and only a revision takes one)." })
  .refine((b) => !b.frames?.length || b.type === "analysis", { message: "Frames are only used for reference-video analysis." })
  .refine((b) => !b.media || b.type === "export", { message: "Footage starts an export; revisions reuse its transcript." });

/**
 * Starts a Claude job for the signed-in customer. An export with `media` is transcribed first in its
 * own sandbox (faster-whisper); it answers 200 with the job running and `transcribing: true`. Credits, the five-exports-a-day limit and the
 * spend governor are all checked in the database before anything is sent to Claude.
 *   200 finished (or failed and refunded) · 202 queued (low-balance mode) · 402 not enough credits
 *   429 today's export limit · 503 high demand, or Claude is off
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "claude-jobs", 10);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const service = getClaudeService();
  if (!service) return jsonError(503, "Editing with VIVI isn't available right now.", { code: "off" });
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 260_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues.map((i) => i.message).join("; "));
  const b = parsed.data;
  if (b.media) {
    if (!b.media.key.startsWith(`uploads/${account.id}/`) || b.media.key.startsWith(referencePrefix(account.id))) {
      return jsonError(403, "That footage doesn't belong to your account.");
    }
    if (!resolveVideoType(b.media.key, "")) return jsonError(415, "Attach a video: MP4, MOV, WebM or MKV.");
    const storage = getStorage();
    if (!storage || (await storage.objectSize(b.media.key)) === null) return jsonError(409, "We couldn't find that upload. Please upload it again.");
  }
  try {
    const { dnaId, ...jobInput } = b;
    if (dnaId && b.type === "export") {
      const saved = await readRecord<{ dna: unknown }>(account.id, "dna", dnaId);
      const profile = parseDna(saved?.dna);
      if (!profile) return jsonError(404, "That DNA isn't in your library. Save it to your account first.");
      // The DNA is included in every export plan, and revision requests retain the preceding plan.
      jobInput.prompt = [
        jobInput.prompt,
        "LOCKED ERA EDITING DNA — apply this profile to the entire video. Preserve its creative identity:",
        "cutting logic, pacing, compositional rhythm, motion design, transitions, typography, graphic",
        "treatments, zoom behaviour, audio preferences and everything explicitly disallowed.",
        "Use reference videos only as a style guide, never copy their copyrighted footage.",
        dnaBrief(profile),
      ].join("\n\n");
    }
    const result = await service.submit({ userId: account.id, ...jobInput });
    if (!result.ok) {
      const { status, message } = refusalResponse(result);
      return jsonError(status, message, { code: result.code });
    }
    return NextResponse.json({ job: publicJob(result.job) }, { status: result.job.status === "queued" ? 202 : 200 });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    console.error("[claude/jobs] failed:", (err as Error).message);
    return jsonError(500, "Something went wrong. You haven't been charged for anything that didn't run.");
  }
}
