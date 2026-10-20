import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, supabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const throttle = limit(req, "community-withdraw", 4);
  if (throttle) return throttle;
  const user = await currentUser();
  if (!user) return jsonError(401, "Sign in to request a payout.");
  const body = z.object({ amountCents: z.number().int().min(1000) }).safeParse(await readJson(req, 1024).catch(() => null));
  if (!body.success) return jsonError(400, "Withdrawals must be at least $10.");
  const db = await supabaseServer();
  const { data, error } = await db.rpc("request_community_withdrawal", { p_amount_cents: body.data.amountCents });
  if (error) return jsonError(409, error.message);
  return NextResponse.json({ requestId: data });
}
