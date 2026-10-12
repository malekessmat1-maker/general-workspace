import { NextResponse } from "next/server";
import { notifyOps } from "@/lib/notify";
import { parseOrderEvent, verifySignature } from "@/lib/lemonsqueezy-core";
import { lemonSqueezyConfigured, lemonSqueezyWebhookSecret, recordLemonSqueezyOrder } from "@/lib/lemonsqueezy";

/** Lemon Squeezy webhooks: order_created adds the purchase; order_refunded alerts us to take the credits back. */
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
