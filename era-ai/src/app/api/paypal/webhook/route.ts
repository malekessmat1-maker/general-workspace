import { NextResponse } from "next/server";
import { capturePayPalOrder, recordPayPalPurchase, verifyPayPalWebhook } from "@/lib/paypal";

/**
 * Backup for buyers who approve but never come back to the site:
 * CHECKOUT.ORDER.APPROVED → capture; PAYMENT.CAPTURE.COMPLETED → make sure it's recorded.
 * Recording is idempotent, so duplicates from the return page are harmless.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (raw.length > 100_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let event: { event_type?: string; resource?: { id?: string; supplementary_data?: { related_ids?: { order_id?: string } } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
  if (!(await verifyPayPalWebhook(req.headers, event))) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  const orderId =
    event.event_type === "CHECKOUT.ORDER.APPROVED" ? event.resource?.id : event.event_type === "PAYMENT.CAPTURE.COMPLETED" ? event.resource?.supplementary_data?.related_ids?.order_id : undefined;
  if (!orderId) return NextResponse.json({ received: true });
  try {
    const capture = await capturePayPalOrder(orderId);
    if (capture) await recordPayPalPurchase(capture);
  } catch (err) {
    console.error("[paypal webhook] failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
