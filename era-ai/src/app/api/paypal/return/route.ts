import { NextResponse } from "next/server";
import { notifyOps } from "@/lib/notify";
import { capturePayPalOrder, paypalConfigured, recordPayPalPurchase } from "@/lib/paypal";
import { requestOrigin } from "@/lib/site";

/** PayPal sends the buyer back here after they approve: capture, credit, then show the thank-you page. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = requestOrigin(req);
  const orderId = url.searchParams.get("token") ?? "";
  if (!paypalConfigured() || !orderId) return NextResponse.redirect(`${origin}/pricing?checkout=cancelled`, 303);
  try {
    const capture = await capturePayPalOrder(orderId);
    if (!capture) return NextResponse.redirect(`${origin}/checkout/success?provider=paypal&status=pending`, 303);
    const recorded = await recordPayPalPurchase(capture);
    if (recorded.ok) await notifyOps(`New order: ${recorded.productName}`, `PayPal order ${capture.orderId} (${capture.captureId}) for user ${capture.userId}.`, capture.orderId);
    return NextResponse.redirect(`${origin}/checkout/success?provider=paypal&status=${recorded.ok ? "paid" : "review"}&product=${encodeURIComponent(capture.productId)}`, 303);
  } catch (err) {
    console.error("[paypal] capture failed:", (err as Error).message);
    return NextResponse.redirect(`${origin}/checkout/success?provider=paypal&status=pending`, 303);
  }
}
