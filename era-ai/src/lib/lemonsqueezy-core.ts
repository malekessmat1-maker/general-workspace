/**
 * Pure helpers for Lemon Squeezy (no network), so they can be unit-tested.
 * Docs: https://docs.lemonsqueezy.com/api/checkouts/create-checkout
 *       https://docs.lemonsqueezy.com/help/webhooks/signing-requests
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const LS_API = "https://api.lemonsqueezy.com/v1";

/** A checkout for one product at our own price, shown as an overlay on our site (embed). */
export function checkoutBody(p: {
  storeId: string;
  variantId: string;
  userId: string;
  productId: string;
  name: string;
  description: string;
  priceCents: number;
  email: string | null;
  redirectUrl: string;
  expiresAt: string;
}) {
  return {
    data: {
      type: "checkouts",
      attributes: {
        custom_price: p.priceCents,
        product_options: {
          name: p.name,
          description: p.description,
          redirect_url: p.redirectUrl,
          enabled_variants: [Number(p.variantId)],
          receipt_button_text: "Go to Era AI",
          receipt_link_url: p.redirectUrl,
        },
        checkout_options: { embed: true, media: false, discount: false },
        checkout_data: {
          ...(p.email ? { email: p.email } : {}),
          custom: { user_id: p.userId, product_id: p.productId },
        },
        expires_at: p.expiresAt,
      },
      relationships: {
        store: { data: { type: "stores", id: String(p.storeId) } },
        variant: { data: { type: "variants", id: String(p.variantId) } },
      },
    },
  };
}

/**
 * A checkout for one subscription plan at the variant's own price (no custom price), so the
 * webhook can check the paid amount against the configured plan price.
 */
export function planCheckoutBody(p: { storeId: string; variantId: string; userId: string; planId: string; email: string | null; redirectUrl: string; expiresAt: string }) {
  return {
    data: {
      type: "checkouts",
      attributes: {
        product_options: {
          redirect_url: p.redirectUrl,
          enabled_variants: [Number(p.variantId)],
          receipt_button_text: "Go to Era AI",
          receipt_link_url: p.redirectUrl,
        },
        checkout_options: { embed: true, media: false, discount: false },
        checkout_data: {
          ...(p.email ? { email: p.email } : {}),
          custom: { user_id: p.userId, plan_id: p.planId },
        },
        expires_at: p.expiresAt,
      },
      relationships: {
        store: { data: { type: "stores", id: String(p.storeId) } },
        variant: { data: { type: "variants", id: String(p.variantId) } },
      },
    },
  };
}

/** Moves a subscription to another variant and charges the prorated difference now (docs: invoice_immediately). */
export function planChangeBody(subscriptionId: string, variantId: string) {
  return { data: { type: "subscriptions", id: String(subscriptionId), attributes: { variant_id: Number(variantId), invoice_immediately: true } } };
}

/** The checkout URL from a create-checkout response, only if it points at Lemon Squeezy. */
export function checkoutUrl(res: unknown): string | null {
  const url = (res as { data?: { attributes?: { url?: unknown } } })?.data?.attributes?.url;
  if (typeof url !== "string") return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "lemonsqueezy.com" || u.hostname.endsWith(".lemonsqueezy.com")) ? url : null;
  } catch {
    return null;
  }
}

/** X-Signature = hex HMAC-SHA256 of the raw body with the webhook signing secret. */
export function verifySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const a = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"), "utf8");
  const b = Buffer.from(signature.trim(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type LsOrder = {
  event: string;
  orderId: string;
  userId: string;
  productId: string;
  variantId: string;
  status: string;
  currency: string;
  /** Price before tax and discounts, in cents of `currency`. */
  subtotal: number;
  /** The item's price (the custom price we set), in cents. */
  itemPrice: number;
  discount: number;
  totalUsd: number;
  email: string | null;
  testMode: boolean;
};

/** Reads an order webhook (order_created / order_refunded); null if it isn't one or lacks our custom data. */
export function parseOrderEvent(body: unknown): LsOrder | null {
  const b = (body ?? {}) as {
    meta?: { event_name?: string; test_mode?: boolean; custom_data?: Record<string, unknown> };
    data?: { type?: string; id?: string | number; attributes?: Record<string, unknown> };
  };
  if (b.data?.type !== "orders" || !b.data.attributes || !b.meta?.event_name) return null;
  const a = b.data.attributes;
  const item = (a.first_order_item ?? {}) as { variant_id?: unknown; test_mode?: unknown; price?: unknown };
  const userId = String(b.meta.custom_data?.user_id ?? "");
  const productId = String(b.meta.custom_data?.product_id ?? "");
  if (!userId || !productId || b.data.id === undefined) return null;
  return {
    event: b.meta.event_name,
    orderId: String(b.data.id),
    userId,
    productId,
    variantId: String(item.variant_id ?? ""),
    status: String(a.status ?? ""),
    currency: String(a.currency ?? "").toUpperCase(),
    subtotal: Number(a.subtotal),
    itemPrice: Number(item.price),
    discount: Number(a.discount_total ?? 0),
    totalUsd: Number(a.total_usd ?? a.total),
    email: typeof a.user_email === "string" ? a.user_email : null,
    testMode: Boolean(b.meta.test_mode ?? item.test_mode),
  };
}

/** Paid the full price of the product, in USD, with no discount? (Tax may be added on top or included.) */
export function paidInFull(o: LsOrder, priceCents: number): boolean {
  return o.currency === "USD" && !(o.discount > 0) && (o.subtotal === priceCents || o.itemPrice === priceCents);
}
