import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { teamError } from "@/lib/teams/server";

/** The team's latest 100 actions (who invited whom, shared what, approved what). */
export async function GET(req: Request) {
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const id = new URL(req.url).searchParams.get("workspaceId") ?? "";
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError(400, "Say which team.");
  try {
    return NextResponse.json({ activity: await serverRpc("server_team_activity", { p_user_id: account.id, p_workspace_id: id }) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}
