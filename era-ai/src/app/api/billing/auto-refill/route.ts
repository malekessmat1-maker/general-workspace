import { NextResponse } from "next/server";
import { z } from "zod";
import { maybeAutoRefill } from "@/lib/auto-refill";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, serverRpc } from "@/lib/supabase/server";

/** Turns auto-refill on or off for the signed-in customer (needs a card saved by an auto-refill purchase). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "auto-refill", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.");
  let body;
  try {
    body = z.object({ active: z.boolean() }).safeParse(await readJson(req, 200));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Invalid request.");
  const found = await serverRpc<boolean>("server_auto_refill_set_active", { p_user_id: user.id, p_active: body.data.active }).catch(() => false);
  if (!found) return jsonError(404, "Buy a pack with auto-refill on first, so we have a card to use.");
  // Turning it back on with an empty balance refills straight away.
  const refill = body.data.active ? await maybeAutoRefill(user.id) : "skipped";
  return NextResponse.json({ ok: true, active: body.data.active, refill });
}
