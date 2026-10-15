import { planById, planForVariant, type PlanTerms, type ResolvedPlan } from "./plans.ts";

/**
 * Lemon Squeezy subscription webhooks → billing decisions. Pure functions (no
 * network, no database) so every rule is unit-tested. Field names follow the
 * documented Subscription and Subscription-invoice objects:
 *   docs.lemonsqueezy.com/api/subscriptions/the-subscription-object
 *   docs.lemonsqueezy.com/api/subscription-invoices/the-subscription-invoice-object
 *
 * Grants come ONLY from a `subscription_payment_success` invoice that is paid,
 * in USD, without a discount, for exactly the configured plan price (initial and
 * renewal) or for an upgrade Era itself requested (billing_reason "updated").
 * Anything else becomes an incident for a person — never a guess.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SUBSCRIPTION_EVENTS = [
  "subscription_created",
  "subscription_updated",
  "subscription_cancelled",
  "subscription_resumed",
  "subscription_expired",
  "subscription_paused",
  "subscription_unpaused",
] as const;

export const INVOICE_EVENTS = ["subscription_payment_success", "subscription_payment_failed", "subscription_payment_recovered", "subscription_payment_refunded"] as const;

export type LsSubscription = {
  id: string;
  userId: string | null;
  planHint: string | null;
  variantId: string | null;
  status: string;
  renewsAt: string | null;
  endsAt: string | null;
  paymentProcessor: string | null;
  updatedAt: string;
  testMode: boolean;
};

export type LsInvoice = {
  id: string;
  subscriptionId: string;
  userId: string | null;
  planHint: string | null;
  billingReason: string;
  status: string;
  currency: string;
  subtotal: number;
  discountTotal: number;
  total: number;
  refundedAmount: number;
  testMode: boolean;
  createdAt: string;
};

export type BillingEvent =
  | { kind: "subscription"; event: string; sub: LsSubscription }
  | { kind: "invoice"; event: string; invoice: LsInvoice }
  | { kind: "plan_order_refund"; event: string; orderId: string; userId: string | null; planHint: string | null };

type Body = {
  meta?: { event_name?: unknown; test_mode?: unknown; custom_data?: Record<string, unknown> | null };
  data?: { type?: unknown; id?: unknown; attributes?: Record<string, unknown> };
};

const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : null);
const int = (v: unknown) => (typeof v === "number" && Number.isSafeInteger(v) ? v : NaN);
const date = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);

/** Reads a subscription, subscription-invoice or plan-order refund webhook; null for anything else. */
export function parseBillingEvent(body: unknown): BillingEvent | null {
  const b = (body ?? {}) as Body;
  const event = str(b.meta?.event_name);
  const id = str(b.data?.id);
  const a = b.data?.attributes;
  if (!event || !id || !a) return null;
  const custom = b.meta?.custom_data ?? {};
  const userId = typeof custom.user_id === "string" && UUID.test(custom.user_id) ? custom.user_id.toLowerCase() : null;
  const planHint = typeof custom.plan_id === "string" ? custom.plan_id : null;
  const testMode = Boolean(b.meta?.test_mode ?? a.test_mode);

  if (b.data?.type === "subscriptions" && (SUBSCRIPTION_EVENTS as readonly string[]).includes(event)) {
    const updatedAt = date(a.updated_at);
    if (!updatedAt) return null;
    return {
      kind: "subscription",
      event,
      sub: {
        id,
        userId,
        planHint,
        variantId: str(a.variant_id),
        status: str(a.status) ?? "unknown",
        renewsAt: date(a.renews_at),
        endsAt: date(a.ends_at),
        paymentProcessor: str(a.payment_processor),
        updatedAt,
        testMode,
      },
    };
  }
  if (b.data?.type === "subscription-invoices" && (INVOICE_EVENTS as readonly string[]).includes(event)) {
    const subscriptionId = str(a.subscription_id);
    const createdAt = date(a.created_at);
    if (!subscriptionId || !createdAt) return null;
    return {
      kind: "invoice",
      event,
      invoice: {
        id,
        subscriptionId,
        userId,
        planHint,
        billingReason: str(a.billing_reason) ?? "unknown",
        status: str(a.status) ?? "unknown",
        currency: (str(a.currency) ?? "").toUpperCase(),
        subtotal: int(a.subtotal),
        discountTotal: a.discount_total == null ? 0 : int(a.discount_total),
        total: int(a.total),
        refundedAmount: a.refunded_amount == null ? 0 : int(a.refunded_amount),
        testMode,
        createdAt,
      },
    };
  }
  // A refund on the order behind a plan purchase. Subscription payments are refunded
  // through subscription_payment_refunded; this one can't be matched to a payment here.
  if (b.data?.type === "orders" && event === "order_refunded" && planHint) {
    return { kind: "plan_order_refund", event, orderId: id, userId, planHint };
  }
  return null;
}

export type IncidentSpec = {
  kind: "payment_unmatched" | "payment_amount_mismatch" | "plan_change_unmatched" | "test_payment" | "subscription_owner_mismatch" | "event_unprocessable";
  severity: "warning" | "critical";
  userId: string | null;
  freeze: boolean;
  note: string;
  details: Record<string, unknown>;
  dedupeKey: string;
};

export type Decision =
  | { action: "upsert_subscription"; sub: LsSubscription; userId: string; planId: string | null }
  | {
      action: "apply_payment";
      kind: "initial" | "renewal" | "upgrade";
      userId: string;
      subscriptionRef: string;
      paymentRef: string;
      terms: PlanTerms;
      amountCents: number;
      testMode: boolean;
      paidAt: string;
    }
  | { action: "reverse_payment"; kind: "refund" | "partial_refund"; paymentRef: string; refundedCents: number }
  | { action: "retry"; reason: string }
  | { action: "incident"; incident: IncidentSpec }
  | { action: "ignore"; reason: string };

/** What Era already knows about the invoice's subscription (from earlier events). */
export type SubscriptionContext = {
  userId: string;
  variantId: string | null;
  planId: string | null;
  pendingChangePlanId: string | null;
} | null;

const incident = (i: IncidentSpec): Decision => ({ action: "incident", incident: i });

export function decideSubscription(e: Extract<BillingEvent, { kind: "subscription" }>, plans: readonly ResolvedPlan[]): Decision {
  const { sub } = e;
  if (!sub.userId) {
    return incident({
      kind: "payment_unmatched",
      severity: "critical",
      userId: null,
      freeze: false,
      note: "A subscription arrived without an Era account in its checkout data, so it can't be credited to anyone.",
      details: { subscription: sub.id, event: e.event, variant: sub.variantId },
      dedupeKey: `ls-sub-unattributed:${sub.id}`,
    });
  }
  return { action: "upsert_subscription", sub, userId: sub.userId, planId: planForVariant(plans, sub.variantId)?.id ?? null };
}

export function decideInvoice(
  e: Extract<BillingEvent, { kind: "invoice" }>,
  ctx: SubscriptionContext,
  plans: readonly ResolvedPlan[],
  opts: { acceptTestPayments: boolean },
): Decision {
  const inv = e.invoice;
  const facts = { invoice: inv.id, subscription: inv.subscriptionId, reason: inv.billingReason, status: inv.status, currency: inv.currency, subtotal: inv.subtotal, total: inv.total, discount: inv.discountTotal };

  if (e.event === "subscription_payment_failed" || e.event === "subscription_payment_recovered") {
    // Recorded only. A failed payment grants nothing; a recovered one arrives with its own payment_success.
    return { action: "ignore", reason: e.event };
  }

  if (e.event === "subscription_payment_refunded") {
    if (inv.status === "refunded") return { action: "reverse_payment", kind: "refund", paymentRef: inv.id, refundedCents: inv.refundedAmount || inv.total };
    if (inv.status === "partial_refund" && inv.refundedAmount > 0) return { action: "reverse_payment", kind: "partial_refund", paymentRef: inv.id, refundedCents: inv.refundedAmount };
    return incident({ kind: "event_unprocessable", severity: "critical", userId: ctx?.userId ?? null, freeze: false, note: "A refund notification had an unexpected status.", details: facts, dedupeKey: `ls-refund-odd:${inv.id}:${inv.status}` });
  }

  // subscription_payment_success
  if (!ctx) return { action: "retry", reason: "unknown_subscription" };
  if (inv.userId && inv.userId !== ctx.userId) {
    return incident({ kind: "subscription_owner_mismatch", severity: "critical", userId: ctx.userId, freeze: false, note: "A payment's account doesn't match its subscription's account.", details: { ...facts, invoiceUser: inv.userId }, dedupeKey: `ls-owner:${inv.id}` });
  }
  if (inv.status !== "paid") {
    return incident({ kind: "payment_unmatched", severity: "warning", userId: ctx.userId, freeze: false, note: "A payment notification wasn't for a paid invoice, so nothing was granted.", details: facts, dedupeKey: `ls-unpaid:${inv.id}:${inv.status}` });
  }
  if (inv.testMode && !opts.acceptTestPayments) {
    return incident({ kind: "test_payment", severity: "warning", userId: ctx.userId, freeze: false, note: "A test-mode payment was received; test payments don't grant credits here.", details: facts, dedupeKey: `ls-test:${inv.id}` });
  }
  const mismatch = (note: string) =>
    incident({ kind: "payment_amount_mismatch", severity: "critical", userId: ctx.userId, freeze: false, note, details: facts, dedupeKey: `ls-amount:${inv.id}` });
  if (inv.currency !== "USD" || !Number.isSafeInteger(inv.total) || !Number.isSafeInteger(inv.subtotal) || inv.discountTotal !== 0) {
    return mismatch("A payment wasn't in USD at full price (or had a discount), so nothing was granted.");
  }

  if (inv.billingReason === "initial" || inv.billingReason === "renewal") {
    const plan = planForVariant(plans, ctx.variantId);
    if (!plan) {
      return incident({ kind: "payment_unmatched", severity: "critical", userId: ctx.userId, freeze: false, note: "A paid invoice's subscription isn't on a configured plan, so nothing was granted.", details: { ...facts, variant: ctx.variantId }, dedupeKey: `ls-noplan:${inv.id}` });
    }
    if (inv.billingReason === "initial" && inv.planHint && inv.planHint !== plan.id) {
      return incident({ kind: "payment_unmatched", severity: "critical", userId: ctx.userId, freeze: false, note: "The plan bought at checkout doesn't match the subscription's plan.", details: { ...facts, checkoutPlan: inv.planHint, plan: plan.id }, dedupeKey: `ls-planhint:${inv.id}` });
    }
    // Exactly the configured price (before tax when tax is added on top, or the total when tax is included).
    if (inv.subtotal !== plan.priceCents && inv.total !== plan.priceCents) {
      return mismatch(`A payment didn't match the ${plan.name} price, so nothing was granted.`);
    }
    return {
      action: "apply_payment",
      kind: inv.billingReason,
      userId: ctx.userId,
      subscriptionRef: inv.subscriptionId,
      paymentRef: inv.id,
      terms: plan.terms!,
      amountCents: inv.total,
      testMode: inv.testMode,
      paidAt: inv.createdAt,
    };
  }

  if (inv.billingReason === "updated") {
    const plan = planById(plans, ctx.pendingChangePlanId);
    if (!plan?.ready) {
      return incident({ kind: "plan_change_unmatched", severity: "critical", userId: ctx.userId, freeze: false, note: "A plan-change payment arrived that Era didn't request (for example a change made in the customer portal), so nothing was granted.", details: { ...facts, pending: ctx.pendingChangePlanId }, dedupeKey: `ls-change:${inv.id}` });
    }
    if (inv.total <= 0) return { action: "ignore", reason: "plan change without a charge" };
    return {
      action: "apply_payment",
      kind: "upgrade",
      userId: ctx.userId,
      subscriptionRef: inv.subscriptionId,
      paymentRef: inv.id,
      terms: plan.terms!,
      amountCents: inv.total,
      testMode: inv.testMode,
      paidAt: inv.createdAt,
    };
  }

  return incident({ kind: "event_unprocessable", severity: "critical", userId: ctx.userId, freeze: false, note: "A payment had an unknown billing reason.", details: facts, dedupeKey: `ls-reason:${inv.id}` });
}

export function decidePlanOrderRefund(e: Extract<BillingEvent, { kind: "plan_order_refund" }>): Decision {
  return incident({
    kind: "payment_unmatched",
    severity: "critical",
    userId: e.userId,
    freeze: Boolean(e.userId),
    note: "An order for a subscription plan was refunded. Check that the matching subscription payment refund was received; until then new paid work is frozen.",
    details: { order: e.orderId, plan: e.planHint },
    dedupeKey: `ls-order-refund:${e.orderId}`,
  });
}
