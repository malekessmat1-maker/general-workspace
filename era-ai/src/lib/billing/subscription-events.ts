import { paymentFailedNotice, paymentMethodNeeded, planCancelled, planWelcome, renewalReminder, type EmailOptions, type Notice } from "./notices.ts";
import { welcomeSender } from "../email/welcome.ts";
import { SUBSCRIPTION_STATUSES, type BillingEvent } from "./payments/types.ts";
import { planById, planForPrice, type PlanTerms, type ResolvedPlan } from "./plans.ts";
import type { Rpc } from "./rpc.ts";
import { displayCredits } from "../claude/credits.ts";

/**
 * Turns verified, normalized payment events (from whichever provider is
 * selected; see payments/) into ledger changes and customer notices. The rules
 * are deterministic and no AI is involved:
 *  - Credits are granted ONLY for a payment the provider confirms as paid: the
 *    first payment, a renewal, or an upgrade Era itself requested. It must be in
 *    USD, without a discount, at exactly the configured plan price (upgrades:
 *    any positive prorated amount). Never because a renewal date arrives or a
 *    subscription's status or period changes.
 *  - Every event is stored before it is processed (billing.provider_events). A
 *    payment that succeeded at the provider is never lost when Era fails
 *    half-way: the provider's redelivery or the background sweep processes it
 *    again, and the database grants each payment at most once.
 *  - Failed payments, refunds, disputes, cancellations and payment-method
 *    changes are recorded; customers are emailed once per notice.
 *  - Anything unexpected becomes an incident for a person, never a guess.
 */

type Ev<K extends BillingEvent["kind"]> = Extract<BillingEvent, { kind: K }>;
type Json = Record<string, unknown>;

export type EventDeps = {
  rpc: Rpc;
  plans: readonly ResolvedPlan[];
  /** Test-mode payments grant nothing unless this is explicitly switched on (for an approved test). */
  acceptTestPayments: boolean;
  /** Era's own renewal reminders, this many days before each renewal; null = off. */
  renewalNoticeDays: number | null;
  /** Absolute URL of the customer's billing settings, used in emails. */
  billingUrl: string;
  /** Internal alert to the operator. */
  notify?: (subject: string, body: string) => Promise<void>;
  /** Sends one customer email; true when the email service accepted it. */
  email?: (to: string, subject: string, text: string, opts?: EmailOptions) => Promise<boolean>;
  /** Sender for the welcome email after a first payment (defaults: WELCOME_EMAIL_FROM, else contact@eraai.live). */
  welcomeFrom?: { from: string; replyTo: string };
  now?: () => number;
};

export type EventStatus = "processed" | "ignored" | "pending_retry" | "needs_review";
export type EventResult = { status: EventStatus; detail: string; stopping?: { operation_id: string; state: string }[] };

/** Retries stop after this many failed attempts, and the event goes to a person. */
export const MAX_EVENT_ATTEMPTS = 10;

const ACTOR = "system:payment-webhook";
/** Statuses in which a subscription still renews or can recover. */
const LIVE = ["trialing", "active", "past_due", "unpaid", "paused"];

/** What Era already knows about a subscription (from earlier events). */
export type SubscriptionContext = {
  userId: string;
  priceRef: string | null;
  customerRef: string | null;
  planId: string | null;
  status: string;
  cancelAtPeriodEnd: boolean;
  pendingChangePlanId: string | null;
} | null;

export type IncidentSpec = {
  kind: "payment_unmatched" | "payment_amount_mismatch" | "plan_change_unmatched" | "test_payment" | "subscription_owner_mismatch" | "event_unprocessable" | "duplicate_subscription";
  severity: "warning" | "critical";
  userId: string | null;
  freeze: boolean;
  note: string;
  details: Record<string, unknown>;
  /** Unique per incident; the provider's name is prefixed when it is reported. */
  dedupeKey: string;
};

export type Decision =
  | { action: "upsert_subscription"; userId: string; planId: string | null; subscription: Ev<"subscription">["subscription"]; at: string }
  | {
      action: "apply_payment";
      kind: "initial" | "renewal" | "upgrade";
      userId: string;
      subscriptionRef: string;
      paymentRef: string;
      terms: PlanTerms;
      /** For an upgrade: the plan it upgrades from (its credits are subtracted from the new plan's). */
      fromPlanId?: string | null;
      amountCents: number;
      testMode: boolean;
      paidAt: string;
    }
  | { action: "record_failure"; failure: Ev<"payment_failed">["failure"]; at: string }
  | { action: "reverse_payment"; kind: "refund" | "partial_refund" | "chargeback"; paymentRef: string; refundedCents: number | null }
  | { action: "dispute"; status: "opened" | "won"; paymentRef: string; amountCents: number | null }
  | { action: "set_payment_method"; subscriptionRef: string | null; customerRef: string | null; status: "present" | "missing"; at: string }
  | { action: "notice"; userId: string; notice: Notice }
  | { action: "retry"; reason: string }
  | { action: "incident"; incident: IncidentSpec }
  | { action: "ignore"; reason: string };

const incident = (i: IncidentSpec): Decision => ({ action: "incident", incident: i });

// ── Decisions (pure; every rule is unit-tested) ─────────────────────────────

export function decideSubscription(e: Ev<"subscription">, ctx: SubscriptionContext, plans: readonly ResolvedPlan[]): Decision {
  const s = e.subscription;
  if (ctx && s.userId && s.userId !== ctx.userId) {
    return incident({
      kind: "subscription_owner_mismatch",
      severity: "critical",
      userId: ctx.userId,
      freeze: false,
      note: "A subscription update named a different Era account than the one that bought it, so it wasn't applied.",
      details: { subscription: s.ref, eventUser: s.userId },
      dedupeKey: `sub-owner:${s.ref}`,
    });
  }
  // The owner comes from the metadata Era attached at checkout, or from Era's own record of the subscription.
  const userId = ctx?.userId ?? s.userId;
  if (!userId) {
    return incident({
      kind: "payment_unmatched",
      severity: "critical",
      userId: null,
      freeze: false,
      note: "A subscription arrived without an Era account in its checkout data, so it can't be credited to anyone.",
      details: { subscription: s.ref, price: s.priceRef, status: s.status },
      dedupeKey: `sub-unattributed:${s.ref}`,
    });
  }
  return { action: "upsert_subscription", userId, planId: planForPrice(plans, s.priceRef)?.id ?? null, subscription: s, at: e.occurredAt };
}

export function decidePayment(e: Ev<"payment_succeeded">, ctx: SubscriptionContext, plans: readonly ResolvedPlan[], opts: { acceptTestPayments: boolean }): Decision {
  const p = e.payment;
  const facts = { payment: p.ref, subscription: p.subscriptionRef, reason: p.reason, currency: p.currency, subtotal: p.subtotalCents, total: p.totalCents, discount: p.discountCents, test: p.testMode };
  // The subscription isn't known yet (its event may still be on the way): try again later.
  if (!ctx) return { action: "retry", reason: "unknown_subscription" };
  if (p.userId && p.userId !== ctx.userId) {
    return incident({ kind: "subscription_owner_mismatch", severity: "critical", userId: ctx.userId, freeze: false, note: "A payment's account doesn't match its subscription's account, so nothing was granted.", details: { ...facts, paymentUser: p.userId }, dedupeKey: `owner:${p.ref}` });
  }
  if (p.testMode && !opts.acceptTestPayments) {
    return incident({ kind: "test_payment", severity: "warning", userId: ctx.userId, freeze: false, note: "A test-mode payment was received; test payments don't grant credits here.", details: facts, dedupeKey: `test:${p.ref}` });
  }
  const mismatch = (note: string) => incident({ kind: "payment_amount_mismatch", severity: "critical", userId: ctx.userId, freeze: false, note, details: facts, dedupeKey: `amount:${p.ref}` });
  if (p.currency !== "USD" || !Number.isSafeInteger(p.totalCents) || !Number.isSafeInteger(p.subtotalCents) || p.totalCents < 0 || p.discountCents !== 0) {
    return mismatch("A payment wasn't in USD at full price (or had a discount), so nothing was granted.");
  }

  if (p.reason === "initial" || p.reason === "renewal") {
    const plan = planForPrice(plans, ctx.priceRef);
    if (!plan?.terms) {
      return incident({ kind: "payment_unmatched", severity: "critical", userId: ctx.userId, freeze: false, note: "A paid subscription isn't on a configured plan, so nothing was granted.", details: { ...facts, price: ctx.priceRef }, dedupeKey: `noplan:${p.ref}` });
    }
    if (p.reason === "initial" && p.planHint && p.planHint !== plan.id) {
      return incident({ kind: "payment_unmatched", severity: "critical", userId: ctx.userId, freeze: false, note: "The plan bought at checkout doesn't match the subscription's plan, so nothing was granted.", details: { ...facts, checkoutPlan: p.planHint, plan: plan.id }, dedupeKey: `planhint:${p.ref}` });
    }
    // Exactly the configured price: before tax when tax is added on top, or the total when it's included.
    if (p.subtotalCents !== plan.priceCents && p.totalCents !== plan.priceCents) {
      return mismatch(`A payment didn't match the ${plan.name} price, so nothing was granted.`);
    }
    return { action: "apply_payment", kind: p.reason, userId: ctx.userId, subscriptionRef: p.subscriptionRef, paymentRef: p.ref, terms: plan.terms, amountCents: p.totalCents, testMode: p.testMode, paidAt: p.paidAt };
  }

  if (p.reason === "plan_change") {
    const plan = planById(plans, ctx.pendingChangePlanId);
    if (!plan?.terms) {
      return incident({ kind: "plan_change_unmatched", severity: "critical", userId: ctx.userId, freeze: false, note: "A plan-change payment arrived that Era didn't request (for example a change made on the provider's own pages), so nothing was granted.", details: { ...facts, pending: ctx.pendingChangePlanId }, dedupeKey: `change:${p.ref}` });
    }
    if (p.totalCents <= 0) return { action: "ignore", reason: "plan change without a charge" };
    return { action: "apply_payment", kind: "upgrade", userId: ctx.userId, subscriptionRef: p.subscriptionRef, paymentRef: p.ref, terms: plan.terms, fromPlanId: ctx.planId, amountCents: p.totalCents, testMode: p.testMode, paidAt: p.paidAt };
  }

  return incident({ kind: "event_unprocessable", severity: "critical", userId: ctx.userId, freeze: false, note: "A payment had an unknown reason, so nothing was granted.", details: facts, dedupeKey: `reason:${p.ref}` });
}

/** A failed payment is recorded and never grants anything. */
export function decideFailure(e: Ev<"payment_failed">): Decision {
  const f = e.failure;
  if (!f.paymentRef || !f.subscriptionRef) return { action: "ignore", reason: "failure without a payment or subscription reference" };
  return { action: "record_failure", failure: f, at: e.occurredAt };
}

export function decideRefund(e: Ev<"payment_refunded">): Decision {
  const r = e.refund;
  const cents = Number.isSafeInteger(r.refundedCents) && r.refundedCents > 0 ? r.refundedCents : null;
  if (r.full) return { action: "reverse_payment", kind: "refund", paymentRef: r.paymentRef, refundedCents: cents };
  if (cents) return { action: "reverse_payment", kind: "partial_refund", paymentRef: r.paymentRef, refundedCents: cents };
  return incident({ kind: "event_unprocessable", severity: "critical", userId: null, freeze: false, note: "A refund notification had no refunded amount.", details: { payment: r.paymentRef, event: e.id }, dedupeKey: `refund-odd:${r.paymentRef}:${e.id}` });
}

/** Opened: freeze new paid work and ask a person. Lost: a chargeback reverses the payment. Won: noted for the person. */
export function decideDispute(e: Ev<"payment_disputed">): Decision {
  const d = e.dispute;
  if (d.status === "lost") return { action: "reverse_payment", kind: "chargeback", paymentRef: d.paymentRef, refundedCents: null };
  return { action: "dispute", status: d.status, paymentRef: d.paymentRef, amountCents: d.amountCents };
}

/**
 * The provider's own "renewal coming up" notice. It sends Era's reminder only
 * when reminders are on and the renewal falls inside the reminder window;
 * earlier ones are left to the daily reminder run (same dedupe key either way).
 */
export function decideRenewalUpcoming(
  e: Ev<"renewal_upcoming">,
  ctx: SubscriptionContext,
  plans: readonly ResolvedPlan[],
  o: { provider: string; renewalNoticeDays: number | null; billingUrl: string; now: number },
): Decision {
  if (!o.renewalNoticeDays) return { action: "ignore", reason: "renewal reminders are off" };
  if (!ctx) return { action: "ignore", reason: "unknown subscription" };
  if (!["active", "trialing"].includes(ctx.status) || ctx.cancelAtPeriodEnd) return { action: "ignore", reason: "subscription isn't renewing" };
  const at = Date.parse(e.renewal.renewsAt);
  if (!Number.isFinite(at) || at <= o.now) return { action: "ignore", reason: "renewal date has passed" };
  if (at - o.now > o.renewalNoticeDays * 86_400_000) return { action: "ignore", reason: "too early; the reminder run sends it nearer the date" };
  const plan = planById(plans, ctx.planId);
  const r = e.renewal;
  return {
    action: "notice",
    userId: ctx.userId,
    notice: renewalReminder({
      provider: o.provider,
      subscriptionRef: r.subscriptionRef,
      planName: plan?.name ?? null,
      renewsAt: r.renewsAt,
      charge: r.amountCents !== null && Number.isSafeInteger(r.amountCents) ? { source: "provider", cents: r.amountCents, currency: r.currency ?? "USD" } : plan?.priceCents ? { source: "plan", cents: plan.priceCents, interval: plan.interval } : null,
      billingUrl: o.billingUrl,
    }),
  };
}

export function decidePaymentMethod(e: Ev<"payment_method_updated">): Decision {
  const m = e.method;
  if (!m.subscriptionRef && !m.customerRef) return { action: "ignore", reason: "no subscription or customer reference" };
  return { action: "set_payment_method", subscriptionRef: m.subscriptionRef, customerRef: m.customerRef, status: m.status, at: e.occurredAt };
}

// ── Execution ───────────────────────────────────────────────────────────────

async function reportIncident(deps: EventDeps, provider: string, i: IncidentSpec) {
  await deps.rpc("server_billing_report_incident", {
    p_kind: i.kind,
    p_severity: i.severity,
    p_user_id: i.userId,
    p_freeze: i.freeze,
    p_details: { ...i.details, provider, note: i.note },
    p_dedupe_key: `${provider}:${i.dedupeKey}`,
  });
  await deps.notify?.(`Billing needs a look: ${i.kind.replace(/_/g, " ")}`, `${i.note}\n\n${JSON.stringify({ provider, ...i.details }, null, 2)}\n\nOpen /admin → Billing.`).catch(() => undefined);
}

/** Claims the notice (so it goes out once), emails it, and records whether it was sent. */
async function sendNotice(deps: EventDeps, userId: string, n: Notice): Promise<"sent" | "already_sent" | "not_sent"> {
  const c = await deps.rpc<{ claimed: boolean; id?: string; email?: string | null }>("server_billing_claim_notification", { p_user_id: userId, p_kind: n.kind, p_dedupe_key: n.key, p_details: n.details });
  if (!c.claimed) return "already_sent";
  let sent = false;
  try {
    sent = Boolean(c.email && deps.email && (await deps.email(c.email, n.subject, n.text, n.html || n.from || n.replyTo ? { html: n.html, from: n.from, replyTo: n.replyTo } : undefined)));
  } catch {
    sent = false;
  }
  await deps.rpc("server_billing_finish_notification", { p_notification_id: c.id, p_sent: sent });
  return sent ? "sent" : "not_sent";
}
const noticeDetail = (r: Awaited<ReturnType<typeof sendNotice>>) => (r === "sent" ? "customer emailed" : r === "already_sent" ? "customer already emailed" : "customer email not sent");

async function context(deps: EventDeps, provider: string, ref: string): Promise<SubscriptionContext> {
  const raw = await deps.rpc<Json | null>("server_billing_subscription_context", { p_provider: provider, p_subscription_ref: ref });
  if (!raw) return null;
  return {
    userId: String(raw.user_id),
    priceRef: (raw.price_ref as string | null) ?? null,
    customerRef: (raw.customer_ref as string | null) ?? null,
    planId: (raw.plan_id as string | null) ?? null,
    status: String(raw.status),
    cancelAtPeriodEnd: Boolean(raw.cancel_at_period_end),
    pendingChangePlanId: (raw.pending_change_plan_id as string | null) ?? null,
  };
}

const REFUSAL_INCIDENT: Record<string, IncidentSpec["kind"]> = {
  unexpected_initial: "event_unprocessable",
  out_of_order: "event_unprocessable",
  plan_change_unmatched: "plan_change_unmatched",
  plan_change_mismatch: "plan_change_unmatched",
  unpaid_upgrade: "plan_change_unmatched",
  owner_mismatch: "subscription_owner_mismatch",
};

async function execute(deps: EventDeps, provider: string, d: Decision): Promise<EventResult> {
  switch (d.action) {
    case "ignore":
      return { status: "ignored", detail: d.reason };
    case "retry":
      return { status: "pending_retry", detail: d.reason };
    case "incident":
      await reportIncident(deps, provider, d.incident);
      return { status: "needs_review", detail: d.incident.note };

    case "upsert_subscription": {
      const s = d.subscription;
      const r = await deps.rpc<Json>("server_billing_upsert_subscription", {
        p_provider: provider,
        p_subscription_ref: s.ref,
        p_user_id: d.userId,
        p_customer_ref: s.customerRef,
        p_price_ref: s.priceRef,
        p_plan_id: d.planId,
        p_status: s.status,
        p_current_period_end: s.currentPeriodEnd,
        p_cancel_at_period_end: s.cancelAtPeriodEnd,
        p_ended_at: s.endedAt,
        p_payment_method_status: s.paymentMethod,
        p_provider_updated_at: d.at,
      });
      if (!r.ok) {
        await reportIncident(deps, provider, { kind: "subscription_owner_mismatch", severity: "critical", userId: d.userId, freeze: false, note: "A subscription update named a different Era account than the one that bought it, so it wasn't applied.", details: { subscription: s.ref }, dedupeKey: `sub-owner:${s.ref}` });
        return { status: "needs_review", detail: String(r.code) };
      }
      // Never a grant: a new period or status changes nothing in the allowance. Only a confirmed payment does.
      if (!r.applied) return { status: "processed", detail: "older update ignored" };
      const notes = [r.created ? "subscription recorded" : "subscription updated"];
      if (r.created && Number(r.other_live) > 0 && LIVE.includes(s.status)) {
        await reportIncident(deps, provider, {
          kind: "duplicate_subscription",
          severity: "critical",
          userId: d.userId,
          freeze: false,
          note: "This account now has more than one live subscription. Check for a duplicate charge, then refund or cancel the extra one at the provider.",
          details: { subscription: s.ref, status: s.status },
          dedupeKey: `dup-sub:${s.ref}`,
        });
        notes.push("second live subscription reported");
      }
      const plan = planById(deps.plans, d.planId);
      if (r.paid_before && s.status === "canceled") {
        notes.push(noticeDetail(await sendNotice(deps, d.userId, planCancelled({ provider, subscriptionRef: s.ref, planName: plan?.name ?? null, endsAt: s.endedAt, ended: true, billingUrl: deps.billingUrl }))));
      } else if (r.paid_before && s.cancelAtPeriodEnd && LIVE.includes(s.status)) {
        notes.push(noticeDetail(await sendNotice(deps, d.userId, planCancelled({ provider, subscriptionRef: s.ref, planName: plan?.name ?? null, endsAt: s.currentPeriodEnd, ended: false, billingUrl: deps.billingUrl }))));
      }
      return { status: "processed", detail: notes.join("; ") };
    }

    case "apply_payment": {
      const r = await deps.rpc<Json>("server_billing_apply_payment", {
        p_provider: provider,
        p_payment_ref: d.paymentRef,
        p_subscription_ref: d.subscriptionRef,
        p_user_id: d.userId,
        p_kind: d.kind,
        p_plan: d.terms,
        p_amount_cents: d.amountCents,
        p_currency: "USD",
        p_test_mode: d.testMode,
        p_paid_at: d.paidAt,
        p_actor: ACTOR,
      });
      if (r.ok) {
        // The credits VIVI spends live in the Claude wallet. Granting them is idempotent per payment,
        // so it runs on every delivery (also after a crash between the two steps); a failure retries.
        let wallet: Json;
        try {
          wallet = await deps.rpc<Json>("server_claude_grant_plan", {
            p_user_id: d.userId, p_plan: d.terms.id, p_payment_ref: `${provider}:${d.paymentRef}`, p_actor: ACTOR,
            p_kind: d.kind, p_from_plan: d.kind === "upgrade" ? d.fromPlanId ?? null : null,
          });
        } catch (err) {
          return { status: "pending_retry", detail: `credits not granted yet: ${(err as Error).message.slice(0, 120)}` };
        }
        const detail = r.duplicate && wallet.duplicate ? "already applied" : `${d.kind} applied`;
        // Welcome the customer after their first plan payment. Deduped per subscription, and it never
        // holds up the payment: a failed send is recorded and nothing else depends on it.
        if (d.kind === "initial") {
          try {
            const sender = deps.welcomeFrom ?? welcomeSender();
            const appUrl = new URL("/", deps.billingUrl).toString();
            await sendNotice(deps, d.userId, planWelcome({ provider, subscriptionRef: d.subscriptionRef, planName: planById(deps.plans, d.terms.id)?.name ?? null, appUrl, ...sender }));
          } catch (err) {
            console.error("[billing] welcome email not sent:", (err as Error).message);
          }
        }
        if (!r.duplicate || !wallet.duplicate) {
          await deps.notify?.(`Plan payment (${d.kind}): ${d.terms.id}`, `User ${d.userId} paid ${d.paymentRef} at ${provider}. Granted ${displayCredits(Number(wallet.granted_tenths ?? 0)).toLocaleString("en-US")} credits${Number(wallet.expired_tenths ?? 0) ? `; ${displayCredits(Number(wallet.expired_tenths)).toLocaleString("en-US")} unused plan credits expired` : ""} (display credits, as the customer sees them).`).catch(() => undefined);
        }
        return { status: "processed", detail };
      }
      if (r.retry) return { status: "pending_retry", detail: String(r.code) };
      await reportIncident(deps, provider, {
        kind: REFUSAL_INCIDENT[String(r.code)] ?? "event_unprocessable",
        severity: "critical",
        userId: d.userId,
        freeze: false,
        note: `A paid payment was not applied (${String(r.code)}), so nothing was granted.`,
        details: { payment: d.paymentRef, subscription: d.subscriptionRef, kind: d.kind, plan: d.terms.id, code: r.code },
        dedupeKey: `apply:${d.paymentRef}:${String(r.code)}`,
      });
      return { status: "needs_review", detail: String(r.code) };
    }

    case "record_failure": {
      const f = d.failure;
      const r = await deps.rpc<Json>("server_billing_record_payment_failure", {
        p_provider: provider,
        p_payment_ref: f.paymentRef,
        p_subscription_ref: f.subscriptionRef,
        p_attempt: f.attempt,
        p_reason: f.reason,
        p_amount_cents: f.amountCents,
        p_currency: f.currency,
        p_failure_code: f.code,
        p_next_retry_at: f.nextRetryAt,
        p_final: f.final,
        p_occurred_at: d.at,
      });
      if (!r.ok) {
        // A failed FIRST payment for a subscription Era never saw needs nothing from Era.
        if (r.retry && f.reason !== "initial") return { status: "pending_retry", detail: String(r.code) };
        return { status: "ignored", detail: "failed first payment for an unknown subscription" };
      }
      if (r.duplicate) return { status: "processed", detail: "failure already recorded" };
      const notes = [`payment failure recorded (attempt ${f.attempt}${f.final ? ", no more retries" : ""}); nothing granted`];
      if (f.final) {
        await deps.notify?.(`Plan payment failed for good: ${f.paymentRef}`, `User ${String(r.user_id)}: the ${f.reason} payment ${f.paymentRef} at ${provider} failed and won't be retried (${f.code ?? "no code"}).`).catch(() => undefined);
      }
      if (f.reason !== "initial") {
        const ctx = await context(deps, provider, f.subscriptionRef);
        const notice = paymentFailedNotice({ provider, paymentRef: f.paymentRef, reason: f.reason, final: f.final, nextRetryAt: f.nextRetryAt, planName: planById(deps.plans, ctx?.planId)?.name ?? null, billingUrl: deps.billingUrl });
        notes.push(noticeDetail(await sendNotice(deps, String(r.user_id), notice)));
      }
      return { status: "processed", detail: notes.join("; ") };
    }

    case "reverse_payment": {
      const r = await deps.rpc<Json>("server_billing_reverse_payment", {
        p_provider: provider,
        p_payment_ref: d.paymentRef,
        p_kind: d.kind,
        p_refunded_cents: d.refundedCents,
        p_actor: ACTOR,
        p_reason: d.kind === "refund" ? "Refunded at the payment provider" : d.kind === "partial_refund" ? "Partially refunded at the payment provider" : "Dispute lost at the payment provider (chargeback)",
      });
      if (r.ok) {
        // A full refund or chargeback also takes back the VIVI credits the payment granted (once; a failure retries).
        // A partial refund only goes to review, like the ledger.
        let wallet: Json | null = null;
        if (d.kind !== "partial_refund") {
          try {
            wallet = await deps.rpc<Json>("server_claude_revoke_payment", {
              p_payment_ref: `${provider}:${d.paymentRef}`, p_actor: ACTOR,
              p_reason: d.kind === "refund" ? "Refunded at the payment provider" : "Dispute lost at the payment provider (chargeback)",
            });
          } catch (err) {
            return { status: "pending_retry", detail: `credits not revoked yet: ${(err as Error).message.slice(0, 120)}` };
          }
        }
        const fresh = !r.duplicate || (wallet !== null && wallet.granted !== false && !wallet.duplicate);
        if (fresh) await deps.notify?.(`Plan payment ${d.kind.replace("_", " ")}: ${d.paymentRef}`, JSON.stringify({ provider, ...r, credits: wallet }, null, 2)).catch(() => undefined);
        return { status: "processed", detail: fresh ? `${d.kind} applied` : "already reversed", stopping: (r.stopping as EventResult["stopping"]) ?? [] };
      }
      // The payment may not be recorded yet (its grant is still waiting): try again later.
      if (r.retry) return { status: "pending_retry", detail: String(r.code) };
      return { status: "needs_review", detail: String(r.code) };
    }

    case "dispute": {
      const r = await deps.rpc<Json>("server_billing_payment_dispute", { p_provider: provider, p_payment_ref: d.paymentRef, p_status: d.status, p_amount_cents: d.amountCents, p_actor: ACTOR });
      if (!r.ok) return r.retry ? { status: "pending_retry", detail: String(r.code) } : { status: "needs_review", detail: String(r.code) };
      await deps.notify?.(`Payment dispute ${d.status}: ${d.paymentRef}`, d.status === "opened" ? `User ${String(r.user_id)} disputed payment ${d.paymentRef} at ${provider}. New paid work is frozen. Open /admin → Billing.` : `The dispute on ${d.paymentRef} at ${provider} was won. Review and unfreeze in /admin → Billing.`).catch(() => undefined);
      return { status: "processed", detail: d.status === "opened" ? "dispute opened; account frozen for review" : "dispute won; noted for review" };
    }

    case "set_payment_method": {
      const r = await deps.rpc<{ ok: boolean; known: boolean; updated: number; subscriptions: { user_id: string; ref: string; plan_id: string | null; status: string; cancel_at_period_end: boolean }[] }>(
        "server_billing_set_payment_method",
        { p_provider: provider, p_subscription_ref: d.subscriptionRef, p_customer_ref: d.customerRef, p_status: d.status, p_at: d.at },
      );
      if (!r.known) return { status: "ignored", detail: "no matching subscription" };
      const notes = [r.updated > 0 ? `payment method ${d.status}` : "older payment-method update ignored"];
      if (d.status === "missing") {
        for (const s of r.subscriptions) {
          if (!["trialing", "active", "past_due"].includes(s.status) || s.cancel_at_period_end) continue;
          const notice = paymentMethodNeeded({ provider, subscriptionRef: s.ref, planName: planById(deps.plans, s.plan_id)?.name ?? null, at: d.at, billingUrl: deps.billingUrl });
          notes.push(noticeDetail(await sendNotice(deps, s.user_id, notice)));
        }
      }
      return { status: "processed", detail: notes.join("; ") };
    }

    case "notice":
      return { status: "processed", detail: noticeDetail(await sendNotice(deps, d.userId, d.notice)) };
  }
}

/** Decides and applies one normalized event. */
export async function processEvent(deps: EventDeps, provider: string, e: BillingEvent): Promise<EventResult> {
  switch (e.kind) {
    case "subscription":
      return execute(deps, provider, decideSubscription(e, await context(deps, provider, e.subscription.ref), deps.plans));
    case "payment_succeeded":
      return execute(deps, provider, decidePayment(e, await context(deps, provider, e.payment.subscriptionRef), deps.plans, deps));
    case "payment_failed":
      return execute(deps, provider, decideFailure(e));
    case "payment_refunded":
      return execute(deps, provider, decideRefund(e));
    case "payment_disputed":
      return execute(deps, provider, decideDispute(e));
    case "renewal_upcoming":
      return execute(
        deps,
        provider,
        decideRenewalUpcoming(e, await context(deps, provider, e.renewal.subscriptionRef), deps.plans, { provider, renewalNoticeDays: deps.renewalNoticeDays, billingUrl: deps.billingUrl, now: deps.now?.() ?? Date.now() }),
      );
    case "payment_method_updated":
      return execute(deps, provider, decidePaymentMethod(e));
  }
}

const PAYLOAD_KEY: Record<BillingEvent["kind"], string> = {
  subscription: "subscription",
  payment_succeeded: "payment",
  payment_failed: "failure",
  payment_refunded: "refund",
  payment_disputed: "dispute",
  renewal_upcoming: "renewal",
  payment_method_updated: "method",
};

/** Structural check for an event read back from storage (or handed over by an adapter). */
export function isBillingEvent(v: unknown): v is BillingEvent {
  const e = v as Partial<Record<string, unknown>> | null;
  if (!e || typeof e !== "object" || typeof e.id !== "string" || e.id.length < 1 || e.id.length > 200) return false;
  if (typeof e.occurredAt !== "string" || Number.isNaN(Date.parse(e.occurredAt))) return false;
  const key = PAYLOAD_KEY[e.kind as BillingEvent["kind"]];
  if (!key || !e[key] || typeof e[key] !== "object") return false;
  if (e.kind === "subscription") {
    const s = e.subscription as { ref?: unknown; status?: unknown };
    return typeof s.ref === "string" && s.ref.length > 0 && SUBSCRIPTION_STATUSES.includes(s.status as never);
  }
  return true;
}

type Recorded = { id: string; duplicate: boolean; status: string; attempts: number };

/**
 * Verified events from one webhook delivery: each is stored first (once per
 * provider event id), then processed. Duplicates of finished events are skipped.
 */
export async function receiveEvents(deps: EventDeps, provider: string, events: readonly BillingEvent[]): Promise<EventResult[]> {
  const out: EventResult[] = [];
  for (const e of events) {
    if (!isBillingEvent(e)) {
      out.push({ status: "ignored", detail: "malformed event" });
      continue;
    }
    const rec = await deps.rpc<Recorded>("server_billing_record_event", { p_provider: provider, p_event_name: e.kind, p_dedupe_key: e.id, p_payload: e });
    if (rec.duplicate && ["processed", "ignored", "needs_review"].includes(rec.status)) {
      out.push({ status: rec.status as EventStatus, detail: "duplicate delivery" });
      continue;
    }
    out.push(await processAndMark(deps, provider, rec.id, e, rec.attempts ?? 0));
  }
  return out;
}

async function processAndMark(deps: EventDeps, provider: string, eventId: string, e: BillingEvent, attempts: number): Promise<EventResult> {
  let result: EventResult;
  try {
    result = await processEvent(deps, provider, e);
  } catch (err) {
    result = { status: "pending_retry", detail: `error: ${(err as Error).message}`.slice(0, 900) };
  }
  if (result.status === "pending_retry" && attempts + 1 >= MAX_EVENT_ATTEMPTS) {
    await reportIncident(deps, provider, {
      kind: "event_unprocessable",
      severity: "critical",
      userId: null,
      freeze: false,
      note: `A payment notification still couldn't be processed after ${MAX_EVENT_ATTEMPTS} attempts (${result.detail}).`,
      details: { event: eventId, kind: e.kind, providerEvent: e.id },
      dedupeKey: `stuck:${eventId}`,
    }).catch(() => undefined);
    result = { ...result, status: "needs_review" };
  }
  await deps.rpc("server_billing_mark_event", { p_event_id: eventId, p_status: result.status, p_error: result.detail });
  return result;
}

/**
 * Background sweep: re-processes stored events whose processing failed or never
 * finished. Each event is processed under the provider it came from, so this
 * works with no provider selected and after a provider change.
 */
export async function retryPendingEvents(deps: EventDeps, limit = 25): Promise<{ retried: number; processed: number }> {
  const rows = await deps.rpc<{ id: string; provider: string; payload: unknown; attempts: number }[]>("server_billing_pending_events", { p_older_than_seconds: 60, p_limit: limit });
  let processed = 0;
  for (const row of rows) {
    if (!isBillingEvent(row.payload)) {
      await deps.rpc("server_billing_mark_event", { p_event_id: row.id, p_status: "ignored", p_error: "not a normalized billing event" });
      continue;
    }
    const r = await processAndMark(deps, row.provider, row.id, row.payload, row.attempts);
    if (r.status === "processed") processed++;
  }
  return { retried: rows.length, processed };
}

/** Era's own renewal reminders (daily sweep), for renewals inside the reminder window. */
export async function sendRenewalReminders(deps: EventDeps, limit = 100): Promise<{ due: number; sent: number }> {
  if (!deps.renewalNoticeDays) return { due: 0, sent: 0 };
  const rows = await deps.rpc<{ user_id: string; provider: string; ref: string; plan_id: string | null; current_period_end: string }[]>("server_billing_renewals_due", {
    p_within_hours: deps.renewalNoticeDays * 24,
    p_limit: limit,
  });
  let sent = 0;
  for (const row of rows) {
    const plan = planById(deps.plans, row.plan_id);
    const notice = renewalReminder({
      provider: row.provider,
      subscriptionRef: row.ref,
      planName: plan?.name ?? null,
      renewsAt: row.current_period_end,
      charge: plan?.priceCents ? { source: "plan", cents: plan.priceCents, interval: plan.interval } : null,
      billingUrl: deps.billingUrl,
    });
    if ((await sendNotice(deps, row.user_id, notice)) === "sent") sent++;
  }
  return { due: rows.length, sent };
}

/** Parses BILLING_RENEWAL_NOTICE_DAYS: a whole number of days from 1 to 30, otherwise off. */
export function parseNoticeDays(v: string | undefined): number | null {
  const n = Number((v ?? "").trim());
  return v && Number.isInteger(n) && n >= 1 && n <= 30 ? n : null;
}
