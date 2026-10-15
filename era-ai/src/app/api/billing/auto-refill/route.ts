import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, serverRpc } from "@/lib/supabase/server";

/**
 * Auto-refill bought one-time credit packs, which are no longer sold. It can only
 * be turned off here; nothing can turn it back on or charge a saved card.
 */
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
  if (body.data.active) return jsonError(410, "Auto-refill was retired with credit packs.", { code: "auto_refill_retired" });
  await serverRpc<boolean>("server_auto_refill_set_active", { p_user_id: user.id, p_active: false }).catch(() => false);
  return NextResponse.json({ ok: true, active: false });
}
