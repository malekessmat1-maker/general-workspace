import { createHmac, timingSafeEqual } from "node:crypto";
import { encodeForm } from "../../stripe-params.ts";
import type { BillingEvent, PaymentCapabilities, PaymentProvider, PaymentReason, SubscriptionStatus, VerifiedWebhook } from "./types.ts";
import { ProviderRequestError } from "./types.ts";

/**
 * Stripe Billing adapter. Plans are sold with Stripe Checkout (mode
 * "subscription"); Stripe stores the card and charges it each month. Stripe's
 * signed webhooks are turned into Era's normalized billing events, so the
 * ledger rules in subscription-events.ts decide what is granted:
 *
 *   checkout.session.completed      the subscription (fetched, so it is complete) + its first invoice if paid
 *   customer.subscription.created   the subscription + its first invoice if paid
 *   customer.subscription.updated   the subscription (status, period end, cancellation); its latest invoice
 *                                   when the status changed (for example after a delayed first payment)
 *   customer.subscription.deleted   the subscription has ended
 *   invoice.paid                    a confirmed payment: first month, renewal or Era-requested upgrade
 *   invoice.payment_failed          a failed payment (Stripe retries; past_due blocks new jobs)
 *   invoice.upcoming                a renewal is coming up
 *   charge.refunded                 a refund of a plan payment
 *   charge.dispute.created/closed   a dispute opened / won / lost
 *
 * Credits are granted once per paid invoice (the invoice id is the payment
 * reference), whichever of these events arrives first. Payload shapes from API
 * versions before and after 2025-03-31 ("basil") are both understood.
 */

export const STRIPE_API_VERSION = "2025-03-31.basil";
export const STRIPE_SIGNATURE_HEADER = "stripe-signature";
export const STRIPE_TOLERANCE_SECONDS = 300;

export const STRIPE_CAPABILITIES: PaymentCapabilities = {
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

// ── Configuration ───────────────────────────────────────────────────────────

export type StripeConfig =
  | { ok: true; secretKey: string; webhookSecret: string; publishableKey: string; live: boolean }
  | { ok: false; reason: string };

/** Reads and checks the Stripe keys. Nothing is sold unless all three are present and in the same mode. */
export function stripeConfig(env: Record<string, string | undefined>): StripeConfig {
  const secretKey = (env.STRIPE_SECRET_KEY ?? "").trim();
  const webhookSecret = (env.STRIPE_WEBHOOK_SECRET ?? "").trim();
  const publishableKey = (env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "").trim();
  const missing = [!secretKey && "STRIPE_SECRET_KEY", !webhookSecret && "STRIPE_WEBHOOK_SECRET", !publishableKey && "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"].filter(Boolean);
  if (missing.length) return { ok: false, reason: `Stripe isn't configured (missing ${missing.join(", ")}).` };
  const sk = /^(sk|rk)_(live|test)_[A-Za-z0-9]{8,}$/.exec(secretKey);
  const pk = /^pk_(live|test)_[A-Za-z0-9]{8,}$/.exec(publishableKey);
  if (!sk) return { ok: false, reason: "STRIPE_SECRET_KEY doesn't look like a Stripe secret key." };
  if (!pk) return { ok: false, reason: "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY doesn't look like a Stripe publishable key." };
  if (!/^whsec_[A-Za-z0-9]{8,}$/.test(webhookSecret)) return { ok: false, reason: "STRIPE_WEBHOOK_SECRET doesn't look like a Stripe webhook signing secret." };
  if (sk[2] !== pk[1]) return { ok: false, reason: "The Stripe secret and publishable keys are from different modes (live and test)." };
  return { ok: true, secretKey, webhookSecret, publishableKey, live: sk[2] === "live" };
}

// ── Signatures ──────────────────────────────────────────────────────────────

/**
 * Verifies a Stripe-Signature header (https://docs.stripe.com/webhooks#verify-manually):
 * `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`, within 5 minutes.
 */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim());
  const t = Number(parts.find((p) => p.startsWith("t="))?.slice(2));
  const signatures = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!Number.isSafeInteger(t) || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - t) > STRIPE_TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));
  return signatures.some((s) => {
    const given = Buffer.from(s);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** Builds a valid Stripe-Signature header (for tests and local tooling). */
export function signStripePayload(rawBody: string, secret: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex")}`;
}

// ── REST client ─────────────────────────────────────────────────────────────

type Obj = Record<string, unknown>;

export type StripeApi = {
  get(path: string, query?: Record<string, string>): Promise<Obj>;
  post(path: string, form: Record<string, string | number | boolean>, idempotencyKey?: string): Promise<Obj>;
};

/** A minimal Stripe REST client. 4xx answers are definite refusals; anything else leaves the outcome unknown. */
export function createStripeApi(secretKey: string, fetchImpl: typeof fetch = fetch): StripeApi {
  async function call(method: "GET" | "POST", path: string, body?: string, idempotencyKey?: string): Promise<Obj> {
    let res: Response;
    try {
      res = await fetchImpl(`https://api.stripe.com/v1${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Stripe-Version": STRIPE_API_VERSION,
          ...(body !== undefined ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
          ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
        },
        body,
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      throw new ProviderRequestError(`Stripe request failed: ${(err as Error).message}`, false);
    }
    const json = (await res.json().catch(() => ({}))) as Obj & { error?: { message?: string } };
    if (!res.ok) throw new ProviderRequestError(json.error?.message ?? `Stripe error ${res.status}`, res.status >= 400 && res.status < 500);
    return json;
  }
  return {
    get: (path, query) => call("GET", query && Object.keys(query).length ? `${path}?${new URLSearchParams(query)}` : path),
    post: (path, form, key) => call("POST", path, encodeForm(form), key),
  };
}

// ── Normalization ───────────────────────────────────────────────────────────

export type StripeEvent = { id: string; type: string; created: number; livemode?: boolean; data: { object: Obj; previous_attributes?: Obj } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES: Record<string, SubscriptionStatus> = {
  incomplete: "incomplete", incomplete_expired: "expired", trialing: "trialing", active: "active",
  past_due: "past_due", unpaid: "unpaid", paused: "paused", canceled: "canceled",
};
const REASONS: Record<string, PaymentReason> = { subscription_create: "initial", subscription_cycle: "renewal", subscription_update: "plan_change" };

const iso = (unix: unknown) => (typeof unix === "number" && Number.isFinite(unix) ? new Date(unix * 1000).toISOString() : null);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
/** An id that may be expanded into an object. */
const ref = (v: unknown) => str(v) ?? str(obj(v).id);
const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : null);
const userIdOf = (v: unknown) => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : null);

function firstItem(sub: Obj): Obj {
  const data = obj(sub.items).data;
  return Array.isArray(data) ? obj(data[0]) : {};
}

/** A Stripe subscription as Era's subscription event. Null when it isn't a subscription Era can read. */
export function subscriptionEvent(id: string, occurredAt: string, sub: Obj, fallbackUserId: string | null = null): BillingEvent | null {
  const subRef = str(sub.id);
  const status = STATUSES[String(sub.status)];
  if (!subRef?.startsWith("sub_") || !status) return null;
  const item = firstItem(sub);
  const meta = obj(sub.metadata);
  // Basil moved the period to the subscription items.
  const periodEnd = int(sub.current_period_end) ?? int(item.current_period_end);
  const cancelAt = int(sub.cancel_at);
  return {
    id,
    occurredAt,
    kind: "subscription",
    subscription: {
      ref: subRef,
      customerRef: ref(sub.customer),
      userId: userIdOf(meta.era_user_id) ?? fallbackUserId,
      planHint: str(meta.era_plan),
      priceRef: ref(item.price),
      status,
      currentPeriodEnd: iso(periodEnd),
      // The Customer Portal may set cancel_at to the period end instead of cancel_at_period_end.
      cancelAtPeriodEnd: sub.cancel_at_period_end === true || (cancelAt !== null && periodEnd !== null && Math.abs(cancelAt - periodEnd) <= 60),
      endedAt: iso(sub.ended_at),
      paymentMethod: ref(sub.default_payment_method) ? "present" : "unknown",
    },
  };
}

function invoiceSubscription(inv: Obj): string | null {
  return ref(inv.subscription) ?? str(obj(obj(inv.parent).subscription_details).subscription);
}

function invoiceMetadata(inv: Obj): Obj {
  return obj(obj(inv.subscription_details).metadata ?? obj(obj(inv.parent).subscription_details).metadata);
}

/** A PAID subscription invoice as a confirmed payment. Other invoices (drafts, manual ones) give nothing. */
export function paymentEvent(id: string, occurredAt: string, inv: Obj): BillingEvent | null {
  const invoiceRef = str(inv.id);
  const subscriptionRef = invoiceSubscription(inv);
  const reason = REASONS[String(inv.billing_reason)];
  if (!invoiceRef?.startsWith("in_") || !subscriptionRef || !reason || inv.status !== "paid") return null;
  const discounts = Array.isArray(inv.total_discount_amounts) ? inv.total_discount_amounts.reduce((n: number, d) => n + (int(obj(d).amount) ?? 0), 0) : 0;
  const meta = invoiceMetadata(inv);
  return {
    id,
    occurredAt,
    kind: "payment_succeeded",
    payment: {
      ref: invoiceRef,
      subscriptionRef,
      userId: userIdOf(meta.era_user_id),
      planHint: str(meta.era_plan),
      reason,
      currency: String(inv.currency ?? "").toUpperCase(),
      subtotalCents: int(inv.subtotal) ?? -1,
      discountCents: discounts,
      totalCents: int(inv.total) ?? -1,
      testMode: inv.livemode !== true,
      paidAt: iso(obj(inv.status_transitions).paid_at) ?? occurredAt,
    },
  };
}

function failureEvent(id: string, occurredAt: string, inv: Obj): BillingEvent | null {
  const invoiceRef = str(inv.id);
  const subscriptionRef = invoiceSubscription(inv);
  const reason = REASONS[String(inv.billing_reason)];
  if (!invoiceRef || !subscriptionRef || !reason) return null;
  const next = int(inv.next_payment_attempt);
  return {
    id,
    occurredAt,
    kind: "payment_failed",
    failure: {
      paymentRef: invoiceRef,
      subscriptionRef,
      reason,
      attempt: Math.max(int(inv.attempt_count) ?? 1, 1),
      amountCents: int(inv.amount_due),
      currency: str(inv.currency)?.toUpperCase() ?? null,
      code: str(obj(inv.last_finalization_error).code),
      nextRetryAt: iso(next),
      final: next === null,
    },
  };
}

/** The subscription invoice a charge paid, or null for a charge that isn't a plan payment (one-time purchases). */
async function invoiceForCharge(api: StripeApi, charge: Obj): Promise<string | null> {
  const direct = ref(charge.invoice);
  if (direct) return direct;
  const pi = ref(charge.payment_intent);
  if (!pi) return null;
  // Basil removed charge.invoice: look the invoice up through its payments.
  const list = await api.get("/invoice_payments", { "payment[type]": "payment_intent", "payment[payment_intent]": pi, limit: "1" });
  const first = Array.isArray(list.data) ? obj(list.data[0]) : {};
  return ref(first.invoice);
}

/** The events whose payload is complete on its own (no lookups needed). */
function selfContained(e: StripeEvent, o: Obj, at: string): (BillingEvent | null)[] | null {
  switch (e.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
      return [subscriptionEvent(`${e.id}:subscription`, at, o)];
    case "customer.subscription.deleted":
      return [subscriptionEvent(e.id, at, o)];
    case "invoice.paid":
      return [paymentEvent(e.id, at, o)];
    case "invoice.payment_failed":
      return [failureEvent(e.id, at, o)];
    case "invoice.upcoming": {
      const subscriptionRef = invoiceSubscription(o);
      const renewsAt = iso(o.next_payment_attempt) ?? iso(o.period_end);
      if (!subscriptionRef || !renewsAt) return [];
      return [{ id: e.id, occurredAt: at, kind: "renewal_upcoming", renewal: { subscriptionRef, renewsAt, amountCents: int(o.amount_due), currency: str(o.currency)?.toUpperCase() ?? null } }];
    }
    default:
      return null;
  }
}

const clean = (xs: (BillingEvent | null)[]) => xs.filter((x): x is BillingEvent => x !== null);

/** Normalizes without contacting Stripe: events that need a lookup (checkout, refunds, disputes) give []. */
export function normalizeStripePayload(e: StripeEvent, now: () => number = Date.now): BillingEvent[] {
  const at = iso(e.created) ?? new Date(now()).toISOString();
  return clean(selfContained(e, obj(e.data?.object), at) ?? []);
}

/**
 * Turns one verified Stripe event into Era's events, fetching what the payload
 * leaves out (the full subscription after checkout, the first invoice, a
 * charge's invoice). Unrelated events give []. Throws when a lookup fails, so
 * the webhook asks Stripe to deliver again.
 */
export async function normalizeStripeEvent(e: StripeEvent, api: StripeApi, now: () => number = Date.now): Promise<BillingEvent[]> {
  const o = obj(e.data?.object);
  const at = iso(e.created) ?? new Date(now()).toISOString();
  const out: (BillingEvent | null)[] = selfContained(e, o, at) ?? [];
  const latestInvoice = async (sub: Obj) => {
    const invoice = ref(sub.latest_invoice);
    if (!invoice) return;
    const inv = typeof sub.latest_invoice === "object" ? obj(sub.latest_invoice) : await api.get(`/invoices/${encodeURIComponent(invoice)}`);
    out.push(paymentEvent(`${e.id}:payment`, at, inv));
  };

  switch (e.type) {
    case "checkout.session.completed": {
      const subId = ref(o.subscription);
      if (o.mode !== "subscription" || !subId) break;
      // The session doesn't carry the price or period, so take the subscription as it is now.
      const sub = await api.get(`/subscriptions/${encodeURIComponent(subId)}`);
      out.push(subscriptionEvent(`${e.id}:subscription`, new Date(now()).toISOString(), sub, userIdOf(o.client_reference_id)));
      const invoice = ref(o.invoice);
      if (invoice && o.payment_status === "paid") out.push(paymentEvent(`${e.id}:payment`, at, await api.get(`/invoices/${encodeURIComponent(invoice)}`)));
      break;
    }
    case "customer.subscription.created":
      await latestInvoice(o);
      break;
    case "customer.subscription.updated":
      // A status change (for example a delayed first payment going through): pick up the invoice that paid it.
      if ("status" in obj(e.data.previous_attributes) && ["active", "trialing"].includes(String(o.status))) await latestInvoice(o);
      break;
    case "charge.refunded": {
      const paymentRef = await invoiceForCharge(api, o);
      const refunded = int(o.amount_refunded) ?? 0;
      if (paymentRef && refunded > 0) out.push({ id: e.id, occurredAt: at, kind: "payment_refunded", refund: { paymentRef, refundedCents: refunded, full: o.refunded === true } });
      break;
    }
    case "charge.dispute.created":
    case "charge.dispute.closed": {
      const status = e.type === "charge.dispute.created" ? "opened" : o.status === "lost" ? "lost" : o.status === "won" || o.status === "warning_closed" ? "won" : null;
      if (!status) break;
      const chargeId = ref(o.charge);
      const charge = typeof o.charge === "object" ? obj(o.charge) : chargeId ? await api.get(`/charges/${encodeURIComponent(chargeId)}`) : {};
      const paymentRef = await invoiceForCharge(api, { ...charge, payment_intent: charge.payment_intent ?? o.payment_intent });
      if (paymentRef) out.push({ id: e.id, occurredAt: at, kind: "payment_disputed", dispute: { paymentRef, status, amountCents: int(o.amount) } });
      break;
    }
  }
  return clean(out);
}

/** Parses a verified body. Null when it isn't a Stripe event. */
export function parseStripeEvent(rawBody: string): StripeEvent | null {
  try {
    const e = JSON.parse(rawBody) as StripeEvent;
    return typeof e?.id === "string" && typeof e.type === "string" && typeof e.created === "number" && e.data && typeof e.data.object === "object" ? e : null;
  } catch {
    return null;
  }
}

// ── Provider ────────────────────────────────────────────────────────────────

export type StripeProvider = PaymentProvider & {
  /** Verifies the signature, then normalizes with the lookups Stripe events need. */
  receiveWebhook(rawBody: string, headers: { get(name: string): string | null }, nowSeconds?: number): Promise<VerifiedWebhook | null>;
  readonly live: boolean;
};

export function createStripePaymentProvider(opts: { secretKey: string; webhookSecret: string; live: boolean; api?: StripeApi; now?: () => number }): StripeProvider {
  const api = opts.api ?? createStripeApi(opts.secretKey);
  const now = opts.now ?? Date.now;
  const verified = (raw: string, headers: { get(name: string): string | null }, nowSeconds?: number) =>
    verifyStripeSignature(raw, headers.get(STRIPE_SIGNATURE_HEADER), opts.webhookSecret, nowSeconds ?? Math.floor(now() / 1000)) ? parseStripeEvent(raw) : null;

  return {
    name: "stripe",
    capabilities: STRIPE_CAPABILITIES,
    live: opts.live,

    /** Synchronous form for the generic contract: events that need a lookup are left out. Era uses receiveWebhook. */
    verifyWebhook(rawBody, headers, nowSeconds) {
      const e = verified(rawBody, headers, nowSeconds);
      return e ? { events: normalizeStripePayload(e, now) } : null;
    },

    async receiveWebhook(rawBody, headers, nowSeconds) {
      const e = verified(rawBody, headers, nowSeconds);
      return e ? { events: await normalizeStripeEvent(e, api, now) } : null;
    },

    async startSubscription(input) {
      const s = await api.post(
        "/checkout/sessions",
        {
          mode: "subscription",
          "line_items[0][price]": input.priceRef,
          "line_items[0][quantity]": 1,
          client_reference_id: input.userId,
          ...(input.customerRef ? { customer: input.customerRef } : input.email ? { customer_email: input.email } : {}),
          "metadata[era_user_id]": input.userId,
          "metadata[era_plan]": input.planId,
          "subscription_data[metadata][era_user_id]": input.userId,
          "subscription_data[metadata][era_plan]": input.planId,
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
        },
        input.idempotencyKey,
      );
      const url = str(s.url);
      if (!url) throw new ProviderRequestError("Stripe returned no checkout URL", false);
      return { url };
    },

    async changePlan(input) {
      const sub = await api.get(`/subscriptions/${encodeURIComponent(input.subscriptionRef)}`);
      const item = str(firstItem(sub).id);
      if (!item) throw new ProviderRequestError("The subscription has no item to change", true);
      // Charge the prorated difference now; if that payment fails, Stripe refuses the change.
      await api.post(
        `/subscriptions/${encodeURIComponent(input.subscriptionRef)}`,
        { "items[0][id]": item, "items[0][price]": input.priceRef, proration_behavior: "always_invoice", payment_behavior: "error_if_incomplete" },
        input.idempotencyKey,
      );
    },

    async cancelAtPeriodEnd(input) {
      await api.post(`/subscriptions/${encodeURIComponent(input.subscriptionRef)}`, { cancel_at_period_end: true }, input.idempotencyKey);
    },

    async manageUrl(input) {
      const s = await api.post("/billing_portal/sessions", { customer: input.customerRef, return_url: input.returnUrl });
      const url = str(s.url);
      if (!url) throw new ProviderRequestError("Stripe returned no portal URL", false);
      return url;
    },
  };
}
