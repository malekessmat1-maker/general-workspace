import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { genesisFor } from "@/lib/genesis/manage";
import { dna, parseCreate } from "@/lib/genesis/dna";

/**
 * The signed-in customer's style DNA profiles (Genesis).
 *   GET                         their profiles; GET ?pairs=1 the blind A/B pairs (sides shuffled per customer)
 *   POST {name, temporary?}     a new, empty profile (temporary ones never learn and expire after a day)
 * Hidden (404) unless Genesis is on, or for admins in shadow mode (lib/genesis/manage.ts).
 */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const pairs = new URL(req.url).searchParams.get("pairs") === "1";
  const r = await dna(genesisFor(account), { kind: pairs ? "pairs" : "list" });
  return NextResponse.json(r.body, { status: r.status });
}

export async function POST(req: Request) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  if (!sameOrigin(req)) return jsonError(403, "Not allowed.");
  const limited = limit(req, "genesis-dna", 10, 60_000, account.id);
  if (limited) return limited;
  const action = parseCreate(await req.json().catch(() => null));
  if (!action) return jsonError(400, "Give the profile a name.");
  const r = await dna(genesisFor(account), action);
  return NextResponse.json(r.body, { status: r.status });
}
