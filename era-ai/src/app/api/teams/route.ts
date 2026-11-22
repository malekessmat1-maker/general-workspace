import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { removeVideos } from "@/lib/review/server";
import { teamError, teamState, trainingOff } from "@/lib/teams/server";

const off = () => jsonError(503, "Teams aren't available yet.", { code: "off" });

async function guard(req: Request, write: boolean) {
  if (write && !sameOrigin(req)) return { error: jsonError(403, "Cross-site request blocked.") };
  if (!onConvex()) return { error: off() };
  const account = await getAccount();
  if (!account) return { error: jsonError(401, "Log in first.", { code: "auth_required" }) };
  return { account };
}
const fail = (err: unknown) => {
  const e = teamError(err);
  return jsonError(e.status, e.message);
};

/** The customer's current team (members, settings, brand kit and rules), their other teams and pending invites. */
export async function GET(req: Request) {
  const g = await guard(req, false);
  if (g.error) return g.error;
  try {
    return NextResponse.json(await teamState(g.account.id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    return fail(err);
  }
}

/** Creates the customer's team (one each). */
export async function POST(req: Request) {
  const g = await guard(req, true);
  if (g.error) return g.error;
  const limited = limit(req, "team-create", 5);
  if (limited) return limited;
  let parsed;
  try {
    parsed = z.object({ name: z.string().trim().min(2).max(80) }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Give the team a name.");
  try {
    const r = await serverRpc<{ id: string }>("server_team_create", { p_user_id: g.account.id, p_name: parsed.data.name });
    return NextResponse.json(r, { status: 201 });
  } catch (err) {
    return fail(err);
  }
}

const patchSchema = z.object({
  workspaceId: z.string().max(64),
  name: z.string().trim().min(2).max(80).optional(),
  noTraining: z.boolean().optional(),
});

/** Renames the team or changes its data setting (owner). Turning "never train" on switches every member's training choice off. */
export async function PATCH(req: Request) {
  const g = await guard(req, true);
  if (g.error) return g.error;
  let parsed;
  try {
    parsed = patchSchema.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Invalid request.");
  const d = parsed.data;
  try {
    if (d.name) await serverRpc("server_team_rename", { p_user_id: g.account.id, p_workspace_id: d.workspaceId, p_name: d.name });
    let switchedOff = 0;
    if (d.noTraining !== undefined) {
      const r = await serverRpc<{ member_ids: string[] }>("server_team_settings", { p_user_id: g.account.id, p_workspace_id: d.workspaceId, p_no_training: d.noTraining });
      if (d.noTraining) switchedOff = await trainingOff(r.member_ids);
    }
    return NextResponse.json({ ok: true, switchedOff });
  } catch (err) {
    return fail(err);
  }
}

/** Deletes the team and everything it stored: members, activity, review links, comments and review videos. */
export async function DELETE(req: Request) {
  const g = await guard(req, true);
  if (g.error) return g.error;
  let parsed;
  try {
    parsed = z.object({ workspaceId: z.string().max(64), confirm: z.string().max(80) }).safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Type the team's name to confirm.");
  try {
    const r = await serverRpc<{ video_keys: string[] }>("server_team_delete", { p_user_id: g.account.id, p_workspace_id: parsed.data.workspaceId, p_confirm: parsed.data.confirm });
    await removeVideos(r.video_keys);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return fail(err);
  }
}
