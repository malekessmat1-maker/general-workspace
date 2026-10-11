import { NextResponse } from "next/server";
import { findProduct } from "@/content/pricing";
import { notifyOps } from "@/lib/notify";
import { verifyStripeSignature } from "@/lib/stripe";
import { serverRpc } from "@/lib/supabase/server";

type CheckoutSession = {
  id: string;
  amount_total: number | null;
  currency: string | null;
  payment_status: string;
  customer_details?: { email?: string | null; name?: string | null } | null;
  metadata?: Record<string, string> | null;
  client_reference_id?: string | null;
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
    autoRefill: session.metadata?.auto_refill === "1",
    amountTotal: session.amount_total,
    currency: session.currency,
    paymentStatus: session.payment_status,
    email: session.customer_details?.email ?? null,
    createdAt: new Date().toISOString(),
  };

  const userId = session.client_reference_id ?? session.metadata?.user_id ?? null;
  if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
    try {
      // Idempotent: Stripe retries deliveries; the database ignores a session it has already seen.
      await serverRpc("server_record_purchase", {
        p_session_id: session.id,
        p_user_id: userId,
        p_product_id: productId,
        p_credits: order.credits,
        p_amount_total: session.amount_total,
        p_currency: session.currency,
        p_email: order.email,
      });
    } catch (err) {
      console.error("[webhook] could not record purchase:", (err as Error).message);
      return NextResponse.json({ error: "Could not record purchase" }, { status: 500 });
    }
  }
  await notifyOps(`New order: ${order.productName}`, JSON.stringify(order, null, 2), session.id);
  return NextResponse.json({ received: true });
}
