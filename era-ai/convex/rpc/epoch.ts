import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx } from "../_generated/server";
import { noteWaived, paysNothing } from "../lib/entitlement";
import { chargeInline, lockWallet, paymentBlocked } from "../lib/claude";
import { A, addDays, byRef, fail, left, nowIso, oA, oN, oS, rowJson, S, userByRef } from "../lib/util";

/** The Epoch switch and Epoch features (20261027120000, 20261027180000). */

const FEATURES = ["voice", "dub", "lipsync", "languages", "export", "editing"] as const;
const runJson = (r: Doc<"epoch_runs">) => {
  const { id, ...rest } = rowJson(r);
  void id;
  return rest;
};

export const server_epoch_mode = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => (await userByRef(ctx, a.p_user_id))?.epoch_mode ?? null,
});

export const server_epoch_set_mode = internalMutation({
  args: { p_user_id: S, p_mode: oS },
  handler: async (ctx, a) => {
    if (a.p_mode != null && !["off", "shadow", "on"].includes(a.p_mode)) fail("invalid mode", "22023");
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) fail("user not found", "P0002");
    await ctx.db.patch("users", u._id, { epoch_mode: (a.p_mode ?? null) as Doc<"users">["epoch_mode"] });
    return null;
  },
});

export const server_epoch_record_run = internalMutation({
  args: { p_run: A },
  handler: async (ctx, a) => {
    const r = (a.p_run ?? {}) as Record<string, unknown>;
    const s = (x: unknown) => (x === null || x === undefined ? null : String(x));
    const job = await byRef(ctx, "claude_jobs", s(r.job_id));
    const user = await userByRef(ctx, s(r.user_id));
    if (!job || !user) fail("job or user not found", "23503");
    const status = s(r.status);
    const timeline = s(r.epoch_timeline_id);
    if ((status === "ok") !== (timeline !== null)) fail("an ok run has a timeline and a failed one doesn't", "23514");
    const fields = {
      status: status as Doc<"epoch_runs">["status"], used: r.used == null ? false : Boolean(r.used), epoch_timeline_id: timeline,
      created_by: s(r.created_by) as Doc<"epoch_runs">["created_by"], critique_score: r.critique_score == null ? null : Number(r.critique_score),
      latency_ms: r.latency_ms == null ? null : Math.trunc(Number(r.latency_ms)), error: left(s(r.error), 500),
    };
    const existing = await ctx.db.query("epoch_runs").withIndex("by_job", (q) => q.eq("job_id", job._id)).unique();
    if (existing) {
      await ctx.db.patch("epoch_runs", existing._id, { ...fields, review_pair_id: s(r.review_pair_id) ?? existing.review_pair_id });
    } else {
      await ctx.db.insert("epoch_runs", {
        ...fields, job_id: job._id, user_id: user._id, mode: s(r.mode) as Doc<"epoch_runs">["mode"], epoch_asset_id: s(r.epoch_asset_id), review_pair_id: s(r.review_pair_id),
        final_sent: false, created_at: nowIso(),
      });
    }
    return null;
  },
});

export const server_epoch_run = internalQuery({
  args: { p_job_id: S },
  handler: async (ctx, a) => {
    const job = await byRef(ctx, "claude_jobs", a.p_job_id);
    const r = job && (await ctx.db.query("epoch_runs").withIndex("by_job", (q) => q.eq("job_id", job._id)).unique());
    return r ? runJson(r) : null;
  },
});

export const server_epoch_mark_final = internalMutation({
  args: { p_job_id: S },
  handler: async (ctx, a) => {
    const job = await byRef(ctx, "claude_jobs", a.p_job_id);
    const r = job && (await ctx.db.query("epoch_runs").withIndex("by_job", (q) => q.eq("job_id", job._id)).unique());
    if (!r || r.status !== "ok" || !r.used || r.final_sent) return false;
    await ctx.db.patch("epoch_runs", r._id, { final_sent: true });
    return true;
  },
});

/** Admin scoreboard: the last 30 days of Epoch runs. */
export const server_epoch_summary = internalMutation({
  args: {},
  handler: async (ctx) => {
    const runs = await ctx.db.query("epoch_runs").withIndex("by_created", (q) => q.gt("created_at", addDays(nowIso(), -30))).take(100000);
    const scores = runs.map((r) => r.critique_score).filter((x): x is number => x !== null);
    const lat = runs.map((r) => r.latency_ms).filter((x): x is number => x !== null).sort((x, y) => x - y);
    const count = async (mode: "on" | "shadow") => (await ctx.db.query("users").withIndex("by_epoch_mode", (q) => q.eq("epoch_mode", mode)).take(100000)).length;
    const errors = [];
    for await (const r of ctx.db.query("epoch_runs").withIndex("by_created").order("desc")) {
      if (errors.length >= 5) break;
      if (r.error !== null) errors.push(r.error);
    }
    return {
      runs: runs.length, ok: runs.filter((r) => r.status === "ok").length, used: runs.filter((r) => r.used).length, shadow: runs.filter((r) => r.mode === "shadow").length,
      review_pairs: runs.filter((r) => r.review_pair_id !== null).length,
      mean_score: scores.length ? Math.round((scores.reduce((s, x) => s + x, 0) / scores.length) * 10) / 10 : null,
      p50_latency_ms: lat.length ? lat[Math.ceil(0.5 * lat.length) - 1] : null,
      users_on: await count("on"), users_shadow: await count("shadow"), recent_errors: errors,
    };
  },
});

export const server_epoch_user = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    return u ? { mode: u.epoch_mode ?? null, features: u.epoch_features ?? null } : null;
  },
});

export const server_epoch_set_features = internalMutation({
  args: { p_user_id: S, p_features: v.optional(v.union(v.array(v.string()), v.null())) },
  handler: async (ctx, a) => {
    if (a.p_features != null && !a.p_features.every((f) => (FEATURES as readonly string[]).includes(f))) fail("invalid feature", "22023");
    const u = await userByRef(ctx, a.p_features === undefined ? a.p_user_id : a.p_user_id);
    if (!u) fail("user not found", "P0002");
    // null follows EPOCH_FEATURES again; an empty list means "none" for this customer
    const features = a.p_features == null ? null : ([...new Set(a.p_features)].sort() as Doc<"users">["epoch_features"]);
    await ctx.db.patch("users", u._id, { epoch_features: features });
    return null;
  },
});

/** The creator's brand kit (public.brand_kits on Supabase), or null. */
export const server_brand_kit_get = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => (await userByRef(ctx, a.p_user_id))?.brand_kit ?? null,
});

/** Saves the creator's brand kit (null deletes it) and returns what is stored now. */
export const server_brand_kit_set = internalMutation({
  args: { p_user_id: S, p_kit: oA },
  handler: async (ctx, a) => {
    const kit = a.p_kit ?? null;
    if (kit !== null && (typeof kit !== "object" || Array.isArray(kit) || JSON.stringify(kit).length > 4000)) fail("invalid brand kit", "22023");
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) fail("user not found", "P0002");
    await ctx.db.patch("users", u._id, { brand_kit: kit });
    return kit;
  },
});

/** Starts a job and charges it in one transaction. A repeated client_request_id returns the job it already made. */
export const server_epoch_gen_start = internalMutation({
  args: { p_user_id: S, p_kind: S, p_credits: oN, p_params: oA, p_source_job_id: oS, p_voice_id: oN, p_client_request_id: oS },
  handler: async (ctx, a) => {
    if (!["voice", "speech", "dub", "export"].includes(a.p_kind)) fail("invalid kind", "22023");
    if (a.p_credits == null || a.p_credits < 0 || a.p_credits > 2000 || !Number.isInteger(a.p_credits)) fail("invalid credits", "22023");
    const profile = await userByRef(ctx, a.p_user_id);
    if (a.p_client_request_id != null && profile) {
      const dup = await ctx.db.query("epoch_jobs").withIndex("by_user_request", (q) => q.eq("user_id", profile._id).eq("client_request_id", a.p_client_request_id!)).unique();
      if (dup) return { ok: true, duplicate: true, job: rowJson(dup) };
    }
    let source: Doc<"claude_jobs"> | null = null;
    if (a.p_source_job_id != null) {
      source = await byRef(ctx, "claude_jobs", a.p_source_job_id);
      if (!source || !profile || source.user_id !== profile._id) return { ok: false, error: "not_found" };
    }
    if (!profile) return { ok: false, error: "not_found" };
    const free = await paysNothing(ctx, profile);
    const charge = free ? 0 : a.p_credits;
    if (charge > 0 && (await paymentBlocked(ctx, profile._id))) return { ok: false, error: "payment_past_due" };
    const w = await lockWallet(ctx, profile._id);
    if (w.balance_tenths < charge) return { ok: false, error: "insufficient_credits", balance_tenths: w.balance_tenths, required_tenths: charge };
    if (a.p_client_request_id != null && !/^[A-Za-z0-9_-]{8,80}$/.test(a.p_client_request_id)) fail("invalid request id", "23514");
    if (a.p_voice_id != null && !(a.p_voice_id > 0)) fail("invalid voice id", "23514");
    const params = a.p_params ?? {};
    if (typeof params !== "object" || Array.isArray(params) || JSON.stringify(params).length > 40000) fail("invalid params", "23514");
    const now = nowIso();
    const id = await ctx.db.insert("epoch_jobs", {
      user_id: profile._id, kind: a.p_kind as Doc<"epoch_jobs">["kind"], status: "preparing", epoch_job_id: null, source_job_id: source?._id ?? null,
      voice_id: a.p_voice_id ?? null, params, credits_tenths: charge, refunded: false, result: null, error: null, progress: null,
      client_request_id: a.p_client_request_id ?? null, created_at: now, updated_at: now, finished_at: null, legacy_id: null,
    });
    let after: number | null = null;
    if (charge > 0) {
      // Like a job charge: plan credits are spent first.
      after = await chargeInline(ctx, w, charge);
      await ctx.db.insert("claude_credit_ledger", {
        user_id: profile._id, entry: "epoch", delta_tenths: -charge, balance_after: after, job_id: null, plan: null, payment_ref: null, project_ref: null,
        epoch_job_id: id, plan_part_tenths: Math.min(w.plan_tenths, charge), actor: "system", reason: `Epoch ${a.p_kind}`, created_at: now, legacy_id: null,
      });
    }
    if (free) await noteWaived(ctx, profile, a.p_kind, a.p_credits, id);
    return { ok: true, job: rowJson((await ctx.db.get(id))!), balance_tenths: free ? null : (after ?? w.balance_tenths) };
  },
});

export const server_epoch_gen_submitted = internalMutation({
  args: { p_id: S, p_epoch_job_id: oS },
  handler: async (ctx, a) => {
    const j = await byRef(ctx, "epoch_jobs", a.p_id);
    if (!j || j.status !== "preparing") return null;
    if (a.p_epoch_job_id != null) {
      if (a.p_epoch_job_id.length > 80) fail("epoch job id too long", "23514");
      const taken = await ctx.db.query("epoch_jobs").withIndex("by_epoch_job", (q) => q.eq("epoch_job_id", a.p_epoch_job_id!)).first();
      if (taken && taken._id !== j._id) fail("epoch job id already used", "23505");
    }
    await ctx.db.patch("epoch_jobs", j._id, { status: "running", epoch_job_id: a.p_epoch_job_id ?? null, updated_at: nowIso() });
    return null;
  },
});

/** claude.epoch_gen_finish: finishes a job once; a failed job's charge is refunded once (in the kind of credits it was paid with). */
async function finish(ctx: MutationCtx, id: Id<"epoch_jobs">, status: string, result: unknown, error: string | null) {
  if (status !== "succeeded" && status !== "failed") fail("invalid status", "22023");
  let job = await ctx.db.get(id);
  if (!job) return null;
  if (job.status === "succeeded" || job.status === "failed") return job; // already final: nothing changes
  const now = nowIso();
  await ctx.db.patch("epoch_jobs", id, {
    status, result: status === "succeeded" ? (result ?? null) : job.result, error: status === "failed" ? left(error ?? "failed", 500) : null,
    progress: status === "succeeded" ? 1 : job.progress, finished_at: now, updated_at: now,
  });
  job = (await ctx.db.get(id))!;
  const ledger = (entry: "epoch" | "epoch_refund") => ctx.db.query("claude_credit_ledger").withIndex("by_epoch_job_entry", (q) => q.eq("epoch_job_id", id).eq("entry", entry)).first();
  const paid = await ledger("epoch");
  if (status === "failed" && job.credits_tenths > 0 && !job.refunded && paid && !(await ledger("epoch_refund"))) {
    const w = await lockWallet(ctx, job.user_id);
    const after = w.balance_tenths + job.credits_tenths;
    await ctx.db.patch("claude_wallets", w._id, { balance_tenths: after, plan_tenths: Math.min(w.plan_tenths + (paid.plan_part_tenths ?? job.credits_tenths), after), updated_at: now });
    await ctx.db.insert("claude_credit_ledger", {
      user_id: job.user_id, entry: "epoch_refund", delta_tenths: job.credits_tenths, balance_after: after, job_id: null, plan: null, payment_ref: null, project_ref: null,
      epoch_job_id: id, actor: "system", reason: `Epoch ${job.kind} failed`, created_at: now, legacy_id: null,
    });
    await ctx.db.patch("epoch_jobs", id, { refunded: true });
    job = (await ctx.db.get(id))!;
  }
  return job;
}

export const server_epoch_gen_finish = internalMutation({
  args: { p_id: S, p_status: S, p_result: oA, p_error: oS },
  handler: async (ctx, a) => {
    if (a.p_status !== "succeeded" && a.p_status !== "failed") fail("invalid status", "22023");
    const j = await byRef(ctx, "epoch_jobs", a.p_id);
    if (!j) return null;
    const done = await finish(ctx, j._id, a.p_status, a.p_result ?? null, a.p_error ?? null);
    return done ? rowJson(done) : null;
  },
});

export const server_epoch_gen_progress = internalMutation({
  args: { p_id: S, p_progress: oN },
  handler: async (ctx, a) => {
    const j = await byRef(ctx, "epoch_jobs", a.p_id);
    if (!j || j.status !== "running") return null;
    const p = a.p_progress;
    await ctx.db.patch("epoch_jobs", j._id, { progress: p != null && p >= 0 && p <= 1 ? p : j.progress, updated_at: nowIso() });
    return null;
  },
});

/** Reads are scoped to the owner: another customer's job id reads as null / isn't listed. */
export const server_epoch_gen_get = internalQuery({
  args: { p_user_id: S, p_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const j = await byRef(ctx, "epoch_jobs", a.p_id);
    return u && j && j.user_id === u._id ? rowJson(j) : null;
  },
});

export const server_epoch_gen_list = internalQuery({
  args: { p_user_id: S, p_source_job_id: oS, p_kind: oS },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    let rows: Doc<"epoch_jobs">[];
    if (a.p_source_job_id != null) {
      const src = await byRef(ctx, "claude_jobs", a.p_source_job_id);
      if (!src) return [];
      rows = await ctx.db.query("epoch_jobs").withIndex("by_user_source_created", (q) => q.eq("user_id", u._id).eq("source_job_id", src._id)).order("desc").take(1000);
      if (a.p_kind != null) rows = rows.filter((j) => j.kind === a.p_kind);
    } else if (a.p_kind != null) {
      rows = await ctx.db.query("epoch_jobs").withIndex("by_user_kind_created", (q) => q.eq("user_id", u._id).eq("kind", a.p_kind as Doc<"epoch_jobs">["kind"])).order("desc").take(50);
    } else {
      rows = await ctx.db.query("epoch_jobs").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(50);
    }
    return rows.slice(0, 50).map(rowJson);
  },
});

/**
 * A verified webhook event: recorded and applied in one transaction, once per event id. The job is found by Epoch's job id;
 * the event's user_id never picks a user: when it is given and isn't the owner (Convex id or Supabase uuid), nothing is applied.
 */
export const server_epoch_gen_event = internalMutation({
  args: { p_event_id: S, p_type: S, p_epoch_job_id: oS, p_status: oS, p_result: oA, p_error: oS, p_progress: oN, p_user_id: oS },
  handler: async (ctx, a) => {
    if (await ctx.db.query("epoch_webhook_events").withIndex("by_event_id", (q) => q.eq("event_id", a.p_event_id)).unique()) return { duplicate: true, matched: false };
    if (a.p_event_id.length < 1 || a.p_event_id.length > 120 || a.p_type.length > 80 || (a.p_epoch_job_id ?? "").length > 80) fail("invalid event", "23514");
    const eventId = await ctx.db.insert("epoch_webhook_events", { event_id: a.p_event_id, type: a.p_type, epoch_job_id: a.p_epoch_job_id ?? null, matched: false, received_at: nowIso() });
    if (a.p_epoch_job_id == null || a.p_status == null) return { duplicate: false, matched: false };
    const job = await ctx.db.query("epoch_jobs").withIndex("by_epoch_job", (q) => q.eq("epoch_job_id", a.p_epoch_job_id!)).first();
    if (!job) return { duplicate: false, matched: false };
    if (a.p_user_id != null) {
      const owner = await ctx.db.get(job.user_id);
      if (a.p_user_id !== job.user_id && a.p_user_id !== owner?.legacy_id) return { duplicate: false, matched: false, mismatch: true };
    }
    await finish(ctx, job._id, a.p_status, a.p_result ?? null, a.p_error ?? null);
    await ctx.db.patch("epoch_webhook_events", eventId, { matched: true });
    return { duplicate: false, matched: true };
  },
});

/** Webhook ids are kept 30 days (Epoch keeps its event history as long). */
export const server_epoch_prune_events = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db.query("epoch_webhook_events").withIndex("by_received", (q) => q.lt("received_at", addDays(nowIso(), -31))).take(4000);
    for (const e of old) await ctx.db.delete("epoch_webhook_events", e._id);
    return old.length;
  },
});
