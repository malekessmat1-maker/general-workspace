import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { genesisFor, manage, parseAction } from "@/lib/genesis/manage";

/**
 * One Genesis project of the signed-in customer.
 *   GET                                  the project and its running job
 *   POST {action: "cancel"}              stop the running edit (it stops at the next safe point)
 *   POST {action: "use", version: n}     go back to version n (it becomes the newest version; nothing is deleted)
 *   POST {action: "delete" | "restore"}  delete (restorable for 30 days) or bring it back
 * Hidden (404) unless Genesis is on, or for admins in shadow mode (lib/genesis/manage.ts).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  const r = await manage(genesisFor(account), id, { kind: "get" });
  return NextResponse.json(r.body, { status: r.status });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  if (!sameOrigin(req)) return jsonError(403, "Not allowed.");
  const limited = limit(req, "genesis-manage", 20, 60_000, account.id);
  if (limited) return limited;
  const action = parseAction(await req.json().catch(() => null));
  if (!action) return jsonError(400, "Say what to do.");
  const { id } = await ctx.params;
  const r = await manage(genesisFor(account), id, action);
  return NextResponse.json(r.body, { status: r.status });
}
