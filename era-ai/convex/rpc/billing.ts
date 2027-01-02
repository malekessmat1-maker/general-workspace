import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { waivedOperation } from "../lib/entitlement";
import {
  account, ACTIVE_STATES, audit, balanceJson, blockSubmissions, checkJobBalance, closeReservation, controls, controlsRow, dailyCommitted, freeze, grantLot,
  isActiveState, lockAccount, log, lotsOf, operationJson, patchLot, raiseIncident, releaseOperation, reservationsOf, reserve, rollover, spendAdd, spendReturn,
  stopOperation, syncProject, totals, trueUp, UNITS, usageTotal, writeSubscription, type Unit,
} from "../lib/billing";
import { A, addDays, addHours, addMinutes, assertActor, byRef, fail, left, N, normTime, nowIso, oA, oB, oN, oS, rowJson, S, userByRef, utcDay } from "../lib/util";

/**
 * The billing ledger's RPCs (server_billing_*, 20261015120000 + 20261020120000). Each SQL function took the customer's
 * account lock and ran in one transaction; here each is one Convex mutation (serializable), which gives the same
 * guarantees: concurrent calls that touch the same account, lots or controls conflict and are retried in order.
 */

const PROVIDER = /^[a-z0-9_-]{2,40}$/;
const clampLimit = (x: number | null | undefined, max: number) => Math.min(Math.max(x ?? 1, 1), max);
const opByRef = (ctx: QueryCtx, ref: string | null | undefined) => byRef(ctx, "billing_operations", ref);

async function subscriptionByRef(ctx: QueryCtx, provider: string, ref: string | null | undefined) {
  if (ref == null) return null;
  return ctx.db.query("billing_subscriptions").withIndex("by_provider_ref", (q) => q.eq("provider", provider).eq("provider_subscription_id", ref)).unique();
}
async function paymentByRef(ctx: QueryCtx, provider: string, ref: string) {
  return ctx.db.query("billing_payments").withIndex("by_provider_ref", (q) => q.eq("provider", provider).eq("provider_payment_id", ref)).unique();
}
async function latestPeriod(ctx: QueryCtx, subId: Id<"billing_subscriptions">) {
  return ctx.db.query("billing_periods").withIndex("by_subscription_seq", (q) => q.eq("subscription_id", subId)).order("desc").first();
}
async function resolveIncidents(ctx: MutationCtx, opId: Id<"billing_operations">, kinds: Doc<"billing_incidents">["kind"][], actor: string, reason: string) {
  for (const kind of kinds) {
    for (const i of await ctx.db.query("billing_incidents").withIndex("by_operation_kind_status", (q) => q.eq("operation_id", opId).eq("kind", kind).eq("status", "open")).take(1000)) {
      await ctx.db.patch("billing_incidents", i._id, { status: "resolved", resolved_by: actor, resolved_reason: left(reason, 500), resolved_at: nowIso() });
    }
  }
}

// ── payment events ─────────────────────────────────────────────────────────

export const server_billing_record_event = internalMutation({
  args: { p_provider: S, p_event_name: S, p_dedupe_key: S, p_payload: A },
  handler: async (ctx, a) => {
    const found = await ctx.db.query("billing_provider_events").withIndex("by_provider_dedupe", (q) => q.eq("provider", a.p_provider).eq("dedupe_key", a.p_dedupe_key)).unique();
    if (found) return { id: found._id, duplicate: true, status: found.status, attempts: found.attempts };
    if (!PROVIDER.test(a.p_provider) || a.p_event_name.length < 1 || a.p_event_name.length > 80 || a.p_dedupe_key.length < 1 || a.p_dedupe_key.length > 300) fail("invalid event", "23514");
    const id = await ctx.db.insert("billing_provider_events", {
      provider: a.p_provider, event_name: a.p_event_name, dedupe_key: a.p_dedupe_key, payload: a.p_payload, status: "received", attempts: 0, last_error: null,
      received_at: nowIso(), processed_at: null, legacy_id: null,
    });
    return { id, duplicate: false, status: "received", attempts: 0 };
  },
});

export const server_billing_mark_event = internalMutation({
  args: { p_event_id: S, p_status: S, p_error: oS },
  handler: async (ctx, a) => {
    const e = await byRef(ctx, "billing_provider_events", a.p_event_id);
    if (!e) return null;
    if (!["received", "processed", "ignored", "pending_retry", "needs_review"].includes(a.p_status)) fail("invalid status", "23514");
    await ctx.db.patch("billing_provider_events", e._id, {
      status: a.p_status as Doc<"billing_provider_events">["status"], attempts: e.attempts + 1, last_error: left(a.p_error, 1000),
      processed_at: a.p_status === "processed" || a.p_status === "ignored" ? nowIso() : e.processed_at,
    });
    return null;
  },
});

/** Events whose processing failed or never finished, oldest first (for the sweep). */
export const server_billing_pending_events = internalMutation({
  args: { p_older_than_seconds: oN, p_limit: oN },
  handler: async (ctx, a) => {
    const before = new Date(Date.now() - Math.max(a.p_older_than_seconds ?? 0, 0) * 1000).toISOString();
    const limit = clampLimit(a.p_limit, 100);
    const out: Doc<"billing_provider_events">[] = [];
    for (const status of ["received", "pending_retry"] as const) {
      out.push(...(await ctx.db.query("billing_provider_events").withIndex("by_status_received", (q) => q.eq("status", status).lt("received_at", before)).take(1000)).filter((e) => e.attempts < 20));
    }
    return out.sort((x, y) => (x.received_at < y.received_at ? -1 : 1)).slice(0, limit).map(rowJson);
  },
});

// ── subscriptions and payments ─────────────────────────────────────────────

export const server_billing_upsert_subscription = internalMutation({
  args: {
    p_provider: S, p_subscription_ref: S, p_user_id: S, p_customer_ref: oS, p_price_ref: oS, p_plan_id: oS, p_status: S, p_current_period_end: oS,
    p_cancel_at_period_end: oB, p_ended_at: oS, p_payment_method_status: oS, p_provider_updated_at: S,
  },
  handler: async (ctx, a) => {
    const acct = await lockAccount(ctx, a.p_user_id);
    const userId = acct.user_id;
    const sub = await subscriptionByRef(ctx, a.p_provider, a.p_subscription_ref);
    const status = a.p_status as Doc<"billing_subscriptions">["status"];
    const updatedAt = normTime(a.p_provider_updated_at)!;
    const now = nowIso();
    if (!sub) {
      const created = await writeSubscription(ctx, null, {
        provider: a.p_provider, provider_subscription_id: a.p_subscription_ref, user_id: userId, customer_ref: a.p_customer_ref ?? null, price_ref: a.p_price_ref ?? null,
        plan_id: a.p_plan_id ?? null, status, current_period_end: normTime(a.p_current_period_end), cancel_at_period_end: a.p_cancel_at_period_end ?? false,
        ended_at: normTime(a.p_ended_at), payment_method_status: (a.p_payment_method_status ?? "unknown") as Doc<"billing_subscriptions">["payment_method_status"],
        payment_method_updated_at: null, last_payment_failed_at: null, provider_updated_at: updatedAt, created_at: now, updated_at: now, legacy_id: null,
      });
      // A second live subscription may mean the customer was charged twice: the caller raises an incident.
      const others = await ctx.db.query("billing_subscriptions").withIndex("by_user_updated", (q) => q.eq("user_id", userId)).take(1000);
      return { ok: true, applied: true, created: true, subscription_id: created._id, paid_before: false,
        other_live: others.filter((o) => o._id !== created._id && ["trialing", "active", "past_due", "unpaid", "paused"].includes(o.status)).length };
    }
    if (sub.user_id !== userId) return { ok: false, code: "owner_mismatch", subscription_id: sub._id };
    // An older notification arriving late never overwrites a newer state.
    if (updatedAt < sub.provider_updated_at) return { ok: true, applied: false, reason: "stale", subscription_id: sub._id };
    // A new period or status never grants anything: only a confirmed payment does.
    await writeSubscription(ctx, sub, {
      customer_ref: a.p_customer_ref ?? sub.customer_ref, price_ref: a.p_price_ref ?? null, plan_id: a.p_plan_id ?? null, status,
      current_period_end: normTime(a.p_current_period_end), cancel_at_period_end: a.p_cancel_at_period_end ?? false, ended_at: normTime(a.p_ended_at),
      payment_method_status: a.p_payment_method_status == null || a.p_payment_method_status === "unknown" ? sub.payment_method_status : (a.p_payment_method_status as "present" | "missing"),
      provider_updated_at: updatedAt, updated_at: now,
    });
    const paid = await ctx.db.query("billing_payments").withIndex("by_subscription_paid", (q) => q.eq("subscription_id", sub._id)).first();
    return { ok: true, applied: true, created: false, subscription_id: sub._id, paid_before: paid !== null };
  },
});

/** A failed payment attempt: recorded once per attempt, never grants anything. */
export const server_billing_record_payment_failure = internalMutation({
  args: {
    p_provider: S, p_payment_ref: S, p_subscription_ref: oS, p_attempt: oN, p_reason: S, p_amount_cents: oN, p_currency: oS, p_failure_code: oS,
    p_next_retry_at: oS, p_final: oB, p_occurred_at: S,
  },
  handler: async (ctx, a) => {
    const sub = await subscriptionByRef(ctx, a.p_provider, a.p_subscription_ref);
    if (!sub) return { ok: false, code: "unknown_subscription", retry: true };
    await lockAccount(ctx, sub.user_id);
    const attempt = Math.max(a.p_attempt ?? 1, 1);
    const dup = await ctx.db.query("billing_payment_failures").withIndex("by_provider_payment_attempt", (q) => q.eq("provider", a.p_provider).eq("provider_payment_id", a.p_payment_ref).eq("attempt", attempt)).unique();
    if (dup) return { ok: true, duplicate: true, user_id: sub.user_id };
    const occurred = normTime(a.p_occurred_at)!;
    await ctx.db.insert("billing_payment_failures", {
      provider: a.p_provider, provider_payment_id: a.p_payment_ref, attempt, subscription_id: sub._id, user_id: sub.user_id,
      reason: a.p_reason as Doc<"billing_payment_failures">["reason"], amount_cents: a.p_amount_cents ?? null, currency: a.p_currency ? a.p_currency.toUpperCase() : null,
      failure_code: left(a.p_failure_code, 80), next_retry_at: normTime(a.p_next_retry_at), final: a.p_final ?? false, occurred_at: occurred, created_at: nowIso(), legacy_id: null,
    });
    const last = sub.last_payment_failed_at === null || occurred > sub.last_payment_failed_at ? occurred : sub.last_payment_failed_at;
    await writeSubscription(ctx, sub, { last_payment_failed_at: last, updated_at: nowIso() });
    return { ok: true, duplicate: false, user_id: sub.user_id };
  },
});

/** The customer updated (or lost) the payment method stored at the provider. */
export const server_billing_set_payment_method = internalMutation({
  args: { p_provider: S, p_subscription_ref: oS, p_customer_ref: oS, p_status: S, p_at: oS },
  handler: async (ctx, a) => {
    if (a.p_status !== "present" && a.p_status !== "missing") fail("invalid status", "22023");
    if (a.p_at == null) fail("a time is required", "22023");
    const at = normTime(a.p_at)!;
    let subs: Doc<"billing_subscriptions">[] = [];
    if (a.p_subscription_ref != null) {
      const s = await subscriptionByRef(ctx, a.p_provider, a.p_subscription_ref);
      subs = s ? [s] : [];
    } else if (a.p_customer_ref != null) {
      subs = await ctx.db.query("billing_subscriptions").withIndex("by_provider_customer", (q) => q.eq("provider", a.p_provider).eq("customer_ref", a.p_customer_ref!)).take(1000);
    }
    const changed = [];
    for (const s of subs) {
      if (s.payment_method_updated_at !== null && s.payment_method_updated_at > at) continue;
      const next = await writeSubscription(ctx, s, { payment_method_status: a.p_status, payment_method_updated_at: at, updated_at: nowIso() });
      changed.push({ user_id: next.user_id, ref: next.provider_subscription_id, plan_id: next.plan_id, status: next.status, cancel_at_period_end: next.cancel_at_period_end });
    }
    return { ok: true, known: subs.length > 0, updated: changed.length, subscriptions: changed };
  },
});

/** A payment disputed with the bank: opened freezes new paid work; won is noted for a person. */
export const server_billing_payment_dispute = internalMutation({
  args: { p_provider: S, p_payment_ref: S, p_status: S, p_amount_cents: oN, p_actor: S },
  handler: async (ctx, a) => {
    if (a.p_status !== "opened" && a.p_status !== "won") fail("invalid dispute status", "22023");
    const pay = await paymentByRef(ctx, a.p_provider, a.p_payment_ref);
    if (!pay) return { ok: false, code: "unknown_payment", retry: true };
    await lockAccount(ctx, pay.user_id);
    let id: Id<"billing_incidents">;
    if (a.p_status === "opened") {
      await freeze(ctx, pay.user_id, "A payment is disputed with the bank; new paid work is frozen until it is settled.");
      id = await raiseIncident(ctx, "payment_disputed", "critical", pay.user_id, null, pay._id, true, {
        payment: a.p_payment_ref, amount_cents: a.p_amount_cents ?? null, paid_cents: pay.amount_cents,
        note: "The customer disputed this payment with their bank. If the dispute is lost, its unused credits are revoked automatically.",
      }, `dispute:${pay._id}`);
    } else {
      id = await raiseIncident(ctx, "payment_disputed", "warning", pay.user_id, null, pay._id, false, {
        payment: a.p_payment_ref, note: "The dispute was decided in your favour. Resolve the dispute incident and unfreeze the account if nothing else is open.",
      }, `dispute_won:${pay._id}`);
    }
    await audit(ctx, a.p_actor, `dispute_${a.p_status}`, pay._id, `Payment dispute ${a.p_status} at the payment provider`, { amount_cents: a.p_amount_cents ?? null });
    return { ok: true, user_id: pay.user_id, incident_id: id };
  },
});

/** Claims a customer notification so it is sent once; a failed send can be claimed again. */
export const server_billing_claim_notification = internalMutation({
  args: { p_user_id: S, p_kind: S, p_dedupe_key: S, p_details: oA },
  handler: async (ctx, a) => {
    const acct = await lockAccount(ctx, a.p_user_id);
    const now = nowIso();
    const n = await ctx.db.query("billing_notifications").withIndex("by_dedupe_key", (q) => q.eq("dedupe_key", a.p_dedupe_key)).unique();
    let id: Id<"billing_notifications">;
    if (!n) {
      if (a.p_dedupe_key.length < 1 || a.p_dedupe_key.length > 300) fail("invalid dedupe key", "23514");
      id = await ctx.db.insert("billing_notifications", {
        user_id: acct.user_id, kind: a.p_kind as Doc<"billing_notifications">["kind"], dedupe_key: a.p_dedupe_key, status: "sending", details: a.p_details ?? {},
        attempts: 1, created_at: now, updated_at: now, legacy_id: null,
      });
    } else if (n.status === "failed") {
      await ctx.db.patch("billing_notifications", n._id, { status: "sending", attempts: n.attempts + 1, updated_at: now });
      id = n._id;
    } else {
      return { claimed: false };
    }
    return { claimed: true, id, email: (await ctx.db.get(acct.user_id))?.email ?? null };
  },
});

export const server_billing_finish_notification = internalMutation({
  args: { p_notification_id: S, p_sent: oB },
  handler: async (ctx, a) => {
    const n = await byRef(ctx, "billing_notifications", a.p_notification_id);
    if (n && n.status === "sending") await ctx.db.patch("billing_notifications", n._id, { status: a.p_sent ? "sent" : "failed", updated_at: nowIso() });
    return null;
  },
});

/** Subscriptions renewing soon, for Era's own renewal reminders. */
export const server_billing_renewals_due = internalMutation({
  args: { p_within_hours: oN, p_limit: oN },
  handler: async (ctx, a) => {
    const now = nowIso();
    const until = addHours(now, Math.max(a.p_within_hours ?? 1, 1));
    const rows: Doc<"billing_subscriptions">[] = [];
    for (const status of ["active", "trialing"] as const) {
      rows.push(...(await ctx.db.query("billing_subscriptions").withIndex("by_status_period", (q) => q.eq("status", status).gt("current_period_end", now).lte("current_period_end", until)).take(1000)));
    }
    return rows
      .filter((s) => !s.cancel_at_period_end && s.current_period_end !== null)
      .sort((x, y) => (x.current_period_end! < y.current_period_end! ? -1 : 1))
      .slice(0, clampLimit(a.p_limit, 200))
      .map((s) => ({ user_id: s.user_id, provider: s.provider, ref: s.provider_subscription_id, plan_id: s.plan_id, current_period_end: s.current_period_end }));
  },
});

/**
 * Applies one verified paid invoice exactly once. p_plan comes from trusted server configuration:
 * {"id", "generation", "export", "generation_rollover", "export_rollover"}.
 */
export const server_billing_apply_payment = internalMutation({
  args: {
    p_provider: S, p_payment_ref: S, p_subscription_ref: S, p_user_id: S, p_kind: S, p_plan: A, p_amount_cents: oN, p_currency: S, p_test_mode: oB,
    p_paid_at: oS, p_actor: S,
  },
  handler: async (ctx, a) => {
    const plan = (a.p_plan ?? {}) as Record<string, unknown>;
    const int = (x: unknown) => (x === null || x === undefined ? null : Number(x));
    const planId = plan.id == null ? null : String(plan.id);
    const gen = int(plan.generation), exp = int(plan.export), glim = int(plan.generation_rollover), elim = int(plan.export_rollover);
    if (planId === null || gen === null || exp === null || glim === null || elim === null || [gen, exp, glim, elim].some((x) => !Number.isInteger(x) || x < 0)) {
      fail("plan terms are incomplete", "22023");
    }
    if (!["initial", "renewal", "upgrade"].includes(a.p_kind)) fail("invalid payment kind", "22023");
    if (a.p_amount_cents == null || a.p_amount_cents < 0 || a.p_paid_at == null) fail("invalid payment", "22023");
    const paidAt = normTime(a.p_paid_at)!;
    const acct = await lockAccount(ctx, a.p_user_id);
    const userId = acct.user_id;
    const existing = await paymentByRef(ctx, a.p_provider, a.p_payment_ref);
    if (existing) {
      if (existing.user_id !== userId) fail("payment belongs to another account", "42501");
      return { ok: true, duplicate: true, payment_id: existing._id };
    }
    const sub = await subscriptionByRef(ctx, a.p_provider, a.p_subscription_ref);
    if (!sub) return { ok: false, code: "unknown_subscription", retry: true };
    if (sub.user_id !== userId) return { ok: false, code: "owner_mismatch" };
    const prev = await latestPeriod(ctx, sub._id);
    if (a.p_kind === "initial") {
      if (prev) return { ok: false, code: "unexpected_initial" };
    } else {
      if (!prev) return { ok: false, code: "missing_previous_period", retry: true };
      if (paidAt <= prev.starts_at) return { ok: false, code: "out_of_order" };
    }
    let change: Doc<"billing_plan_changes"> | null = null;
    if (a.p_kind === "upgrade") {
      if (a.p_amount_cents <= 0) return { ok: false, code: "unpaid_upgrade" };
      const requested = await ctx.db.query("billing_plan_changes").withIndex("by_subscription_status_created", (q) => q.eq("subscription_id", sub._id).eq("status", "requested").lte("created_at", addMinutes(paidAt, 10))).order("desc").first();
      if (!requested) return { ok: false, code: "plan_change_unmatched" };
      if (requested.to_plan_id !== planId) return { ok: false, code: "plan_change_mismatch" };
      change = requested;
    }
    if (!/^[A-Za-z]{3}$/.test(a.p_currency)) fail("invalid currency", "23514");
    const payId = await ctx.db.insert("billing_payments", {
      provider: a.p_provider, provider_payment_id: a.p_payment_ref, user_id: userId, subscription_id: sub._id, kind: a.p_kind as Doc<"billing_payments">["kind"],
      plan_id: planId, amount_cents: a.p_amount_cents, currency: a.p_currency.toUpperCase(), status: "paid", refunded_cents: 0, test_mode: a.p_test_mode ?? false,
      paid_at: paidAt, created_at: nowIso(), legacy_id: null,
    });

    if (a.p_kind === "upgrade") {
      const dgen = Math.max(gen - prev!.gen_level, 0);
      const dexp = Math.max(exp - prev!.export_level, 0);
      await ctx.db.patch("billing_periods", prev!._id, { gen_level: Math.max(prev!.gen_level, gen), export_level: Math.max(prev!.export_level, exp) });
      await grantLot(ctx, userId, "generation", "upgrade", payId, prev!._id, dgen, a.p_actor, `Upgrade to ${planId}: difference above this period's level`);
      await grantLot(ctx, userId, "export", "upgrade", payId, prev!._id, dexp, a.p_actor, `Upgrade to ${planId}: difference above this period's level`);
      await ctx.db.patch("billing_plan_changes", change!._id, { status: "applied", payment_id: payId, updated_at: nowIso() });
      for (const other of await ctx.db.query("billing_plan_changes").withIndex("by_subscription_status_created", (q) => q.eq("subscription_id", sub._id).eq("status", "requested")).take(1000)) {
        if (other._id !== change!._id) await ctx.db.patch("billing_plan_changes", other._id, { status: "superseded", updated_at: nowIso() });
      }
      return { ok: true, duplicate: false, payment_id: payId, kind: a.p_kind, granted: { generation: dgen, export: dexp } };
    }

    let carryGen = 0, expireGen = 0, carryExp = 0, expireExp = 0;
    if (a.p_kind === "renewal") {
      ({ carried: carryGen, expired: expireGen } = await rollover(ctx, sub._id, "generation", glim, a.p_actor));
      ({ carried: carryExp, expired: expireExp } = await rollover(ctx, sub._id, "export", elim, a.p_actor));
    }
    if (carryGen > glim || carryExp > elim) fail("carried credits exceed the rollover limit", "23514");
    const seq = (prev?.seq ?? 0) + 1;
    const periodId = await ctx.db.insert("billing_periods", {
      user_id: userId, subscription_id: sub._id, seq, payment_id: payId, plan_id: planId, starts_at: paidAt, gen_allowance: gen, export_allowance: exp,
      gen_rollover_limit: glim, export_rollover_limit: elim, gen_carried_in: carryGen, export_carried_in: carryExp, gen_released_kept: 0, export_released_kept: 0,
      gen_level: gen, export_level: exp, created_at: nowIso(), legacy_id: null,
    });
    await grantLot(ctx, userId, "generation", "plan", payId, periodId, gen, a.p_actor, `Plan ${planId} allowance, ${a.p_kind} payment`);
    await grantLot(ctx, userId, "export", "plan", payId, periodId, exp, a.p_actor, `Plan ${planId} allowance, ${a.p_kind} payment`);
    return {
      ok: true, duplicate: false, payment_id: payId, kind: a.p_kind, period: seq, granted: { generation: gen, export: exp },
      carried: { generation: carryGen, export: carryExp }, expired: { generation: expireGen, export: expireExp },
    };
  },
});

/** Reverses a payment: revokes its unreserved unused credits, stops work it funds, records spent credits as a shortfall. */
export const server_billing_reverse_payment = internalMutation({
  args: { p_provider: S, p_payment_ref: S, p_kind: S, p_refunded_cents: oN, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const actor = a.p_actor!, reason = a.p_reason!;
    if (!["refund", "chargeback", "partial_refund"].includes(a.p_kind)) fail("invalid reversal kind", "22023");
    let pay = await paymentByRef(ctx, a.p_provider, a.p_payment_ref);
    if (!pay) return { ok: false, code: "unknown_payment", retry: true };
    await lockAccount(ctx, pay.user_id);
    pay = (await ctx.db.get(pay._id))!;
    if (pay.status === "refunded" || pay.status === "charged_back") return { ok: true, duplicate: true, status: pay.status };

    if (a.p_kind === "partial_refund") {
      if (a.p_refunded_cents == null || a.p_refunded_cents <= 0) fail("refunded amount required", "22023");
      if (a.p_refunded_cents <= pay.refunded_cents) return { ok: true, duplicate: true, status: pay.status };
      await ctx.db.patch("billing_payments", pay._id, { status: "partially_refunded", refunded_cents: a.p_refunded_cents });
      await freeze(ctx, pay.user_id, "A partial refund is waiting for review; new paid work is frozen.");
      await raiseIncident(ctx, "partial_refund_review", "critical", pay.user_id, null, pay._id, true,
        { refunded_cents: a.p_refunded_cents, amount_cents: pay.amount_cents, reason }, `partial_refund:${pay._id}:${a.p_refunded_cents}`);
      await audit(ctx, actor, "partial_refund", pay._id, reason, { refunded_cents: a.p_refunded_cents });
      return { ok: true, duplicate: false, action: "review", status: "partially_refunded" };
    }

    await ctx.db.patch("billing_payments", pay._id, {
      status: a.p_kind === "chargeback" ? "charged_back" : "refunded",
      refunded_cents: a.p_kind === "refund" ? Math.max(pay.refunded_cents, a.p_refunded_cents ?? pay.amount_cents) : pay.refunded_cents,
    });
    const revoked: Record<Unit, number> = { generation: 0, export: 0 };
    const short: Record<Unit, number> = { generation: 0, export: 0 };
    let anyShort = false;
    const lots = await ctx.db.query("billing_lots").withIndex("by_payment_ord", (q) => q.eq("payment_id", pay!._id)).take(1000);
    const now = nowIso();
    for (const lot of lots) {
      await ctx.db.patch("billing_lots", lot._id, { revoked_at: now });
      const free = lot.unspent - lot.reserved;
      if (free > 0) {
        await patchLot(ctx, lot._id, (l) => ({ unspent: l.unspent - free, revoked: l.revoked + free }));
        await log(ctx, lot.user_id, lot.unit, "revoke", -free, 0, lot._id, null, null, actor, `Payment ${a.p_kind}: unused credits revoked`);
        revoked[lot.unit] += free;
      }
      if (lot.consumed > 0) {
        await ctx.db.insert("billing_shortfalls", {
          user_id: lot.user_id, unit: lot.unit, amount: lot.consumed, cause: a.p_kind === "chargeback" ? "chargeback" : "refund", payment_id: pay._id, operation_id: null,
          status: "open", resolution: null, resolved_by: null, resolved_at: null, created_at: now, legacy_id: null,
        });
        short[lot.unit] += lot.consumed;
        anyShort = true;
      }
    }
    // Work funded by the reversed payment: stop it.
    const stops = [];
    const lotIds = new Set(lots.map((l) => l._id as string));
    const ops = new Map<string, Doc<"billing_operations">>();
    for (const lot of lots) {
      for (const rl of await ctx.db.query("billing_reservation_lots").withIndex("by_lot", (q) => q.eq("lot_id", lot._id)).take(10000)) {
        const r = await ctx.db.get(rl.reservation_id);
        if (!r || r.status !== "held" || !lotIds.has(rl.lot_id)) continue;
        const o = await ctx.db.get(r.operation_id);
        if (o && isActiveState(o.state)) ops.set(o._id, o);
      }
    }
    for (const o of ops.values()) {
      const state = await stopOperation(ctx, o._id, "its funding payment was reversed", actor, "funding_reversed");
      stops.push({ operation_id: o._id, state });
    }
    if (anyShort) {
      await freeze(ctx, pay.user_id, "Credits from a reversed payment were already spent; new paid work is frozen until this is resolved.");
      await raiseIncident(ctx, "shortfall", "critical", pay.user_id, null, pay._id, true, { shortfall: short, kind: a.p_kind, reason }, `shortfall:payment:${pay._id}`);
    }
    if (pay.kind === "upgrade") {
      await raiseIncident(ctx, "upgrade_refunded", "warning", pay.user_id, null, pay._id, false,
        { note: "The period keeps its raised level, so a repeat upgrade grants nothing until a person adjusts it." }, `upgrade_refunded:${pay._id}`);
    }
    await audit(ctx, actor, a.p_kind, pay._id, reason, { revoked, shortfall: short });
    return { ok: true, duplicate: false, revoked, shortfall: short, stopping: stops };
  },
});

/** What Era knows about a subscription, for deciding what a payment grants. */
export const server_billing_subscription_context = internalQuery({
  args: { p_provider: S, p_subscription_ref: S },
  handler: async (ctx, a) => {
    const sub = await subscriptionByRef(ctx, a.p_provider, a.p_subscription_ref);
    if (!sub) return null;
    const change = await ctx.db.query("billing_plan_changes").withIndex("by_subscription_status_created", (q) => q.eq("subscription_id", sub._id).eq("status", "requested")).order("desc").first();
    return {
      user_id: sub.user_id, price_ref: sub.price_ref, customer_ref: sub.customer_ref, plan_id: sub.plan_id, status: sub.status, cancel_at_period_end: sub.cancel_at_period_end,
      current_period_end: sub.current_period_end, pending_change_plan_id: change?.to_plan_id ?? null,
    };
  },
});

export const server_billing_request_plan_change = internalMutation({
  args: { p_user_id: S, p_provider: S, p_subscription_ref: S, p_to_plan_id: S, p_actor: S },
  handler: async (ctx, a) => {
    const acct = await lockAccount(ctx, a.p_user_id);
    const sub = await subscriptionByRef(ctx, a.p_provider, a.p_subscription_ref);
    if (!sub || sub.user_id !== acct.user_id) return { ok: false, code: "subscription_not_found" };
    const now = nowIso();
    for (const c of await ctx.db.query("billing_plan_changes").withIndex("by_subscription_status_created", (q) => q.eq("subscription_id", sub._id).eq("status", "requested")).take(1000)) {
      await ctx.db.patch("billing_plan_changes", c._id, { status: "superseded", updated_at: now });
    }
    if (a.p_to_plan_id.length < 1 || a.p_to_plan_id.length > 40 || a.p_actor.length < 1 || a.p_actor.length > 200) fail("invalid plan change", "23514");
    const id = await ctx.db.insert("billing_plan_changes", {
      user_id: acct.user_id, subscription_id: sub._id, from_plan_id: sub.plan_id, to_plan_id: a.p_to_plan_id, status: "requested", payment_id: null,
      requested_by: a.p_actor, detail: null, created_at: now, updated_at: now, legacy_id: null,
    });
    return { ok: true, change_id: id, from_plan_id: sub.plan_id };
  },
});

export const server_billing_fail_plan_change = internalMutation({
  args: { p_change_id: S, p_detail: oS },
  handler: async (ctx, a) => {
    const c = await byRef(ctx, "billing_plan_changes", a.p_change_id);
    if (c && c.status === "requested") await ctx.db.patch("billing_plan_changes", c._id, { status: "failed", detail: left(a.p_detail, 500), updated_at: nowIso() });
    return null;
  },
});

// ── operations: reserve → submit → follow → settle ─────────────────────────

/** p_daily_limit: what an estimate_margin provider may commit per UTC day; p_new_project: create the chat's project with it. */
export const server_billing_open_operation = internalMutation({
  args: {
    p_user_id: S, p_client_request_id: S, p_project_ref: oS, p_parent_operation_id: oS, p_kind: S, p_provider: S, p_cost_control: oS, p_max_generation: oN,
    p_max_export: oN, p_request: oA, p_actor: S, p_daily_limit: oN, p_margin_percent: oN, p_new_project: oA,
  },
  handler: async (ctx, a) => {
    const cc = a.p_cost_control;
    if (cc == null || !["provider_cap", "guaranteed_max", "estimate_margin"].includes(cc)) fail("no enforceable maximum cost", "22023");
    if (cc === "estimate_margin" && (a.p_daily_limit == null || a.p_daily_limit <= 0 || a.p_margin_percent == null)) fail("a capped-risk job needs a daily limit and a safety margin", "22023");
    const mg = a.p_max_generation, me = a.p_max_export;
    if (mg == null || me == null || mg < 0 || me < 0 || mg + me === 0) fail("invalid maximum cost", "22023");
    const acct = await lockAccount(ctx, a.p_user_id);
    const userId = acct.user_id;
    const dup = await ctx.db.query("billing_operations").withIndex("by_user_request", (q) => q.eq("user_id", userId).eq("client_request_id", a.p_client_request_id)).unique();
    if (dup) return { ok: true, duplicate: true, operation: await operationJson(ctx, dup) };
    const c = await controls(ctx);
    if (c.submissions_blocked) return { ok: false, code: "submissions_blocked", reason: c.reason };
    if (acct.frozen) return { ok: false, code: "account_frozen", reason: acct.frozen_reason };
    const waived = await waivedOperation(ctx, userId);
    if (!waived && (await ctx.db.query("billing_shortfalls").withIndex("by_user_status", (q) => q.eq("user_id", userId).eq("status", "open")).first())) return { ok: false, code: "shortfall_open" };
    for (const state of ACTIVE_STATES) {
      const active = await ctx.db.query("billing_operations").withIndex("by_user_state", (q) => q.eq("user_id", userId).eq("state", state)).first();
      if (active) return { ok: false, code: "active_job", operation_id: active._id };
    }
    const projectByRef = async (ref: string) => ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", ref)).unique();
    if (a.p_project_ref != null) {
      const p = await projectByRef(a.p_project_ref);
      const mine = p && p.user_id === userId && p.deleted_at === null;
      if (!mine && (a.p_new_project == null || p)) return { ok: false, code: "project_not_found" };
    }
    let parent: Doc<"billing_operations"> | null = null;
    if (a.p_parent_operation_id != null) {
      parent = await opByRef(ctx, a.p_parent_operation_id);
      if (!parent || parent.user_id !== userId || parent.project_ref !== (a.p_project_ref ?? null)) return { ok: false, code: "parent_not_found" };
    }
    const g = await totals(ctx, userId, "generation");
    const e = await totals(ctx, userId, "export");
    if (!waived && (g.remaining - g.reserved < mg || e.remaining - e.reserved < me)) {
      return { ok: false, code: "insufficient_allowance", generation: { available: g.remaining - g.reserved, required: mg }, export: { available: e.remaining - e.reserved, required: me } };
    }
    if (a.p_daily_limit != null) {
      await controlsRow(ctx); // every customer's jobs meet here for the daily limit
      const committed = await dailyCommitted(ctx, a.p_provider);
      if (committed + mg > a.p_daily_limit) return { ok: false, code: "daily_limit", limit: a.p_daily_limit, committed };
    }
    const now = nowIso();
    if (a.p_new_project != null && a.p_project_ref != null && !(await projectByRef(a.p_project_ref))) {
      const np = a.p_new_project as Record<string, unknown>;
      const str = (x: unknown, d: string) => (x === null || x === undefined ? d : String(x));
      await ctx.db.insert("projects", {
        ref: a.p_project_ref, user_id: userId, mode: "generate", title: str(np.title, "Video").slice(0, 140), prompt: str(np.prompt, "").slice(0, 4000),
        look_id: null, aspect: str(np.aspect, "9:16"), duration_seconds: Math.max(1, np.duration_seconds == null ? 15 : Math.trunc(Number(np.duration_seconds))),
        brief: null, files: [], credits: 0, credits_tenths: null, priority: false, status: "in_production", delivery_url: null, created_at: now, updated_at: now, deleted_at: null, legacy_id: null,
      });
    }
    if (!PROVIDER.test(a.p_provider) || a.p_client_request_id.length < 8 || a.p_client_request_id.length > 80) fail("invalid operation", "23514");
    if (a.p_margin_percent != null && (a.p_margin_percent < 0 || a.p_margin_percent > 100)) fail("invalid margin", "23514");
    const opId = await ctx.db.insert("billing_operations", {
      user_id: userId, client_request_id: a.p_client_request_id, project_ref: a.p_project_ref ?? null, parent_operation_id: parent?._id ?? null, video_job_id: null,
      kind: a.p_kind as Doc<"billing_operations">["kind"], provider: a.p_provider, cost_control: cc as Doc<"billing_operations">["cost_control"], max_generation: mg, max_export: me,
      request: a.p_request ?? {}, state: "reserved", provider_job_id: null, attempts: 0, next_attempt_at: now, stop_requested_at: null, stop_reason: null, stop_code: null,
      margin_percent: a.p_margin_percent ?? null, provider_estimate: null, overrun_generation: 0, overrun_export: 0, provider_balance_before: null, provider_balance_after: null,
      delivery_attempts: 0, terminal_status: null, result: null, partial_result: null, detail: null, usage_conflict: false, ...(waived ? { waived } : {}), created_at: now, updated_at: now,
      submitted_at: null, terminal_at: null, closed_at: null, legacy_id: null,
    });
    for (const unit of UNITS) {
      const need = unit === "generation" ? mg : me;
      if (need > 0 && !waived) await reserve(ctx, opId, userId, unit, need, a.p_actor);
    }
    await spendAdd(ctx, opId, mg, "set_aside");
    return { ok: true, duplicate: false, operation: await operationJson(ctx, (await ctx.db.get(opId))!) };
  },
});

/** Claims a reserved operation for sending; anything that changed since it was reserved releases it. */
export const server_billing_begin_submit = internalMutation({
  args: { p_operation_id: S, p_actor: S },
  handler: async (ctx, a) => {
    let op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    const acct = await lockAccount(ctx, op.user_id);
    if (op.state !== "reserved") return { ok: false, code: "not_claimable", state: op.state };
    if ((await controls(ctx)).submissions_blocked) {
      await releaseOperation(ctx, op._id, a.p_actor, "Not sent: submissions are blocked");
      return { ok: false, code: "submissions_blocked", state: "released" };
    }
    if (acct.frozen) {
      await releaseOperation(ctx, op._id, a.p_actor, "Not sent: the account is frozen");
      return { ok: false, code: "account_frozen", state: "released" };
    }
    if (op.stop_requested_at !== null) {
      await releaseOperation(ctx, op._id, a.p_actor, "Not sent: stopped before submission");
      return { ok: false, code: "stopped", state: "released" };
    }
    for (const r of await reservationsOf(ctx, op._id)) {
      for (const rl of await ctx.db.query("billing_reservation_lots").withIndex("by_reservation_seq", (q) => q.eq("reservation_id", r._id)).take(10000)) {
        if ((await ctx.db.get(rl.lot_id))?.revoked_at) {
          await releaseOperation(ctx, op._id, a.p_actor, "Not sent: its funding payment was reversed");
          return { ok: false, code: "funding_revoked", state: "released" };
        }
      }
    }
    await ctx.db.patch("billing_operations", op._id, { state: "submitting", attempts: op.attempts + 1, next_attempt_at: null, updated_at: nowIso() });
    op = (await ctx.db.get(op._id))!;
    return { ok: true, operation: await operationJson(ctx, op) };
  },
});

/** accepted (bound to a provider job) · rejected (full release) · retry_later (back to reserved) · uncertain (kept, never re-sent). */
export const server_billing_submission_outcome = internalMutation({
  args: {
    p_operation_id: S, p_outcome: S, p_provider_job_id: oS, p_retry_at: oS, p_detail: oS, p_actor: S, p_max_generation: oN, p_max_export: oN, p_estimate: oA,
    p_balance_before: oN, p_daily_limit: oN,
  },
  handler: async (ctx, a) => {
    let op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    await lockAccount(ctx, op.user_id);
    const now = nowIso();
    if (a.p_outcome === "accepted") {
      if (a.p_provider_job_id == null) fail("provider job id required", "22023");
      let dup = false;
      if (op.provider_job_id === a.p_provider_job_id) {
        dup = true;
      } else if (op.state !== "submitting" && op.state !== "submission_uncertain") {
        return { ok: false, code: "invalid_state", state: op.state };
      } else {
        const taken = await ctx.db.query("billing_operations").withIndex("by_provider_job", (q) => q.eq("provider", op!.provider).eq("provider_job_id", a.p_provider_job_id!)).first();
        if (taken) fail("provider job already bound", "23505");
        await ctx.db.patch("billing_operations", op._id, {
          state: op.stop_requested_at !== null ? "stopping" : "running", provider_job_id: a.p_provider_job_id, submitted_at: op.submitted_at ?? now,
          detail: left(a.p_detail, 500), updated_at: now,
        });
        await resolveIncidents(ctx, op._id, ["uncertain_submission"], a.p_actor, "Bound to the provider job");
      }
      op = (await ctx.db.get(op._id))!;
      let tu: Record<string, unknown> | null = null;
      if (op.cost_control === "estimate_margin" && op.provider_estimate === null && (op.state === "running" || op.state === "stopping")) {
        if (a.p_estimate == null || a.p_max_generation == null || a.p_max_export == null || a.p_daily_limit == null) {
          const state = await stopOperation(ctx, op._id, "The provider gave no estimate, so nothing more could be set aside", a.p_actor, "operator");
          tu = { ok: false, code: "no_estimate", state, cancel: state === "stopping" };
        } else {
          tu = await trueUp(ctx, op._id, a.p_max_generation, a.p_max_export, a.p_estimate, a.p_balance_before ?? null, a.p_daily_limit, a.p_actor);
        }
        op = (await ctx.db.get(op._id))!;
      }
      return { ok: true, duplicate: dup, true_up: tu, operation: await operationJson(ctx, op) };
    }
    if (op.state !== "submitting") return { ok: false, code: "invalid_state", state: op.state };
    if (a.p_outcome === "rejected") {
      await releaseOperation(ctx, op._id, a.p_actor, `Refused by the provider: ${a.p_detail ?? "no detail"}`);
    } else if (a.p_outcome === "retry_later") {
      await ctx.db.patch("billing_operations", op._id, { state: "reserved", next_attempt_at: normTime(a.p_retry_at) ?? addMinutes(now, 1), detail: left(a.p_detail, 500), updated_at: now });
    } else if (a.p_outcome === "uncertain") {
      await ctx.db.patch("billing_operations", op._id, { state: "submission_uncertain", detail: left(a.p_detail, 500), updated_at: now });
      await raiseIncident(ctx, "uncertain_submission", "critical", op.user_id, op._id, null, false,
        { detail: a.p_detail ?? null, note: "The reservation is kept and the request is never re-sent automatically." }, `uncertain:${op._id}`);
    } else {
      fail("invalid outcome", "22023");
    }
    return { ok: true, duplicate: false, operation: await operationJson(ctx, (await ctx.db.get(op._id))!) };
  },
});

export const server_billing_record_usage = internalMutation({
  args: { p_operation_id: S, p_unit: S, p_mode: S, p_source: S, p_source_ref: S, p_quantity: oN, p_final: oB, p_actor: S },
  handler: async (ctx, a) => {
    if (a.p_quantity == null || a.p_quantity < 0) fail("invalid quantity", "22023");
    if (a.p_mode !== "cumulative" && a.p_mode !== "incremental") fail("invalid mode", "22023");
    if (a.p_unit !== "generation" && a.p_unit !== "export") fail("invalid unit", "23514");
    const unit = a.p_unit as Unit;
    const op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    await lockAccount(ctx, op.user_id);
    const final = a.p_final ?? false;
    const reports = await ctx.db.query("billing_usage_reports").withIndex("by_operation_unit_reported", (q) => q.eq("operation_id", op._id).eq("unit", unit)).take(10000);
    if (reports.some((r) => r.source === a.p_source && r.source_ref === a.p_source_ref && r.mode === a.p_mode && r.quantity === a.p_quantity && r.final === final)) {
      return { ok: true, duplicate: true };
    }
    if (op.state === "settled" || op.state === "released") {
      await raiseIncident(ctx, "late_usage", "critical", op.user_id, op._id, null, false,
        { unit, quantity: a.p_quantity, source: a.p_source, source_ref: a.p_source_ref, state: op.state }, `late:${op._id}:${unit}:${a.p_source_ref}:${a.p_quantity}`);
      return { ok: false, code: "operation_closed" };
    }
    let conflict: string | null = null;
    let prevMax: number | null = null;
    if (reports.some((r) => r.mode !== a.p_mode)) conflict = "mixed cumulative and incremental reports";
    else if (a.p_mode === "incremental" && reports.some((r) => r.source === a.p_source && r.source_ref === a.p_source_ref)) conflict = "the same increment was reported with a different value";
    else if (a.p_mode === "cumulative") {
      prevMax = reports.length ? Math.max(...reports.map((r) => r.quantity)) : null;
      if (prevMax !== null && a.p_quantity < prevMax) conflict = "a running total went down";
      else if (reports.some((r) => r.final && r.quantity !== a.p_quantity)) conflict = "a final total changed";
    }
    if (a.p_source.length < 1 || a.p_source.length > 60 || a.p_source_ref.length < 1 || a.p_source_ref.length > 200) fail("invalid usage source", "23514");
    await ctx.db.insert("billing_usage_reports", {
      operation_id: op._id, unit, mode: a.p_mode, source: a.p_source, source_ref: a.p_source_ref, quantity: a.p_quantity, final, actor: a.p_actor, reported_at: nowIso(), legacy_id: null,
    });
    if (conflict !== null) {
      await ctx.db.patch("billing_operations", op._id, { usage_conflict: true, updated_at: nowIso() });
      await raiseIncident(ctx, "conflicting_usage", "critical", op.user_id, op._id, null, false,
        { unit, source: a.p_source, source_ref: a.p_source_ref, mode: a.p_mode, quantity: a.p_quantity, previous_max: prevMax, problem: conflict },
        `conflict:${op._id}:${unit}:${a.p_source_ref}:${a.p_quantity}`);
      return { ok: false, code: "conflicting_usage", problem: conflict };
    }
    return { ok: true, duplicate: false };
  },
});

/** The provider says the job ended. Usage is settled separately. */
export const server_billing_set_terminal = internalMutation({
  args: { p_operation_id: S, p_status: S, p_result: oA, p_partial: oA, p_actor: S, p_provider_balance: oN },
  handler: async (ctx, a) => {
    if (!["completed", "failed", "canceled"].includes(a.p_status)) fail("invalid status", "22023");
    const status = a.p_status as "completed" | "failed" | "canceled";
    let op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    await lockAccount(ctx, op.user_id);
    if (op.terminal_status === status) return { ok: true, duplicate: true, operation: await operationJson(ctx, op) };
    if (op.state !== "running" && op.state !== "stopping") return { ok: false, code: "invalid_state", state: op.state };
    await ctx.db.patch("billing_operations", op._id, {
      state: status, terminal_status: status, terminal_at: nowIso(), result: a.p_result ?? op.result, partial_result: a.p_partial ?? op.partial_result,
      provider_balance_after: a.p_provider_balance ?? op.provider_balance_after, updated_at: nowIso(),
    });
    op = (await ctx.db.get(op._id))!;
    return { ok: true, duplicate: false, operation: await operationJson(ctx, op) };
  },
});

/** What a job of the owner may use at the provider: kept as a limit although nothing is set aside from an allowance. */
const allowed = (op: Doc<"billing_operations">, unit: Unit) => (unit === "generation" ? op.max_generation : op.max_export);

/** Settles a finished operation against authoritative usage (the body of server_billing_settle). */
async function settle(ctx: MutationCtx, opRef: string, actor: string) {
  let op = await opByRef(ctx, opRef);
  if (!op) return { ok: false, code: "not_found" };
  await lockAccount(ctx, op.user_id);
  if (op.state === "settled" || op.state === "released") return { ok: true, duplicate: true, operation: await operationJson(ctx, op) };
  if (!["completed", "failed", "canceled", "reconciling"].includes(op.state)) return { ok: false, code: "not_terminal", state: op.state };
  const reconcile = async () => ctx.db.patch("billing_operations", op!._id, { state: "reconciling", updated_at: nowIso() });
  if (op.usage_conflict) {
    await reconcile();
    await raiseIncident(ctx, "conflicting_usage", "critical", op.user_id, op._id, null, false, { note: "Usage reports disagree; nothing was settled." }, `conflict:settle:${op._id}`);
    return { ok: false, code: "conflicting_usage" };
  }
  const reserved = async (unit: Unit) => (await reservationsOf(ctx, op!._id)).find((r) => r.unit === unit) ?? null;
  // Every unit the job could have used must have final, consistent usage before anything is settled.
  for (const unit of UNITS) {
    const u = await usageTotal(ctx, op._id, unit);
    const res = (await reserved(unit))?.amount ?? (op.waived ? allowed(op, unit) : 0);
    if (u.conflict) {
      await reconcile();
      await raiseIncident(ctx, "conflicting_usage", "critical", op.user_id, op._id, null, false, { unit, note: "Usage reports disagree; nothing was settled." }, `conflict:settle:${op._id}:${unit}`);
      return { ok: false, code: "conflicting_usage", unit };
    }
    if (res > 0 && (u.total === null || !u.final) && op.cost_control === "estimate_margin" && (op.terminal_status === "failed" || op.terminal_status === "canceled") && u.reports === 0) {
      await raiseIncident(ctx, "unreported_provider_usage", "warning", op.user_id, op._id, null, false, {
        unit, reserved: res, terminal_status: op.terminal_status,
        note: "The provider reports no cost for failed or canceled jobs. The customer was charged nothing; any cost is Era's and appears in the balance cross-check.",
      }, `unreported:${op._id}:${unit}`);
      continue;
    }
    if (res > 0 && (u.total === null || !u.final)) {
      await reconcile();
      await raiseIncident(ctx, "missing_usage", "warning", op.user_id, op._id, null, false,
        { unit, reserved: res, note: "No final usage from the provider; the reservation is kept until it is reconciled." }, `missing:${op._id}:${unit}`);
      return { ok: false, code: "missing_usage", unit };
    }
  }
  const out: Record<string, unknown> = {};
  let breach = false, overrun = false;
  for (const unit of UNITS) {
    const u = await usageTotal(ctx, op._id, unit);
    const res = await reserved(unit);
    let excess: number, held: number;
    if (res) {
      excess = await closeReservation(ctx, res._id, u.total ?? 0, op._id, actor, "Settled: released the unused part of the reservation");
      held = res.amount;
      // The real cost is known: the unused part of today's commitment is given back.
      if (unit === "generation" && u.total !== null) await spendReturn(ctx, op._id, res.amount - Math.min(u.total, res.amount));
    } else {
      held = op.waived ? allowed(op, unit) : 0;
      excess = Math.max((u.total ?? 0) - held, 0);
      if (op.waived && unit === "generation" && u.total !== null) await spendReturn(ctx, op._id, held - Math.min(u.total, held));
    }
    out[unit] = { reserved: held, used: u.total ?? 0, released: Math.max(held - (u.total ?? 0), 0), excess };
    if (excess > 0 && op.cost_control === "estimate_margin") {
      overrun = true;
      const cur = (await ctx.db.get(op._id))!;
      if (unit === "generation") {
        await ctx.db.patch("billing_operations", op._id, { overrun_generation: cur.overrun_generation + excess });
        await spendAdd(ctx, op._id, excess, "overrun");
      } else {
        await ctx.db.patch("billing_operations", op._id, { overrun_export: cur.overrun_export + excess });
      }
      await raiseIncident(ctx, "cost_overrun", "critical", op.user_id, op._id, null, false, {
        unit, set_aside: held, reported: u.total, excess, estimate: op.provider_estimate,
        note: "The job cost more than its estimate plus the safety margin. The customer was charged only what was set aside; the excess is yours to cover or recover. New jobs are paused until you lift the stop.",
      }, `cost_overrun:${op._id}:${unit}`);
    } else if (excess > 0) {
      breach = true;
      if (!op.waived) await ctx.db.insert("billing_shortfalls", {
        user_id: op.user_id, unit, amount: excess, cause: "usage_excess", payment_id: null, operation_id: op._id, status: "open", resolution: null, resolved_by: null,
        resolved_at: null, created_at: nowIso(), legacy_id: null,
      });
      await raiseIncident(ctx, "cap_breach", "critical", op.user_id, op._id, null, true, {
        unit, reserved: held, reported: u.total, excess, note: "Reported usage exceeded the enforceable maximum. New submissions were blocked for everyone.",
      }, `cap_breach:${op._id}:${unit}`);
    }
  }
  if (breach) {
    await freeze(ctx, op.user_id, "Usage exceeded the reserved maximum; new paid work is frozen until this is resolved.");
    await blockSubmissions(ctx, `Automatic stop: a provider charge exceeded its enforceable maximum (operation ${op._id}).`, "system:cap-breach");
  }
  if (overrun) {
    await blockSubmissions(ctx, `Automatic pause: a ${op.provider} job cost more than was set aside (operation ${op._id}). Check it, then lift the stop.`, "system:cost-overrun");
  }
  await ctx.db.patch("billing_operations", op._id, { state: "settled", closed_at: nowIso(), updated_at: nowIso() });
  await resolveIncidents(ctx, op._id, ["missing_usage"], actor, "Usage received and settled");
  op = (await ctx.db.get(op._id))!;
  if (op.cost_control === "estimate_margin") await checkJobBalance(ctx, op._id);
  await syncProject(ctx, op.project_ref);
  return { ok: true, duplicate: false, settlement: out, cap_breach: breach, overrun, operation: await operationJson(ctx, (await ctx.db.get(op._id))!) };
}

export const server_billing_settle = internalMutation({ args: { p_operation_id: S, p_actor: S }, handler: (ctx, a) => settle(ctx, a.p_operation_id, a.p_actor) });

/** Re-runs the true-up for a bound job whose estimate was never recorded (operator recovery). */
export const server_billing_true_up = internalMutation({
  args: { p_operation_id: S, p_max_generation: oN, p_max_export: oN, p_estimate: oA, p_balance_before: oN, p_daily_limit: oN, p_actor: S },
  handler: async (ctx, a) => {
    const op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    return trueUp(ctx, op._id, a.p_max_generation ?? null, a.p_max_export ?? null, a.p_estimate ?? null, a.p_balance_before ?? null, a.p_daily_limit ?? null, a.p_actor);
  },
});

/** A finished video couldn't be copied into Era's storage. After five failures a person is told. */
export const server_billing_delivery_failed = internalMutation({
  args: { p_operation_id: S, p_detail: oS },
  handler: async (ctx, a) => {
    const op = await opByRef(ctx, a.p_operation_id);
    if (!op || (op.state !== "running" && op.state !== "stopping")) return { ok: false, code: "invalid_state" };
    const attempts = op.delivery_attempts + 1;
    await ctx.db.patch("billing_operations", op._id, { delivery_attempts: attempts, detail: left(a.p_detail ?? op.detail, 500), updated_at: nowIso() });
    if (attempts >= 5) {
      await raiseIncident(ctx, "stuck_operation", "critical", op.user_id, op._id, null, false, {
        attempts, detail: a.p_detail ?? null, note: "The provider finished this video but it could not be copied into Era's storage. Its set-aside is kept; check storage, then refresh it.",
      }, `delivery:${op._id}`);
    }
    return { ok: true, attempts, flagged: attempts === 5 };
  },
});

export const server_billing_request_stop = internalMutation({
  args: { p_operation_id: S, p_reason: oS, p_actor: oS, p_code: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    await lockAccount(ctx, op.user_id);
    const state = await stopOperation(ctx, op._id, a.p_reason!, a.p_actor!, (a.p_code ?? null) as Doc<"billing_operations">["stop_code"]);
    return { ok: true, state, cancel: state === "stopping" };
  },
});

// ── drafts ─────────────────────────────────────────────────────────────────

export const server_billing_save_draft = internalMutation({
  args: {
    p_user_id: S, p_client_request_id: S, p_project_ref: oS, p_parent_operation_id: oS, p_kind: S, p_provider: S, p_request: oA, p_max_generation: N,
    p_max_export: N, p_reason: S,
  },
  handler: async (ctx, a) => {
    const acct = await lockAccount(ctx, a.p_user_id);
    if (a.p_project_ref != null) {
      const p = await ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", a.p_project_ref!)).unique();
      if (!p || p.user_id !== acct.user_id) return { ok: false, code: "project_not_found" };
    }
    const now = nowIso();
    const d = await ctx.db.query("billing_drafts").withIndex("by_user_request", (q) => q.eq("user_id", acct.user_id).eq("client_request_id", a.p_client_request_id)).unique();
    let id: Id<"billing_drafts">;
    if (d) {
      await ctx.db.patch("billing_drafts", d._id, { reason: a.p_reason, updated_at: now });
      id = d._id;
    } else {
      const parent = a.p_parent_operation_id != null ? await opByRef(ctx, a.p_parent_operation_id) : null;
      if (a.p_parent_operation_id != null && !parent) fail("parent operation not found", "23503");
      id = await ctx.db.insert("billing_drafts", {
        user_id: acct.user_id, client_request_id: a.p_client_request_id, project_ref: a.p_project_ref ?? null, parent_operation_id: parent?._id ?? null,
        kind: a.p_kind as Doc<"billing_drafts">["kind"], provider: a.p_provider, request: a.p_request ?? {}, max_generation: a.p_max_generation, max_export: a.p_max_export,
        reason: a.p_reason, status: "waiting", resumed_operation_id: null, created_at: now, updated_at: now, legacy_id: null,
      });
    }
    return { ok: true, draft: rowJson((await ctx.db.get(id))!) };
  },
});

export const server_billing_drafts = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const rows = await ctx.db.query("billing_drafts").withIndex("by_user_status_created", (q) => q.eq("user_id", u._id).eq("status", "waiting")).order("desc").take(20);
    return rows.map(rowJson);
  },
});

/** Marks a draft resumed (with the operation it started) or discarded. Owner only. */
export const server_billing_close_draft = internalMutation({
  args: { p_draft_id: S, p_user_id: S, p_status: S, p_operation_id: oS },
  handler: async (ctx, a) => {
    if (a.p_status !== "resumed" && a.p_status !== "discarded") fail("invalid status", "22023");
    const acct = await lockAccount(ctx, a.p_user_id);
    const d = await byRef(ctx, "billing_drafts", a.p_draft_id);
    if (!d || d.user_id !== acct.user_id || d.status !== "waiting") return { ok: false, code: "not_found" };
    const op = a.p_operation_id != null ? await opByRef(ctx, a.p_operation_id) : null;
    await ctx.db.patch("billing_drafts", d._id, { status: a.p_status, resumed_operation_id: op?._id ?? null, updated_at: nowIso() });
    return { ok: true };
  },
});

// ── reads ──────────────────────────────────────────────────────────────────

export const server_billing_status = internalQuery({
  args: {},
  handler: async (ctx) => {
    const c = await controls(ctx);
    return { submissions_blocked: c.submissions_blocked, reason: c.reason, updated_at: c.updated_at, updated_by: c.updated_by };
  },
});

export const server_billing_operation = internalQuery({
  args: { p_operation_id: S },
  handler: async (ctx, a) => {
    const op = await opByRef(ctx, a.p_operation_id);
    return op ? operationJson(ctx, op) : null;
  },
});

export const server_billing_operation_by_job = internalQuery({
  args: { p_provider: S, p_provider_job_id: S },
  handler: async (ctx, a) => {
    const op = await ctx.db.query("billing_operations").withIndex("by_provider_job", (q) => q.eq("provider", a.p_provider).eq("provider_job_id", a.p_provider_job_id)).unique();
    return op ? operationJson(ctx, op) : null;
  },
});

/** What a customer sees: balances, why work can't continue, their plan, active work. */
export const server_billing_summary = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const c = await controls(ctx);
    if (!u) {
      const zero = { remaining: 0, reserved: 0, available: 0, shortfall: 0 };
      return { generation: zero, export: zero, frozen: false, frozen_reason: null, submissions_blocked: c.submissions_blocked, subscription: null, period: null, operations: [] };
    }
    const acct = await account(ctx, u._id);
    const subs = await ctx.db.query("billing_subscriptions").withIndex("by_user_updated", (q) => q.eq("user_id", u._id)).take(1000);
    const live = (s: Doc<"billing_subscriptions">) => ["active", "trialing", "past_due", "unpaid", "paused"].includes(s.status);
    const sub = subs.sort((x, y) => (live(x) !== live(y) ? (live(x) ? -1 : 1) : x.provider_updated_at > y.provider_updated_at ? -1 : x.provider_updated_at < y.provider_updated_at ? 1 : 0))[0] ?? null;
    const period = sub ? await latestPeriod(ctx, sub._id) : null;
    const ops = await ctx.db.query("billing_operations").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(20);
    return {
      generation: await balanceJson(ctx, u._id, "generation"),
      export: await balanceJson(ctx, u._id, "export"),
      frozen: acct?.frozen ?? false,
      frozen_reason: acct?.frozen_reason ?? null,
      submissions_blocked: c.submissions_blocked,
      subscription: sub && {
        plan_id: sub.plan_id, status: sub.status, current_period_end: sub.current_period_end, cancel_at_period_end: sub.cancel_at_period_end, ended_at: sub.ended_at,
        payment_method_status: sub.payment_method_status, last_payment_failed_at: sub.last_payment_failed_at, provider: sub.provider, ref: sub.provider_subscription_id,
        customer_ref: sub.customer_ref,
      },
      period: period && {
        seq: period.seq, plan_id: period.plan_id, starts_at: period.starts_at, generation_allowance: period.gen_allowance, export_allowance: period.export_allowance,
        generation_carried_in: period.gen_carried_in, export_carried_in: period.export_carried_in,
      },
      operations: ops.map((o) => ({
        id: o._id, kind: o.kind, state: o.state, project_ref: o.project_ref, max_generation: o.max_generation, max_export: o.max_export, stop_reason: o.stop_reason,
        stop_code: o.stop_code, has_result: o.result !== null, has_partial: o.partial_result !== null, created_at: o.created_at, updated_at: o.updated_at,
      })),
    };
  },
});

/** One chat's jobs, oldest first, for its owner only. */
export const server_billing_project_operations = internalQuery({
  args: { p_user_id: S, p_project_ref: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const ops = (await ctx.db.query("billing_operations").withIndex("by_project_created", (q) => q.eq("project_ref", a.p_project_ref)).take(1000)).filter((o) => o.user_id === u._id);
    return Promise.all(ops.map((o) => operationJson(ctx, o)));
  },
});

/** The customer's chats that run on the billing engine, newest first. */
export const server_billing_chat_projects = internalQuery({
  args: { p_user_id: S, p_limit: oN },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const limit = clampLimit(a.p_limit, 100);
    const out = [];
    for await (const p of ctx.db.query("projects").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc")) {
      if (out.length >= limit) break;
      if (p.deleted_at !== null) continue;
      const ops = await ctx.db.query("billing_operations").withIndex("by_project_created", (q) => q.eq("project_ref", p.ref)).take(100);
      if (ops.some((o) => o.user_id === u._id)) out.push({ ref: p.ref, title: p.title, created_at: p.created_at });
    }
    return out;
  },
});

/** Which of these projects are chat projects on the billing engine, and whether one is still in progress. */
export const server_billing_project_refs = internalQuery({
  args: { p_refs: v.array(v.string()) },
  handler: async (ctx, a) => {
    const out = [];
    for (const ref of [...new Set(a.p_refs)].sort()) {
      const ops = await ctx.db.query("billing_operations").withIndex("by_project_created", (q) => q.eq("project_ref", ref)).take(1000);
      if (ops.length) out.push({ ref, active: ops.some((o) => o.state !== "settled" && o.state !== "released") });
    }
    return out;
  },
});

export const server_billing_provider_today = internalMutation({
  args: { p_provider: S },
  handler: async (ctx, a) => ({ provider: a.p_provider, committed: await dailyCommitted(ctx, a.p_provider), day: utcDay() }),
});

export const server_billing_ledger = internalQuery({
  args: { p_user_id: S, p_limit: oN },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const rows = await ctx.db.query("billing_ledger").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(clampLimit(a.p_limit, 200));
    return rows.map((l) => ({
      id: l._id, unit: l.unit, entry: l.entry, amount: l.amount, reserved_delta: l.reserved_delta, remaining_after: l.remaining_after, reserved_after: l.reserved_after,
      project_ref: l.project_ref, reason: l.reason, created_at: l.created_at,
    }));
  },
});

/** Work the background sweep must do, oldest first. */
export const server_billing_due = internalMutation({
  args: { p_limit: oN },
  handler: async (ctx, a) => {
    const limit = clampLimit(a.p_limit, 100);
    const now = nowIso();
    const ids = (rows: Doc<"billing_operations">[]) => rows.map((o) => o._id);
    const byUpdated = async (states: Doc<"billing_operations">["state"][]) => {
      const rows: Doc<"billing_operations">[] = [];
      for (const s of states) rows.push(...(await ctx.db.query("billing_operations").withIndex("by_state_updated", (q) => q.eq("state", s)).take(limit)));
      return rows.sort((x, y) => (x.updated_at < y.updated_at ? -1 : 1)).slice(0, limit);
    };
    return {
      submit: ids(await ctx.db.query("billing_operations").withIndex("by_state_next", (q) => q.eq("state", "reserved").gt("next_attempt_at", "").lte("next_attempt_at", now)).take(limit)),
      stale_submitting: ids(await ctx.db.query("billing_operations").withIndex("by_state_updated", (q) => q.eq("state", "submitting").lt("updated_at", addMinutes(now, -5))).take(limit)),
      follow: ids(await byUpdated(["running", "stopping"])),
      settle: ids(await byUpdated(["completed", "failed", "canceled"])),
    };
  },
});

// ── operator tools (every action needs an actor and a reason) ──────────────

export const server_billing_admin_overview = internalMutation({
  args: { p_limit: oN },
  handler: async (ctx, a) => {
    const limit = clampLimit(a.p_limit, 200);
    const now = nowIso();
    const emailOf = async (id: Id<"users"> | null) => (id ? ((await ctx.db.get(id))?.email ?? null) : null);
    const c = await controlsRow(ctx);
    const incidents = await ctx.db.query("billing_incidents").withIndex("by_status_created", (q) => q.eq("status", "open")).order("desc").take(limit);
    const shortfalls = await ctx.db.query("billing_shortfalls").withIndex("by_status_created", (q) => q.eq("status", "open")).order("desc").take(limit);
    const frozen = await ctx.db.query("billing_accounts").withIndex("by_frozen", (q) => q.eq("frozen", true)).take(1000);
    const ops: Doc<"billing_operations">[] = [];
    for (const s of ["submission_uncertain", "reconciling", "stopping", "completed", "failed", "canceled"] as const) {
      ops.push(...(await ctx.db.query("billing_operations").withIndex("by_state_updated", (q) => q.eq("state", s)).take(limit)));
    }
    ops.push(...(await ctx.db.query("billing_operations").withIndex("by_state_updated", (q) => q.eq("state", "reserved")).take(1000)).filter((o) => o.attempts > 0));
    ops.push(...(await ctx.db.query("billing_operations").withIndex("by_state_updated", (q) => q.eq("state", "running")).take(1000)).filter((o) => o.delivery_attempts > 0));
    ops.push(...(await ctx.db.query("billing_operations").withIndex("by_state_updated", (q) => q.eq("state", "submitting").lt("updated_at", addMinutes(now, -5))).take(limit)));
    ops.sort((x, y) => (x.updated_at < y.updated_at ? -1 : 1));
    const events: Doc<"billing_provider_events">[] = [];
    for (const s of ["pending_retry", "needs_review"] as const) events.push(...(await ctx.db.query("billing_provider_events").withIndex("by_status_received", (q) => q.eq("status", s)).take(limit)));
    events.sort((x, y) => (x.received_at < y.received_at ? -1 : 1));
    const since = addDays(now, -30);
    const failures = await ctx.db.query("billing_payment_failures").withIndex("by_occurred", (q) => q.gt("occurred_at", since)).order("desc").take(limit);
    const pastDue: Doc<"billing_subscriptions">[] = [];
    for (const s of ["past_due", "unpaid"] as const) pastDue.push(...(await ctx.db.query("billing_subscriptions").withIndex("by_status_period", (q) => q.eq("status", s)).take(1000)));
    const checks = await ctx.db.query("billing_provider_checks").withIndex("by_created", (q) => q.gt("created_at", since)).take(100000);
    const days = new Map<string, { day: string; provider: string; checks: number; expected: number; observed: number; unexplained: number }>();
    for (const ch of checks) {
      const key = `${ch.created_at.slice(0, 10)}|${ch.provider}`;
      const d = days.get(key) ?? { day: ch.created_at.slice(0, 10), provider: ch.provider, checks: 0, expected: 0, observed: 0, unexplained: 0 };
      d.checks++; d.expected += ch.expected; d.observed += ch.observed; d.unexplained += Math.max(ch.difference, 0);
      days.set(key, d);
    }
    const overruns = (await ctx.db.query("billing_operations").withIndex("by_closed", (q) => q.gt("closed_at", since)).order("desc").take(10000))
      .filter((o) => o.overrun_generation > 0 || o.overrun_export > 0);
    return {
      controls: { id: c._id, ...rowJson(c) },
      incidents: await Promise.all(incidents.map(async (i) => ({ ...rowJson(i), email: await emailOf(i.user_id) }))),
      shortfalls: await Promise.all(shortfalls.map(async (s) => ({ ...rowJson(s), email: await emailOf(s.user_id) }))),
      frozen: await Promise.all(frozen.map(async (f) => ({ user_id: f.user_id, email: await emailOf(f.user_id), reason: f.frozen_reason, since: f.frozen_at }))),
      operations: await Promise.all(ops.slice(0, limit).map(async (o) => ({ ...(await operationJson(ctx, o)), email: await emailOf(o.user_id) }))),
      events: events.slice(0, limit).map((e) => ({ id: e._id, provider: e.provider, event_name: e.event_name, status: e.status, attempts: e.attempts, last_error: e.last_error, received_at: e.received_at })),
      payment_failures: await Promise.all(failures.map(async (f) => ({
        id: f._id, email: await emailOf(f.user_id), reason: f.reason, attempt: f.attempt, amount_cents: f.amount_cents, currency: f.currency, code: f.failure_code,
        final: f.final, next_retry_at: f.next_retry_at, occurred_at: f.occurred_at,
      }))),
      past_due: await Promise.all(pastDue.map(async (s) => ({ email: await emailOf(s.user_id), plan_id: s.plan_id, status: s.status, payment_method_status: s.payment_method_status, since: s.last_payment_failed_at }))),
      provider_checks: [...days.values()].sort((x, y) => (x.day > y.day ? -1 : 1)),
      overruns: await Promise.all(overruns.map(async (o) => ({
        operation_id: o._id, email: await emailOf(o.user_id), provider: o.provider, generation: o.overrun_generation, export: o.overrun_export, estimate: o.provider_estimate, at: o.closed_at,
      }))),
    };
  },
});

export const server_billing_admin_set_controls = internalMutation({
  args: { p_blocked: oB, p_reason: oS, p_actor: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const c = await controlsRow(ctx);
    await ctx.db.patch("billing_controls", c._id, { submissions_blocked: a.p_blocked ?? false, reason: left(a.p_reason, 500)!, updated_by: a.p_actor!, updated_at: nowIso() });
    await audit(ctx, a.p_actor!, a.p_blocked ? "block_submissions" : "allow_submissions", null, a.p_reason!, {});
    return rowJson((await ctx.db.get(c._id))!);
  },
});

/** Positive: a new adjustment lot. Negative: removes unreserved credits, oldest first. */
export const server_billing_admin_adjust = internalMutation({
  args: { p_user_id: S, p_unit: oS, p_amount: oN, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    if ((a.p_unit !== "generation" && a.p_unit !== "export") || a.p_amount == null || a.p_amount === 0 || !Number.isInteger(a.p_amount)) fail("invalid adjustment", "22023");
    const unit = a.p_unit as Unit;
    const acct = await lockAccount(ctx, a.p_user_id);
    const userId = acct.user_id;
    if (a.p_amount > 0) {
      await grantLot(ctx, userId, unit, "adjustment", null, null, a.p_amount, a.p_actor!, `Operator adjustment: ${a.p_reason}`);
    } else {
      const t = await totals(ctx, userId, unit);
      if (t.remaining - t.reserved < -a.p_amount) return { ok: false, code: "insufficient_available", available: t.remaining - t.reserved };
      let leftToTake = -a.p_amount;
      for (const lot of await lotsOf(ctx, userId, unit)) {
        if (leftToTake === 0) break;
        if (lot.unspent - lot.reserved <= 0) continue;
        const take = Math.min(lot.unspent - lot.reserved, leftToTake);
        await patchLot(ctx, lot._id, (l) => ({ unspent: l.unspent - take, revoked: l.revoked + take }));
        await log(ctx, userId, unit, "adjust", -take, 0, lot._id, null, null, a.p_actor!, `Operator adjustment: ${a.p_reason}`);
        leftToTake -= take;
      }
    }
    await audit(ctx, a.p_actor!, "adjust", userId, a.p_reason!, { unit, amount: a.p_amount });
    return { ok: true, balance: await balanceJson(ctx, userId, unit) };
  },
});

export const server_billing_admin_resolve_incident = internalMutation({
  args: { p_incident_id: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const i = await byRef(ctx, "billing_incidents", a.p_incident_id);
    if (!i || i.status !== "open") return { ok: false, code: "not_open" };
    await ctx.db.patch("billing_incidents", i._id, { status: "resolved", resolved_by: a.p_actor!, resolved_reason: left(a.p_reason, 500), resolved_at: nowIso() });
    await audit(ctx, a.p_actor!, "resolve_incident", i._id, a.p_reason!, {});
    return { ok: true };
  },
});

export const server_billing_admin_resolve_shortfall = internalMutation({
  args: { p_shortfall_id: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const s = await byRef(ctx, "billing_shortfalls", a.p_shortfall_id);
    if (!s) return { ok: false, code: "not_found" };
    await lockAccount(ctx, s.user_id);
    if (s.status !== "open") return { ok: false, code: "not_open" };
    await ctx.db.patch("billing_shortfalls", s._id, { status: "resolved", resolution: left(a.p_reason, 500), resolved_by: a.p_actor!, resolved_at: nowIso() });
    await audit(ctx, a.p_actor!, "resolve_shortfall", s._id, a.p_reason!, { amount: s.amount, unit: s.unit });
    return { ok: true };
  },
});

export const server_billing_admin_freeze = internalMutation({
  args: { p_user_id: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const acct = await lockAccount(ctx, a.p_user_id);
    await freeze(ctx, acct.user_id, a.p_reason!);
    await audit(ctx, a.p_actor!, "freeze", acct.user_id, a.p_reason!, {});
    return { ok: true };
  },
});

/** Unfreezing needs every shortfall and account-blocking incident resolved first. */
export const server_billing_admin_unfreeze = internalMutation({
  args: { p_user_id: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const acct = await lockAccount(ctx, a.p_user_id);
    if (await ctx.db.query("billing_shortfalls").withIndex("by_user_status", (q) => q.eq("user_id", acct.user_id).eq("status", "open")).first()) return { ok: false, code: "shortfall_open" };
    const open = await ctx.db.query("billing_incidents").withIndex("by_user_status", (q) => q.eq("user_id", acct.user_id).eq("status", "open")).take(1000);
    if (open.some((i) => i.blocks_account)) return { ok: false, code: "incident_open" };
    await ctx.db.patch("billing_accounts", acct._id, { frozen: false, frozen_reason: null, frozen_at: null, updated_at: nowIso() });
    await audit(ctx, a.p_actor!, "unfreeze", acct.user_id, a.p_reason!, {});
    return { ok: true };
  },
});

/** After checking the provider's records: the request never arrived → release everything. */
export const server_billing_admin_release_unsent = internalMutation({
  args: { p_operation_id: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    await lockAccount(ctx, op.user_id);
    if ((op.state !== "submission_uncertain" && op.state !== "submitting") || op.provider_job_id !== null) return { ok: false, code: "invalid_state", state: op.state };
    await releaseOperation(ctx, op._id, a.p_actor!, `Operator confirmed it never reached the provider: ${a.p_reason}`);
    await resolveIncidents(ctx, op._id, ["uncertain_submission", "stuck_operation"], a.p_actor!, a.p_reason!);
    await audit(ctx, a.p_actor!, "release_unsent", op._id, a.p_reason!, {});
    return { ok: true };
  },
});

/** After checking the provider's records: enter the job's real final usage and settle it. */
export const server_billing_admin_settle_manual = internalMutation({
  args: { p_operation_id: S, p_generation: oN, p_export: oN, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    if (a.p_generation == null || a.p_export == null || a.p_generation < 0 || a.p_export < 0) fail("invalid usage", "22023");
    const op = await opByRef(ctx, a.p_operation_id);
    if (!op) return { ok: false, code: "not_found" };
    await lockAccount(ctx, op.user_id);
    if (!["completed", "failed", "canceled", "reconciling", "submission_uncertain", "stopping", "running"].includes(op.state)) return { ok: false, code: "invalid_state", state: op.state };
    const now = nowIso();
    const ref = `operator:${now.replace(/[-:.TZ]/g, "")}000`; // to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS')
    // The operator's figures are recorded alongside the provider's and take precedence over them.
    await ctx.db.patch("billing_operations", op._id, { state: "reconciling", usage_conflict: false, updated_at: now });
    for (const [unit, q] of [["generation", a.p_generation], ["export", a.p_export]] as const) {
      await ctx.db.insert("billing_usage_reports", { operation_id: op._id, unit, mode: "cumulative", source: "operator", source_ref: ref, quantity: q, final: true, actor: a.p_actor!, reported_at: now, legacy_id: null });
    }
    await audit(ctx, a.p_actor!, "settle_manual", op._id, a.p_reason!, { generation: a.p_generation, export: a.p_export });
    await resolveIncidents(ctx, op._id, ["uncertain_submission", "stuck_operation", "missing_usage", "conflicting_usage"], a.p_actor!, a.p_reason!);
    return settle(ctx, op._id, a.p_actor!);
  },
});

/** Incidents found outside the database (e.g. a payment that doesn't match its plan). */
export const server_billing_report_incident = internalMutation({
  args: { p_kind: S, p_severity: S, p_user_id: oS, p_freeze: oB, p_details: oA, p_dedupe_key: oS },
  handler: async (ctx, a) => {
    let userId: Id<"users"> | null = null;
    if (a.p_user_id != null) userId = (await userByRef(ctx, a.p_user_id))?._id ?? null;
    if (userId && a.p_freeze) {
      await lockAccount(ctx, userId);
      const note = (a.p_details as Record<string, unknown> | null)?.note;
      await freeze(ctx, userId, typeof note === "string" ? note : "Frozen pending review of a billing incident.");
    }
    const id = await raiseIncident(ctx, a.p_kind as Doc<"billing_incidents">["kind"], a.p_severity as "warning" | "critical", userId, null, null, a.p_freeze ?? false, a.p_details ?? {}, a.p_dedupe_key ?? null);
    return { ok: true, incident_id: id };
  },
});

/** Every rule above, re-checked from first principles. Empty array = consistent. Scans the billing tables (operator tool). */
export const server_billing_check_invariants = internalQuery({
  args: {},
  handler: async (ctx) => {
    const v: Record<string, unknown>[] = [];
    const lots = await ctx.db.query("billing_lots").take(100000);
    const reservations = await ctx.db.query("billing_reservations").take(100000);
    const resLots = await ctx.db.query("billing_reservation_lots").take(100000);
    const resById = new Map(reservations.map((r) => [r._id as string, r]));
    const held = new Map<string, number>();
    for (const rl of resLots) if (resById.get(rl.reservation_id)?.status === "held") held.set(rl.lot_id, (held.get(rl.lot_id) ?? 0) + rl.amount - rl.consumed - rl.released);
    for (const l of lots) if (l.reserved !== (held.get(l._id) ?? 0)) v.push({ check: "lot_reserved_matches_reservations", lot_id: l._id, lot: l.reserved, held: held.get(l._id) ?? null });
    const ledger = await ctx.db.query("billing_ledger").take(100000);
    const sums = new Map<string, { user_id: string; unit: string; lr: number; lu: number; lres: number; lrv: number }>();
    const at = (user: string, unit: string) => {
      const k = `${user}|${unit}`;
      if (!sums.has(k)) sums.set(k, { user_id: user, unit, lr: 0, lu: 0, lres: 0, lrv: 0 });
      return sums.get(k)!;
    };
    for (const l of ledger) { const s = at(l.user_id, l.unit); s.lr += l.amount; s.lres += l.reserved_delta; }
    for (const l of lots) { const s = at(l.user_id, l.unit); s.lu += l.unspent; s.lrv += l.reserved; }
    for (const s of sums.values()) {
      if (s.lr !== s.lu || s.lres !== s.lrv) v.push({ check: "ledger_matches_lots", user_id: s.user_id, unit: s.unit, ledger_remaining: s.lr, lots_remaining: s.lu, ledger_reserved: s.lres, lots_reserved: s.lrv });
    }
    for (const r of reservations) {
      const parts = resLots.filter((x) => x.reservation_id === r._id);
      if (!parts.length) continue;
      const sum = (k: "amount" | "consumed" | "released") => parts.reduce((s, x) => s + x[k], 0);
      if (sum("amount") !== r.amount || sum("consumed") !== r.consumed || sum("released") !== r.released) v.push({ check: "reservation_lots_sum", reservation_id: r._id });
    }
    const ops = await ctx.db.query("billing_operations").take(100000);
    for (const o of ops) {
      const rs = reservations.filter((r) => r.operation_id === o._id);
      const closed = o.state === "settled" || o.state === "released";
      if (closed && rs.some((r) => r.status === "held")) v.push({ check: "closed_operation_holds_nothing", operation_id: o._id });
      if (!closed && rs.some((r) => r.status !== "held")) v.push({ check: "open_operation_keeps_reservation", operation_id: o._id });
    }
    for (const l of lots) if (l.revoked_at !== null && l.unspent - l.reserved > 0) v.push({ check: "revoked_lot_has_free_credits", lot_id: l._id });
    const active = new Map<string, number>();
    for (const o of ops) if (isActiveState(o.state)) active.set(o.user_id, (active.get(o.user_id) ?? 0) + 1);
    for (const [user, n] of active) if (n > 1) v.push({ check: "one_active_job", user_id: user, active: n });
    for (const l of lots) if (l.kind !== "adjustment" && (l.payment_id === null || !(await ctx.db.get(l.payment_id)))) v.push({ check: "grant_without_payment", lot_id: l._id });
    const shortUsers = new Set((await ctx.db.query("billing_shortfalls").withIndex("by_status_created", (q) => q.eq("status", "open")).take(100000)).map((s) => s.user_id));
    for (const u of shortUsers) {
      const acct = await account(ctx, u);
      if (acct && !acct.frozen) v.push({ check: "shortfall_not_frozen", user_id: u });
    }
    return v;
  },
});
