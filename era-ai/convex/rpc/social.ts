import { v } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { S, fail, nowIso, oS, userByRef } from "../lib/util";

/**
 * Connected social accounts and posts, reached only through the token-gated gateway (the Next.js server checks the
 * session and passes the customer's uuid as p_user_id). Tokens arrive already sealed (src/lib/social/crypto.ts), so
 * nothing here can read them; the public list never returns them at all.
 */

type Ctx = QueryCtx | MutationCtx;
const PLATFORM = v.union(v.literal("youtube"), v.literal("tiktok"), v.literal("twitch"), v.literal("instagram"));
const POST_STATUS = v.union(v.literal("scheduled"), v.literal("processing"), v.literal("sent"), v.literal("published"), v.literal("failed"));
const clean = (s: string, max: number) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, max);

async function me(ctx: Ctx, ref: string) {
  const u = await userByRef(ctx, ref);
  if (!u || u.deleted_at) fail("unknown user", "P0002");
  return u!;
}

const publicAccount = (a: Doc<"social_accounts">) => ({
  platform: a.platform, account_id: a.account_id, account_name: a.account_name, avatar_url: a.avatar_url, scopes: a.scopes, connected_at: a.connected_at,
});
const publicPost = (p: Doc<"social_posts">) => ({
  id: p._id, platform: p.platform, render_id: p.render_id, title: p.title, privacy: p.privacy, status: p.status, publish_at: p.publish_at,
  remote_id: p.remote_id, url: p.url, error: p.error, created_at: p.created_at, updated_at: p.updated_at,
});

/** The customer's connected accounts (no tokens) and their recent posts. */
export const server_social_list = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const accounts = await ctx.db.query("social_accounts").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(10);
    const posts = await ctx.db.query("social_posts").withIndex("by_user", (q) => q.eq("user_id", u._id)).order("desc").take(30);
    return { accounts: accounts.map(publicAccount), posts: posts.map(publicPost) };
  },
});

/** The sealed tokens for one platform, for the server to open. */
export const server_social_tokens = internalQuery({
  args: { p_user_id: S, p_platform: PLATFORM },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const row = await ctx.db.query("social_accounts").withIndex("by_user_platform", (q) => q.eq("user_id", u._id).eq("platform", a.p_platform)).first();
    return row ? { ...publicAccount(row), access_sealed: row.access_sealed, refresh_sealed: row.refresh_sealed, expires_at: row.expires_at } : null;
  },
});

/** Connects (or reconnects) an account; a refresh keeps the old refresh token when the platform didn't send a new one. */
export const server_social_save = internalMutation({
  args: {
    p_user_id: S, p_platform: PLATFORM, p_account_id: S, p_account_name: S, p_avatar_url: oS, p_scopes: v.array(S),
    p_access_sealed: S, p_refresh_sealed: oS, p_expires_at: oS,
  },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    if (a.p_access_sealed.length > 8_000 || (a.p_refresh_sealed ?? "").length > 8_000) fail("token too large", "22023");
    const now = nowIso();
    const row = await ctx.db.query("social_accounts").withIndex("by_user_platform", (q) => q.eq("user_id", u._id).eq("platform", a.p_platform)).first();
    const fields = {
      account_id: clean(a.p_account_id, 200), account_name: clean(a.p_account_name, 120) || a.p_platform,
      avatar_url: a.p_avatar_url && /^https:\/\//.test(a.p_avatar_url) ? a.p_avatar_url.slice(0, 1000) : null,
      scopes: a.p_scopes.slice(0, 20).map((s) => clean(s, 120)),
      access_sealed: a.p_access_sealed, refresh_sealed: a.p_refresh_sealed ?? row?.refresh_sealed ?? null, expires_at: a.p_expires_at ?? null, updated_at: now,
    };
    if (row) await ctx.db.patch(row._id, fields);
    else await ctx.db.insert("social_accounts", { user_id: u._id, platform: a.p_platform, connected_at: now, ...fields });
    return { ok: true };
  },
});

/** Disconnects: deletes the row (the server revokes the token at the platform first). */
export const server_social_delete = internalMutation({
  args: { p_user_id: S, p_platform: PLATFORM },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const rows = await ctx.db.query("social_accounts").withIndex("by_user_platform", (q) => q.eq("user_id", u._id).eq("platform", a.p_platform)).take(5);
    for (const r of rows) await ctx.db.delete(r._id);
    return { deleted: rows.length };
  },
});

/** Records a post (sent now, scheduled, or handed to the platform for processing). */
export const server_social_post_create = internalMutation({
  args: {
    p_user_id: S, p_platform: PLATFORM, p_render_id: S, p_title: S, p_caption: S, p_privacy: S, p_status: POST_STATUS,
    p_publish_at: oS, p_remote_id: oS, p_url: oS, p_error: oS,
  },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const recent = await ctx.db.query("social_posts").withIndex("by_user", (q) => q.eq("user_id", u._id)).order("desc").take(50);
    const hour = Date.now() - 3_600_000;
    if (recent.filter((p) => Date.parse(p.created_at) > hour).length >= 30) fail("Too many posts in the last hour. Try again later.", "54000");
    const now = nowIso();
    const id = await ctx.db.insert("social_posts", {
      user_id: u._id, platform: a.p_platform, render_id: clean(a.p_render_id, 64), title: clean(a.p_title, 200), caption: clean(a.p_caption, 4000),
      privacy: clean(a.p_privacy, 40), status: a.p_status, publish_at: a.p_publish_at ?? null, remote_id: a.p_remote_id ?? null, url: a.p_url ?? null,
      error: a.p_error ? clean(a.p_error, 500) : null, attempts: 0, created_at: now, updated_at: now,
    });
    return { id };
  },
});

/** Updates a post's progress (the due job, or the post route after the platform answered). */
export const server_social_post_update = internalMutation({
  args: { p_post_id: S, p_status: POST_STATUS, p_remote_id: oS, p_url: oS, p_error: oS },
  handler: async (ctx, a) => {
    const id = ctx.db.normalizeId("social_posts", a.p_post_id);
    const row = id ? await ctx.db.get(id) : null;
    if (!row) fail("post not found", "P0002");
    await ctx.db.patch(row!._id, {
      status: a.p_status, remote_id: a.p_remote_id ?? row!.remote_id, url: a.p_url ?? row!.url,
      error: a.p_error ? clean(a.p_error, 500) : a.p_status === "failed" ? row!.error : null, attempts: row!.attempts + 1, updated_at: nowIso(),
    });
    return { ok: true };
  },
});

/**
 * Posts that need work now: scheduled ones whose time has come, and ones the platform is still processing. Claims
 * them by bumping updated_at, so two overlapping runs don't both publish (a claimed post is skipped for 2 minutes).
 */
export const server_social_due = internalMutation({
  args: { p_limit: v.optional(v.number()) },
  handler: async (ctx, a) => {
    const now = Date.now();
    const out: { id: string; user_ref: string; platform: string; render_id: string; title: string; caption: string; privacy: string; status: string; remote_id: string | null }[] = [];
    for (const status of ["scheduled", "processing"] as const) {
      const rows = await ctx.db.query("social_posts").withIndex("by_status", (q) => q.eq("status", status)).take(100);
      for (const p of rows) {
        if (out.length >= (a.p_limit ?? 10)) break;
        if (status === "scheduled" && p.publish_at && Date.parse(p.publish_at) > now) continue;
        if (now - Date.parse(p.updated_at) < 120_000 && p.attempts > 0) continue;
        if (p.attempts >= 30) {
          await ctx.db.patch(p._id, { status: "failed", error: "The platform didn't finish in time.", updated_at: nowIso() });
          continue;
        }
        const u = await ctx.db.get(p.user_id);
        if (!u || u.deleted_at) continue;
        await ctx.db.patch(p._id, { updated_at: nowIso(), attempts: p.attempts + 1 });
        out.push({ id: p._id, user_ref: u.legacy_id ?? u._id, platform: p.platform, render_id: p.render_id, title: p.title, caption: p.caption, privacy: p.privacy, status: p.status, remote_id: p.remote_id });
      }
    }
    return out;
  },
});
