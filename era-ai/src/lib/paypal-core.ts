/**
 * Pure helpers for PayPal Orders v2 (no network), so they can be unit-tested.
 * Docs: https://developer.paypal.com/docs/api/orders/v2/
 */

export const PAYPAL_HOSTS = { sandbox: "https://api-m.sandbox.paypal.com", live: "https://api-m.paypal.com" } as const;

/** Cents → PayPal amount string, e.g. 4900 → "49.00". */
export const toAmount = (cents: number) => (Math.round(cents) / 100).toFixed(2);

type Item = { userId: string; productId: string; name: string; description: string; amountCents: number };

function purchaseUnit(p: Item) {
  return {
    reference_id: p.productId,
    custom_id: `${p.userId}|${p.productId}`,
    description: p.description.slice(0, 127),
    amount: { currency_code: "USD", value: toAmount(p.amountCents), breakdown: { item_total: { currency_code: "USD", value: toAmount(p.amountCents) } } },
    items: [{ name: p.name.slice(0, 127), quantity: "1", category: "DIGITAL_GOODS", unit_amount: { currency_code: "USD", value: toAmount(p.amountCents) } }],
  };
}

export function orderBody(p: Item & { returnUrl: string; cancelUrl: string; card?: boolean }) {
  return {
    intent: "CAPTURE",
    purchase_units: [purchaseUnit(p)],
    payment_source: {
      paypal: {
        experience_context: {
          brand_name: "Era AI",
          user_action: "PAY_NOW",
          shipping_preference: "NO_SHIPPING",
          // Card buyers land on PayPal's guest card form (no PayPal account needed).
          landing_page: p.card ? "GUEST_CHECKOUT" : "NO_PREFERENCE",
          return_url: p.returnUrl,
          cancel_url: p.cancelUrl,
        },
      },
    },
  };
}

/** Apple Pay / Google Pay: no payment source yet — the PayPal JS SDK attaches the wallet token with confirmOrder. */
export function walletOrderBody(p: Item) {
  return { intent: "CAPTURE", purchase_units: [purchaseUnit(p)] };
}

/** The link the buyer is sent to, from a create-order response. */
export function approvalUrl(order: unknown): string | null {
  const links = ((order ?? {}) as { links?: { rel?: string; href?: string }[] }).links ?? [];
  const link = links.find((l) => l.rel === "payer-action") ?? links.find((l) => l.rel === "approve");
  return link?.href && /^https:\/\/(www\.)?(sandbox\.)?paypal\.com\//.test(link.href) ? link.href : null;
}

export type Capture = { orderId: string; captureId: string; userId: string; productId: string; amountCents: number; currency: string; email: string | null };

/** A completed capture (from the capture call, or a GET of a completed order), or null. */
export function parseCompletedOrder(order: unknown): Capture | null {
  const o = (order ?? {}) as {
    id?: string;
    status?: string;
    payer?: { email_address?: string };
    purchase_units?: { custom_id?: string; payments?: { captures?: { id?: string; status?: string; custom_id?: string; amount?: { value?: string; currency_code?: string } }[] } }[];
  };
  if (o.status !== "COMPLETED" || !o.id) return null;
  const unit = o.purchase_units?.[0];
  const cap = unit?.payments?.captures?.find((c) => c.status === "COMPLETED");
  const custom = cap?.custom_id ?? unit?.custom_id ?? "";
  const [userId, productId] = custom.split("|");
  const value = Number(cap?.amount?.value);
  if (!cap?.id || !userId || !productId || !Number.isFinite(value)) return null;
  return { orderId: o.id, captureId: cap.id, userId, productId, amountCents: Math.round(value * 100), currency: (cap.amount?.currency_code ?? "").toLowerCase(), email: o.payer?.email_address ?? null };
}
