import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { publicJob, refusalResponse } from "@/lib/claude/public";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { manualSpecTooBig } from "@/lib/editor/manual-spec";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { rowId } from "@/lib/ids";
import { getRenderService, renderUnavailable } from "@/lib/render/server";
import type { RenderRefusal } from "@/lib/render/service";
import { publicRender } from "@/lib/render/status";
import { exportUsed } from "@/lib/training/server";

export const maxDuration = 120;

const STATUS: Record<RenderRefusal["code"], number> = {
  not_found: 404, not_ready: 409, no_footage: 409, invalid_plan: 422, busy: 429, high_demand: 503, daily_limit: 429, attempts: 409, invited_only: 403,
};

const body = z.object({
  /** The plan the timeline was edited from (an export, a revision, or an earlier hand edit). */
  jobId: rowId(),
  /** The edited timeline (the editor's spec); the server rebuilds a safe spec from it. */
  spec: z.record(z.string(), z.unknown()),
  /** What changed, shown in the chat's history (optional). */
  note: z.string().max(300).optional(),
  clientRequestId: z.string().min(8).max(100).optional(),
});

/**
 * Saves a hand edit as a new version of the project and starts its render: a revision with no planner call (the same
 * credit rules as any change: an export's first two are free), rendered by Era's own renderer from the edited timeline.
 *   200 { job, render } · 4xx/5xx { error, code }
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "editor-export", 6);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const service = getClaudeService();
  if (!service) return jsonError(503, "Exporting isn't available right now.", { code: "off" });
  const off = renderUnavailable();
  if (off) return jsonError(503, "Rendering isn't available right now.", { code: "off" });
  let parsed;
  try {
    parsed = body.safeParse(await readJson(req, 600_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Send the edited timeline and the plan it came from.");
  if (manualSpecTooBig(parsed.data.spec)) return jsonError(413, "This edit is too large to save.");
  try {
    const saved = await service.submitManual({
      userId: account.id, fromJobId: parsed.data.jobId, spec: parsed.data.spec, note: parsed.data.note, clientRequestId: parsed.data.clientRequestId,
    });
    if (!saved.ok) {
      const { status, message } = refusalResponse(saved);
      return jsonError(status, message, { code: saved.code });
    }
    if (saved.job.status !== "succeeded") return NextResponse.json({ job: publicJob(saved.job), render: null }, { status: 202 });
    const r = await getRenderService().start(account.id, saved.job.id);
    if (!r.ok) return jsonError(STATUS[r.code], r.reason, { code: r.code, job: publicJob(saved.job) });
    exportUsed(account.id, r.render.export_id, saved.job.id, "render");
    return NextResponse.json({ job: publicJob(saved.job), render: publicRender(r.render) }, { status: r.started ? 202 : 200 });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Exporting isn't set up yet.", { code: "not_installed" });
    console.error("[editor/export] failed:", (err as Error).message);
    return jsonError(500, "The edit couldn't be exported. Please try again.");
  }
}
