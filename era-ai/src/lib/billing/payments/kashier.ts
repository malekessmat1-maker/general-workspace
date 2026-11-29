import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { ProviderRequestError } from "./types.ts";

/**
 * Kashier (kashier.io), the Egyptian payment gateway: configuration, request
 * hashing, webhook signatures and a minimal REST client. Docs read 2026-10-19
 * (developers.kashier.io: payment sessions, recurring payments, pay with token,
 * request hashing, webhooks).
 *
 *   Merchant ID       KASHIER_MERCHANT_ID   `merchantId` in request bodies
 *   Payment API key   KASHIER_API_KEY       `api-key` header; HMAC key for the order hash and for webhook signatures
 *   Secret key        KASHIER_SECRET        `Authorization` header (raw, not "Bearer") for sessions, tokens, refunds
 *   Mode              KASHIER_MODE          "test" (test-api / test-fep hosts) or "live"
 *
 * Kashier has no subscriptions API: the first payment saves the card under a
 * recurring agreement, and the merchant charges the token each cycle
 * (lib/billing/kashier-billing.ts does that).
 */

export type KashierConfig =
  | { ok: true; merchantId: string; apiKey: string; secretKey: string; live: boolean; apiHost: string; fepHost: string }
  | { ok: false; reason: string };

export function kashierConfig(env: Record<string, string | undefined>): KashierConfig {
  const merchantId = (env.KASHIER_MERCHANT_ID ?? "").trim();
  const apiKey = (env.KASHIER_API_KEY ?? "").trim();
  const secretKey = (env.KASHIER_SECRET ?? "").trim();
  const mode = (env.KASHIER_MODE ?? "").trim().toLowerCase();
  const missing = [!merchantId && "KASHIER_MERCHANT_ID", !apiKey && "KASHIER_API_KEY", !secretKey && "KASHIER_SECRET", !mode && "KASHIER_MODE"].filter(Boolean);
  if (missing.length) return { ok: false, reason: `Kashier isn't configured (missing ${missing.join(", ")}).` };
  if (mode !== "test" && mode !== "live") return { ok: false, reason: 'KASHIER_MODE must be "test" or "live".' };
  if (!/^MID-[0-9]+-[0-9]+$/i.test(merchantId)) return { ok: false, reason: "KASHIER_MERCHANT_ID doesn't look like a Kashier merchant id (MID-…)." };
  if (apiKey.length < 8 || secretKey.length < 8) return { ok: false, reason: "The Kashier keys look too short." };
  const live = mode === "live";
  return { ok: true, merchantId, apiKey, secretKey, live, apiHost: live ? "https://api.kashier.io" : "https://test-api.kashier.io", fepHost: live ? "https://fep.kashier.io" : "https://test-fep.kashier.io" };
}

// ── Amounts, ids, dates ─────────────────────────────────────────────────────

/** Kashier amounts are in major units ("20.00"). */
export const amountString = (cents: number) => (cents / 100).toFixed(2);

/** Major units from Kashier (number or string) to cents; null when it isn't an amount. */
export function toCents(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\d+(\.\d{1,3})?$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

const hex = (bytes = 12) => randomBytes(bytes).toString("hex");
export const newSubscriptionRef = (random = hex) => `ksub_${random()}`;
/** Hosted checkouts: "s" starts a plan, "f" settles an unpaid renewal with a new card. */
export const checkoutOrderId = (kind: "subscribe" | "recover", random = hex) => `era-${kind === "subscribe" ? "s" : "f"}-${random()}`;
/** One renewal attempt: the subscription, the period it pays for (its end date) and the attempt number. */
export function renewalOrderId(subscriptionRef: string, periodEnd: string, attempt: number) {
  return `era-r-${subscriptionRef.replace(/^ksub_/, "")}-${periodEnd.slice(0, 10).replace(/-/g, "")}-${attempt}`;
}
/** The renewal of one period, across its attempts (what failures are recorded against). */
export const renewalPaymentRef = (subscriptionRef: string, periodEnd: string) => renewalOrderId(subscriptionRef, periodEnd, 1).replace(/-1$/, "");

/** The same moment one calendar month later; the 31st becomes the month's last day. */
export function addMonth(iso: string): string {
  const d = new Date(iso);
  const y = d.getUTCFullYear(), m = d.getUTCMonth();
  const last = new Date(Date.UTC(y, m + 2, 0)).getUTCDate();
  const next = new Date(d);
  next.setUTCFullYear(y, m + 1, Math.min(d.getUTCDate(), last));
  return next.toISOString();
}

// ── Hashing and signatures ──────────────────────────────────────────────────

const hmac = (key: string, s: string) => createHmac("sha256", key).update(s).digest("hex");

/**
 * The order hash for Pay with token (the Kashier-Hash header): HMAC-SHA256, keyed with the Payment API
 * key, of `/?payment={mid}.{orderId}.{amount}.{currency}` plus `.{customerReference}` when a card token
 * or agreement is used. Kashier's test vector: `/?payment=mid-0-1.99.20.EGP`, key `11111`.
 */
export function kashierOrderHash(apiKey: string, o: { merchantId: string; orderId: string; amount: string; currency: string; customerReference?: string | null }) {
  return hmac(apiKey, `/?payment=${o.merchantId}.${o.orderId}.${o.amount}.${o.currency}${o.customerReference ? `.${o.customerReference}` : ""}`);
}

/** RFC 3986 encoding, as Kashier's samples use (query-string / PHP_QUERY_RFC3986). */
const encode = (v: string) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

/**
 * The fields a webhook signature MUST bind, server-side and fixed — never read from the request body.
 *
 * SECURITY: the old code took the key set to sign over from the payload's own `data.signatureKeys`
 * field, which is attacker-controlled on an unauthenticated HTTP endpoint. That let an attacker pick
 * arbitrary (even non-existent) key names so the signed string matched *any* string they already held
 * a valid signature for (for example their own hosted-checkout redirect, which Kashier signs with the
 * same Payment API key over a different, attacker-visible query string) while `merchantOrderId`,
 * `status`, `amount` and `currency` — the fields that decide whether credits are granted — were never
 * actually part of what was signed. Fixing this means the signed string is always built from this
 * constant list of real field names, and all of them must be present in the payload.
 */
export const KASHIER_WEBHOOK_SIGNATURE_KEYS = ["merchantOrderId", "status", "amount", "currency", "transactionId"] as const;

const SIGNATURE_KEY_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

/** The string a webhook is signed over: a fixed, server-chosen set of real fields, sorted, as key=value pairs with encoded values. */
export function kashierSignaturePayload(data: Record<string, unknown>, requiredKeys: readonly string[] = KASHIER_WEBHOOK_SIGNATURE_KEYS): string | null {
  if (requiredKeys.length === 0 || !requiredKeys.every((k) => SIGNATURE_KEY_NAME.test(k))) return null;
  // Every required field must actually be present in the payload — an attacker can't omit one of the
  // fields that decides the outcome and still pass verification.
  if (!requiredKeys.every((k) => Object.prototype.hasOwnProperty.call(data, k) && data[k] !== undefined)) return null;
  return [...requiredKeys]
    .sort()
    .map((k) => {
      const v = data[k];
      return `${k}=${encode(v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v))}`;
    })
    .join("&");
}

/**
 * Checks the x-kashier-signature header: HMAC-SHA256 of the fixed-field signature payload, keyed with
 * the Payment API key. `requiredKeys` is never taken from the request — see `kashierSignaturePayload`.
 */
export function verifyKashierSignature(data: Record<string, unknown>, header: string | null, apiKey: string, requiredKeys: readonly string[] = KASHIER_WEBHOOK_SIGNATURE_KEYS): boolean {
  const payload = kashierSignaturePayload(data, requiredKeys);
  if (!payload || !header || !/^[0-9a-f]{64}$/i.test(header.trim())) return false;
  const expected = Buffer.from(hmac(apiKey, payload));
  const given = Buffer.from(header.trim().toLowerCase());
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type KashierWebhook = { event: string; data: Record<string, unknown> };

export function parseKashierWebhook(raw: string): KashierWebhook | null {
  try {
    const b = JSON.parse(raw) as { event?: unknown; data?: unknown };
    return typeof b.event === "string" && b.data && typeof b.data === "object" && !Array.isArray(b.data) ? { event: b.event, data: b.data as Record<string, unknown> } : null;
  } catch {
    return null;
  }
}

// ── REST client ─────────────────────────────────────────────────────────────

type Obj = Record<string, unknown>;

export type KashierApi = {
  /** POST /v3/payment/sessions (Authorization: secret key, api-key: Payment API key). */
  createSession(body: Obj): Promise<Obj>;
  /** POST /v3/orders on the fep host (Kashier-Hash header). */
  payWithToken(body: Obj, hash: string): Promise<Obj>;
  /** GET /v3/payment/tokenization/tokens, newest first. */
  listTokens(page?: number): Promise<Obj[]>;
  /** DELETE /v3/payment/tokenization/tokens/:token. */
  deleteToken(token: string): Promise<void>;
  /**
   * Order-status lookup, for server-to-server reconfirmation of a webhook delivery (defense in depth
   * on top of signature verification). NOT independently verified against Kashier's live API from this
   * environment (no network access here) — see `KASHIER_REVERIFY_PATH` below before relying on this.
   */
  getOrderStatus(orderId: string): Promise<Obj | null>;
};

export function createKashierApi(cfg: Extract<KashierConfig, { ok: true }>, fetchImpl: typeof fetch = fetch): KashierApi {
  async function call(url: string, init: RequestInit): Promise<Obj> {
    let res: Response;
    try {
      res = await fetchImpl(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(20_000) });
    } catch (err) {
      throw new ProviderRequestError(`Kashier request failed: ${(err as Error).message}`, false);
    }
    const json = (await res.json().catch(() => ({}))) as Obj & { messages?: { en?: string }; message?: string; error?: { message?: string } };
    if (!res.ok) throw new ProviderRequestError(json.messages?.en ?? json.error?.message ?? json.message ?? `Kashier error ${res.status}`, res.status >= 400 && res.status < 500);
    return json;
  }
  const dashboard = { Authorization: cfg.secretKey, "Content-Type": "application/json", accept: "application/json" };
  return {
    createSession: (body) => call(`${cfg.apiHost}/v3/payment/sessions`, { method: "POST", headers: { ...dashboard, "api-key": cfg.apiKey }, body: JSON.stringify(body) }),
    payWithToken: (body, hash) => call(`${cfg.fepHost}/v3/orders/`, { method: "POST", headers: { "Content-Type": "application/json", accept: "application/json", "Kashier-Hash": hash }, body: JSON.stringify(body) }),
    async listTokens(page = 1) {
      const r = await call(`${cfg.apiHost}/v3/payment/tokenization/tokens?sortType=-1&page=${page}&limit=50`, { method: "GET", headers: dashboard });
      return Array.isArray(r.data) ? (r.data as Obj[]) : [];
    },
    async deleteToken(token) {
      await call(`${cfg.apiHost}/v3/payment/tokenization/tokens/${encodeURIComponent(token)}`, { method: "DELETE", headers: dashboard });
    },
    async getOrderStatus(orderId) {
      // Opt-in and best-effort: the exact Kashier "order status" path was not confirmed against
      // Kashier's live docs/API from this (offline) environment, so it is not called unless an
      // operator sets KASHIER_REVERIFY_PATH to the path Kashier's current docs specify (with
      // "{orderId}" as a placeholder, e.g. "/payment/status/{orderId}"). Until set, the webhook
      // signature check (now bound to the fixed field set above) remains the sole defence, which is
      // sufficient to close the forgery this guards against — this is defence in depth on top of it.
      const path = (process.env.KASHIER_REVERIFY_PATH ?? "").trim();
      if (!path) return null;
      try {
        return await call(`${cfg.apiHost}${path.replace("{orderId}", encodeURIComponent(orderId))}`, { method: "GET", headers: { ...dashboard, "api-key": cfg.apiKey } });
      } catch {
        return null;
      }
    },
  };
}
