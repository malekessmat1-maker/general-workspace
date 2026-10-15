import { NextResponse } from "next/server";
import { getBillingSummary, getOrchestrator } from "@/lib/billing/server";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

/**
 * Stops one of the customer's jobs. A job already running at the provider shows
 * "Stopping" until the provider confirms; its reservation is kept until then.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/billing/operations/[id]">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-stop", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  const owned = (await getBillingSummary(user.id))?.operations.some((o) => o.id === id);
  if (!owned) return jsonError(404, "Not found.");
  const op = await getOrchestrator().stop(id, "Stopped by the customer", `user:${user.id}`);
  return NextResponse.json({ ok: true, state: op?.state ?? null });
}
