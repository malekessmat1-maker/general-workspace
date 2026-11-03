import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { renderStore } from "@/lib/render/server";
import { publicRender } from "@/lib/render/status";
import { renderNotInstalled } from "@/lib/render/supabase-store";
import { isRowId } from "@/lib/ids";

/** One of the signed-in customer's renders: poll this for queued → rendering → done / failed. */
export async function GET(_req: Request, ctx: RouteContext<"/api/claude/renders/[id]">) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!isRowId(id)) return jsonError(404, "Not found.");
  try {
    const row = await renderStore().getRender(id, account.id);
    if (!row) return jsonError(404, "Not found.");
    return NextResponse.json({ render: publicRender(row) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    if (renderNotInstalled(err)) return jsonError(503, "Rendering isn't set up yet.", { code: "not_installed" });
    return jsonError(503, "This render can't be read right now.");
  }
}
