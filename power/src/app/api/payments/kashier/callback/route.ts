import { NextResponse, type NextRequest } from "next/server";
import { one } from "@/lib/server/db";
import { createKashierProvider, kashierConfigured } from "@/lib/server/payments/kashier";
import { applyVerifiedPayment } from "@/lib/server/payments/apply";
import { orderUrl, siteOrigin, type OrderRow } from "@/lib/server/orders";

export const runtime = "nodejs";

/** Customer redirect back from Kashier. Signature is verified before anything is recorded. */
export async function GET(req: NextRequest) {
  const origin = siteOrigin(req.nextUrl.origin);
  if (!kashierConfigured()) return NextResponse.redirect(`${origin}/checkout?error=payments_unavailable`);
  const params = Object.fromEntries(req.nextUrl.searchParams.entries());
  try {
    const verified = await createKashierProvider().verifyCallback(params);
    await applyVerifiedPayment(verified, "kashier");
    const order = await one<OrderRow>(`select * from orders where id = $1`, [verified.orderId]);
    if (!order) return NextResponse.redirect(`${origin}/checkout?error=order_not_found`);
    return NextResponse.redirect(orderUrl(origin, order));
  } catch (e) {
    console.error("Kashier callback rejected", e);
    return NextResponse.redirect(`${origin}/checkout?error=payment_verification_failed`);
  }
}
