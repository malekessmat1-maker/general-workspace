/**
 * Pure helpers for Paymob (Intention API + Unified Checkout), no network, so they can be unit-tested.
 * Docs: https://developers.paymob.com/paymob-docs/developers/intention-apis/create-intention
 *       https://developers.paymob.com/paymob-docs/developers/webhook-callbacks-and-hmac/hmac-transaction-callback
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const PAYMOB_BASE = "https://accept.paymob.com";

/** USD price → amount charged in the Paymob currency, in the smallest unit (cents / piasters). */
export function chargeAmount(usdCents: number, currency: string, ratePerUsd: number | null): number | null {
  if (currency === "USD") return usdCents;
  if (!ratePerUsd || !Number.isFinite(ratePerUsd) || ratePerUsd <= 0) return null;
  return Math.round(usdCents * ratePerUsd);
}

/**
 * Our order reference, signed so a buyer can't point a payment at another product or account.
 * Format: `<userId>.<productId>.<nonce>.<sig>` (Paymob echoes it back as merchant_order_id).
 */
export function signReference(userId: string, productId: string, nonce: string, secret: string): string {
  const body = `${userId}.${productId}.${nonce}`;
  return `${body}.${createHmac("sha256", secret).update(`era-paymob-ref:${body}`).digest("hex").slice(0, 24)}`;
}

export function readReference(ref: string, secret: string): { userId: string; productId: string } | null {
  const parts = ref.split(".");
  if (parts.length !== 4) return null;
  const [userId, productId, nonce, sig] = parts;
  const expected = signReference(userId, productId, nonce, secret).split(".")[3];
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? { userId, productId } : null;
}

export function intentionBody(p: {
  amount: number;
  currency: string;
  integrationIds: number[];
  itemName: string;
  itemDescription: string;
  reference: string;
  email: string;
  firstName: string;
  lastName: string;
  notificationUrl: string;
  redirectionUrl: string;
}) {
  return {
    amount: p.amount,
    currency: p.currency,
    payment_methods: p.integrationIds,
    // Items must add up to the amount exactly.
    items: [{ name: p.itemName.slice(0, 50), amount: p.amount, description: p.itemDescription.slice(0, 255), quantity: 1 }],
    // Paymob requires billing data; we only sell digital goods, so address fields are "NA".
    billing_data: {
      first_name: p.firstName || "Era",
      last_name: p.lastName || "Customer",
      email: p.email,
      phone_number: "NA",
      apartment: "NA",
      floor: "NA",
      street: "NA",
      building: "NA",
      city: "NA",
      country: "NA",
      state: "NA",
      postal_code: "NA",
    },
    special_reference: p.reference,
    notification_url: p.notificationUrl,
    redirection_url: p.redirectionUrl,
  };
}

export const checkoutUrl = (publicKey: string, clientSecret: string) =>
  `${PAYMOB_BASE}/unifiedcheckout/?publicKey=${encodeURIComponent(publicKey)}&clientSecret=${encodeURIComponent(clientSecret)}`;

/** The fields Paymob signs, in order. `id` and `order.id` read as `id` and `order` on the redirect. */
const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
] as const;

const str = (v: unknown) => (v === null || v === undefined ? "" : typeof v === "boolean" ? String(v) : typeof v === "object" ? JSON.stringify(v) : String(v));

function read(obj: unknown, path: string): string {
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (!cur || typeof cur !== "object") return "";
    cur = (cur as Record<string, unknown>)[part];
  }
  return str(cur);
}

export function computeHmac(values: string[], secret: string) {
  return createHmac("sha512", secret).update(values.join("")).digest("hex");
}

function matches(given: string | null | undefined, values: string[], secret: string) {
  if (!given || !secret) return false;
  const a = Buffer.from(given.trim().toLowerCase());
  const b = Buffer.from(computeHmac(values, secret));
  return a.length === b.length && timingSafeEqual(a, b);
}

export type PaymobTxn = {
  transactionId: string;
  orderId: string;
  reference: string;
  amount: number;
  currency: string;
  success: boolean;
  pending: boolean;
  refundedOrVoided: boolean;
  email: string | null;
};

/** Server-to-server "transaction processed" callback (POST JSON, ?hmac=…). */
export function verifyCallback(body: unknown, hmac: string | null, secret: string): PaymobTxn | null {
  const b = (body ?? {}) as { type?: string; obj?: Record<string, unknown> };
  if (b.type !== "TRANSACTION" || !b.obj) return null;
  const obj = b.obj;
  if (!matches(hmac, HMAC_FIELDS.map((f) => read(obj, f)), secret)) return null;
  return {
    transactionId: read(obj, "id"),
    orderId: read(obj, "order.id"),
    reference: read(obj, "order.merchant_order_id"),
    amount: Number(read(obj, "amount_cents")),
    currency: read(obj, "currency"),
    success: read(obj, "success") === "true",
    pending: read(obj, "pending") === "true",
    refundedOrVoided: read(obj, "is_refunded") === "true" || read(obj, "is_voided") === "true",
    email: read(obj, "order.shipping_data.email") || read(obj, "billing_data.email") || null,
  };
}

/** The buyer's redirect back to the site (GET query, hmac=…). */
export function verifyRedirect(q: URLSearchParams, secret: string): PaymobTxn | null {
  const values = HMAC_FIELDS.map((f) => q.get(f === "order.id" ? "order" : f) ?? "");
  if (!matches(q.get("hmac"), values, secret)) return null;
  return {
    transactionId: q.get("id") ?? "",
    orderId: q.get("order") ?? "",
    reference: q.get("merchant_order_id") ?? "",
    amount: Number(q.get("amount_cents")),
    currency: q.get("currency") ?? "",
    success: q.get("success") === "true",
    pending: q.get("pending") === "true",
    refundedOrVoided: q.get("is_refunded") === "true" || q.get("is_voided") === "true",
    email: null,
  };
}
