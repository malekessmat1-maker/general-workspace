import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentProvider, VerifiedPayment } from "./types";
import { HttpError } from "../http";

// Kashier hosted payment page integration.
// IMPORTANT: confirm the hash format and the callback signature field list
// against the current Kashier documentation before going live.

const CHECKOUT_URL = "https://checkout.kashier.io/";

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
      const amount = order.amount_usd.toFixed(2);
      const currency = "USD";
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
        allowedMethods: "card",
        failureRedirect: "true",
        redirectMethod: "get",
      };
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
      return { redirectUrl: url.toString(), mode };
    },
    async verifyCallback(p): Promise<VerifiedPayment> {
      const given = p.signature ?? "";
      const query = SIGNED_FIELDS.filter((k) => p[k] !== undefined)
        .map((k) => `${k}=${p[k]}`)
        .join("&");
      const expected = hmacHex(apiKey, query);
      const a = Buffer.from(expected);
      const b = Buffer.from(given);
      if (!given || a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(400, "Invalid payment signature");
      const orderId = p.merchantOrderId || p.orderId;
      if (!orderId) throw new HttpError(400, "Missing order id");
      const s = (p.paymentStatus || "").toUpperCase();
      return {
        orderId,
        status: s === "SUCCESS" ? "paid" : s === "PENDING" ? "pending" : "failed",
        reference: p.transactionId || p.orderReference || null,
      };
    },
  };
}
