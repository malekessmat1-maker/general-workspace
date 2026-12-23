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
const OPEN_WORK = ["preparing", "running"]; // premium shots, voice and dubbing
const GONE = "Deleted account";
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

/** Every key of a stored file somewhere inside this value (the app deletes only those in the customer's own folders). */
function storedKeys(x: unknown): string[] {
  if (typeof x === "string") return /^(results|uploads)\//.test(x) ? [x] : [];
  return x && typeof x === "object" ? Object.values(x).flatMap(storedKeys) : [];
}

type User = Doc<"users">;
const REMOVED = { removed: true };
const shotsOf = (ctx: MutationCtx, u: User) => ctx.db.query("premium_shots").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(2000);
const voiceWorkOf = (ctx: MutationCtx, u: User) => ctx.db.query("epoch_jobs").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(2000);

/**
 * What else holds something of the customer: keys that act as them, premium shots and voice work (the words they typed
 * and the files), videos they shared for review, and their name and address in teams. Returns the stored files' keys.
 * Rows that credits and spending limits are counted from stay, empty.
 */
async function personal(ctx: MutationCtx, u: User): Promise<string[]> {
  const keys: string[] = [];
  for (const k of await ctx.db.query("api_keys").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(1000)) await ctx.db.delete("api_keys", k._id);
  for (const s of await shotsOf(ctx, u)) {
    keys.push(...storedKeys([s.result_key, s.image_key]));
    await ctx.db.patch("premium_shots", s._id, { prompt: "", image_key: null, result_key: null, status_url: null, response_url: null, error: null });
  }
  for (const j of await voiceWorkOf(ctx, u)) {
    keys.push(...storedKeys([j.params, j.result]));
    await ctx.db.patch("epoch_jobs", j._id, { params: REMOVED, result: null, error: null });
  }
  for (const l of await ctx.db.query("review_links").withIndex("by_owner_created", (q) => q.eq("owner_id", u._id)).take(500)) {
    for (const c of await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(2000)) await ctx.db.delete("review_comments", c._id);
    keys.push(...l.versions.map((x) => x.video_key));
    await ctx.db.delete("review_links", l._id);
  }
  // Teams: their seat and their invitations go; what they did there stays without their name.
  for (const m of await ctx.db.query("workspace_members").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(100)) {
    for (const a of await ctx.db.query("workspace_activity").withIndex("by_workspace_created", (q) => q.eq("workspace_id", m.workspace_id)).take(2000)) {
      if (a.actor_id === u._id) await ctx.db.patch("workspace_activity", a._id, { actor_id: null, actor: GONE });
    }
    for (const l of await ctx.db.query("review_links").withIndex("by_workspace_created", (q) => q.eq("workspace_id", m.workspace_id)).take(200)) {
      for (const c of await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(2000)) {
        if (c.author_user_id === u._id) await ctx.db.patch("review_comments", c._id, { author_user_id: null, author_name: GONE });
      }
    }
    await ctx.db.delete("workspace_members", m._id);
  }
  const email = u.email;
  if (email) for (const m of await ctx.db.query("workspace_members").withIndex("by_email", (q) => q.eq("email", email)).take(100)) await ctx.db.delete("workspace_members", m._id);
  for (const w of await ctx.db.query("workspaces").withIndex("by_owner", (q) => q.eq("owner_id", u._id)).take(20)) {
    const seats = await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", w._id)).take(500);
    if (seats.some((m) => m.status === "active")) continue; // other people work there
    for (const m of seats) await ctx.db.delete("workspace_members", m._id);
    for (const a of await ctx.db.query("workspace_activity").withIndex("by_workspace_created", (q) => q.eq("workspace_id", w._id)).take(2000)) await ctx.db.delete("workspace_activity", a._id);
    await ctx.db.delete("workspaces", w._id);
  }
  return keys;
}

/** A finished customer's payments: the amounts stay, the saved card, the address and what they typed do not. */
async function payments(ctx: MutationCtx, u: User, subs: Doc<"billing_subscriptions">[]) {
  for (const s of subs) {
    const card = await ctx.db.query("kashier_cards").withIndex("by_subscription_ref", (q) => q.eq("subscription_ref", s.provider_subscription_id)).unique();
    if (card) await ctx.db.delete("kashier_cards", card._id);
  }
  const refill = await ctx.db.query("auto_refill").withIndex("by_user", (q) => q.eq("user_id", u._id)).unique();
  if (refill) await ctx.db.delete("auto_refill", refill._id);
  for (const o of await ctx.db.query("orders").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(1000)) await ctx.db.patch("orders", o._id, { email: null });
  for (const d of await ctx.db.query("billing_drafts").withIndex("by_user_request", (q) => q.eq("user_id", u._id)).take(1000)) {
    await ctx.db.patch("billing_drafts", d._id, { request: REMOVED, status: d.status === "waiting" ? "discarded" : d.status });
  }
  for (const o of await ctx.db.query("billing_operations").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(2000)) {
    if (o.closed_at) await ctx.db.patch("billing_operations", o._id, { request: REMOVED, result: null, partial_result: null, detail: null });
  }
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
 * The customer deletes their account: chats, projects, shared review links, keys, sign-in methods and sessions, and
 * their name and email everywhere. Refused while a subscription is still running (cancel it first) or something is being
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
    const other = [...(await shotsOf(ctx, u)), ...(await voiceWorkOf(ctx, u))];
    if (other.some((x) => OPEN_WORK.includes(x.status)) || (await busy(ctx, jobs))) return { ok: false, code: "in_progress" };
    const projects = await ctx.db.query("projects").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).take(2000);
    const keys = [...(await scrub(ctx, jobs)), ...(await personal(ctx, u))];
    await payments(ctx, u, subs);
    const at = nowIso();
    for (const p of projects) {
      const videos = await ctx.db.query("video_jobs").withIndex("by_project_version", (q) => q.eq("project_ref", p.ref)).take(1000);
      for (const v of videos) {
        if (v.result_key) keys.push(v.result_key);
        if (Array.isArray(v.reference_files)) keys.push(...v.reference_files.map(keyOf).filter((k): k is string => k !== null));
        await ctx.db.patch("video_jobs", v._id, { prompt: "", options: REMOVED, reference_files: [], result_key: null, failure: null });
      }
      if (Array.isArray(p.files)) keys.push(...p.files.map(keyOf).filter((k): k is string => k !== null));
      await ctx.db.patch("projects", p._id, { title: "Deleted", prompt: "", brief: null, files: [], delivery_url: null, deleted_at: p.deleted_at ?? at, updated_at: at });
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
      for (const id of [acct._id, acct.providerAccountId]) {
        for (const l of await ctx.db.query("authRateLimits").withIndex("identifier", (q) => q.eq("identifier", id)).take(10)) await ctx.db.delete("authRateLimits", l._id);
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
