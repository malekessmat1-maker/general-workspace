import type { Doc } from "../_generated/dataModel";
import { internalMutation, internalQuery, type QueryCtx } from "../_generated/server";
import { fail, left, normTime, nowIso, oN, oS, requireUser, rowJson, S, N } from "../lib/util";

/** Kashier's tables (20261021120000): hosted checkouts, saved card tokens and renewal attempts. */

const PLANS = ["take", "scene", "sequence", "feature", "studio"];
const SUB_REF = /^ksub_[a-z0-9]{16,40}$/;

const checkout = (ctx: QueryCtx, order: string) => ctx.db.query("kashier_checkouts").withIndex("by_order_id", (q) => q.eq("order_id", order)).unique();
const card = (ctx: QueryCtx, ref: string) => ctx.db.query("kashier_cards").withIndex("by_subscription_ref", (q) => q.eq("subscription_ref", ref)).unique();
const renewal = (ctx: QueryCtx, order: string) => ctx.db.query("kashier_renewals").withIndex("by_order_id", (q) => q.eq("order_id", order)).unique();
const attempts = (ctx: QueryCtx, ref: string, periodEnd: string) =>
  ctx.db.query("kashier_renewals").withIndex("by_ref_period", (q) => q.eq("subscription_ref", ref).eq("period_end", periodEnd)).take(100);
const kashierJson = <T extends Doc<"kashier_checkouts"> | Doc<"kashier_cards"> | Doc<"kashier_renewals">>(d: T) => {
  const { id, ...rest } = rowJson(d);
  void id;
  return rest;
};

export const server_billing_kashier_checkout_create = internalMutation({
  args: { p_order_id: S, p_kind: S, p_user_id: S, p_plan_id: S, p_amount_cents: N, p_currency: S, p_subscription_ref: S, p_period_end: oS },
  handler: async (ctx, a) => {
    if (!/^era-[sf]-[a-z0-9-]{8,60}$/.test(a.p_order_id) || (a.p_kind !== "subscribe" && a.p_kind !== "recover") || !PLANS.includes(a.p_plan_id)
      || !(a.p_amount_cents > 0) || !/^[A-Z]{3}$/.test(a.p_currency) || !SUB_REF.test(a.p_subscription_ref)) fail("invalid checkout", "23514");
    if (await checkout(ctx, a.p_order_id)) fail("duplicate order id", "23505");
    const user = await requireUser(ctx, a.p_user_id);
    await ctx.db.insert("kashier_checkouts", {
      order_id: a.p_order_id, kind: a.p_kind, user_id: user._id, plan_id: a.p_plan_id as Doc<"kashier_checkouts">["plan_id"], amount_cents: a.p_amount_cents,
      currency: a.p_currency, subscription_ref: a.p_subscription_ref, period_end: normTime(a.p_period_end), status: "open", created_at: nowIso(), paid_at: null,
    });
    return { ok: true };
  },
});

export const server_billing_kashier_checkout = internalQuery({
  args: { p_order_id: S },
  handler: async (ctx, a) => {
    const c = await checkout(ctx, a.p_order_id);
    return c ? kashierJson(c) : null;
  },
});

export const server_billing_kashier_checkout_paid = internalMutation({
  args: { p_order_id: S },
  handler: async (ctx, a) => {
    const c = await checkout(ctx, a.p_order_id);
    if (!c) return { ok: false };
    await ctx.db.patch("kashier_checkouts", c._id, { status: "paid", paid_at: c.paid_at ?? nowIso() });
    return { ok: true };
  },
});

export const server_billing_kashier_card_save = internalMutation({
  args: { p_subscription_ref: S, p_user_id: S, p_customer_reference: S, p_card_token: oS, p_agreement_id: oS, p_masked_card: oS },
  handler: async (ctx, a) => {
    const user = await requireUser(ctx, a.p_user_id);
    const c = await card(ctx, a.p_subscription_ref);
    if (c && c.user_id !== user._id) fail("subscription belongs to another account", "42501");
    if (c) {
      await ctx.db.patch("kashier_cards", c._id, {
        card_token: a.p_card_token ?? c.card_token, agreement_id: a.p_agreement_id ?? c.agreement_id, masked_card: a.p_masked_card ?? c.masked_card, updated_at: nowIso(),
      });
    } else {
      if (!SUB_REF.test(a.p_subscription_ref) || a.p_customer_reference.length < 1 || a.p_customer_reference.length > 100) fail("invalid card", "23514");
      await ctx.db.insert("kashier_cards", {
        subscription_ref: a.p_subscription_ref, user_id: user._id, customer_reference: a.p_customer_reference, card_token: a.p_card_token ?? null,
        agreement_id: a.p_agreement_id ?? null, masked_card: a.p_masked_card ?? null, updated_at: nowIso(),
      });
    }
    return { ok: true };
  },
});

export const server_billing_kashier_card = internalQuery({
  args: { p_subscription_ref: S },
  handler: async (ctx, a) => {
    const c = await card(ctx, a.p_subscription_ref);
    return c ? kashierJson(c) : null;
  },
});

/** Kashier subscriptions whose paid period has ended (to renew, or to end), with this period's attempts so far. */
export const server_billing_kashier_due = internalQuery({
  args: { p_now: S, p_limit: oN },
  handler: async (ctx, a) => {
    const now = normTime(a.p_now)!;
    const limit = Math.max(Math.min(a.p_limit ?? 50, 500), 1);
    const subs: Doc<"billing_subscriptions">[] = [];
    for (const status of ["active", "past_due", "trialing"] as const) {
      subs.push(...(await ctx.db.query("billing_subscriptions").withIndex("by_provider_status_period", (q) => q.eq("provider", "kashier").eq("status", status).gt("current_period_end", "").lte("current_period_end", now)).take(limit)));
    }
    subs.sort((x, y) => (x.current_period_end! < y.current_period_end! ? -1 : 1));
    const out = [];
    for (const s of subs.slice(0, limit)) {
      const c = await card(ctx, s.provider_subscription_id);
      const rows = await attempts(ctx, s.provider_subscription_id, s.current_period_end!);
      const open = rows.find((r) => r.state === "pending" || r.state === "unknown") ?? null;
      out.push({
        subscription_ref: s.provider_subscription_id, user_id: s.user_id, plan_id: s.plan_id, status: s.status, current_period_end: s.current_period_end,
        cancel_at_period_end: s.cancel_at_period_end, customer_reference: c?.customer_reference ?? null, card_token: c?.card_token ?? null, agreement_id: c?.agreement_id ?? null,
        failed_attempts: rows.filter((r) => r.state === "failed").length,
        last_attempt_at: rows.length ? rows.map((r) => r.created_at).sort().slice(-1)[0] : null,
        open_attempt: open?.order_id ?? null, open_since: open?.created_at ?? null,
      });
    }
    return out;
  },
});

/** Starts one renewal attempt. Refused while another attempt for the period is open, or once it is paid. */
export const server_billing_kashier_renewal_begin = internalMutation({
  args: { p_order_id: S, p_subscription_ref: S, p_period_end: S, p_attempt: N, p_amount_cents: N },
  handler: async (ctx, a) => {
    const period = normTime(a.p_period_end)!;
    const rows = await attempts(ctx, a.p_subscription_ref, period);
    if (rows.some((r) => r.state === "pending" || r.state === "unknown" || r.state === "paid")) return { ok: false, code: "attempt_open_or_paid" };
    // on conflict do nothing: the same order id, or the same attempt number for the period
    if ((await renewal(ctx, a.p_order_id)) || rows.some((r) => r.attempt === a.p_attempt)) return { ok: false };
    if (!/^era-r-[a-z0-9-]{8,60}$/.test(a.p_order_id) || !(a.p_attempt >= 1 && a.p_attempt <= 10) || !(a.p_amount_cents > 0)) fail("invalid renewal", "23514");
    if (!(await card(ctx, a.p_subscription_ref))) fail("unknown Kashier subscription", "23503");
    await ctx.db.insert("kashier_renewals", {
      order_id: a.p_order_id, subscription_ref: a.p_subscription_ref, period_end: period, attempt: a.p_attempt, amount_cents: a.p_amount_cents, state: "pending",
      detail: null, created_at: nowIso(), finished_at: null,
    });
    return { ok: true };
  },
});

/** Records an attempt's outcome. A final state is never changed back; an unknown outcome is settled by what Kashier reports. */
export const server_billing_kashier_renewal_finish = internalMutation({
  args: { p_order_id: S, p_state: S, p_detail: oS },
  handler: async (ctx, a) => {
    if (!["paid", "failed", "unknown"].includes(a.p_state)) fail("invalid state", "22023");
    let r = await renewal(ctx, a.p_order_id);
    if (!r) return { ok: false, code: "not_found" };
    if (r.state === "paid" || r.state === "failed") return { ok: true, changed: false, state: r.state, renewal: kashierJson(r) };
    if (a.p_state === "paid") {
      const paid = (await attempts(ctx, r.subscription_ref, r.period_end)).some((x) => x._id !== r!._id && x.state === "paid");
      if (paid) fail("this period is already paid", "23505");
    }
    await ctx.db.patch("kashier_renewals", r._id, { state: a.p_state as Doc<"kashier_renewals">["state"], detail: left(a.p_detail, 500), finished_at: a.p_state === "unknown" ? null : nowIso() });
    r = (await ctx.db.get(r._id))!;
    return { ok: true, changed: true, state: r.state, renewal: kashierJson(r) };
  },
});

/** The renewal attempt for a period still waiting for Kashier's answer, if any. */
export const server_billing_kashier_open_attempt = internalQuery({
  args: { p_subscription_ref: S, p_period_end: S },
  handler: async (ctx, a) => {
    const rows = await attempts(ctx, a.p_subscription_ref, normTime(a.p_period_end)!);
    return rows.find((r) => r.state === "pending" || r.state === "unknown")?.order_id ?? null;
  },
});

export const server_billing_kashier_renewal = internalQuery({
  args: { p_order_id: S },
  handler: async (ctx, a) => {
    const r = await renewal(ctx, a.p_order_id);
    return r ? kashierJson(r) : null;
  },
});
