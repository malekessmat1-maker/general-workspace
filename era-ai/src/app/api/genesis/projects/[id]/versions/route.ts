import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError } from "@/lib/http";
import { genesisFor, manage } from "@/lib/genesis/manage";

/** Every version of the customer's Genesis project: what made it, its preview, whether it is the current one. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  const r = await manage(genesisFor(account), id, { kind: "versions" });
  return NextResponse.json(r.body, { status: r.status });
}
