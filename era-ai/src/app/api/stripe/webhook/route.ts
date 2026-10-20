import { NextResponse } from "next/server";
import { findProduct } from "@/content/pricing";
import { notifyOps } from "@/lib/notify";
import { savedCardForSession, verifyStripeSignature } from "@/lib/stripe";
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
  if (event.type === "payment_intent.succeeded") return autoRefillSucceeded(event.data.object as unknown as PaymentIntent);
  if (event.type !== "checkout.session.completed") return NextResponse.json({ received: true });

  const session = event.data.object;
  if (session.metadata?.kind === "community_template") {
    const m = session.metadata;
    const amount = session.amount_total;
    if (session.payment_status !== "paid" || session.currency !== "usd" ||
      !m.template_id || !m.buyer_id || !m.agreed_cents ||
      session.client_reference_id !== m.buyer_id ||
      !Number.isInteger(amount) || amount !== Number(m.agreed_cents)) {
      return NextResponse.json({ error: "Invalid community payment" }, { status: 400 });
    }
    try {
      await serverRpc("server_community_complete_purchase", {
        p_session_id: session.id, p_template_id: m.template_id,
        p_buyer_id: m.buyer_id, p_paid_cents: amount, p_agreed_cents: Number(m.agreed_cents),
      });
    } catch (err) {
      console.error("[community/webhook] could not record sale:", (err as Error).message);
      return NextResponse.json({ error: "Could not record community sale" }, { status: 500 });
    }
    return NextResponse.json({ received: true });
  }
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
  // Auto-refill: keep the saved card (Stripe ids only) so the pack can be bought again later.
  if (order.autoRefill && userId && order.credits > 0 && (session.payment_status === "paid")) {
    const card = await savedCardForSession(session.id);
    if (card) {
      await serverRpc("server_auto_refill_save", { p_user_id: userId, p_product_id: productId, p_customer_id: card.customerId, p_payment_method_id: card.paymentMethodId }).catch((err) =>
        console.error("[webhook] could not save auto-refill card:", (err as Error).message),
      );
    }
  }
  await notifyOps(`New order: ${order.productName}`, JSON.stringify(order, null, 2), session.id);
  return NextResponse.json({ received: true });
}

type PaymentIntent = { id: string; amount: number; currency: string; status: string; metadata?: Record<string, string> | null };

/** Backup for auto-refill charges: records the purchase if the charging request didn't (idempotent). */
async function autoRefillSucceeded(pi: PaymentIntent) {
  const m = pi.metadata ?? {};
  if (m.source !== "auto_refill" || !m.user_id || !findProduct(m.product_id ?? "")) return NextResponse.json({ received: true });
  try {
    await serverRpc("server_record_purchase", {
      p_session_id: pi.id,
      p_user_id: m.user_id,
      p_product_id: m.product_id,
      p_credits: Number(m.credits ?? 0),
      p_amount_total: pi.amount,
      p_currency: pi.currency,
      p_email: null,
    });
  } catch (err) {
    console.error("[webhook] could not record auto-refill:", (err as Error).message);
    return NextResponse.json({ error: "Could not record purchase" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
