/**
 * Pure helpers for Stripe requests (no network), so they can be unit-tested.
 * Docs: https://docs.stripe.com/payments/save-and-reuse (charging a saved card off-session).
 */
export function encodeForm(data: Record<string, string | number | boolean>): string {
  return Object.entries(data)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
}

export function offSessionChargeParams(p: {
  customerId: string;
  paymentMethodId: string;
  amountCents: number;
  description: string;
  userId: string;
  productId: string;
  credits: number;
}): Record<string, string | number | boolean> {
  return {
    amount: p.amountCents,
    currency: "usd",
    customer: p.customerId,
    payment_method: p.paymentMethodId,
    off_session: true,
    confirm: true,
    description: p.description,
    "metadata[user_id]": p.userId,
    "metadata[product_id]": p.productId,
    "metadata[credits]": p.credits,
    "metadata[source]": "auto_refill",
  };
}

/** Customer + saved card from a Checkout Session retrieved with expand[]=payment_intent. */
export function savedCardFromSession(session: unknown): { customerId: string; paymentMethodId: string } | null {
  const s = (session ?? {}) as { customer?: unknown; payment_intent?: { payment_method?: unknown; customer?: unknown } | string | null };
  const pi = typeof s.payment_intent === "object" && s.payment_intent ? s.payment_intent : null;
  const customer = typeof s.customer === "string" ? s.customer : typeof pi?.customer === "string" ? pi.customer : null;
  const pm = typeof pi?.payment_method === "string" ? pi.payment_method : null;
  if (!customer?.startsWith("cus_") || !pm?.startsWith("pm_")) return null;
  return { customerId: customer, paymentMethodId: pm };
}
