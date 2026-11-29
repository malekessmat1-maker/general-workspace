import { NextResponse } from "next/server";
import { findProduct } from "@/content/pricing";
import { billingEventDeps, billingReady, providerFor } from "@/lib/billing/server";
import type { StripeProvider } from "@/lib/billing/payments/stripe";
import { receiveEvents } from "@/lib/billing/subscription-events";
import { CONVEX_WEBHOOK_PATHS, forwardWebhookToConvex } from "@/lib/convex/webhooks";
import { notifyOps } from "@/lib/notify";
import { savedCardForSession, verifyStripeSignature } from "@/lib/stripe";
import { serverRpc } from "@/lib/supabase/server";

type CheckoutSession = {
  id: string;
  mode?: string;
  amount_total: number | null;
  currency: string | null;
  payment_status: string;
  customer_details?: { email?: string | null; name?: string | null } | null;
  metadata?: Record<string, string> | null;
  client_reference_id?: string | null;
};

/**
 * Stripe's webhook endpoint (Dashboard → Developers → Webhooks → https://<site>/api/stripe/webhook).
 * Every delivery's signature is checked first (400 when it doesn't verify).
 *
 *  - Plans (Stripe Billing): checkout.session.completed in subscription mode,
 *    customer.subscription.created / updated / deleted, invoice.paid,
 *    invoice.payment_failed, invoice.upcoming, charge.refunded,
 *    charge.dispute.created / closed. They become Era's billing events
 *    (lib/billing/payments/stripe.ts) and are stored once per event before the
 *    ledger applies them. 503 asks Stripe to deliver again (an event that
 *    arrived before its subscription, a lookup that failed, billing not installed).
 *  - One-time products (Priority, API access): checkout.session.completed in payment mode.
 */
export async function POST(req: Request) {
  // ERA_BACKEND=convex: the Convex HTTP action handles it (lib/convex/webhooks.ts); nothing changes on Supabase.
  const forwarded = await forwardWebhookToConvex(req, CONVEX_WEBHOOK_PATHS.stripe);
  if (forwarded) return forwarded;
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });

  const payload = await req.text();
  if (payload.length > 512_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  if (!verifyStripeSignature(payload, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const event = JSON.parse(payload) as { type: string; data: { object: CheckoutSession } };
  if (event.type === "payment_intent.succeeded") return autoRefillSucceeded(event.data.object as unknown as PaymentIntent);
  if (event.type === "checkout.session.completed" && event.data.object.mode !== "subscription") return oneTimePurchase(event.data.object);
  return planEvent(payload, req.headers);
}

/** A Stripe Billing event: normalized, stored and applied to the ledger. */
async function planEvent(payload: string, headers: Headers) {
  // Stripe subscriptions keep being served while Stripe's keys are set, even when Kashier sells new plans.
  const provider = providerFor("stripe");
  if (!provider) return NextResponse.json({ received: true, ignored: "Stripe Billing isn't configured" });
  if (!(await billingReady())) return NextResponse.json({ error: "Try again" }, { status: 503 });
  let events;
  try {
    events = (await (provider as StripeProvider).receiveWebhook(payload, headers))?.events;
  } catch (err) {
    console.error("[stripe webhook] lookup failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 503 });
  }
  if (!events) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  if (events.length === 0) return NextResponse.json({ received: true });
  try {
    const results = await receiveEvents(billingEventDeps(), provider.name, events);
    if (results.some((r) => r.status === "pending_retry")) return NextResponse.json({ error: "Try again" }, { status: 503 });
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe webhook] failed:", (err as Error).message);
    return NextResponse.json({ error: "Try again" }, { status: 500 });
  }
}

/** A one-time product bought with Stripe Checkout in payment mode. */
async function oneTimePurchase(session: CheckoutSession) {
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
  // SECURITY (part-B finding 3): a checkout for one of these products allows promo codes
  // (lib/stripe.ts's `allow_promotion_codes: true`), and this handler never checked the amount paid
  // against the product's price — so an operator-created 100%-off promo code (or any code bigger than
  // intended) granted the product for less than its price, "no_payment_required" included. Require the
  // amount actually paid to be at least the product's price before granting anything.
  if (product && (session.amount_total ?? 0) < product.priceCents) {
    console.error(`[webhook] checkout ${session.id} for ${productId} paid ${session.amount_total ?? 0} cents, priced at ${product.priceCents}; not granted`);
    await notifyOps("Stripe: one-time order paid under its price", JSON.stringify({ session: session.id, productId, amountTotal: session.amount_total, priceCents: product.priceCents, status: session.payment_status }, null, 2), session.id).catch(() => undefined);
    return NextResponse.json({ received: true, ignored: "amount below price" });
  }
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
