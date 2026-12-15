import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { teamError } from "@/lib/teams/server";

async function body<T extends z.ZodTypeAny>(req: Request, schema: T) {
  try {
    return schema.safeParse(await readJson(req, 1_000));
  } catch {
    return null;
  }
}

/** Changes a member's role (owner). */
export async function PATCH(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const parsed = await body(req, z.object({ workspaceId: z.string().max(64), memberId: z.string().max(64), role: z.enum(["editor", "reviewer"]) }));
  if (!parsed?.success) return jsonError(400, "Invalid request.");
  try {
    await serverRpc("server_team_set_role", { p_user_id: account.id, p_workspace_id: parsed.data.workspaceId, p_member_id: parsed.data.memberId, p_role: parsed.data.role });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}

/** Removes a member or cancels an invite (owner), or leaves the team (yourself). */
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const parsed = await body(req, z.object({ workspaceId: z.string().max(64), memberId: z.string().max(64) }));
  if (!parsed?.success) return jsonError(400, "Invalid request.");
  try {
    await serverRpc("server_team_remove", { p_user_id: account.id, p_workspace_id: parsed.data.workspaceId, p_member_id: parsed.data.memberId });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}
