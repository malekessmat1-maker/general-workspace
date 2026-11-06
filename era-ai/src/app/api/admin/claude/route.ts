import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { claudeRpc, getClaudeService } from "@/lib/claude/server";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { getBoxLauncher } from "@/lib/box";
import { adminUserIdByEmail } from "@/lib/data";
import { rowId } from "@/lib/ids";

export const maxDuration = 300;

const reason = z.string().trim().min(3, "Give a reason (it is recorded).").max(500);
const customer = z.string().trim().min(3).max(320);
const planId = z.enum(["take", "scene", "sequence", "feature", "studio"]);
const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("set_ceiling"), ceilingUsd: z.number().positive().max(1_000_000) }),
  z.object({ action: z.literal("grant_plan"), customer, plan: planId, kind: z.enum(["initial", "renewal", "upgrade"]), fromPlan: planId.optional(),
    paymentRef: z.string().trim().min(3).max(200) }).refine((b) => b.kind !== "upgrade" || b.fromPlan, { message: "An upgrade needs the plan it upgrades from." }),
  z.object({ action: z.literal("adjust"), customer, credits: z.number().refine((n) => n !== 0 && Number.isInteger(n * 10), "Use steps of 0.1 credits."), reason }),
  z.object({ action: z.literal("cancel_job"), jobId: rowId(), reason }),
  z.object({ action: z.literal("fail_stuck"), jobId: rowId(), reason }),
  z.object({ action: z.literal("run_queue") }),
  z.object({ action: z.literal("prepare_transcriber") }),
  z.object({ action: z.literal("prepare_renderer") }),
]);

/** A customer by account id or email (admins can read every profile). */
async function customerId(value: string): Promise<string | null> {
  if (z.uuid().safeParse(value).success) return value;
  return adminUserIdByEmail(value);
}

/** Operator tools for Claude (see /admin/claude). Admins only; changes record who made them. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues.map((i) => i.message).join("; "));
  const b = parsed.data;
  const actor = `admin:${account.email}`;
  try {
    switch (b.action) {
      case "set_ceiling":
        return NextResponse.json(await claudeRpc("server_claude_admin_set_ceiling", { p_value: b.ceilingUsd, p_actor: actor }));
      case "grant_plan":
      case "adjust": {
        const userId = await customerId(b.customer);
        if (!userId) return jsonError(404, "No account with that email or id.");
        if (b.action === "grant_plan") {
          return NextResponse.json(await claudeRpc("server_claude_grant_plan", { p_user_id: userId, p_plan: b.plan, p_payment_ref: b.paymentRef, p_actor: actor,
            p_kind: b.kind, p_from_plan: b.kind === "upgrade" ? b.fromPlan : null }));
        }
        return NextResponse.json(await claudeRpc("server_claude_admin_adjust", { p_user_id: userId, p_delta_tenths: Math.round(b.credits * 10), p_actor: actor, p_reason: b.reason }));
      }
      case "cancel_job":
        return NextResponse.json(await claudeRpc("server_claude_admin_cancel_job", { p_job_id: b.jobId, p_actor: actor, p_reason: b.reason }));
      case "fail_stuck": {
        const service = getClaudeService();
        const job = await createSupabaseClaudeStore(claudeRpc).getJob(b.jobId, null);
        if (!job) return jsonError(404, "Job not found.");
        if (job.status !== "running") return jsonError(409, "Only a running job can be closed this way.");
        if (!service) return jsonError(503, "Claude is off, so the job can't be closed from here.");
        return NextResponse.json({ ok: true, job: await service.failStuck(job, `Closed by ${actor}: ${b.reason}`) });
      }
      case "prepare_transcriber": {
        // Vercel: a sandbox with the transcriber and both models installed, saved as a snapshot that never expires.
        // Docker: the era-box image already has them; this only checks the runner has the image.
        const { snapshot, message } = await getBoxLauncher().prepare("transcribe");
        if (!snapshot) return NextResponse.json({ ok: true, message });
        return NextResponse.json(await claudeRpc("server_claude_admin_set_transcriber_snapshot", { p_snapshot: snapshot, p_actor: actor }));
      }
      case "prepare_renderer": {
        // Vercel: a sandbox with Chrome, Remotion, ffmpeg and the composition bundle, saved as a snapshot that never expires.
        // Docker: the era-box image already has them; this only checks the runner has the image.
        const { snapshot, message } = await getBoxLauncher().prepare("render");
        if (!snapshot) return NextResponse.json({ ok: true, message });
        return NextResponse.json(await claudeRpc("server_claude_admin_set_renderer_snapshot", { p_snapshot: snapshot, p_actor: actor }));
      }
      case "run_queue": {
        const service = getClaudeService();
        if (!service) return jsonError(503, "Claude is off.");
        const done = await service.runQueued(3);
        return NextResponse.json({ ok: true, ran: done.map((j) => ({ id: j.id, status: j.status })) });
      }
    }
  } catch (err) {
    return jsonError(400, (err as Error).message.replace(/^server_claude_\w+: /, ""));
  }
}
