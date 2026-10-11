import { NextResponse } from "next/server";
import { findProduct } from "@/content/pricing";
import { notifyOps } from "@/lib/notify";
import { getStorage } from "@/lib/storage";
import { verifyStripeSignature } from "@/lib/stripe";

type CheckoutSession = {
  id: string;
  amount_total: number | null;
  currency: string | null;
  payment_status: string;
  customer_details?: { email?: string | null; name?: string | null } | null;
  metadata?: Record<string, string> | null;
};

/**
 * Records completed purchases. Configure the endpoint in Stripe Dashboard →
 * Developers → Webhooks for `checkout.session.completed`.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const payload = await req.text();
  if (!verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const event = JSON.parse(payload) as { type: string; data: { object: CheckoutSession } };
  if (event.type !== "checkout.session.completed") return NextResponse.json({ received: true });

  const session = event.data.object;
  const productId = session.metadata?.product_id ?? "";
  const product = findProduct(productId);
  const order = {
    sessionId: session.id,
    productId,
    productName: product?.name ?? "unknown",
    credits: Number(session.metadata?.credits ?? 0),
    priority: productId === "priority",
    amountTotal: session.amount_total,
    currency: session.currency,
    paymentStatus: session.payment_status,
    email: session.customer_details?.email ?? null,
    createdAt: new Date().toISOString(),
  };

  const storage = getStorage();
  if (storage) {
    try {
      await storage.putRecord(`orders/${session.id}.json`, order);
    } catch {
      // Stripe retries deliveries; an existing record means we already stored it.
    }
  }
  await notifyOps(`New order: ${order.productName}`, JSON.stringify(order, null, 2), session.id);
  return NextResponse.json({ received: true });
}
