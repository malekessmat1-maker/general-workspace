import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { publicJob } from "@/lib/claude/public";
import { claudeRpc } from "@/lib/claude/server";
import type { JobRow } from "@/lib/claude/service";
import { jsonError, limit, sameOrigin } from "@/lib/http";

/**
 * Approves a finished plan's storyboard for rendering. Only the latest plan of a chat can be approved,
 * and only once: a new render needs a new revision and a new approval.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/claude/jobs/[id]/approve">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "claude-approve", 20);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(404, "Not found.");
  const r = await claudeRpc<{ ok: boolean; code?: string; already?: boolean; job?: JobRow }>("server_claude_approve", { p_job_id: id, p_user_id: account.id });
  if (!r.ok) {
    const message = { not_found: "Not found.", not_ready: "This plan isn't finished yet.", superseded: "A newer plan replaced this one. Approve the latest plan instead." }[r.code ?? ""] ?? "That didn't work.";
    return jsonError(r.code === "not_found" ? 404 : 409, message, { code: r.code });
  }
  return NextResponse.json({ job: publicJob(r.job!), already: Boolean(r.already) });
}
