import { getAuthSessionId, getAuthUserId, invalidateSessions, modifyAccountCredentials } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { paysNothing } from "./lib/entitlement";
import { fail, nowIso, rowJson } from "./lib/util";

/**
 * What the signed-in customer reads and changes directly (Supabase RLS policies and the authenticated RPCs
 * update_profile, revoke_api_key and admin_set_project_status). Every function derives the caller from the session
 * (never from an argument) and checks ownership or the admin flag explicitly, as the RLS policies did.
 */

type Ctx = QueryCtx | MutationCtx;

/**
 * The signed-in customer. A sign-in key is good for an hour by itself, so the session it was made for has to be there still: signing out (also "of
 * all devices") ends a copied key at once. Nobody once the account is deleted: a page that is still open holds a valid sign-in for a while.
 */
async function me(ctx: Ctx): Promise<Doc<"users"> | null> {
  const session = await getAuthSessionId(ctx);
  if (!session || !(await ctx.db.get(session))) return null;
  const id = await getAuthUserId(ctx);
  const u = id ? await ctx.db.get(id) : null;
  return u && !u.deleted_at ? u : null;
}
async function requireMe(ctx: Ctx) {
  const u = await me(ctx);
  if (!u) fail("Log in first.", "42501");
  return u;
}
async function requireAdmin(ctx: Ctx) {
  const u = await requireMe(ctx);
  if (!u.is_admin) fail("forbidden", "42501");
  return u;
}

const projectFields = (p: Doc<"projects">) => ({
  ref: p.ref, mode: p.mode, title: p.title, prompt: p.prompt, look_id: p.look_id, aspect: p.aspect, duration_seconds: p.duration_seconds, credits: p.credits,
  credits_tenths: p.credits_tenths, priority: p.priority, status: p.status, delivery_url: p.delivery_url, files: p.files, brief: p.brief, created_at: p.created_at,
});

/** profiles: owner reads their row (lib/account.ts getAccount). */
export const profile = query({
  args: {},
  handler: async (ctx) => {
    const u = await me(ctx);
    if (!u) return null;
    const w = await ctx.db.query("claude_wallets").withIndex("by_user", (q) => q.eq("user_id", u._id)).unique();
    return {
      id: u.legacy_id ?? u._id, convex_id: u._id, email: u.email ?? null, full_name: u.full_name ?? null, unlimited: await paysNothing(ctx, u), priority: u.priority ?? false, is_admin: u.is_admin ?? false,
      created_at: u.created_at ?? new Date(u._creationTime).toISOString(), balance_tenths: w?.balance_tenths ?? 0,
    };
  },
});

/** update_profile(p_full_name). */
export const updateProfile = mutation({
  args: { full_name: v.union(v.string(), v.null()) },
  handler: async (ctx, a) => {
    const u = await requireMe(ctx);
    const name = a.full_name === null ? null : a.full_name.trim().slice(0, 120) || null;
    await ctx.db.patch("users", u._id, { full_name: name });
    return null;
  },
});

/** projects: owner (or admin) reads; customers see live projects newest first. */
export const myProjects = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, a) => {
    const u = await me(ctx);
    if (!u) return [];
    const out = [];
    for await (const p of ctx.db.query("projects").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc")) {
      if (out.length >= Math.min(Math.max(a.limit ?? 100, 1), 500)) break;
      if (p.deleted_at === null) out.push(projectFields(p));
    }
    return out;
  },
});

export const project = query({
  args: { ref: v.string() },
  handler: async (ctx, a) => {
    const u = await me(ctx);
    if (!u) return null;
    const p = await ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", a.ref)).unique();
    if (!p || p.deleted_at !== null || (p.user_id !== u._id && !u.is_admin)) return null;
    // user_id at the boundary is the owner's uuid, as in Supabase (the page compares it with the caller's).
    const owner = p.user_id === u._id ? u : await ctx.db.get(p.user_id);
    return { ...projectFields(p), user_id: owner?.legacy_id ?? p.user_id };
  },
});

/** video_jobs: "owner or admin can read". */
export const projectVideos = query({
  args: { ref: v.string() },
  handler: async (ctx, a) => {
    const u = await me(ctx);
    if (!u) return [];
    const rows = await ctx.db.query("video_jobs").withIndex("by_project_version", (q) => q.eq("project_ref", a.ref)).take(1000);
    return rows.filter((j) => j.user_id === u._id || u.is_admin).map((j) => {
      const { provider, provider_job_id, ...rest } = rowJson(j); // provider ids were server-only (private.video_job_links)
      void provider; void provider_job_id;
      return rest;
    });
  },
});

/** api_keys: owner reads their active keys. */
export const myApiKeys = query({
  args: {},
  handler: async (ctx) => {
    const u = await me(ctx);
    if (!u) return [];
    const rows = await ctx.db.query("api_keys").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(100);
    return rows.filter((k) => k.revoked_at === null).map((k) => ({ id: k._id, name: k.name, prefix: k.prefix, created_at: k.created_at, last_used_at: k.last_used_at }));
  },
});

/** revoke_api_key(p_id): owner only. */
export const revokeApiKey = mutation({
  args: { id: v.string() },
  handler: async (ctx, a) => {
    const u = await requireMe(ctx);
    const id = ctx.db.normalizeId("api_keys", a.id);
    const k = id ? await ctx.db.get(id) : await ctx.db.query("api_keys").withIndex("by_legacy_id", (q) => q.eq("legacy_id", a.id)).first();
    if (!k || k.user_id !== u._id || k.revoked_at !== null) return false;
    await ctx.db.patch("api_keys", k._id, { revoked_at: nowIso() });
    return true;
  },
});

/** orders: owner reads their purchases. */
export const myOrders = query({
  args: {},
  handler: async (ctx) => {
    const u = await me(ctx);
    if (!u) return [];
    const rows = await ctx.db.query("orders").withIndex("by_user_created", (q) => q.eq("user_id", u._id)).order("desc").take(200);
    return rows.map((o) => ({ session_id: o.session_id, product_id: o.product_id, amount_total: o.amount_total, currency: o.currency, created_at: o.created_at }));
  },
});

// ── admin (profiles.is_admin) ──────────────────────────────────────────────

/** The production queue: live projects, priority first, then oldest first (app/admin/page.tsx). */
export const adminProjects = query({
  args: { limit: v.optional(v.number()), statuses: v.optional(v.array(v.string())) },
  handler: async (ctx, a) => {
    await requireAdmin(ctx);
    const statuses = a.statuses && a.statuses.length ? new Set(a.statuses) : null;
    const rows: Doc<"projects">[] = [];
    for await (const p of ctx.db.query("projects").withIndex("by_created")) {
      if (rows.length >= Math.min(Math.max(a.limit ?? 200, 1), 1000)) break;
      if (p.deleted_at === null && (!statuses || statuses.has(p.status))) rows.push(p);
    }
    rows.sort((x, y) => Number(y.priority) - Number(x.priority));
    const emails = new Map<Id<"users">, string | null>();
    const out = [];
    for (const p of rows) {
      if (!emails.has(p.user_id)) emails.set(p.user_id, (await ctx.db.get(p.user_id))?.email ?? null);
      out.push({ ...projectFields(p), profiles: { email: emails.get(p.user_id) ?? null } });
    }
    return out;
  },
});

/** How many accounts exist (the admin page's "N accounts"; a profile row per account in Supabase). */
export const adminProfileCount = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    let n = 0;
    for await (const u of ctx.db.query("users")) if (u.created_at !== undefined) n++;
    return n;
  },
});

export const adminUserByEmail = query({
  args: { email: v.string() },
  handler: async (ctx, a) => {
    await requireAdmin(ctx);
    const u = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", a.email.trim().toLowerCase())).first();
    return u ? (u.legacy_id ?? u._id) : null;
  },
});

/** admin_set_project_status(p_ref, p_status, p_delivery_url): admins only (base schema; rebuilt from its call site). */
export const adminSetProjectStatus = mutation({
  args: { ref: v.string(), status: v.string(), delivery_url: v.union(v.string(), v.null()) },
  handler: async (ctx, a) => {
    await requireAdmin(ctx);
    if (!["queued", "in_production", "delivered", "cancelled"].includes(a.status)) fail("invalid status", "22023");
    const p = await ctx.db.query("projects").withIndex("by_ref", (q) => q.eq("ref", a.ref)).unique();
    if (!p) fail("project not found", "P0002");
    const delivery = a.delivery_url ? a.delivery_url : p.delivery_url; // coalesce(nullif(p_delivery_url, ''), delivery_url)
    await ctx.db.patch("projects", p._id, { status: a.status, delivery_url: delivery, updated_at: nowIso() });
    const owner = await ctx.db.get(p.user_id);
    return { user_id: owner?.legacy_id ?? p.user_id, files: p.files, delivery_url: delivery };
  },
});

// ── password and sessions (Supabase: auth.updateUser({ password }), auth.signOut({ scope: "global" })) ──────

export const sessionEmail = internalQuery({
  args: {},
  handler: async (ctx) => (await me(ctx))?.email ?? null,
});

/** Change the signed-in customer's password (Settings → Security). Other sessions stay signed in, as before. */
export const changePassword = action({
  args: { password: v.string() },
  handler: async (ctx, a) => {
    if (a.password.length < 8 || a.password.length > 200) throw new ConvexError("WeakPassword");
    const email = await ctx.runQuery(internal.account.sessionEmail, {});
    if (!email) throw new ConvexError("NotSignedIn");
    await modifyAccountCredentials(ctx, { provider: "password", account: { id: email.toLowerCase(), secret: a.password } });
    return null;
  },
});

/** End every session of the signed-in customer, this one included ("Sign out of all devices"). */
export const signOutEverywhere = action({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    await invalidateSessions(ctx, { userId });
    return null;
  },
});
