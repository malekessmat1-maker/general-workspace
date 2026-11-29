import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import {
  byokPlan, chargeInline, CLAUDE_MODELS, currentPlan, ensureDay, exportLimit, exportsToday, governorNow, governorState, isObject, jobJson, ledgerRow,
  lockMonth, lockWallet, moveCredits, OPUS, paymentBlocked, planTenths, putSetting, putTranscript, refuse, renderJson, setting, SONNET, transcriptMeta,
  transcriptOf, wallet,
} from "../lib/claude";
import {
  A, addHours, addMinutes, assertActor, B, byRef, dayStart, fail, fromMicro, left, monthOf, N, nextDay, nowIso, oA, oB, oN, oS, S, toMicro,
  userByRef, utcDay, requireUser,
} from "../lib/util";

/**
 * Claude studio RPCs (server_claude_*, server_create_project): token-gated SECURITY DEFINER functions in Postgres,
 * internal functions here (reached through gateway.ts with ERA_SERVER_TOKEN). Each one is a single Convex mutation,
 * so everything the SQL did under its locks (month row, wallet row) happens in one serializable transaction.
 */

const KINDS = ["caption_only", "full_motion", "hybrid", "other"] as const;
const TYPES = ["export", "revision", "analysis"] as const;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,80}$/;
const TOKEN_HASH = /^[0-9a-f]{64}$/;
const SNAPSHOT = /^snap_[A-Za-z0-9]{8,64}$/;
const clampLimit = (x: number | null | undefined, dflt: number, max: number) => Math.max(Math.min(x ?? dflt, max), 1);

const jobByRef = (ctx: QueryCtx, ref: string | null | undefined) => byRef(ctx, "claude_jobs", ref);

// ── admission ──────────────────────────────────────────────────────────────

const startArgs = {
  p_user_id: S, p_kind: oS, p_job_type: oS, p_parent_job_id: oS, p_model: oS, p_est: oA, p_allow_downgrade: oB, p_input: oA,
  p_client_request_id: oS, p_byok: oB,
};
type StartArgs = { p_user_id: string; p_kind?: string | null; p_job_type?: string | null; p_parent_job_id?: string | null; p_model?: string | null;
  p_est?: unknown; p_allow_downgrade?: boolean | null; p_input?: unknown; p_client_request_id?: string | null; p_byok?: boolean | null };

/** claude.start_job_admit (20261023120000). */
async function admit(ctx: MutationCtx, user: Doc<"users">, a: StartArgs) {
  if (!a.p_kind || !KINDS.includes(a.p_kind as never)) fail("unknown kind", "22023");
  if (!a.p_job_type || !TYPES.includes(a.p_job_type as never)) fail("unknown job type", "22023");
  if (!a.p_model || !CLAUDE_MODELS.includes(a.p_model as never)) fail("unknown model", "22023");
  if (a.p_job_type === "revision" && a.p_model === OPUS) fail("revisions run on Sonnet or Haiku", "22023");
  if ((a.p_job_type === "revision") !== (a.p_parent_job_id != null)) fail("only a revision has a parent export", "22023");
  if (!isObject(a.p_input)) fail("input is required", "22023");
  if (!isObject(a.p_est)) fail("estimates are required", "22023");
  if (a.p_client_request_id != null && !REQUEST_ID.test(a.p_client_request_id)) fail("invalid request id", "22023");
  const kind = a.p_kind as Doc<"claude_jobs">["kind"];
  const jobType = a.p_job_type as Doc<"claude_jobs">["job_type"];
  const est = a.p_est as Record<string, unknown>;
  const byok = a.p_byok ?? false;

  // A repeated request (same key) gets the job it already started; checked before the limits.
  if (a.p_client_request_id != null) {
    const dup = await ctx.db.query("claude_jobs").withIndex("by_user_request", (q) => q.eq("user_id", user._id).eq("client_request_id", a.p_client_request_id!)).unique();
    if (dup) return { ok: true, duplicate: true, job: jobJson(dup), balance_tenths: (await wallet(ctx, user._id))?.balance_tenths ?? 0 };
  }

  const day = utcDay();
  let model = a.p_model!;
  let status: "running" | "queued" = "running";
  let low = false;
  let month: Doc<"claude_spend_months"> | null = null;
  let state: Awaited<ReturnType<typeof governorState>> | null = null;
  if (byok) {
    const key = await ctx.db.query("claude_byok_keys").withIndex("by_user", (q) => q.eq("user_id", user._id)).unique();
    if (!key || !byokPlan(await currentPlan(ctx, user._id))) return refuse("byok_unavailable", "your own key needs Sequence or above and a saved key");
  } else {
    // Spend first: reading (and writing) the month row puts every admission in one serial order.
    month = await lockMonth(ctx, monthOf(day));
    await ensureDay(ctx, day);
    state = await governorState(ctx, month, day);
    if (state.mode === "stopped") return refuse("high_demand", state.stopReason!);
    low = state.mode === "low_balance";
    if (low && model === OPUS) {
      if (a.p_allow_downgrade) model = SONNET;
      else status = "queued";
    }
  }
  const estUsd = est[model];
  if (typeof estUsd !== "number" || estUsd < 0) fail(`a cost estimate for ${model} is required`, "22023");
  const estMicro = toMicro(estUsd);
  if (!byok && status === "running") {
    if (state!.used + estMicro > state!.ceiling!) return refuse("high_demand", "ceiling_reached");
    if (state!.today + estMicro > state!.cap!) return refuse("high_demand", "daily_cap");
  }

  // Then the customer.
  const w = await lockWallet(ctx, user._id);
  let balance = w.balance_tenths;
  let charge: number;
  let parent: Doc<"claude_jobs"> | null = null;
  if (jobType === "revision") {
    parent = await jobByRef(ctx, a.p_parent_job_id);
    if (!parent || parent.user_id !== user._id || parent.job_type !== "export") return refuse("invalid_parent", "that export was not found");
    if (parent.status !== "succeeded") return refuse("invalid_parent", "that export is not finished");
    const revisions = await ctx.db.query("claude_jobs").withIndex("by_parent_type", (q) => q.eq("parent_job_id", parent!._id).eq("job_type", "revision")).take(1000);
    const n = revisions.filter((r) => r.status !== "failed" && r.status !== "cancelled").length;
    charge = n < 2 ? 0 : 5; // 0.5 a change after the first two
  } else if (jobType === "export") {
    if (!byok) {
      const limit = exportLimit(await currentPlan(ctx, user._id));
      if ((await exportsToday(ctx, user._id, day)) >= limit) return refuse("daily_export_limit", "daily export limit reached", { limit });
    }
    charge = model === OPUS ? 15 : 10;
  } else {
    charge = 5;
  }
  if (byok) charge = 0;
  if (balance < charge) return refuse("insufficient_credits", "not enough credits", { needed_tenths: charge, balance_tenths: balance });

  const now = nowIso();
  const running = status === "running";
  const jobId = await ctx.db.insert("claude_jobs", {
    user_id: user._id, kind, job_type: jobType, parent_job_id: parent?._id ?? null, routed_model: a.p_model!, model, status, low_balance: low,
    queued_reason: status === "queued" ? "low_balance" : null, credits_tenths: charge, refunded: false, est_cost_micro: estMicro,
    reserved_month: running && !byok ? month!.month : null, reserved_day: running && !byok ? day : null, cost_micro: null,
    input: a.p_input, client_request_id: a.p_client_request_id ?? null, output: null, error: null, byok, transcript_meta: null,
    transcript_status: null, transcript_token_hash: null, transcript_sandbox: null, transcript_started_at: null,
    created_at: now, started_at: running ? now : null, finished_at: null, legacy_id: null,
  });
  if (charge > 0) balance = await moveCredits(ctx, user._id, "charge", -charge, { job_id: jobId }, "system", jobType);
  if (running && !byok) {
    const m = (await ctx.db.get(month!._id))!;
    await ctx.db.patch("claude_spend_months", m._id, { reserved_micro: m.reserved_micro + estMicro, updated_at: now });
    const d = (await ensureDay(ctx, day))!;
    await ctx.db.patch("claude_spend_days", d._id, { reserved_micro: d.reserved_micro + estMicro, updated_at: now });
  }
  return { ok: true, job: jobJson((await ctx.db.get(jobId))!), balance_tenths: balance };
}

/** server_claude_start_job (20261020120000 wrapper): a blocked payment refuses new jobs; a repeated request still finds its job. */
export const server_claude_start_job = internalMutation({
  args: startArgs,
  handler: async (ctx, a) => {
    const user = await requireUser(ctx, a.p_user_id);
    if (await paymentBlocked(ctx, user._id)) {
      const known = a.p_client_request_id != null
        && (await ctx.db.query("claude_jobs").withIndex("by_user_request", (q) => q.eq("user_id", user._id).eq("client_request_id", a.p_client_request_id!)).unique());
      if (!known) return refuse("payment_past_due", "your last plan payment did not go through");
    }
    return admit(ctx, user, a);
  },
});

/** Replaces a running job's reservation with its real cost, logs usage once, refunds a failure. Idempotent. */
export const server_claude_finish_job = internalMutation({
  args: {
    p_job_id: S, p_ok: oB, p_model: oS, p_input_tokens: oN, p_output_tokens: oN, p_cache_creation_input_tokens: oN, p_cache_read_input_tokens: oN,
    p_cost_usd: oN, p_cost_estimated: oB, p_output: oS, p_error: oS,
  },
  handler: async (ctx, a) => {
    if (a.p_ok == null || a.p_cost_usd == null || a.p_cost_usd < 0) fail("outcome and cost are required", "22023");
    let job = await jobByRef(ctx, a.p_job_id);
    if (!job) fail("job not found", "P0002");
    if (job.reserved_month !== null) await lockMonth(ctx, job.reserved_month);
    if (job.status !== "running") return { ok: true, already: true, job: jobJson(job) };
    const now = nowIso();
    const cost = toMicro(a.p_cost_usd);
    if (job.reserved_month !== null) {
      const m = await ctx.db.query("claude_spend_months").withIndex("by_month", (q) => q.eq("month", job!.reserved_month!)).unique();
      if (m) await ctx.db.patch("claude_spend_months", m._id, { reserved_micro: Math.max(m.reserved_micro - job.est_cost_micro, 0), month_spend_micro: m.month_spend_micro + cost, updated_at: now });
    }
    if (job.reserved_day !== null) {
      const d = await ctx.db.query("claude_spend_days").withIndex("by_day", (q) => q.eq("day", job!.reserved_day!)).unique();
      if (d) await ctx.db.patch("claude_spend_days", d._id, { reserved_micro: Math.max(d.reserved_micro - job.est_cost_micro, 0), spend_micro: d.spend_micro + cost, updated_at: now });
    }
    if (await ctx.db.query("claude_usage").withIndex("by_job", (q) => q.eq("job_id", job!._id)).first()) fail("usage already recorded for this job", "23505");
    const nonneg = (x: number | null | undefined) => Math.max(Math.trunc(x ?? 0), 0);
    await ctx.db.insert("claude_usage", {
      job_id: job._id, user_id: job.user_id, model: a.p_model?.trim() ? a.p_model.trim() : job.model, input_tokens: nonneg(a.p_input_tokens),
      output_tokens: nonneg(a.p_output_tokens), cache_creation_input_tokens: nonneg(a.p_cache_creation_input_tokens), cache_read_input_tokens: nonneg(a.p_cache_read_input_tokens),
      cost_micro: cost, cost_estimated: a.p_cost_estimated ?? false, outcome: a.p_ok ? "succeeded" : "failed", created_at: now, legacy_id: null,
    });
    await ctx.db.patch("claude_jobs", job._id, { status: a.p_ok ? "succeeded" : "failed", cost_micro: cost, output: left(a.p_output, 200000), error: left(a.p_error, 2000), finished_at: now });
    job = (await ctx.db.get(job._id))!;
    if (!a.p_ok && job.credits_tenths > 0 && !job.refunded) {
      await moveCredits(ctx, job.user_id, "refund", job.credits_tenths, { job_id: job._id }, "system", "job failed");
      await ctx.db.patch("claude_jobs", job._id, { refunded: true });
      job = (await ctx.db.get(job._id))!;
    }
    return { ok: true, job: jobJson(job) };
  },
});

/** Starts queued jobs, oldest first, while the month is normal and each fits the ceiling and today's cap. */
export const server_claude_claim_queued = internalMutation({
  args: { p_limit: oN },
  handler: async (ctx, a) => {
    const day = utcDay();
    let m = await lockMonth(ctx, monthOf(day));
    await ensureDay(ctx, day);
    const limit = Math.max(Math.min(a.p_limit ?? 5, 50), 0);
    const queued = await ctx.db.query("claude_jobs").withIndex("by_status_created", (q) => q.eq("status", "queued")).take(limit);
    const out = [];
    for (const job of queued) {
      m = (await ctx.db.get(m._id))!;
      const s = await governorState(ctx, m, day);
      if (s.mode !== "normal") break;
      if (m.month_spend_micro + m.reserved_micro + job.est_cost_micro > s.ceiling!) break;
      if (s.today + job.est_cost_micro > s.cap!) break;
      const now = nowIso();
      await ctx.db.patch("claude_jobs", job._id, { status: "running", queued_reason: null, reserved_month: m.month, reserved_day: day, started_at: now });
      await ctx.db.patch("claude_spend_months", m._id, { reserved_micro: m.reserved_micro + job.est_cost_micro, updated_at: now });
      const d = await ensureDay(ctx, day);
      await ctx.db.patch("claude_spend_days", d._id, { reserved_micro: d.reserved_micro + job.est_cost_micro, updated_at: now });
      out.push(jobJson((await ctx.db.get(job._id))!));
    }
    return out;
  },
});

// ── reads ──────────────────────────────────────────────────────────────────

export const server_claude_job = internalQuery({
  args: { p_job_id: S, p_user_id: oS },
  handler: async (ctx, a) => {
    const job = await jobByRef(ctx, a.p_job_id);
    if (!job) return null;
    if (a.p_user_id != null) {
      if (job.deleted_at) return null; // the customer deleted it
      const u = await userByRef(ctx, a.p_user_id);
      if (!u || u._id !== job.user_id) return null;
    }
    return jobJson(job);
  },
});

/** Reads the clock (today's exports, the plan of the last 35 days), so it is a mutation like now() in SQL. */
export const server_claude_wallet = internalMutation({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return { balance_tenths: 0, plan_tenths: 0, plan: null, exports_today: 0, export_limit: exportLimit(null), byok: { allowed: false, saved: false, hint: null }, payment_blocked: false };
    const plan = await currentPlan(ctx, u._id);
    const w = await wallet(ctx, u._id);
    const k = await ctx.db.query("claude_byok_keys").withIndex("by_user", (q) => q.eq("user_id", u._id)).unique();
    return {
      balance_tenths: w?.balance_tenths ?? 0, plan_tenths: w?.plan_tenths ?? 0, plan, exports_today: await exportsToday(ctx, u._id), export_limit: exportLimit(plan),
      byok: { allowed: byokPlan(plan), saved: k !== null, hint: k?.hint ?? null }, payment_blocked: await paymentBlocked(ctx, u._id),
    };
  },
});

export const server_claude_governor = internalMutation({ args: {}, handler: async (ctx) => governorNow(ctx) });

// ── plans and payments ─────────────────────────────────────────────────────

/** A paid month's credits, once per payment reference (20261019150000): initial, renewal (unused plan credits expire first) or upgrade (the difference). */
export const server_claude_grant_plan = internalMutation({
  args: { p_user_id: S, p_plan: oS, p_payment_ref: oS, p_actor: oS, p_kind: oS, p_from_plan: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, "plan payment");
    let amount = planTenths(a.p_plan);
    const kind = a.p_kind === undefined ? "initial" : a.p_kind;
    if (amount === null) fail("unknown plan", "22023");
    if (kind == null || !["initial", "renewal", "upgrade"].includes(kind)) fail("unknown payment kind", "22023");
    if (kind === "upgrade" && planTenths(a.p_from_plan) === null) fail("an upgrade needs the plan it upgrades from", "22023");
    const ref = a.p_payment_ref;
    if (ref == null || ref.trim().length === 0 || ref.length > 200) fail("a payment reference is required", "22023");
    const user = await requireUser(ctx, a.p_user_id);
    const w = await lockWallet(ctx, user._id);
    for (const entry of ["grant", "expire"] as const) {
      if (await ctx.db.query("claude_credit_ledger").withIndex("by_payment_entry", (q) => q.eq("payment_ref", ref).eq("entry", entry)).first()) {
        return { ok: true, duplicate: true, balance_tenths: w.balance_tenths };
      }
    }
    const plan = a.p_plan as Doc<"claude_credit_ledger">["plan"];
    if (kind === "upgrade") amount = Math.max(amount - planTenths(a.p_from_plan)!, 0);
    let expired = 0;
    if (kind === "renewal" && w.plan_tenths > 0) {
      expired = w.plan_tenths;
      await moveCredits(ctx, user._id, "expire", -expired, { plan, payment_ref: ref }, a.p_actor!, "unused plan credits expire at renewal");
    }
    let balance = (await wallet(ctx, user._id))!.balance_tenths;
    if (amount > 0) balance = await moveCredits(ctx, user._id, "grant", amount, { plan, payment_ref: ref }, a.p_actor!, `plan payment (${kind})`);
    return { ok: true, duplicate: false, granted_tenths: amount, expired_tenths: expired, balance_tenths: balance };
  },
});

/** Takes back a refunded or charged-back payment's credits, once per payment reference. */
export const server_claude_revoke_payment = internalMutation({
  args: { p_payment_ref: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const grant = await ctx.db.query("claude_credit_ledger").withIndex("by_payment_entry", (q) => q.eq("payment_ref", a.p_payment_ref).eq("entry", "grant")).first();
    if (!grant) return { ok: true, granted: false };
    const w = await lockWallet(ctx, grant.user_id);
    if (await ctx.db.query("claude_credit_ledger").withIndex("by_payment_entry", (q) => q.eq("payment_ref", a.p_payment_ref).eq("entry", "revoke")).first()) {
      return { ok: true, duplicate: true, user_id: grant.user_id, balance_tenths: w.balance_tenths };
    }
    const take = Math.min(grant.delta_tenths, w.balance_tenths);
    if (take > 0) await moveCredits(ctx, grant.user_id, "revoke", -take, { plan: grant.plan, payment_ref: a.p_payment_ref }, a.p_actor!, a.p_reason!);
    return { ok: true, duplicate: false, user_id: grant.user_id, revoked_tenths: take, shortfall_tenths: grant.delta_tenths - take, balance_tenths: w.balance_tenths - take };
  },
});

// ── operator tools ─────────────────────────────────────────────────────────

/** round(p_value, 2)::text without binary floating-point surprises. */
const round2 = (x: number) => (Math.round(Number(`${x}e2`)) / 100).toFixed(2);

export const server_claude_admin_set_ceiling = internalMutation({
  args: { p_value: oN, p_actor: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, "set the spend ceiling");
    if (a.p_value == null || a.p_value <= 0 || a.p_value > 1_000_000) fail("the ceiling must be between 0 and 1,000,000 USD", "22023");
    await putSetting(ctx, "SPEND_CEILING_USD", round2(a.p_value), a.p_actor!);
    return governorNow(ctx);
  },
});

export const server_claude_admin_adjust = internalMutation({
  args: { p_user_id: S, p_delta_tenths: oN, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    const d = a.p_delta_tenths;
    if (d == null || d === 0 || !Number.isInteger(d) || Math.abs(d) > 100000) fail("a non-zero change is required", "22023");
    const user = await userByRef(ctx, a.p_user_id);
    if (!user) fail("user not found", "P0002");
    return { ok: true, balance_tenths: await moveCredits(ctx, user._id, "adjust", d, {}, a.p_actor!, a.p_reason!) };
  },
});

/** Cancels a queued job and returns its credits. */
export const server_claude_admin_cancel_job = internalMutation({
  args: { p_job_id: S, p_actor: oS, p_reason: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, a.p_reason);
    let job = await jobByRef(ctx, a.p_job_id);
    if (!job) fail("job not found", "P0002");
    if (job.status !== "queued") fail("only a queued job can be cancelled", "22023");
    await ctx.db.patch("claude_jobs", job._id, { status: "cancelled", error: left(a.p_reason, 2000), finished_at: nowIso() });
    if (job.credits_tenths > 0) {
      await moveCredits(ctx, job.user_id, "refund", job.credits_tenths, { job_id: job._id }, a.p_actor!, a.p_reason!);
      await ctx.db.patch("claude_jobs", job._id, { refunded: true });
    }
    job = (await ctx.db.get(job._id))!;
    return { ok: true, job: jobJson(job) };
  },
});

/** Operator overview (20261019190000 version). BYOK calls are the customer's spend, so they are left out of Era's totals. */
export const server_claude_admin_overview = internalMutation({
  args: { p_limit: oN },
  handler: async (ctx, a) => {
    const now = nowIso();
    const monthStart = dayStart(monthOf(utcDay()));
    const ceiling = await setting(ctx, "SPEND_CEILING_USD");
    const emails = new Map<string, string | null>();
    const email = async (id: Id<"users">) => {
      if (!emails.has(id)) emails.set(id, (await ctx.db.get(id))?.email ?? null);
      return emails.get(id) ?? null;
    };
    const jobs = new Map<string, Doc<"claude_jobs"> | null>();
    const job = async (id: Id<"claude_jobs">) => {
      if (!jobs.has(id)) jobs.set(id, await ctx.db.get(id));
      return jobs.get(id)!;
    };
    const byModel = new Map<string, { model: string; jobs: number; cost: number; input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number }>();
    // Bounded scan of this month's usage (an aggregate component would make this O(log n); see MIGRATION.md).
    for await (const u of ctx.db.query("claude_usage").withIndex("by_created", (q) => q.gte("created_at", monthStart))) {
      const j = await job(u.job_id);
      if (!j || j.byok) continue;
      const m = byModel.get(u.model) ?? { model: u.model, jobs: 0, cost: 0, input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
      m.jobs++; m.cost += u.cost_micro; m.input_tokens += u.input_tokens; m.output_tokens += u.output_tokens;
      m.cache_read_input_tokens += u.cache_read_input_tokens; m.cache_creation_input_tokens += u.cache_creation_input_tokens;
      byModel.set(u.model, m);
    }
    const byokThisMonth = (await ctx.db.query("claude_jobs").withIndex("by_byok_created", (q) => q.eq("byok", true).gte("created_at", monthStart)).take(100000)).length;
    const recentRows = await ctx.db.query("claude_usage").withIndex("by_created").order("desc").take(clampLimit(a.p_limit, 50, 200));
    const recent = [];
    for (const u of recentRows) {
      const j = await job(u.job_id);
      if (!j) continue;
      recent.push({
        created_at: u.created_at, job_id: u.job_id, email: await email(u.user_id), kind: j.kind, job_type: j.job_type, model: u.model, input_tokens: u.input_tokens,
        output_tokens: u.output_tokens, cache_creation_input_tokens: u.cache_creation_input_tokens, cache_read_input_tokens: u.cache_read_input_tokens,
        cost_usd: fromMicro(u.cost_micro), cost_estimated: u.cost_estimated, outcome: u.outcome, byok: j.byok,
      });
    }
    const open = [];
    for (const status of ["queued", "running"] as const) {
      for (const j of await ctx.db.query("claude_jobs").withIndex("by_status_created", (q) => q.eq("status", status)).take(200)) {
        const stuckAfter = j.transcript_status === "pending" ? 50 : 15;
        open.push({
          id: j._id, status: j.status, kind: j.kind, job_type: j.job_type, model: j.model, est_cost_usd: fromMicro(j.est_cost_micro), credits_tenths: j.credits_tenths,
          created_at: j.created_at, started_at: j.started_at, email: await email(j.user_id),
          stuck: j.status === "running" && j.started_at !== null && j.started_at < addMinutes(now, -stuckAfter), transcript_status: j.transcript_status,
        });
      }
    }
    open.sort((x, y) => (x.created_at < y.created_at ? -1 : x.created_at > y.created_at ? 1 : 0));
    return {
      governor: await governorNow(ctx),
      ceiling_updated: ceiling ? { at: ceiling.updated_at, by: ceiling.updated_by } : null,
      by_model: [...byModel.values()].sort((x, y) => (x.model < y.model ? -1 : 1)).map(({ cost, ...m }) => ({ ...m, cost_usd: fromMicro(cost) })),
      byok_jobs_this_month: byokThisMonth,
      recent,
      open: open.slice(0, 200),
    };
  },
});

// ── chats ──────────────────────────────────────────────────────────────────

/** A chat is an export and its revisions, oldest first (the customer's own only). */
export const server_claude_thread = internalQuery({
  args: { p_user_id: S, p_export_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const ex = await jobByRef(ctx, a.p_export_id);
    if (!u || !ex || ex.user_id !== u._id || ex.job_type !== "export" || ex.deleted_at) return null;
    const revisions = await ctx.db.query("claude_jobs").withIndex("by_parent_type", (q) => q.eq("parent_job_id", ex._id).eq("job_type", "revision")).take(1000);
    return [ex, ...revisions].sort((x, y) => (x.created_at < y.created_at ? -1 : x.created_at > y.created_at ? 1 : x._creationTime - y._creationTime)).map(jobJson);
  },
});

export const server_claude_chats = internalQuery({
  args: { p_user_id: S, p_limit: oN },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const want = clampLimit(a.p_limit, 50, 100);
    const rows: Doc<"claude_jobs">[] = [];
    for await (const j of ctx.db.query("claude_jobs").withIndex("by_user_type_created", (q) => q.eq("user_id", u._id).eq("job_type", "export")).order("desc")) {
      if (rows.length >= want) break;
      if (!j.deleted_at) rows.push(j);
    }
    return rows.map((j) => {
      const p = isObject(j.input) ? j.input.prompt : null;
      const prompt = p === null || p === undefined ? null : typeof p === "string" ? p : JSON.stringify(p);
      return { id: j._id, title: prompt === null ? null : [...prompt].slice(0, 70).join(""), created_at: j.created_at };
    });
  },
});

/** The customer's Claude credit history, newest first (with Epoch entries, 20261027180000, and premium shots). */
export const server_claude_history = internalQuery({
  args: { p_user_id: S, p_limit: oN },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const rows = await ctx.db.query("claude_credit_ledger").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(clampLimit(a.p_limit, 50, 200));
    return rows.map((l) => ({
      id: l._id, entry: l.entry, delta_tenths: l.delta_tenths, balance_after: l.balance_after, plan: l.plan, project_ref: l.project_ref, job_id: l.job_id,
      epoch_job_id: l.epoch_job_id, shot_id: l.shot_id ?? null, reason: l.reason, created_at: l.created_at,
    }));
  },
});

// ── bring your own key ─────────────────────────────────────────────────────

export const server_claude_byok_save = internalMutation({
  args: { p_user_id: S, p_ciphertext: S, p_hint: S },
  handler: async (ctx, a) => {
    const user = await requireUser(ctx, a.p_user_id);
    if (!byokPlan(await currentPlan(ctx, user._id))) return refuse("plan_required", "your own key needs Sequence or above");
    if (a.p_ciphertext.length < 40 || a.p_ciphertext.length > 2000) fail("invalid ciphertext", "23514");
    if (!/^[A-Za-z0-9_-]{4}$/.test(a.p_hint)) fail("invalid hint", "23514");
    const now = nowIso();
    const k = await ctx.db.query("claude_byok_keys").withIndex("by_user", (q) => q.eq("user_id", user._id)).unique();
    if (k) await ctx.db.patch("claude_byok_keys", k._id, { ciphertext: a.p_ciphertext, hint: a.p_hint, updated_at: now });
    else await ctx.db.insert("claude_byok_keys", { user_id: user._id, ciphertext: a.p_ciphertext, hint: a.p_hint, created_at: now, updated_at: now });
    return { ok: true, hint: a.p_hint };
  },
});

export const server_claude_byok_delete = internalMutation({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const k = u && (await ctx.db.query("claude_byok_keys").withIndex("by_user", (q) => q.eq("user_id", u._id)).unique());
    if (k) await ctx.db.delete("claude_byok_keys", k._id);
    return { ok: true };
  },
});

/** The encrypted key for a job (server only); usable is false once the plan no longer includes BYOK. */
export const server_claude_byok_get = internalMutation({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const k = u && (await ctx.db.query("claude_byok_keys").withIndex("by_user", (q) => q.eq("user_id", u._id)).unique());
    if (!u || !k) return null;
    return { ciphertext: k.ciphertext, hint: k.hint, usable: byokPlan(await currentPlan(ctx, u._id)) };
  },
});

// ── the studio on the same credits ─────────────────────────────────────────

/** server_create_project: claude.create_project_admit behind the payment-block check (20261019170000 + 20261020120000). */
export const server_create_project = internalMutation({
  args: {
    p_user_id: S, p_ref: S, p_mode: S, p_title: S, p_prompt: S, p_look_id: oS, p_aspect: S, p_duration: N, p_brief: oA, p_files: oA, p_credits: oN,
  },
  handler: async (ctx, a) => {
    const profile = await userByRef(ctx, a.p_user_id);
    if (profile && (await paymentBlocked(ctx, profile._id))) return { ok: false, error: "payment_past_due" };
    if (a.p_credits == null || a.p_credits < 0 || a.p_credits > 1000 || !Number.isInteger(a.p_credits)) fail("invalid credits", "22023");
    if (!profile) fail("no profile");
    const charge = profile.unlimited ? 0 : a.p_credits;
    const w = await lockWallet(ctx, profile._id);
    let balance = w.balance_tenths;
    if (balance < charge) return { ok: false, error: "insufficient_credits", balance_tenths: balance, required_tenths: charge };
    if (await ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", a.p_ref)).first()) fail("duplicate project ref", "23505");
    const now = nowIso();
    await ctx.db.insert("projects", {
      ref: a.p_ref, user_id: profile._id, mode: a.p_mode, title: a.p_title, prompt: a.p_prompt, look_id: a.p_look_id ?? null, aspect: a.p_aspect,
      duration_seconds: a.p_duration, brief: a.p_brief ?? null, files: a.p_files ?? [], credits: 0, credits_tenths: charge,
      priority: Boolean(profile.priority || profile.unlimited), status: "queued", delivery_url: null, created_at: now, updated_at: now, deleted_at: null, legacy_id: null,
    });
    if (charge > 0) {
      balance = await chargeInline(ctx, w, charge);
      await ledgerRow(ctx, profile._id, "project", -charge, balance, { project_ref: a.p_ref }, "system", "studio project");
    }
    return { ok: true, ref: a.p_ref, charged_tenths: charge, balance_tenths: profile.unlimited ? null : balance };
  },
});

// ── transcripts (20261019190000) ───────────────────────────────────────────

export const server_claude_transcript_begin = internalMutation({
  args: { p_job_id: S, p_token_hash: oS },
  handler: async (ctx, a) => {
    if (a.p_token_hash == null || !TOKEN_HASH.test(a.p_token_hash)) fail("a token hash is required", "22023");
    const job = await jobByRef(ctx, a.p_job_id);
    if (!job) fail("job not found", "P0002");
    if (job.status !== "running" || job.job_type !== "export" || !isObject(isObject(job.input) ? job.input.media : null)) {
      fail("only a running export with footage is transcribed", "22023");
    }
    if (job.transcript_status !== null) return { ok: false, code: "already_started" };
    await ctx.db.patch("claude_jobs", job._id, { transcript_status: "pending", transcript_token_hash: a.p_token_hash, transcript_started_at: nowIso() });
    return { ok: true };
  },
});

export const server_claude_transcript_sandbox = internalMutation({
  args: { p_job_id: S, p_sandbox: oS },
  handler: async (ctx, a) => {
    const job = await jobByRef(ctx, a.p_job_id);
    if (job && job.transcript_status === "pending") await ctx.db.patch("claude_jobs", job._id, { transcript_sandbox: left(a.p_sandbox, 120) });
    return null;
  },
});

/** The id segment the stored key was made with (the Supabase uuid for migrated customers). */
async function storageOwner(ctx: QueryCtx, userId: Id<"users">, key: string | null) {
  const u = await ctx.db.get(userId);
  if (u?.legacy_id && key?.startsWith(`uploads/${u.legacy_id}/`)) return u.legacy_id;
  return userId as string;
}

export const server_claude_transcript_media = internalQuery({
  args: { p_job_id: S, p_token_hash: oS },
  handler: async (ctx, a) => {
    const job = await jobByRef(ctx, a.p_job_id);
    if (!job || job.transcript_status !== "pending" || job.transcript_token_hash !== (a.p_token_hash ?? null)) return null;
    const media = isObject(job.input) && isObject(job.input.media) ? job.input.media : null;
    const key = media && media.key != null ? String(media.key) : null;
    return { user_id: await storageOwner(ctx, job.user_id, key), key };
  },
});

/** The sandbox's result. On success the transcript is stored and its text joins the input; the token works once. */
export const server_claude_transcript_finish = internalMutation({
  args: { p_job_id: S, p_token_hash: oS, p_transcript: oA, p_text: oS, p_error: oS },
  handler: async (ctx, a) => {
    let job = await jobByRef(ctx, a.p_job_id);
    if (!job || job.transcript_token_hash !== (a.p_token_hash ?? null)) return { ok: false, code: "not_found" };
    if (job.transcript_status !== "pending" || job.status !== "running") return { ok: false, code: "already_finished", job: jobJson(job) };
    if (a.p_transcript != null) {
      if (!isObject(a.p_transcript) || a.p_text == null || a.p_text.length > 400000) fail("invalid transcript", "22023");
      await putTranscript(ctx, job._id, a.p_transcript);
      await ctx.db.patch("claude_jobs", job._id, { transcript_status: "done", transcript_token_hash: null, input: { ...(job.input as object), transcript: a.p_text } });
    } else {
      await ctx.db.patch("claude_jobs", job._id, { transcript_status: "failed", transcript_token_hash: null, error: left(a.p_error ?? "Transcription failed.", 2000) });
    }
    job = (await ctx.db.get(job._id))!;
    return { ok: true, job: jobJson(job), sandbox: job.transcript_sandbox };
  },
});

export const server_claude_job_transcript = internalQuery({
  args: { p_job_id: S, p_user_id: oS },
  handler: async (ctx, a) => {
    const job = await jobByRef(ctx, a.p_job_id);
    if (!job) return null;
    if (a.p_user_id != null) {
      const u = await userByRef(ctx, a.p_user_id);
      if (!u || u._id !== job.user_id) return null;
    }
    return transcriptOf(ctx, job._id);
  },
});

export const server_claude_transcriber_snapshot = internalQuery({
  args: {},
  handler: async (ctx) => (await setting(ctx, "TRANSCRIBE_SNAPSHOT_ID"))?.value ?? null,
});

export const server_claude_admin_set_transcriber_snapshot = internalMutation({
  args: { p_snapshot: oS, p_actor: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, "prepare the transcriber");
    if (a.p_snapshot == null || !SNAPSHOT.test(a.p_snapshot)) fail("invalid snapshot id", "22023");
    await putSetting(ctx, "TRANSCRIBE_SNAPSHOT_ID", a.p_snapshot, a.p_actor!);
    return { ok: true, snapshot: a.p_snapshot };
  },
});

/** Preview stills saved after the sandbox reported them (20261023120000). */
export const server_claude_set_previews = internalMutation({
  args: { p_job_id: S, p_previews: A },
  handler: async (ctx, a) => {
    if (!Array.isArray(a.p_previews) || a.p_previews.length > 24) fail("invalid previews", "22023");
    const job = await jobByRef(ctx, a.p_job_id);
    if (!job) return null;
    await putTranscript(ctx, job._id, { ...((await transcriptOf(ctx, job._id)) ?? {}), previews: a.p_previews });
    return null;
  },
});

/** Cost per export this month (Era's key only); each export's cost includes its revisions. */
export const server_claude_cost_per_export = internalMutation({
  args: {},
  handler: async (ctx) => {
    const monthStart = dayStart(monthOf(utcDay()));
    type E = { model: string; kind: string; cost: number; revisions: number };
    const e: E[] = [];
    for await (const x of ctx.db.query("claude_jobs").withIndex("by_type_created", (q) => q.eq("job_type", "export").gte("created_at", monthStart))) {
      if (x.status !== "succeeded" || x.byok) continue;
      const kids = await ctx.db.query("claude_jobs").withIndex("by_parent_type", (q) => q.eq("parent_job_id", x._id)).take(1000);
      const cost = (x.cost_micro ?? 0) + kids.filter((r) => !r.byok).reduce((s, r) => s + (r.cost_micro ?? 0), 0);
      e.push({ model: x.model, kind: x.kind, cost, revisions: kids.filter((r) => r.status === "succeeded").length });
    }
    const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
    const usd = (m: number | null) => (m === null ? null : Math.round(m) / 1_000_000);
    const group = (key: "model" | "kind") => {
      const g = new Map<string, number[]>();
      for (const x of e) g.set(x[key], [...(g.get(x[key]) ?? []), x.cost]);
      return [...g.entries()].sort(([p], [q]) => (p < q ? -1 : 1)).map(([k, costs]) => ({ [key]: k, exports: costs.length, avg_cost_usd: usd(avg(costs)) }));
    };
    const avgRev = avg(e.map((x) => x.revisions));
    return {
      exports: e.length, avg_cost_usd: usd(avg(e.map((x) => x.cost))), total_cost_usd: usd(e.reduce((s, x) => s + x.cost, 0)),
      avg_revisions: avgRev === null ? null : Math.round(avgRev * 100) / 100, by_model: group("model"), by_kind: group("kind"),
    };
  },
});

// ── renders (20261022120000) ───────────────────────────────────────────────

// SECURITY (part-C finding C-2): a "." or ".." path segment (`uploads/me/../victim/x.mp4`) passes a
// bare `startsWith` check while still resolving to the victim's object once the key reaches the object
// store's URL building. Refuse it here too (the Next.js side's equivalent check is
// src/lib/storage/config.ts's `ownKey` — duplicated rather than cross-imported, since this project
// doesn't otherwise pull non-generated Next.js app code into Convex functions).
const hasTraversalSegment = (key: string) => key.split("/").some((s) => s === "." || s === "..");
const ownedKey = (u: Doc<"users">, prefix: "uploads" | "results", key: string) =>
  !hasTraversalSegment(key) &&
  (key.startsWith(`${prefix}/${u._id}/`) || (u.legacy_id !== null && u.legacy_id !== undefined && key.startsWith(`${prefix}/${u.legacy_id}/`)));

/** Starts (or returns) the render of a plan. Reading the plan's render row serialises two clicks. */
export const server_claude_render_begin = internalMutation({
  args: { p_user_id: S, p_plan_job_id: S, p_export_id: S, p_media_key: oS, p_aspect: oS, p_spec: A, p_token_hash: oS },
  handler: async (ctx, a) => {
    if (a.p_token_hash == null || !TOKEN_HASH.test(a.p_token_hash)) fail("a token hash is required", "22023");
    const user = await requireUser(ctx, a.p_user_id);
    if (a.p_media_key != null && !ownedKey(user, "uploads", a.p_media_key)) fail("invalid media key", "22023");
    if (!isObject(a.p_spec)) fail("a spec object is required", "23514");
    if (a.p_aspect != null && !["9:16", "16:9", "1:1", "4:5"].includes(a.p_aspect)) fail("invalid aspect", "23514");
    const job = await jobByRef(ctx, a.p_plan_job_id);
    const ex = await jobByRef(ctx, a.p_export_id);
    if (!job || job.user_id !== user._id || (job.job_type !== "export" && job.job_type !== "revision") || !ex || (job.parent_job_id ?? job._id) !== ex._id) {
      return { ok: false, code: "not_found", reason: "That plan was not found." };
    }
    if (job.status !== "succeeded" || job.output === null) return { ok: false, code: "not_ready", reason: "This plan isn't finished yet." };
    const now = nowIso();
    const r = await ctx.db.query("claude_renders").withIndex("by_plan_job", (q) => q.eq("plan_job_id", job._id)).unique();
    if (r && (r.status === "queued" || r.status === "rendering" || (r.status === "done" && r.expires_at !== null && r.expires_at > now))) {
      return { ok: true, started: false, render: renderJson(r) };
    }
    if (r && r.attempt >= 5) return { ok: false, code: "attempts", reason: "This plan has been rendered 5 times. Ask for a change to render a new version." };
    const active = async (status: "queued" | "rendering", userId?: Id<"users">) =>
      userId
        ? (await ctx.db.query("claude_renders").withIndex("by_user_status", (q) => q.eq("user_id", userId).eq("status", status)).take(10000)).length
        : (await ctx.db.query("claude_renders").withIndex("by_status_started", (q) => q.eq("status", status)).take(10000)).length;
    if ((await active("queued", user._id)) + (await active("rendering", user._id)) >= 2) {
      return { ok: false, code: "busy", reason: "You already have 2 videos rendering. Try again when one is done." };
    }
    const maxSetting = await setting(ctx, "RENDER_MAX_ACTIVE");
    const max = maxSetting && /^\d{1,4}$/.test(maxSetting.value) ? Number(maxSetting.value) : 8;
    if ((await active("queued")) + (await active("rendering")) >= max) {
      return { ok: false, code: "high_demand", reason: "Era is rendering a lot of videos right now. Please try again in a few minutes." };
    }
    const today = utcDay();
    const startedToday = await ctx.db.query("claude_renders").withIndex("by_user_started", (q) => q.eq("user_id", user._id).gte("started_at", dayStart(today)).lt("started_at", dayStart(nextDay(today)))).take(100);
    if (startedToday.length >= 20) return { ok: false, code: "daily_limit", reason: "You've started 20 renders today. The limit resets at midnight UTC." };
    const fresh = {
      status: "queued" as const, progress: 0, mock: false, media_key: a.p_media_key ?? null, aspect: (a.p_aspect ?? null) as Doc<"claude_renders">["aspect"],
      spec: a.p_spec, token_hash: a.p_token_hash, sandbox: null, output_key: null, output_bytes: null, duration_s: null, error: null, started_at: now,
      finished_at: null, expires_at: null,
    };
    let id: Id<"claude_renders">;
    if (r) {
      // A free retry (after a failure) or a re-render (after the file expired), on the same row.
      await ctx.db.patch("claude_renders", r._id, { ...fresh, attempt: r.attempt + 1 });
      id = r._id;
    } else {
      id = await ctx.db.insert("claude_renders", { ...fresh, user_id: user._id, plan_job_id: job._id, export_id: ex._id, attempt: 1, created_at: now, legacy_id: null });
    }
    return { ok: true, started: true, render: renderJson((await ctx.db.get(id))!) };
  },
});

const renderByRef = (ctx: QueryCtx, ref: string) => byRef(ctx, "claude_renders", ref);

export const server_claude_render_sandbox = internalMutation({
  args: { p_render_id: S, p_sandbox: oS },
  handler: async (ctx, a) => {
    const r = await renderByRef(ctx, a.p_render_id);
    if (r && (r.status === "queued" || r.status === "rendering")) await ctx.db.patch("claude_renders", r._id, { sandbox: left(a.p_sandbox, 120), status: "rendering" });
    return null;
  },
});

export const server_claude_render_media = internalQuery({
  args: { p_render_id: S, p_token_hash: oS },
  handler: async (ctx, a) => {
    const r = await renderByRef(ctx, a.p_render_id);
    if (!r || (r.status !== "queued" && r.status !== "rendering") || r.token_hash !== (a.p_token_hash ?? null) || r.media_key === null) return null;
    return { user_id: await storageOwner(ctx, r.user_id, r.media_key), key: r.media_key };
  },
});

/** Progress from the sandbox (0–1, never backwards). */
export const server_claude_render_progress = internalMutation({
  args: { p_render_id: S, p_token_hash: oS, p_progress: oN },
  handler: async (ctx, a) => {
    const r = await renderByRef(ctx, a.p_render_id);
    if (!r || (r.status !== "queued" && r.status !== "rendering") || r.token_hash === null || r.token_hash !== a.p_token_hash) return false;
    await ctx.db.patch("claude_renders", r._id, { progress: Math.max(r.progress ?? 0, Math.min(1, Math.max(0, a.p_progress ?? 0))), status: "rendering" });
    return true;
  },
});

/** The sandbox's result (or a start failure). The token works once. */
export const server_claude_render_finish = internalMutation({
  args: { p_render_id: S, p_token_hash: oS, p_ok: oB, p_mock: oB, p_output_key: oS, p_output_bytes: oN, p_duration: oN, p_error: oS },
  handler: async (ctx, a) => {
    let r = await renderByRef(ctx, a.p_render_id);
    if (!r || r.token_hash !== (a.p_token_hash ?? null)) return { ok: false, code: "not_found" };
    if (r.status !== "queued" && r.status !== "rendering") return { ok: false, code: "already_finished" };
    const now = nowIso();
    if (a.p_ok) {
      const user = (await ctx.db.get(r.user_id))!;
      const renderIds = [r._id as string, ...(r.legacy_id ? [r.legacy_id] : [])];
      const okKey = a.p_output_key != null && ownedKey(user, "results", a.p_output_key)
        && renderIds.some((id) => [user._id as string, user.legacy_id].some((u) => u && a.p_output_key!.startsWith(`results/${u}/renders/${id}-`)));
      if (!a.p_mock && !okKey) fail("invalid output key", "22023");
      if (a.p_output_bytes != null && a.p_output_bytes < 0) fail("invalid output size", "23514");
      await ctx.db.patch("claude_renders", r._id, {
        status: "done", progress: 1, mock: a.p_mock ?? false, output_key: a.p_mock ? null : (a.p_output_key ?? null), output_bytes: a.p_output_bytes ?? null,
        duration_s: a.p_duration ?? null, token_hash: null, error: null, finished_at: now, expires_at: addHours(now, 24),
      });
    } else {
      await ctx.db.patch("claude_renders", r._id, { status: "failed", token_hash: null, error: left(a.p_error ?? "The render failed.", 2000), finished_at: now });
    }
    r = (await ctx.db.get(r._id))!;
    return { ok: true, render: renderJson(r), sandbox: r.sandbox };
  },
});

export const server_claude_render_get = internalQuery({
  args: { p_render_id: S, p_user_id: oS },
  handler: async (ctx, a) => {
    const r = await renderByRef(ctx, a.p_render_id);
    if (!r) return null;
    if (a.p_user_id != null) {
      const u = await userByRef(ctx, a.p_user_id);
      if (!u || u._id !== r.user_id) return null;
    }
    return renderJson(r);
  },
});

export const server_claude_render_for_job = internalQuery({
  args: { p_plan_job_id: S, p_user_id: S },
  handler: async (ctx, a) => {
    const job = await jobByRef(ctx, a.p_plan_job_id);
    const u = await userByRef(ctx, a.p_user_id);
    if (!job || !u) return null;
    const r = await ctx.db.query("claude_renders").withIndex("by_plan_job", (q) => q.eq("plan_job_id", job._id)).unique();
    return r && r.user_id === u._id ? renderJson(r) : null;
  },
});

/** Daily sweep: expired files are returned for deletion; renders that never reported back are failed. */
export const server_claude_render_sweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = nowIso();
    const expired = [];
    for (const r of await ctx.db.query("claude_renders").withIndex("by_status_expires", (q) => q.eq("status", "done").lte("expires_at", now)).take(1000)) {
      if (r.expires_at === null) continue;
      expired.push({ id: r._id, key: r.output_key });
      await ctx.db.patch("claude_renders", r._id, { status: "expired", output_key: null });
    }
    const stuck = [];
    const message = "The render stopped without finishing. You can try again for free.";
    for (const [status, minutes] of [["rendering", 50], ["queued", 10]] as const) {
      for (const r of await ctx.db.query("claude_renders").withIndex("by_status_started", (q) => q.eq("status", status).lt("started_at", addMinutes(now, -minutes))).take(1000)) {
        stuck.push({ id: r._id, sandbox: r.sandbox });
        await ctx.db.patch("claude_renders", r._id, { status: "failed", token_hash: null, finished_at: now, error: message });
      }
    }
    return { expired, stuck };
  },
});

export const server_claude_renderer_snapshot = internalQuery({
  args: {},
  handler: async (ctx) => (await setting(ctx, "RENDER_SNAPSHOT_ID"))?.value ?? null,
});

export const server_claude_admin_set_renderer_snapshot = internalMutation({
  args: { p_snapshot: oS, p_actor: oS },
  handler: async (ctx, a) => {
    assertActor(a.p_actor, "prepare the renderer");
    if (a.p_snapshot == null || !SNAPSHOT.test(a.p_snapshot)) fail("invalid snapshot id", "22023");
    await putSetting(ctx, "RENDER_SNAPSHOT_ID", a.p_snapshot, a.p_actor!);
    return { ok: true, snapshot: a.p_snapshot };
  },
});

// Unused-import guard for helpers kept for symmetry with the SQL.
void v; void B; void transcriptMeta;
