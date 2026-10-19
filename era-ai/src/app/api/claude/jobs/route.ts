import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { JOB_KINDS, JOB_TYPES } from "@/lib/claude/models";
import { publicJob, refusalResponse } from "@/lib/claude/public";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";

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
  })
  .refine((b) => (b.type === "revision") === Boolean(b.parentJobId), { message: "A revision needs parentJobId (and only a revision takes one)." })
  .refine((b) => !b.frames?.length || b.type === "analysis", { message: "Frames are only used for reference-video analysis." });

/**
 * Starts a Claude job for the signed-in customer. Credits, the five-exports-a-day limit and the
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
  try {
    const result = await service.submit({ userId: account.id, ...b });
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
