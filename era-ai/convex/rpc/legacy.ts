import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { noteWaived, paysNothing } from "../lib/entitlement";
import { A, addMinutes, byRef, fail, left, N, normTime, nowIso, oA, oB, oN, oS, rowJson, S, userByRef, requireUser, ownerKey } from "../lib/util";

/**
 * Pre-billing RPCs: video jobs (20261011150000; the provider was removed on 2026-10-19 but the functions stay), project
 * actions (20261012120000), API access (20261012180000), auto-refill (20261012200000), and the base-schema functions the
 * repository has no SQL for (server_create_api_key, server_resolve_api_key, server_record_purchase): those are rebuilt from
 * their call sites and HANDOVER.md; see "Inferred" in docs/convex/MIGRATION.md.
 */

type Ctx = QueryCtx | MutationCtx;
const ACTIVE = ["waiting", "submitting", "queued", "in_progress", "delivering"];
const LIVE_OR_ATTENTION = [...ACTIVE, "needs_attention"];
const clamp = (x: number | null | undefined, lo: number, hi: number) => Math.min(Math.max(x ?? lo, lo), hi);

/** The retired studio ledger's balance (sum of deltas). */
async function oldBalance(ctx: Ctx, userId: Id<"users">) {
  let s = 0;
  for await (const r of ctx.db.query("credit_ledger").withIndex("by_user_created", (q) => q.eq("user_id", userId))) s += r.delta;
  return s;
}
async function oldLedger(ctx: MutationCtx, userId: Id<"users">, delta: number, reason: string, ref: string | null, note: string | null) {
  await ctx.db.insert("credit_ledger", { user_id: userId, delta, reason, ref, note, created_at: nowIso(), legacy_id: null });
}
const project = (ctx: Ctx, ref: string) => ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", ref)).unique();
const jobsOf = (ctx: Ctx, ref: string) => ctx.db.query("video_jobs").withIndex("by_project_version", (q) => q.eq("project_ref", ref)).take(1000);

// ── video jobs ─────────────────────────────────────────────────────────────

const videoJson = (j: Doc<"video_jobs">) => rowJson(j);

/** Dedupe, active limit, atomic charge, versioning (the profile lock becomes the mutation's read set). */
export const server_video_job_create = internalMutation({
  args: {
    p_user_id: S, p_project_ref: S, p_parent_job_id: oS, p_kind: S, p_client_request_id: S, p_title: S, p_prompt: S, p_options: A, p_references: oA,
    p_credits: N, p_active_limit: N, p_aspect: S, p_duration: N,
  },
  handler: async (ctx, a) => {
    if (a.p_credits < 0) fail("invalid credits");
    const profile = await userByRef(ctx, a.p_user_id);
    if (!profile) fail("unknown user");
    const dup = await ctx.db.query("video_jobs").withIndex("by_user_request", (q) => q.eq("user_id", profile._id).eq("client_request_id", a.p_client_request_id)).unique();
    if (dup) return { ok: true, duplicate: true, job: videoJson(dup) };
    let parent: Doc<"video_jobs"> | null = null;
    if (a.p_parent_job_id != null) {
      parent = await byRef(ctx, "video_jobs", a.p_parent_job_id);
      if (!parent || parent.user_id !== profile._id || parent.project_ref !== a.p_project_ref) return { ok: false, code: "parent_not_found" };
    }
    let active = 0;
    for (const s of ACTIVE) active += (await ctx.db.query("video_jobs").withIndex("by_user_status", (q) => q.eq("user_id", profile._id).eq("status", s as Doc<"video_jobs">["status"])).take(1000)).length;
    if (active >= a.p_active_limit) return { ok: false, code: "too_many_active", limit: a.p_active_limit };
    const free = await paysNothing(ctx, profile);
    const charge = free ? 0 : a.p_credits;
    const balance = await oldBalance(ctx, profile._id);
    if (balance < charge) return { ok: false, code: "insufficient_credits", balance, required: charge };
    if (a.p_client_request_id.length < 8 || a.p_client_request_id.length > 80 || a.p_prompt.length < 1 || a.p_prompt.length > 4000 || !["generate", "revise"].includes(a.p_kind)) {
      fail("invalid video job", "23514");
    }
    const now = nowIso();
    if (parent === null) {
      if (await project(ctx, a.p_project_ref)) fail("duplicate project ref", "23505");
      await ctx.db.insert("projects", {
        ref: a.p_project_ref, user_id: profile._id, mode: "generate", title: a.p_title, prompt: a.p_prompt, look_id: null, aspect: a.p_aspect,
        duration_seconds: Math.max(1, a.p_duration), brief: null, files: [], credits: charge, credits_tenths: null, priority: profile.priority ?? false,
        status: "in_production", delivery_url: null, created_at: now, updated_at: now, deleted_at: null, legacy_id: null,
      });
    } else {
      const p = await project(ctx, a.p_project_ref);
      if (p && p.user_id === profile._id) await ctx.db.patch("projects", p._id, { status: "in_production", credits: p.credits + charge, updated_at: now });
    }
    const last = await ctx.db.query("video_jobs").withIndex("by_project_version", (q) => q.eq("project_ref", a.p_project_ref)).order("desc").first();
    const version = (last?.version ?? 0) + 1;
    const id = await ctx.db.insert("video_jobs", {
      user_id: profile._id, project_ref: a.p_project_ref, parent_job_id: parent?._id ?? null, version, kind: a.p_kind as "generate" | "revise",
      client_request_id: a.p_client_request_id, prompt: a.p_prompt, options: a.p_options, reference_files: a.p_references ?? [], credits: charge, refunded: false,
      status: "waiting", stage: null, progress_done: null, progress_total: null, failure: null, attempts: 0, next_check_at: now, submitted_at: null, completed_at: null,
      result_key: null, result_size: null, provider: null, provider_job_id: null, created_at: now, updated_at: now, legacy_id: null,
    });
    if (charge > 0) await oldLedger(ctx, profile._id, -charge, "project", a.p_project_ref, `Video v${version}`);
    if (free) await noteWaived(ctx, profile, "video", a.p_credits * 10, id);
    return { ok: true, duplicate: false, job: videoJson((await ctx.db.get(id))!) };
  },
});

/** Compare-and-set update: applies p_patch (camelCase keys) only if the job is still in one of p_from. */
export const server_video_job_transition = internalMutation({
  args: { p_id: S, p_from: v.array(v.string()), p_patch: A },
  handler: async (ctx, a) => {
    let job = await byRef(ctx, "video_jobs", a.p_id);
    if (!job || !a.p_from.includes(job.status)) return null;
    const p = (a.p_patch ?? {}) as Record<string, unknown>;
    const has = (k: string) => Object.prototype.hasOwnProperty.call(p, k);
    const str = (k: string) => (p[k] === null || p[k] === undefined ? null : String(p[k]));
    const num = (k: string) => (p[k] === null || p[k] === undefined ? null : Number(p[k]));
    const resultKey = has("resultKey") ? str("resultKey") : job.result_key;
    if (resultKey !== null && !/^results\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.mp4$/.test(resultKey)) fail("invalid result key", "23514");
    const patch: Partial<Doc<"video_jobs">> = {
      status: (str("status") ?? job.status) as Doc<"video_jobs">["status"],
      stage: has("stage") ? (str("stage") as Doc<"video_jobs">["stage"]) : job.stage,
      progress_done: has("progressDone") ? num("progressDone") : job.progress_done,
      progress_total: has("progressTotal") ? num("progressTotal") : job.progress_total,
      failure: has("failure") ? str("failure") : job.failure,
      attempts: num("attempts") ?? job.attempts,
      next_check_at: has("nextCheckAt") ? normTime(str("nextCheckAt")) : job.next_check_at,
      submitted_at: has("submittedAt") ? normTime(str("submittedAt")) : job.submitted_at,
      completed_at: has("completedAt") ? normTime(str("completedAt")) : job.completed_at,
      result_key: resultKey,
      result_size: has("resultSize") ? num("resultSize") : job.result_size,
      updated_at: nowIso(),
    };
    if (patch.failure && patch.failure.length > 40) fail("failure code too long", "23514");
    if (has("providerJobId") && p.providerJobId != null) {
      const provider = str("provider") ?? "unknown";
      const other = await ctx.db.query("video_jobs").withIndex("by_provider_job", (q) => q.eq("provider", provider).eq("provider_job_id", String(p.providerJobId))).first();
      if (other && other._id !== job._id) fail("provider job already linked", "23505");
      patch.provider = provider;
      patch.provider_job_id = String(p.providerJobId);
    }
    await ctx.db.patch("video_jobs", job._id, patch);
    job = (await ctx.db.get(job._id))!;
    // Keep the project's status in step.
    const proj = await project(ctx, job.project_ref);
    if (proj) {
      const siblings = await jobsOf(ctx, job.project_ref);
      const anyCompleted = siblings.some((s) => s.status === "completed");
      if (job.status === "completed") await ctx.db.patch("projects", proj._id, { status: "delivered", updated_at: nowIso() });
      else if ((job.status === "failed" || job.status === "canceled") && !anyCompleted && !siblings.some((s) => LIVE_OR_ATTENTION.includes(s.status))) {
        await ctx.db.patch("projects", proj._id, { status: "cancelled", updated_at: nowIso() });
      } else if ((job.status === "failed" || job.status === "canceled") && anyCompleted) {
        await ctx.db.patch("projects", proj._id, { status: "delivered", updated_at: nowIso() });
      }
    }
    return videoJson(job);
  },
});

/** One customer's video job: null when it isn't theirs (SEC-03, a bare id must never read another account's job). */
export const server_video_job_get = internalQuery({
  args: { p_id: S, p_user_id: S },
  handler: async (ctx, a) => {
    const [j, u] = await Promise.all([byRef(ctx, "video_jobs", a.p_id), userByRef(ctx, a.p_user_id)]);
    return j && u && j.user_id === u._id ? videoJson(j) : null;
  },
});

export const server_video_job_by_provider = internalQuery({
  args: { p_provider: S, p_provider_job_id: S },
  handler: async (ctx, a) => {
    const j = await ctx.db.query("video_jobs").withIndex("by_provider_job", (q) => q.eq("provider", a.p_provider).eq("provider_job_id", a.p_provider_job_id)).first();
    return j ? videoJson(j) : null;
  },
});

export const server_video_jobs_for_project = internalQuery({
  args: { p_project_ref: S },
  handler: async (ctx, a) => (await jobsOf(ctx, a.p_project_ref)).map(videoJson),
});

export const server_video_jobs_due = internalQuery({
  args: { p_statuses: v.array(v.string()), p_now: S, p_limit: N },
  handler: async (ctx, a) => {
    const now = normTime(a.p_now)!;
    const limit = Math.min(a.p_limit, 100);
    const rows: Doc<"video_jobs">[] = [];
    for (const s of a.p_statuses) {
      rows.push(...(await ctx.db.query("video_jobs").withIndex("by_status_next_check", (q) => q.eq("status", s as Doc<"video_jobs">["status"]).gt("next_check_at", "").lte("next_check_at", now)).take(Math.max(limit, 0))));
    }
    return rows.sort((x, y) => (x.next_check_at! < y.next_check_at! ? -1 : 1)).slice(0, Math.max(limit, 0)).map(videoJson);
  },
});

export const server_video_jobs_stale = internalQuery({
  args: { p_status: S, p_before: S, p_limit: N },
  handler: async (ctx, a) => {
    const rows = await ctx.db.query("video_jobs").withIndex("by_status_updated", (q) => q.eq("status", a.p_status as Doc<"video_jobs">["status"]).lt("updated_at", normTime(a.p_before)!)).take(Math.max(Math.min(a.p_limit, 100), 0));
    return rows.map(videoJson);
  },
});

/** Jobs a person should look at (admin page). */
export const server_video_jobs_attention = internalQuery({
  args: { p_limit: N },
  handler: async (ctx, a) => {
    const limit = Math.max(Math.min(a.p_limit, 100), 0);
    const rows: Doc<"video_jobs">[] = [];
    for (const s of ["needs_attention", "submitting", "delivering"] as const) rows.push(...(await ctx.db.query("video_jobs").withIndex("by_status_updated", (q) => q.eq("status", s)).take(limit)));
    return rows.sort((x, y) => (x.updated_at < y.updated_at ? -1 : 1)).slice(0, limit).map(videoJson);
  },
});

/** Refund (once). */
export const server_video_job_refund = internalMutation({
  args: { p_id: S },
  handler: async (ctx, a) => {
    const j = await byRef(ctx, "video_jobs", a.p_id);
    if (!j || j.refunded) return null;
    await ctx.db.patch("video_jobs", j._id, { refunded: true, updated_at: nowIso() });
    if (j.credits > 0) await oldLedger(ctx, j.user_id, j.credits, "refund", j.project_ref, `Video v${j.version} did not finish`);
    return null;
  },
});

/** Webhook dedupe: true the first time an event id is seen. */
export const server_video_webhook_seen = internalMutation({
  args: { p_event_id: S },
  handler: async (ctx, a) => {
    if (await ctx.db.query("video_webhook_events").withIndex("by_event_id", (q) => q.eq("event_id", a.p_event_id)).unique()) return false;
    if (a.p_event_id.length > 200) fail("event id too long", "23514");
    await ctx.db.insert("video_webhook_events", { event_id: a.p_event_id, received_at: nowIso() });
    return true;
  },
});

// ── project actions ────────────────────────────────────────────────────────

async function liveProject(ctx: Ctx, userRef: string, ref: string) {
  const u = await userByRef(ctx, userRef);
  const p = await project(ctx, ref);
  return u && p && p.user_id === u._id && p.deleted_at === null ? p : null;
}

export const server_project_rename = internalMutation({
  args: { p_user_id: S, p_ref: S, p_title: S },
  handler: async (ctx, a) => {
    if (a.p_title.trim().length < 1 || a.p_title.length > 140) return { ok: false, code: "invalid_title" };
    const p = await liveProject(ctx, a.p_user_id, a.p_ref);
    if (!p) return { ok: false, code: "not_found" };
    await ctx.db.patch("projects", p._id, { title: a.p_title.trim(), updated_at: nowIso() });
    return { ok: true };
  },
});

/** Change the brief of a project the team hasn't started yet (manual queue only). */
export const server_project_update_prompt = internalMutation({
  args: { p_user_id: S, p_ref: S, p_prompt: S },
  handler: async (ctx, a) => {
    if (a.p_prompt.trim().length < 3 || a.p_prompt.length > 4000) return { ok: false, code: "invalid_prompt" };
    const p = await liveProject(ctx, a.p_user_id, a.p_ref);
    if (!p) return { ok: false, code: "not_found" };
    if (p.status !== "queued" || (await jobsOf(ctx, a.p_ref)).length > 0) return { ok: false, code: "not_editable" };
    await ctx.db.patch("projects", p._id, { prompt: a.p_prompt.trim(), updated_at: nowIso() });
    return { ok: true };
  },
});

/** Soft delete; refused while it is being made. Returns the storage keys the app should remove. */
export const server_project_remove = internalMutation({
  args: { p_user_id: S, p_ref: S },
  handler: async (ctx, a) => {
    const p = await liveProject(ctx, a.p_user_id, a.p_ref);
    if (!p) return { ok: false, code: "not_found" };
    const jobs = await jobsOf(ctx, a.p_ref);
    if (jobs.some((j) => LIVE_OR_ATTENTION.includes(j.status))) return { ok: false, code: "in_progress" };
    if (jobs.length === 0 && (p.status === "queued" || p.status === "in_production")) return { ok: false, code: "with_team" };
    const keyOf = (f: unknown) => (f && typeof f === "object" && "key" in (f as object) ? (f as { key: unknown }).key : undefined);
    const keys: unknown[] = [
      ...jobs.filter((j) => j.result_key !== null).map((j) => j.result_key),
      ...(Array.isArray(p.files) ? p.files.map(keyOf).filter((k) => k !== undefined) : []),
      ...jobs.flatMap((j) => (Array.isArray(j.reference_files) ? j.reference_files.map(keyOf).filter((k) => k !== undefined) : [])),
    ];
    await ctx.db.patch("projects", p._id, { deleted_at: nowIso(), updated_at: nowIso() });
    return { ok: true, keys };
  },
});

/** Projects for API/MCP clients (live ones only), newest first, with the latest version. */
export const server_list_projects_live = internalQuery({
  args: { p_user_id: S, p_limit: N },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return [];
    const limit = clamp(a.p_limit, 1, 100);
    const out = [];
    for await (const p of ctx.db.query("projects").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc")) {
      if (out.length >= limit) break;
      if (p.deleted_at !== null) continue;
      const latest = await ctx.db.query("video_jobs").withIndex("by_project_version", (q) => q.eq("project_ref", p.ref)).order("desc").first();
      out.push({ ref: p.ref, title: p.title, mode: p.mode, status: p.status, credits: p.credits, aspect: p.aspect, duration_seconds: p.duration_seconds, created_at: p.created_at,
        latest_video_id: latest?._id ?? null, versions: latest?.version ?? null });
    }
    return out;
  },
});

export const server_project_live = internalQuery({
  args: { p_user_id: S, p_ref: S },
  handler: async (ctx, a) => (await liveProject(ctx, a.p_user_id, a.p_ref)) !== null,
});

// ── API access, keys and purchases ─────────────────────────────────────────

/** API keys, MCP and connected apps: included with Sequence, Feature and Studio, or the api_access unlock. Admins always. */
/** Who an account is, for lib/paid-access.ts: may they start work that costs money while Era is open to invited people only? */
export const server_paid_person = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    return u ? { email: u.email ?? null, is_admin: u.is_admin === true, unlimited: await paysNothing(ctx, u) } : null;
  },
});

export const server_api_entitled = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return false;
    if (u.is_admin || (await paysNothing(ctx, u))) return true;
    for (const product of ["sequence", "feature", "studio", "api_access"]) {
      if (await ctx.db.query("orders").withIndex("by_user_product", (q) => q.eq("user_id", u._id).eq("product_id", product)).first()) return true;
    }
    return false;
  },
});

/** Inferred (no SQL in the repository): stores a key's hash; at most 10 active keys per customer. */
export const server_create_api_key = internalMutation({
  args: { p_user_id: S, p_name: S, p_prefix: S, p_hash: S },
  handler: async (ctx, a) => {
    const u = await requireUser(ctx, a.p_user_id);
    const keys = await ctx.db.query("api_keys").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(1000);
    if (keys.filter((k) => k.revoked_at === null).length >= 10) fail("too many keys", "P0001");
    if (await ctx.db.query("api_keys").withIndex("by_hash", (q) => q.eq("hash", a.p_hash)).first()) fail("duplicate key", "23505");
    const id = await ctx.db.insert("api_keys", { user_id: u._id, name: a.p_name, prefix: a.p_prefix, hash: a.p_hash, created_at: nowIso(), last_used_at: null, revoked_at: null, legacy_id: null });
    return id;
  },
});

/** Inferred: the owner of an active key (by its SHA-256), recording when it was last used. */
export const server_resolve_api_key = internalMutation({
  args: { p_hash: S },
  handler: async (ctx, a) => {
    const k = await ctx.db.query("api_keys").withIndex("by_hash", (q) => q.eq("hash", a.p_hash)).first();
    if (!k || k.revoked_at !== null) return null;
    await ctx.db.patch("api_keys", k._id, { last_used_at: nowIso() });
    const owner = await ctx.db.get(k.user_id);
    return owner && !owner.deleted_at ? ownerKey(owner) : null; // the account uuid, as server_resolve_api_key returned
  },
});

/** Inferred: records a one-time purchase once per payment id; adds its pack credits and the Priority add-on. */
export const server_record_purchase = internalMutation({
  args: { p_session_id: S, p_user_id: oS, p_product_id: S, p_credits: oN, p_amount_total: oN, p_currency: oS, p_email: oS },
  handler: async (ctx, a) => {
    if (await ctx.db.query("orders").withIndex("by_session_id", (q) => q.eq("session_id", a.p_session_id)).first()) return false;
    const u = a.p_user_id != null ? await userByRef(ctx, a.p_user_id) : null;
    const credits = Math.max(Math.trunc(a.p_credits ?? 0), 0);
    await ctx.db.insert("orders", {
      session_id: a.p_session_id, user_id: u?._id ?? null, product_id: a.p_product_id, credits, amount_total: a.p_amount_total ?? null,
      currency: a.p_currency ?? null, email: a.p_email ?? null, created_at: nowIso(),
    });
    if (u && credits > 0) await oldLedger(ctx, u._id, credits, "purchase", a.p_session_id, a.p_product_id);
    if (u && a.p_product_id === "priority") await ctx.db.patch("users", u._id, { priority: true });
    return true; // like server_record_purchase: true when this payment id was new, false for a repeat
  },
});

// ── auto-refill ────────────────────────────────────────────────────────────

const refillOf = (ctx: Ctx, userId: Id<"users">) => ctx.db.query("auto_refill").withIndex("by_user", (q) => q.eq("user_id", userId)).unique();

export const server_auto_refill_save = internalMutation({
  args: { p_user_id: S, p_product_id: S, p_customer_id: S, p_payment_method_id: S },
  handler: async (ctx, a) => {
    const u = await requireUser(ctx, a.p_user_id);
    if (!["take", "scene", "sequence", "feature", "studio"].includes(a.p_product_id) || !/^cus_/.test(a.p_customer_id) || !/^pm_/.test(a.p_payment_method_id)) fail("invalid auto-refill", "23514");
    const r = await refillOf(ctx, u._id);
    const row = {
      product_id: a.p_product_id as Doc<"auto_refill">["product_id"], customer_id: a.p_customer_id, payment_method_id: a.p_payment_method_id, active: true, failures: 0,
      last_error: null, updated_at: nowIso(),
    };
    if (r) await ctx.db.patch("auto_refill", r._id, row);
    else await ctx.db.insert("auto_refill", { ...row, user_id: u._id, charging_until: null, claim_key: null, last_charged_at: null });
    return null;
  },
});

/** What the customer sees in Settings (no Stripe ids). */
export const server_auto_refill_status = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const r = u && (await refillOf(ctx, u._id));
    return r ? { product_id: r.product_id, active: r.active, last_error: r.last_error, last_charged_at: r.last_charged_at } : null;
  },
});

export const server_auto_refill_set_active = internalMutation({
  args: { p_user_id: S, p_active: oB },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const r = u && (await refillOf(ctx, u._id));
    if (!r) return false;
    const on = a.p_active ?? false;
    await ctx.db.patch("auto_refill", r._id, { active: on, failures: on ? 0 : r.failures, last_error: on ? null : r.last_error, updated_at: nowIso() });
    return true;
  },
});

/** Claims a refill when the balance can't start a project. One claim per 10 minutes per customer. */
export const server_auto_refill_claim = internalMutation({
  args: { p_user_id: S, p_threshold: N },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const r = u && (await refillOf(ctx, u._id));
    if (!u || !r || !r.active) return null;
    const now = nowIso();
    if (r.charging_until !== null && r.charging_until > now) return null;
    if (await paysNothing(ctx, u)) return null;
    const balance = await oldBalance(ctx, u._id);
    if (balance >= a.p_threshold) return null;
    const key = `refill_${(u.legacy_id ?? u._id).replace(/-/g, "")}_${Math.floor(Date.now() / 1000)}`;
    await ctx.db.patch("auto_refill", r._id, { charging_until: addMinutes(now, 10), claim_key: key, updated_at: now });
    return { product_id: r.product_id, customer_id: r.customer_id, payment_method_id: r.payment_method_id, claim_key: key, balance };
  },
});

export const server_auto_refill_finish = internalMutation({
  args: { p_user_id: S, p_ok: oB, p_error: oS },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const r = u && (await refillOf(ctx, u._id));
    if (!r) return null;
    const now = nowIso();
    if (a.p_ok) await ctx.db.patch("auto_refill", r._id, { charging_until: null, failures: 0, last_error: null, last_charged_at: now, updated_at: now });
    // A failed charge turns auto-refill off; the customer turns it back on after fixing their card.
    else await ctx.db.patch("auto_refill", r._id, { charging_until: null, failures: r.failures + 1, active: false, last_error: left(a.p_error, 200), updated_at: now });
    return null;
  },
});
