import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { CLAUDE_MODELS, OPUS, SONNET } from "../../src/lib/claude/models.ts";
import { addDays, dayStart, daysLeftInMonth, fail, fromMicro, nextDay, nowIso, utcDay } from "./util";

/** Claude studio helpers: the `claude` schema's internal functions (claude.*) from the migrations. */

export { CLAUDE_MODELS, OPUS, SONNET };
export const PLANS = ["take", "scene", "sequence", "feature", "studio"] as const;
export type Plan = (typeof PLANS)[number];
const isPlan = (p: string | null | undefined): p is Plan => PLANS.includes(p as Plan);

/** Monthly credits per plan, in tenths (20261023120000: 10 · 24 · 64 · 200 · 540). */
export function planTenths(p: string | null | undefined): number | null {
  return ({ take: 100, scene: 240, sequence: 640, feature: 2000, studio: 5400 } as Record<string, number>)[p ?? ""] ?? null;
}
export function exportLimit(p: string | null | undefined): number {
  return ({ take: 3, scene: 5, sequence: 10, feature: 25, studio: 60 } as Record<string, number>)[p ?? ""] ?? 3;
}
export const byokPlan = (p: string | null | undefined) => p === "sequence" || p === "feature" || p === "studio";

type Ctx = QueryCtx | MutationCtx;

export function refuse(code: string, reason: string, extra: Record<string, unknown> = {}) {
  return { ok: false as const, code, reason, ...extra };
}

// ── settings ───────────────────────────────────────────────────────────────
export async function setting(ctx: Ctx, key: string): Promise<Doc<"claude_settings"> | null> {
  return ctx.db.query("claude_settings").withIndex("by_key", (q) => q.eq("key", key)).unique();
}
export async function putSetting(ctx: MutationCtx, key: string, value: string, actor: string) {
  const s = await setting(ctx, key);
  const row = { key, value, updated_at: nowIso(), updated_by: actor };
  if (s) await ctx.db.replace("claude_settings", s._id, row);
  else await ctx.db.insert("claude_settings", row);
}
/** The ceiling in micro-USD, or null when SPEND_CEILING_USD isn't a positive number. */
export async function ceilingMicro(ctx: Ctx): Promise<number | null> {
  const s = await setting(ctx, "SPEND_CEILING_USD");
  if (!s || !/^[0-9]{1,9}(\.[0-9]{1,6})?$/.test(s.value)) return null;
  const [whole, frac = ""] = s.value.split(".");
  const micro = Number(whole) * 1_000_000 + Number(frac.padEnd(6, "0"));
  return micro > 0 ? micro : null;
}

// ── spend governor ─────────────────────────────────────────────────────────
export type MonthRow = Pick<Doc<"claude_spend_months">, "month" | "month_spend_micro" | "reserved_micro"> & { _id?: Id<"claude_spend_months"> };

/** claude.lock_month: the month's spend row, created on first use. Reading it puts every admission in conflict (serialised). */
export async function lockMonth(ctx: MutationCtx, month: string): Promise<Doc<"claude_spend_months">> {
  const m = await ctx.db.query("claude_spend_months").withIndex("by_month", (q) => q.eq("month", month)).unique();
  if (m) return m;
  const id = await ctx.db.insert("claude_spend_months", { month, month_spend_micro: 0, reserved_micro: 0, updated_at: nowIso() });
  return (await ctx.db.get(id))!;
}
export async function spendDay(ctx: Ctx, day: string) {
  return ctx.db.query("claude_spend_days").withIndex("by_day", (q) => q.eq("day", day)).unique();
}
export async function ensureDay(ctx: MutationCtx, day: string): Promise<Doc<"claude_spend_days">> {
  const d = await spendDay(ctx, day);
  if (d) return d;
  const id = await ctx.db.insert("claude_spend_days", { day, spend_micro: 0, reserved_micro: 0, updated_at: nowIso() });
  return (await ctx.db.get(id))!;
}

export type GovernorState = {
  ceiling: number | null; used: number; days: number; today: number; cap: number | null; ratio: number | null;
  mode: "stopped" | "low_balance" | "normal"; stopReason: "ceiling_not_set" | "ceiling_reached" | null;
};

/** claude.state. All amounts in micro-USD; the daily cap is rounded to the micro-dollar like round(v_cap, 6). */
export async function governorState(ctx: Ctx, m: MonthRow, day: string): Promise<GovernorState> {
  const ceiling = await ceilingMicro(ctx);
  const used = m.month_spend_micro + m.reserved_micro;
  const days = daysLeftInMonth(day);
  const d = await spendDay(ctx, day);
  const today = d ? d.spend_micro + d.reserved_micro : 0;
  let ratio: number | null = null;
  let cap: number | null = null;
  let mode: GovernorState["mode"] = "stopped";
  let stopReason: GovernorState["stopReason"] = "ceiling_not_set";
  if (ceiling !== null) {
    ratio = used / ceiling;
    cap = Math.round((Math.max(ceiling - used, 0) / days) * 1.5);
    // exact integer comparisons for the thresholds (used/ceiling ≥ 1, ≥ 0.7)
    if (used >= ceiling) { mode = "stopped"; stopReason = "ceiling_reached"; }
    else if (used * 10 >= ceiling * 7) { mode = "low_balance"; stopReason = null; }
    else { mode = "normal"; stopReason = null; }
  }
  return { ceiling, used, days, today, cap, ratio, mode, stopReason };
}

export function stateJson(m: MonthRow, day: string, s: GovernorState) {
  return {
    month: m.month, day, ceiling_usd: fromMicro(s.ceiling), month_spend_usd: fromMicro(m.month_spend_micro), reserved_usd: fromMicro(m.reserved_micro),
    used_ratio: s.ratio === null ? null : Math.round(s.ratio * 1e6) / 1e6, days_remaining: s.days, daily_cap_usd: fromMicro(s.cap),
    today_used_usd: fromMicro(s.today), mode: s.mode, stop_reason: s.stopReason,
  };
}

/** server_claude_governor's read: the current month (zeros when it has no row yet). */
export async function governorNow(ctx: Ctx) {
  const day = utcDay();
  const month = `${day.slice(0, 7)}-01`;
  const row = await ctx.db.query("claude_spend_months").withIndex("by_month", (q) => q.eq("month", month)).unique();
  const m: MonthRow = row ?? { month, month_spend_micro: 0, reserved_micro: 0 };
  return stateJson(m, day, await governorState(ctx, m, day));
}

// ── wallets and the credit ledger ──────────────────────────────────────────
export async function wallet(ctx: Ctx, userId: Id<"users">) {
  return ctx.db.query("claude_wallets").withIndex("by_user", (q) => q.eq("user_id", userId)).unique();
}
/** claude.lock_wallet: created empty on first use (there is no free tier). */
export async function lockWallet(ctx: MutationCtx, userId: Id<"users">): Promise<Doc<"claude_wallets">> {
  const w = await wallet(ctx, userId);
  if (w) return w;
  const id = await ctx.db.insert("claude_wallets", { user_id: userId, balance_tenths: 0, plan_tenths: 0, updated_at: nowIso() });
  return (await ctx.db.get(id))!;
}

type LedgerRefs = { job_id?: Id<"claude_jobs"> | null; plan?: Doc<"claude_credit_ledger">["plan"]; payment_ref?: string | null; project_ref?: string | null; epoch_job_id?: Id<"epoch_jobs"> | null; plan_part_tenths?: number };

/** Appends one claude_credit_ledger row (the table is append-only: nothing ever patches or deletes it). */
export async function ledgerRow(ctx: MutationCtx, userId: Id<"users">, entry: Doc<"claude_credit_ledger">["entry"], delta: number, after: number, refs: LedgerRefs, actor: string, reason: string) {
  if (delta === 0) fail("a ledger entry needs a non-zero change", "23514");
  if (after < 0) fail("balance_after must not be negative", "23514");
  if (entry === "grant" && (!refs.plan || !refs.payment_ref)) fail("a grant needs a plan and a payment reference", "23514");
  if ((entry === "charge" || entry === "refund") && !refs.job_id) fail("a charge or refund needs a job", "23514");
  if (entry === "project" && !refs.project_ref) fail("a project charge needs a project", "23514");
  if ((entry === "epoch" || entry === "epoch_refund") && !refs.epoch_job_id) fail("an Epoch entry needs its job", "23514");
  if (refs.project_ref && refs.project_ref.length > 40) fail("project_ref too long", "23514");
  // the partial unique indexes: one grant / revoke per payment, one charge / refund per job, one project charge, one Epoch charge / refund
  const once = async () => {
    if ((entry === "grant" || entry === "revoke") && refs.payment_ref)
      return ctx.db.query("claude_credit_ledger").withIndex("by_payment_entry", (q) => q.eq("payment_ref", refs.payment_ref!).eq("entry", entry)).first();
    if ((entry === "charge" || entry === "refund") && refs.job_id)
      return ctx.db.query("claude_credit_ledger").withIndex("by_job_entry", (q) => q.eq("job_id", refs.job_id!).eq("entry", entry)).first();
    if (entry === "project" && refs.project_ref)
      return ctx.db.query("claude_credit_ledger").withIndex("by_project_entry", (q) => q.eq("project_ref", refs.project_ref!).eq("entry", entry)).first();
    if ((entry === "epoch" || entry === "epoch_refund") && refs.epoch_job_id)
      return ctx.db.query("claude_credit_ledger").withIndex("by_epoch_job_entry", (q) => q.eq("epoch_job_id", refs.epoch_job_id!).eq("entry", entry)).first();
    return null;
  };
  if (await once()) fail(`duplicate ${entry} ledger entry`, "23505");
  await ctx.db.insert("claude_credit_ledger", {
    user_id: userId, entry, delta_tenths: delta, balance_after: after, job_id: refs.job_id ?? null, plan: refs.plan ?? null,
    payment_ref: refs.payment_ref ?? null, project_ref: refs.project_ref ?? null, epoch_job_id: refs.epoch_job_id ?? null,
    ...(refs.plan_part_tenths === undefined ? {} : { plan_part_tenths: refs.plan_part_tenths }), actor, reason, created_at: nowIso(), legacy_id: null,
  });
}

/**
 * claude.move_credits (20261019150000): a balance change and its ledger row together; never below zero.
 * plan_tenths: grants add to it, charges spend it first, a refund gives back as much of it as the charge took (credits that never expire stay so),
 * expiry/revocations move it, never above the balance.
 */
export async function moveCredits(ctx: MutationCtx, userId: Id<"users">, entry: Doc<"claude_credit_ledger">["entry"], delta: number, refs: LedgerRefs, actor: string, reason: string): Promise<number> {
  const w = await lockWallet(ctx, userId);
  const after = w.balance_tenths + delta;
  if (after < 0) fail("insufficient credits", "22023");
  let plan = w.plan_tenths;
  if (entry === "grant" || entry === "expire" || entry === "revoke") plan = w.plan_tenths + delta;
  else if (entry === "charge") {
    plan = Math.max(w.plan_tenths + delta, 0);
    refs = { ...refs, plan_part_tenths: w.plan_tenths - plan };
  } else if (entry === "refund") {
    const paid = refs.job_id ? await ctx.db.query("claude_credit_ledger").withIndex("by_job_entry", (q) => q.eq("job_id", refs.job_id!).eq("entry", "charge")).first() : null;
    plan = w.plan_tenths + (paid?.plan_part_tenths ?? delta);
  }
  plan = Math.min(Math.max(plan, 0), after);
  await ctx.db.patch("claude_wallets", w._id, { balance_tenths: after, plan_tenths: plan, updated_at: nowIso() });
  await ledgerRow(ctx, userId, entry, delta, after, refs, actor, reason);
  return after;
}

/** Studio / Epoch charge: plan credits are spent first (the inline update those functions do). */
export async function chargeInline(ctx: MutationCtx, w: Doc<"claude_wallets">, charge: number): Promise<number> {
  const after = w.balance_tenths - charge;
  if (after < 0) fail("insufficient credits", "23514");
  await ctx.db.patch("claude_wallets", w._id, { balance_tenths: after, plan_tenths: Math.min(Math.max(w.plan_tenths - charge, 0), after), updated_at: nowIso() });
  return after;
}

// ── plans and blocks ───────────────────────────────────────────────────────
const LIVE_FOR_PLAN = ["trialing", "active", "past_due"];

/** claude.current_plan (20261020120000): the live subscription's plan, else a plan grant of the last 35 days no ended subscription cancelled. */
export async function currentPlan(ctx: Ctx, userId: Id<"users">): Promise<Plan | null> {
  const subs = await ctx.db.query("billing_subscriptions").withIndex("by_user_updated", (q) => q.eq("user_id", userId)).order("desc").take(100);
  const live = subs.find((s) => LIVE_FOR_PLAN.includes(s.status) && isPlan(s.plan_id));
  if (live) return live.plan_id as Plan;
  const since = addDays(nowIso(), -35);
  const grants = await ctx.db
    .query("claude_credit_ledger")
    .withIndex("by_user_entry_created", (q) => q.eq("user_id", userId).eq("entry", "grant").gt("created_at", since))
    .order("desc")
    .take(100);
  const ended = subs.filter((s) => s.status === "canceled" || s.status === "expired" || s.status === "unpaid");
  for (const g of grants) {
    if (ended.some((s) => (s.ended_at ?? s.updated_at) >= g.created_at)) continue;
    // A plain credit top-up (no plan) says nothing about the plan: keep looking at older grants.
    if (g.plan == null) continue;
    return isPlan(g.plan) ? g.plan : (g.plan as Plan);
  }
  return null;
}

/** claude.payment_blocked: a subscription past due / unpaid, or whose latest first-month or renewal payment failed with no paid payment since. */
export async function paymentBlocked(ctx: Ctx, userId: Id<"users">): Promise<boolean> {
  const subs = await ctx.db.query("billing_subscriptions").withIndex("by_user_updated", (q) => q.eq("user_id", userId)).take(100);
  for (const s of subs) {
    if (s.status === "past_due" || s.status === "unpaid") return true;
    if (s.status !== "trialing" && s.status !== "active") continue;
    const lastPaid = await ctx.db.query("billing_payments").withIndex("by_subscription_paid", (q) => q.eq("subscription_id", s._id)).order("desc").first();
    const failures = await ctx.db
      .query("billing_payment_failures")
      .withIndex("by_subscription_occurred", (q) => (lastPaid ? q.eq("subscription_id", s._id).gt("occurred_at", lastPaid.paid_at) : q.eq("subscription_id", s._id)))
      .take(50);
    if (failures.some((f) => f.reason === "initial" || f.reason === "renewal")) return true;
  }
  return false;
}

/** Exports started today (UTC) that count against the daily limit (not BYOK, not failed or cancelled). */
export async function exportsToday(ctx: Ctx, userId: Id<"users">, day = utcDay()): Promise<number> {
  const rows = await ctx.db
    .query("claude_jobs")
    .withIndex("by_user_type_created", (q) => q.eq("user_id", userId).eq("job_type", "export").gte("created_at", dayStart(day)).lt("created_at", dayStart(nextDay(day))))
    .take(1000);
  return rows.filter((j) => !j.byok && j.status !== "failed" && j.status !== "cancelled").length;
}

// ── JSON shapes ────────────────────────────────────────────────────────────
/** claude.job_json (latest, 20261023120000). */
export function jobJson(j: Doc<"claude_jobs">) {
  const meta = (j.transcript_meta ?? null) as { language?: unknown; model?: unknown; preview_times?: unknown } | null;
  return {
    id: j._id, user_id: j.user_id, kind: j.kind, job_type: j.job_type, parent_job_id: j.parent_job_id, routed_model: j.routed_model, model: j.model,
    status: j.status, low_balance: j.low_balance, queued_reason: j.queued_reason, credits_tenths: j.credits_tenths, refunded: j.refunded,
    est_cost_usd: fromMicro(j.est_cost_micro), cost_usd: fromMicro(j.cost_micro), input: j.input, output: j.output, error: j.error,
    created_at: j.created_at, started_at: j.started_at, finished_at: j.finished_at, byok: j.byok, transcript_status: j.transcript_status,
    transcript_language: meta && typeof meta.language === "string" ? meta.language : null,
    transcript_model: meta && typeof meta.model === "string" ? meta.model : null,
    preview_times: meta && Array.isArray(meta.preview_times) ? meta.preview_times : null,
  };
}

/** What jobJson needs from a transcript object (->>'language', ->>'model', previews[].t). */
export function transcriptMeta(t: Record<string, unknown> | null) {
  if (!t) return null;
  const str = (x: unknown) => (x === null || x === undefined ? null : typeof x === "string" ? x : JSON.stringify(x));
  const previews = Array.isArray(t.previews) ? (t.previews as Record<string, unknown>[]).map((p) => (p && typeof p === "object" ? (p.t ?? null) : null)) : null;
  return { language: str(t.language), model: str(t.model), preview_times: previews && previews.length ? previews : null };
}

export async function transcriptOf(ctx: Ctx, jobId: Id<"claude_jobs">): Promise<Record<string, unknown> | null> {
  const t = await ctx.db.query("claude_transcripts").withIndex("by_job", (q) => q.eq("job_id", jobId)).unique();
  return t ? (JSON.parse(t.json) as Record<string, unknown>) : null;
}
export async function putTranscript(ctx: MutationCtx, jobId: Id<"claude_jobs">, t: Record<string, unknown>) {
  const row = await ctx.db.query("claude_transcripts").withIndex("by_job", (q) => q.eq("job_id", jobId)).unique();
  const json = JSON.stringify(t);
  if (row) await ctx.db.patch("claude_transcripts", row._id, { json });
  else await ctx.db.insert("claude_transcripts", { job_id: jobId, json });
  await ctx.db.patch("claude_jobs", jobId, { transcript_meta: transcriptMeta(t) });
}

/** claude.render_json (never the token hash or the spec). */
export function renderJson(r: Doc<"claude_renders">) {
  return {
    id: r._id, user_id: r.user_id, plan_job_id: r.plan_job_id, export_id: r.export_id, status: r.status, attempt: r.attempt, progress: r.progress,
    mock: r.mock, output_key: r.output_key, output_bytes: r.output_bytes, duration_s: r.duration_s, aspect: r.aspect, error: r.error,
    created_at: r.created_at, started_at: r.started_at, finished_at: r.finished_at, expires_at: r.expires_at,
  };
}

export const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
