import { NextResponse } from "next/server";
import { paymentManagementUrl } from "@/lib/billing/server";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { site } from "@/content/site";
import { currentUser } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/site";

/** A fresh link to the payment provider's own page for the saved payment method and invoices. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-portal", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const origin = requestOrigin(req);
  const url = await paymentManagementUrl({ id: user.id, email: user.email ?? null }, `${origin}/settings?tab=billing`);
  if (!url) return jsonError(404, `We couldn't open your billing page. Email ${site.contactEmail} and we'll help.`);
  return NextResponse.json({ url });
}
