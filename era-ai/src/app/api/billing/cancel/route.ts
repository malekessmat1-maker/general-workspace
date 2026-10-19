import { NextResponse } from "next/server";
import { cancelPlan } from "@/lib/billing/server";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

/**
 * Cancels the signed-in customer's plan at the end of the paid period. Nothing is
 * refunded automatically. The provider confirms the change by webhook, and the
 * plan then shows its end date.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-cancel", 5);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const r = await cancelPlan({ id: user.id });
  if (!r.ok) return jsonError(r.status, r.message, { code: r.code });
  return NextResponse.json({ ok: true });
}
