import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { epochExported } from "@/lib/epoch/server";
import { exportUsed } from "@/lib/training/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { getRenderService, renderStore, renderUnavailable } from "@/lib/render/server";
import type { RenderRefusal } from "@/lib/render/service";
import { publicRender } from "@/lib/render/status";
import { renderNotInstalled } from "@/lib/render/supabase-store";
import { isRowId, rowId } from "@/lib/ids";
import { brandGate } from "@/lib/teams/gate";

export const maxDuration = 120;

const STATUS: Record<RenderRefusal["code"], number> = {
  not_found: 404, not_ready: 409, no_footage: 409, invalid_plan: 422, busy: 429, high_demand: 503, daily_limit: 429, attempts: 409, invited_only: 403,
};
const NOT_SET_UP = "Rendering isn't set up yet.";

/**
 * Renders a plan (an export or one of its revisions) into a video, for the signed-in customer who owns it.
 * Idempotent: while the plan's render is queued, rendering or done, this returns it instead of starting
 * another. A failed or expired render starts again, free (the export credit covers rendering).
 *   202 started · 200 already there · 404 not your plan · 409 not renderable (yet) · 429 busy or today's cap
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "claude-renders", 10);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const off = renderUnavailable();
  if (off) return jsonError(503, "Rendering isn't available right now.", { code: "off" });
  let parsed;
  try {
    parsed = z.object({ jobId: rowId(), acknowledgeBrand: z.boolean().optional() }).safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Say which plan to render.");
  // The team's brand rules: "warn" asks first (409 until acknowledged), "block" refuses until the edit follows them.
  const gate = await brandGate(account.id, parsed.data.jobId);
  if (gate && (gate.enforce === "block" || !parsed.data.acknowledgeBrand)) {
    return NextResponse.json(
      { error: gate.enforce === "block" ? "This edit doesn't follow your team's brand rules yet." : "This edit breaks some of your team's brand rules.", code: "brand_rules", ...gate },
      { status: gate.enforce === "block" ? 422 : 409 },
    );
  }
  try {
    const r = await getRenderService().start(account.id, parsed.data.jobId);
    if (!r.ok) return jsonError(STATUS[r.code], r.reason, { code: r.code });
    // Epoch learns from it only if the customer allows it. Asked for, not only started: a render made ahead
    // (when the plan finished) is already running or done when the customer asks for it.
    epochExported(r.render.export_id, account.id);
    exportUsed(account.id, r.render.export_id, parsed.data.jobId, "render");
    return NextResponse.json({ render: publicRender(r.render), droppedLayers: r.droppedLayers ?? [] }, { status: r.started ? 202 : 200 });
  } catch (err) {
    if (renderNotInstalled(err)) return jsonError(503, NOT_SET_UP, { code: "not_installed" });
    console.error("[claude/renders] start failed:", (err as Error).message);
    return jsonError(500, "The render couldn't be started. Please try again.");
  }
}

/** The render of one plan job (`?jobId=`), or null when it hasn't been rendered. */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const jobId = new URL(req.url).searchParams.get("jobId");
  if (!isRowId(jobId)) return jsonError(400, "Say which plan.");
  try {
    const row = await renderStore().forJob(jobId!, account.id);
    return NextResponse.json({ render: row ? publicRender(row) : null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    if (renderNotInstalled(err)) return NextResponse.json({ render: null, unavailable: NOT_SET_UP }, { headers: { "Cache-Control": "private, no-store" } });
    return jsonError(503, "This render can't be read right now.");
  }
}
