import { NextResponse } from "next/server";
import { receiveBillingWebhook } from "@/lib/billing/payment-events";
import { billingEventDeps } from "@/lib/billing/server";
import { notifyOps } from "@/lib/notify";
import { parseOrderEvent, verifySignature } from "@/lib/lemonsqueezy-core";
import { lemonSqueezyConfigured, lemonSqueezyWebhookSecret, recordLemonSqueezyOrder } from "@/lib/lemonsqueezy";

/**
 * Lemon Squeezy webhooks (signature-verified):
 *  - subscription and subscription-invoice events go to the billing ledger, which
 *    stores each event first and grants a paid plan invoice exactly once;
 *  - order_created records one-time purchases (Priority, API access);
 *  - order_refunded on a one-time order alerts us to take the purchase back.
 */
export async function POST(req: Request) {
  if (!lemonSqueezyConfigured()) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  const raw = await req.text();
  if (raw.length > 200_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  if (!verifySignature(raw, req.headers.get("x-signature"), lemonSqueezyWebhookSecret())) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }

  try {
    const eventName = (body as { meta?: { event_name?: unknown } })?.meta?.event_name;
    const billing = await receiveBillingWebhook(billingEventDeps(), typeof eventName === "string" ? eventName : "unknown", raw, body);
    if (billing.handled) {
      // Not processable yet (e.g. the payment arrived before its subscription): ask Lemon Squeezy to retry.
      // It is also stored, so the background sweep retries it if Lemon Squeezy stops.
      if (billing.result.status === "pending_retry") return NextResponse.json({ error: "Try again" }, { status: 503 });
      return NextResponse.json({ received: true });
    }
  } catch (err) {
    console.error("[lemonsqueezy webhook] billing failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }

  const order = parseOrderEvent(body);
  if (!order) return NextResponse.json({ received: true });
  const test = order.testMode ? " (test mode)" : "";
  try {
    if (order.event === "order_created") {
      const recorded = await recordLemonSqueezyOrder(order);
      if (recorded.ok) await notifyOps(`New order${test}: ${recorded.productName}`, `Lemon Squeezy order ${order.orderId} for user ${order.userId}.`, `ls-${order.orderId}`);
    } else if (order.event === "order_refunded") {
      await notifyOps(`Refund${test}: Lemon Squeezy order ${order.orderId}`, `Order ${order.orderId} (${order.productId}) for user ${order.userId} was refunded. Remove the credits or access by hand if they haven't been used.`, `ls-refund-${order.orderId}`);
    }
  } catch (err) {
    console.error("[lemonsqueezy webhook] failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
