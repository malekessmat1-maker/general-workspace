import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { BillingEvent, PaymentCapabilities, PaymentProvider, PaymentReason, SubscriptionStatus, VerifiedWebhook } from "./types.ts";

/**
 * A SIMULATED payment provider for tests and local development. It never moves
 * money, never talks to anything external, and is refused in production (see
 * registry.ts). Its webhook format is invented for the simulator and stands in
 * for whichever real provider is chosen later; only the normalized events it
 * produces are shared with the rest of Era.
 *
 * Signature: header `x-mockpay-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`,
 * rejected when older or newer than 5 minutes.
 */

export const MOCK_SIGNATURE_HEADER = "x-mockpay-signature";
export const MOCK_TOLERANCE_SECONDS = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MockEvent =
  | { type: "subscription.updated"; data: { id: string; customer: string; status: SubscriptionStatus; price: string | null; current_period_end: number | null; cancel_at_period_end: boolean; ended_at: number | null; default_payment_method: boolean | null; updated: number; metadata: { era_user_id?: string; era_plan_id?: string } } }
  | { type: "invoice.paid"; data: { id: string; subscription: string; billing_reason: "subscription_create" | "subscription_cycle" | "subscription_update"; currency: string; subtotal: number; discount: number; total: number; livemode: boolean; paid_at: number; metadata: { era_user_id?: string; era_plan_id?: string } } }
  | { type: "invoice.payment_failed"; data: { id: string; subscription: string; billing_reason: "subscription_create" | "subscription_cycle" | "subscription_update"; attempt_count: number; amount_due: number; currency: string; failure_code: string | null; next_payment_attempt: number | null } }
  | { type: "refund.created"; data: { invoice: string; amount: number; full: boolean } }
  | { type: "dispute.updated"; data: { invoice: string; status: "needs_response" | "won" | "lost"; amount: number } }
  | { type: "invoice.upcoming"; data: { subscription: string; next_payment_attempt: number; amount_due: number; currency: string } }
  | { type: "payment_method.updated"; data: { customer: string; subscription: string | null; status: "attached" | "detached" } };

export type MockDelivery = { body: string; headers: Headers };

export const MOCK_CAPABILITIES: PaymentCapabilities = {
  recurringStoredPaymentMethod: true,
  hostedPaymentEntry: true,
  signedWebhooks: true,
  paymentSucceededEvents: true,
  paymentFailedEvents: true,
  failedPaymentRetries: true,
  subscriptionEvents: true,
  refundEvents: true,
  disputeEvents: true,
  cancellation: true,
  paymentMethodUpdate: true,
  idempotencyKeys: true,
  testMode: true,
  immediateProratedUpgrade: true,
  upcomingRenewalEvents: true,
};

const iso = (unix: number | null | undefined) => (typeof unix === "number" && Number.isFinite(unix) ? new Date(unix * 1000).toISOString() : null);
const reasonOf = (r: string): PaymentReason => (r === "subscription_cycle" ? "renewal" : r === "subscription_update" ? "plan_change" : "initial");
const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** Normalizes one simulator event. Unknown or malformed events return null (and are ignored). */
export function normalizeMockEvent(id: string, created: number, e: MockEvent): BillingEvent | null {
  const base = { id, occurredAt: iso(created) ?? new Date(0).toISOString() };
  switch (e.type) {
    case "subscription.updated": {
      const d = e.data;
      const userId = typeof d.metadata?.era_user_id === "string" && UUID.test(d.metadata.era_user_id) ? d.metadata.era_user_id.toLowerCase() : null;
      return {
        ...base,
        occurredAt: iso(d.updated) ?? base.occurredAt,
        kind: "subscription",
        subscription: {
          ref: d.id,
          customerRef: d.customer ?? null,
          userId,
          planHint: d.metadata?.era_plan_id ?? null,
          priceRef: d.price,
          status: d.status,
          currentPeriodEnd: iso(d.current_period_end),
          cancelAtPeriodEnd: Boolean(d.cancel_at_period_end),
          endedAt: iso(d.ended_at),
          paymentMethod: d.default_payment_method === null || d.default_payment_method === undefined ? "unknown" : d.default_payment_method ? "present" : "missing",
        },
      };
    }
    case "invoice.paid": {
      const d = e.data;
      const userId = typeof d.metadata?.era_user_id === "string" && UUID.test(d.metadata.era_user_id) ? d.metadata.era_user_id.toLowerCase() : null;
      return {
        ...base,
        kind: "payment_succeeded",
        payment: {
          ref: d.id,
          subscriptionRef: d.subscription,
          userId,
          planHint: d.metadata?.era_plan_id ?? null,
          reason: reasonOf(d.billing_reason),
          currency: String(d.currency ?? "").toUpperCase(),
          subtotalCents: d.subtotal,
          discountCents: d.discount ?? 0,
          totalCents: d.total,
          testMode: !d.livemode,
          paidAt: iso(d.paid_at) ?? base.occurredAt,
        },
      };
    }
    case "invoice.payment_failed": {
      const d = e.data;
      return {
        ...base,
        kind: "payment_failed",
        failure: {
          paymentRef: d.id,
          subscriptionRef: d.subscription,
          reason: reasonOf(d.billing_reason),
          attempt: Math.max(1, Math.trunc(d.attempt_count || 1)),
          amountCents: d.amount_due ?? null,
          currency: d.currency ? String(d.currency).toUpperCase() : null,
          code: d.failure_code ?? null,
          nextRetryAt: iso(d.next_payment_attempt),
          final: d.next_payment_attempt === null,
        },
      };
    }
    case "refund.created":
      return { ...base, kind: "payment_refunded", refund: { paymentRef: e.data.invoice, refundedCents: e.data.amount, full: Boolean(e.data.full) } };
    case "dispute.updated":
      return {
        ...base,
        kind: "payment_disputed",
        dispute: { paymentRef: e.data.invoice, status: e.data.status === "needs_response" ? "opened" : e.data.status, amountCents: e.data.amount ?? null },
      };
    case "invoice.upcoming":
      return {
        ...base,
        kind: "renewal_upcoming",
        renewal: { subscriptionRef: e.data.subscription, renewsAt: iso(e.data.next_payment_attempt) ?? base.occurredAt, amountCents: e.data.amount_due ?? null, currency: e.data.currency ? e.data.currency.toUpperCase() : null },
      };
    case "payment_method.updated":
      return {
        ...base,
        kind: "payment_method_updated",
        method: { subscriptionRef: e.data.subscription ?? null, customerRef: e.data.customer ?? null, status: e.data.status === "attached" ? "present" : "missing" },
      };
    default:
      return null;
  }
}

export function createMockPaymentProvider(opts: { secret: string; now?: () => number }) {
  if (!opts.secret) throw new Error("The mock payment provider needs a webhook secret.");
  const nowSeconds = () => Math.floor((opts.now?.() ?? Date.now()) / 1000);
  const sign = (body: string, t: number) => `t=${t},v1=${createHmac("sha256", opts.secret).update(`${t}.${body}`).digest("hex")}`;
  const calls: { action: "startSubscription" | "changePlan" | "cancelAtPeriodEnd" | "manageUrl"; input: Record<string, unknown> }[] = [];
  const seenKeys = new Map<string, unknown>();

  /** Idempotent by key, like a real provider API. */
  const once = <T,>(key: string, run: () => T): T => {
    if (seenKeys.has(key)) return seenKeys.get(key) as T;
    const v = run();
    seenKeys.set(key, v);
    return v;
  };

  const provider: PaymentProvider & {
    calls: typeof calls;
    /** Builds a signed delivery the way the simulated provider would send it. */
    deliver(event: MockEvent, o?: { id?: string; t?: number; secret?: string }): MockDelivery;
    sign: typeof sign;
  } = {
    name: "mock",
    capabilities: MOCK_CAPABILITIES,
    calls,
    sign,

    verifyWebhook(rawBody, headers, now = nowSeconds()): VerifiedWebhook | null {
      const header = headers.get(MOCK_SIGNATURE_HEADER);
      if (!header) return null;
      const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]));
      const t = Number(parts.t);
      if (!Number.isInteger(t) || Math.abs(now - t) > MOCK_TOLERANCE_SECONDS || !/^[0-9a-f]{64}$/.test(parts.v1 ?? "")) return null;
      const expected = Buffer.from(sign(rawBody, t).split("v1=")[1], "hex");
      if (!safeEqual(Buffer.from(parts.v1, "hex"), expected)) return null;
      let parsed: { id?: unknown; created?: unknown; type?: unknown; data?: unknown };
      try {
        parsed = JSON.parse(rawBody);
      } catch {
        return null;
      }
      if (typeof parsed.id !== "string" || typeof parsed.created !== "number") return null;
      const event = normalizeMockEvent(parsed.id, parsed.created, { type: parsed.type, data: parsed.data } as MockEvent);
      return { events: event ? [event] : [] };
    },

    async startSubscription(input) {
      calls.push({ action: "startSubscription", input });
      return once(input.idempotencyKey, () => ({ url: `https://checkout.mockpay.invalid/session/${randomUUID()}` }));
    },
    async changePlan(input) {
      calls.push({ action: "changePlan", input });
      once(input.idempotencyKey, () => true);
    },
    async cancelAtPeriodEnd(input) {
      calls.push({ action: "cancelAtPeriodEnd", input });
      once(input.idempotencyKey, () => true);
    },
    async manageUrl(input) {
      calls.push({ action: "manageUrl", input });
      return `https://billing.mockpay.invalid/customer/${encodeURIComponent(input.customerRef)}`;
    },

    deliver(event, o = {}) {
      const t = o.t ?? nowSeconds();
      const body = JSON.stringify({ id: o.id ?? `evt_${randomUUID()}`, created: t, type: event.type, data: event.data });
      const signature = o.secret ? `t=${t},v1=${createHmac("sha256", o.secret).update(`${t}.${body}`).digest("hex")}` : sign(body, t);
      return { body, headers: new Headers({ [MOCK_SIGNATURE_HEADER]: signature }) };
    },
  };
  return provider;
}

export type MockPaymentProvider = ReturnType<typeof createMockPaymentProvider>;
