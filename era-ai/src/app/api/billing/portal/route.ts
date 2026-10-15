import { NextResponse } from "next/server";
import { customerPortalUrl } from "@/lib/billing/server";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

/** A fresh link to the payment provider's customer portal (payment method, invoices, cancel or resume). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "billing-portal", 10);
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return jsonError(401, "Log in first.", { code: "auth_required" });
  const url = await customerPortalUrl(user.id);
  if (!url) return jsonError(404, "We couldn't open your billing portal. Email us and we'll help.");
  return NextResponse.json({ url });
}
