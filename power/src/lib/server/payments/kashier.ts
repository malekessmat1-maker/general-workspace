import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentProvider, VerifiedPayment } from "./types";
import { HttpError } from "../http";
import { CURRENCY } from "@/lib/catalog";

// Kashier hosted payment page integration (developers.kashier.io):
//  - order hash: HMAC-SHA256(Payment API Key, "/?payment={mid}.{orderId}.{amount}.{currency}"), hex
//  - customer redirect: the fields below in this order, "k=v&…", an absent field signed as the text "null"
//  - server webhook: JSON { event, data }, header x-kashier-signature = HMAC of data.signatureKeys (sorted),
//    "k=encodeURIComponent(v)&…"; status in data.status (SUCCESS | FAILURE | PENDING)
// The Payment API Key differs between test and live mode: KASHIER_MODE must match the key.

const CHECKOUT_URL = "https://checkout.kashier.io/";
const EMBED_URL = "https://payments.kashier.io/";

// Order of fields that Kashier signs on redirect/webhook callbacks.
const SIGNED_FIELDS = [
  "paymentStatus",
  "cardDataToken",
  "maskedCard",
  "merchantOrderId",
  "orderId",
  "cardBrand",
  "orderReference",
  "transactionId",
  "amount",
  "currency",
];

const hmacHex = (key: string, data: string) => createHmac("sha256", key).update(data).digest("hex");

const sameHex = (expected: string, given: string) => {
  const a = Buffer.from(expected.toLowerCase());
  const b = Buffer.from(given.trim().toLowerCase());
  return a.length === b.length && timingSafeEqual(a, b);
};

/** Whole amounts are sent and signed without decimals (500), anything else with two (499.99). */
const kashierAmount = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

const statusOf = (s: string | undefined): VerifiedPayment["status"] => {
  const v = (s || "").toUpperCase();
  return v === "SUCCESS" ? "paid" : v === "PENDING" ? "pending" : "failed";
};

export function kashierConfigured() {
  return Boolean(process.env.KASHIER_MERCHANT_ID && process.env.KASHIER_API_KEY);
}

export function createKashierProvider(): PaymentProvider {
  const mid = process.env.KASHIER_MERCHANT_ID!;
  const apiKey = process.env.KASHIER_API_KEY!;
  const mode = process.env.KASHIER_MODE === "live" ? "live" : "test";

  return {
    id: "kashier",
    mode,
    async createCheckout(order, origin) {
      const amount = kashierAmount(order.amount_egp);
      const currency = CURRENCY;
      const hash = hmacHex(apiKey, `/?payment=${mid}.${order.id}.${amount}.${currency}`);
      const url = new URL(CHECKOUT_URL);
      const params: Record<string, string> = {
        merchantId: mid,
        orderId: order.id,
        amount,
        currency,
        hash,
        mode,
        merchantRedirect: `${origin}/api/payments/kashier/callback`,
        serverWebhook: `${origin}/api/payments/kashier/webhook`,
        display: "en",
        // Mobile wallets only take Egyptian pounds.
        allowedMethods: CURRENCY === "EGP" ? "card,wallet" : "card",
        failureRedirect: "true",
        redirectMethod: "get",
      };
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
      // The embeddable form (what Kashier's own kashier-checkout.js loads), in POWER red.
      const embed = new URL(EMBED_URL);
      const e: Record<string, string> = {
        mode,
        paymentType: "iframe",
        amount,
        currency,
        order: order.id,
        merchantId: mid,
        merchantRedirect: params.merchantRedirect,
        serverWebhook: params.serverWebhook,
        display: "en",
        hash,
        allowedMethods: params.allowedMethods,
        redirectMethod: "get",
        failureRedirect: "true",
        brandColor: "#E31737",
        description: "POWER Studios",
      };
      for (const [k, v] of Object.entries(e)) embed.searchParams.set(k, v);
      return { redirectUrl: url.toString(), embedUrl: embed.toString(), mode };
    },
    async verifyCallback(p): Promise<VerifiedPayment> {
      const given = p.signature ?? "";
      // Kashier signs every field in the list, an absent one as "null". Older pages left absent fields out: accept both.
      const withNulls = SIGNED_FIELDS.map((k) => `${k}=${p[k] ?? "null"}`).join("&");
      const present = SIGNED_FIELDS.filter((k) => p[k] !== undefined)
        .map((k) => `${k}=${p[k]}`)
        .join("&");
      if (!given || !(sameHex(hmacHex(apiKey, withNulls), given) || sameHex(hmacHex(apiKey, present), given))) {
        throw new HttpError(400, "Invalid payment signature");
      }
      const orderId = p.merchantOrderId || p.orderId;
      if (!orderId) throw new HttpError(400, "Missing order id");
      return { orderId, status: statusOf(p.paymentStatus), reference: p.transactionId || p.orderReference || null };
    },
  };
}

/** Server webhook: verifies x-kashier-signature over data.signatureKeys and reads the order and its status. */
export function verifyKashierWebhook(body: unknown, signature: string | null): VerifiedPayment {
  const apiKey = process.env.KASHIER_API_KEY!;
  const data = ((body as { data?: unknown })?.data ?? {}) as Record<string, unknown>;
  const keys = Array.isArray(data.signatureKeys) ? (data.signatureKeys as unknown[]).map(String).sort() : [];
  if (!signature || !keys.length) throw new HttpError(400, "Invalid payment signature");
  const query = keys.map((k) => `${k}=${encodeURIComponent(data[k] == null ? "" : String(data[k]))}`).join("&");
  if (!sameHex(hmacHex(apiKey, query), signature)) throw new HttpError(400, "Invalid payment signature");
  const orderId = String(data.merchantOrderId ?? "");
  if (!orderId) throw new HttpError(400, "Missing order id");
  return { orderId, status: statusOf(String(data.status ?? "")), reference: data.transactionId ? String(data.transactionId) : null };
}
