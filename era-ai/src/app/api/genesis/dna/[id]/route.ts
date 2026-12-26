import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { genesisFor } from "@/lib/genesis/manage";
import { dna, parseProfileAction, validProfileId } from "@/lib/genesis/dna";

/**
 * One style DNA profile of the signed-in customer.
 *   GET                                                   the profile's preference JSON and recent history
 *   POST {action: "answer", question, choice, shownLeft}   save ONE blind A/B answer (a | b | both | neither | skip)
 *   POST {action: "patch", name?, enabled?, axes?}        rename, switch on/off, or move sliders
 *   POST {action: "reset"}                                back to neutral taste
 *   DELETE                                                delete the profile
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!validProfileId(id)) return jsonError(404, "Not found.");
  const r = await dna(genesisFor(account), { kind: "get", id });
  return NextResponse.json(r.body, { status: r.status });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  if (!sameOrigin(req)) return jsonError(403, "Not allowed.");
  const limited = limit(req, "genesis-dna-edit", 60, 60_000, account.id);
  if (limited) return limited;
  const { id } = await ctx.params;
  const action = parseProfileAction(id, await req.json().catch(() => null));
  if (!action) return jsonError(400, "Say what to do.");
  const r = await dna(genesisFor(account), action);
  return NextResponse.json(r.body, { status: r.status });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  if (!sameOrigin(req)) return jsonError(403, "Not allowed.");
  const { id } = await ctx.params;
  if (!validProfileId(id)) return jsonError(404, "Not found.");
  const r = await dna(genesisFor(account), { kind: "delete", id });
  return NextResponse.json(r.body, { status: r.status });
}
