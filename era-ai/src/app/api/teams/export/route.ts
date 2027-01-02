import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { jsonError } from "@/lib/http";
import { serverRpc } from "@/lib/supabase/server";
import { teamError } from "@/lib/teams/server";

/** Everything the team stored, as a JSON download (owner). Video files are listed, not included. */
export async function GET(req: Request) {
  if (!onConvex()) return jsonError(503, "Teams aren't available yet.");
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const id = new URL(req.url).searchParams.get("workspaceId") ?? "";
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return jsonError(400, "Say which team.");
  try {
    const data = await serverRpc<Record<string, unknown>>("server_team_export", { p_user_id: account.id, p_workspace_id: id });
    return new Response(JSON.stringify(data, null, 2), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="era-team-data-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    const e = teamError(err);
    return jsonError(e.status, e.message);
  }
}
