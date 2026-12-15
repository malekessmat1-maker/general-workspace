import type { Doc } from "../_generated/dataModel";
import { internalMutation, type MutationCtx } from "../_generated/server";
import { byRef, nowIso, S, userByRef } from "../lib/util";

/**
 * Deleting what a customer made: one chat (an export with its revisions), or the whole account.
 *
 * A chat's prompts, plans, transcripts and rendered videos are deleted; the job rows stay as empty shells (no prompt,
 * no plan) because credit and usage records point at them. The app deletes the stored files whose keys come back, and
 * tells Epoch to delete what it kept for training (src/lib/training/server.ts).
 */

const OPEN_JOB = ["queued", "running"];
const OPEN_RENDER = ["queued", "rendering"];
const SUBSCRIBED = ["incomplete", "trialing", "active", "past_due", "unpaid", "paused"];

const keyOf = (f: unknown) =>
  f && typeof f === "object" && "key" in (f as object) && typeof (f as { key: unknown }).key === "string" ? (f as { key: string }).key : null;

async function chatJobs(ctx: MutationCtx, ex: Doc<"claude_jobs">) {
  const children = await ctx.db.query("claude_jobs").withIndex("by_parent_type", (q) => q.eq("parent_job_id", ex._id)).take(2000);
  return [ex, ...children];
}

async function busy(ctx: MutationCtx, jobs: Doc<"claude_jobs">[]) {
  for (const j of jobs) {
    if (OPEN_JOB.includes(j.status)) return true;
    const renders = await ctx.db.query("claude_renders").withIndex("by_plan_job", (q) => q.eq("plan_job_id", j._id)).take(200);
    if (renders.some((r) => OPEN_RENDER.includes(r.status))) return true;
  }
  return false;
}

/** Deletes the jobs' content, transcripts and renders; returns the rendered videos' storage keys. */
async function scrub(ctx: MutationCtx, jobs: Doc<"claude_jobs">[]) {
  const keys: string[] = [];
  const at = nowIso();
  for (const j of jobs) {
    for (const r of await ctx.db.query("claude_renders").withIndex("by_plan_job", (q) => q.eq("plan_job_id", j._id)).take(200)) {
      if (r.output_key) keys.push(r.output_key);
      await ctx.db.delete("claude_renders", r._id);
    }
    for (const t of await ctx.db.query("claude_transcripts").withIndex("by_job", (q) => q.eq("job_id", j._id)).take(20)) {
      await ctx.db.delete("claude_transcripts", t._id);
    }
    if (!j.deleted_at) {
      await ctx.db.patch("claude_jobs", j._id, { input: { removed: true }, output: null, error: null, transcript_meta: null, deleted_at: at });
    }
  }
  return keys;
}

/** The customer deletes one chat. Refused while any part of it is still being made. */
export const server_claude_chat_remove = internalMutation({
  args: { p_user_id: S, p_export_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    const ex = await byRef(ctx, "claude_jobs", a.p_export_id);
    if (!u || !ex || ex.user_id !== u._id || ex.job_type !== "export" || ex.deleted_at) return { ok: false, code: "not_found" };
    const jobs = await chatJobs(ctx, ex);
    if (await busy(ctx, jobs)) return { ok: false, code: "in_progress" };
    return { ok: true, keys: await scrub(ctx, jobs) };
  },
});

/**
 * The customer deletes their account: chats, projects, their own API key for the model, sign-in methods and sessions,
 * and their name and email. Refused while a subscription is still running (cancel it first) or something is being
 * made. Payment and credit records are kept, as the law requires for accounting; they no longer name the customer.
 */
export const server_account_remove = internalMutation({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u || u.deleted_at) return { ok: false, code: "not_found" };
    const subs = await ctx.db.query("billing_subscriptions").withIndex("by_user_updated", (q) => q.eq("user_id", u._id)).take(100);
    if (subs.some((s) => SUBSCRIBED.includes(s.status) && !s.ended_at)) return { ok: false, code: "subscription_active" };
    const jobs = await ctx.db.query("claude_jobs").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(5000);
    if (await busy(ctx, jobs)) return { ok: false, code: "in_progress" };
    const projects = await ctx.db.query("projects").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(2000);
    const keys = await scrub(ctx, jobs);
    const at = nowIso();
    for (const p of projects) {
      const videos = await ctx.db.query("video_jobs").withIndex("by_project_version", (q) => q.eq("project_ref", p.ref)).take(1000);
      for (const v of videos) {
        if (v.result_key) keys.push(v.result_key);
        if (Array.isArray(v.reference_files)) keys.push(...v.reference_files.map(keyOf).filter((k): k is string => k !== null));
      }
      if (Array.isArray(p.files)) keys.push(...p.files.map(keyOf).filter((k): k is string => k !== null));
      if (p.deleted_at === null) await ctx.db.patch("projects", p._id, { deleted_at: at, updated_at: at });
    }
    const byok = await ctx.db.query("claude_byok_keys").withIndex("by_user", (q) => q.eq("user_id", u._id)).unique();
    if (byok) await ctx.db.delete("claude_byok_keys", byok._id);
    // Connected social accounts (sealed tokens) and the post history go with the account.
    for (const a of await ctx.db.query("social_accounts").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(20)) await ctx.db.delete("social_accounts", a._id);
    for (const p of await ctx.db.query("social_posts").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(500)) await ctx.db.delete("social_posts", p._id);
    for (const s of await ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", u._id)).take(1000)) {
      for (const t of await ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", s._id)).take(1000)) {
        await ctx.db.delete("authRefreshTokens", t._id);
      }
      await ctx.db.delete("authSessions", s._id);
    }
    for (const acct of await ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", u._id)).take(100)) {
      for (const c of await ctx.db.query("authVerificationCodes").withIndex("accountId", (q) => q.eq("accountId", acct._id)).take(100)) {
        await ctx.db.delete("authVerificationCodes", c._id);
      }
      await ctx.db.delete("authAccounts", acct._id);
    }
    await ctx.db.patch("users", u._id, {
      name: undefined, image: undefined, email: undefined, emailVerificationTime: undefined, phone: undefined, phoneVerificationTime: undefined,
      full_name: null, brand_kit: null, deleted_at: at,
    });
    return { ok: true, keys: [...new Set(keys)] };
  },
});
