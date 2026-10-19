import "server-only";
import { verifyStripeSignature as verifySignature } from "./billing/payments/stripe";
import { encodeForm, offSessionChargeParams, savedCardFromSession } from "./stripe-params";

/**
 * One-time products (Priority, API access) through Stripe Checkout in payment
 * mode. Plans (subscriptions) go through lib/billing/payments/stripe.ts.
 * Docs: https://docs.stripe.com/api/checkout/sessions/create
 */
export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}


const API = "https://api.stripe.com/v1";
const headers = () => ({ Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Stripe-Version": "2024-06-20" });

export async function createCheckoutSession(params: {
  productId: string;
  productName: string;
  description: string;
  amountCents: number;
  credits: number;
  origin: string;
  userId: string;
  email: string | null;
  /** Saves the card for off-session use and tags the order so the pack can be bought again when credits run out. */
  autoRefill?: boolean;
}): Promise<{ url: string; id: string }> {
  const body = encodeForm({
    mode: "payment",
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": params.amountCents,
    "line_items[0][price_data][product_data][name]": params.productName,
    "line_items[0][price_data][product_data][description]": params.description,
    customer_creation: "always",
    billing_address_collection: "auto",
    allow_promotion_codes: true,
    client_reference_id: params.userId,
    ...(params.email ? { customer_email: params.email } : {}),
    "metadata[user_id]": params.userId,
    "metadata[product_id]": params.productId,
    "metadata[credits]": params.credits,
    "payment_intent_data[metadata][product_id]": params.productId,
    ...(params.autoRefill
      ? { "payment_intent_data[setup_future_usage]": "off_session", "metadata[auto_refill]": "1", "payment_intent_data[metadata][auto_refill]": "1" }
      : {}),
    success_url: `${params.origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${params.origin}/pricing?checkout=cancelled`,
  });
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "Stripe-Version": "2024-06-20",
    },
    body,
  });
  const json = (await res.json()) as { url?: string; id?: string; error?: { message?: string } };
  if (!res.ok || !json.url || !json.id) throw new Error(json.error?.message ?? `Stripe error ${res.status}`);
  return { url: json.url, id: json.id };
}

/** Verifies a Stripe webhook signature (5-minute tolerance); shared with the Billing adapter. */
export function verifyStripeSignature(payload: string, header: string | null, secret: string): boolean {
  return verifySignature(payload, header, secret);
}

/** Fetches a Checkout Session to confirm payment on the success page. */
export async function retrieveCheckoutSession(id: string): Promise<{ paid: boolean; email: string | null; productId: string | null } | null> {
  if (!stripeConfigured() || !/^cs_[\w]+$/.test(id)) return null;
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Stripe-Version": "2024-06-20" },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const s = (await res.json()) as { payment_status?: string; customer_details?: { email?: string | null }; metadata?: Record<string, string> };
  return { paid: s.payment_status === "paid", email: s.customer_details?.email ?? null, productId: s.metadata?.product_id ?? null };
}

/** The saved card from a completed auto-refill checkout. */
export async function savedCardForSession(sessionId: string): Promise<{ customerId: string; paymentMethodId: string } | null> {
  if (!stripeConfigured() || !/^cs_[\w]+$/.test(sessionId)) return null;
  const res = await fetch(`${API}/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent`, { headers: headers(), cache: "no-store" });
  if (!res.ok) return null;
  return savedCardFromSession(await res.json());
}

export type OffSessionResult = { ok: true; id: string } | { ok: false; id: string | null; reason: string };

/** Charges a saved card without the customer present. Idempotent per key. */
export async function chargeSavedCard(p: Parameters<typeof offSessionChargeParams>[0] & { idempotencyKey: string }): Promise<OffSessionResult> {
  try {
    const res = await fetch(`${API}/payment_intents`, {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": p.idempotencyKey },
      body: encodeForm(offSessionChargeParams(p)),
    });
    const json = (await res.json()) as { id?: string; status?: string; error?: { code?: string; decline_code?: string; payment_intent?: { id?: string } } };
    if (res.ok && json.status === "succeeded" && json.id) return { ok: true, id: json.id };
    const reason = json.error?.decline_code || json.error?.code || json.status || `http_${res.status}`;
    return { ok: false, id: json.id ?? json.error?.payment_intent?.id ?? null, reason };
  } catch {
    return { ok: false, id: null, reason: "network_error" };
  }
}
