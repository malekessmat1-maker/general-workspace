import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { B, N, S, fail, nowIso, oA, oB, oN, oS, ownerKey, userByRef } from "../lib/util";
import { logActivity, membership } from "./teams";

/**
 * Review links (src/lib/review/*): a no-login link to one video and its later versions, with frame-accurate comments,
 * pins and drawings, @mentions, resolve, and an approve / request-changes decision.
 *
 * Only the token-gated gateway reaches these. Two kinds of caller:
 *  - The owner (or an editor of the link's team), identified by p_user_id after the Next.js server checked the session.
 *  - A reviewer holding the link, identified only by SHA-256(link token) (p_token_hash). The Next.js server checks the
 *    password and expiry before it calls; these functions check revoked and expiry again, and never return the video
 *    keys or password material to anything but the server.
 */

type Ctx = QueryCtx | MutationCtx;
const HASH = /^[0-9a-f]{64}$/;
const NONCE = /^[A-Za-z0-9_-]{16,64}$/;
const KEY = /^reviews\/[A-Za-z0-9_-]{1,80}\/[A-Za-z0-9_-]{1,80}\/v\d{1,3}-[A-Za-z0-9_-]{4,40}\.mp4$/;
const MAX_VERSIONS = 50;
const MAX_COMMENTS = 2000;
const NOTIFY_EVERY_MS = 10 * 60_000;
const PW_WINDOW_MS = 15 * 60_000;
const PW_MAX_FAILS = 10;

const clean = (s: string, max: number) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
const nameOf = (u: Doc<"users"> | null) => (u ? (u.full_name || u.name || u.email || "Someone") : "Someone");

const versionArg = v.object({ label: S, video_key: S, render_ref: S, duration: oN, aspect: oS, fps: N, bytes: oN });

function checkVersion(x: { label: string; video_key: string; render_ref: string; duration?: number | null; aspect?: string | null; fps: number; bytes?: number | null }) {
  if (!KEY.test(x.video_key)) fail("invalid video", "22023");
  if (!Number.isFinite(x.fps) || x.fps < 1 || x.fps > 120) fail("invalid fps", "22023");
  return {
    label: clean(x.label, 60) || "Version", video_key: x.video_key, render_ref: clean(x.render_ref, 80), duration: x.duration ?? null,
    aspect: x.aspect && /^\d{1,2}:\d{1,2}$/.test(x.aspect) ? x.aspect : null, fps: x.fps, bytes: x.bytes ?? null, added_at: nowIso(),
  };
}

async function me(ctx: Ctx, ref: string) {
  const u = await userByRef(ctx, ref);
  if (!u || u.deleted_at) fail("unknown user", "P0002");
  return u!;
}

/** Owner of the link, or an owner/editor of its team (manage); any team member (view as a member). */
async function canManage(ctx: Ctx, l: Doc<"review_links">, userId: Id<"users">, roles: ("owner" | "editor" | "reviewer")[] = ["owner", "editor"]) {
  if (l.owner_id === userId) return true;
  if (!l.workspace_id) return false;
  const m = await membership(ctx, l.workspace_id, userId);
  return Boolean(m && roles.includes(m.role));
}

async function linkFor(ctx: Ctx, ref: string, userId: Id<"users">, roles?: ("owner" | "editor" | "reviewer")[]) {
  const id = ctx.db.normalizeId("review_links", ref);
  const l = id ? await ctx.db.get(id) : null;
  if (!l || !(await canManage(ctx, l, userId, roles))) fail("not found", "P0002");
  return l!;
}

async function byToken(ctx: Ctx, tokenHash: string) {
  if (!HASH.test(tokenHash)) return null;
  const l = await ctx.db.query("review_links").withIndex("by_token_hash", (q) => q.eq("token_hash", tokenHash)).first();
  if (!l || l.revoked) return null;
  if (l.expires_at && l.expires_at <= nowIso()) return null;
  return l;
}

async function requireToken(ctx: Ctx, tokenHash: string) {
  const l = await byToken(ctx, tokenHash);
  if (!l) fail("This review link isn't available.", "P0002");
  return l!;
}

const linkSummary = (l: Doc<"review_links">) => ({
  id: l._id, title: l.title, decision: l.decision, decision_by: l.decision_by, decision_note: l.decision_note, decided_at: l.decided_at,
  versions: l.versions.map((x, i) => ({ index: i, label: x.label, duration: x.duration, aspect: x.aspect, fps: x.fps, added_at: x.added_at })),
  has_password: Boolean(l.password_hash), expires_at: l.expires_at, revoked: l.revoked, allow_download: l.allow_download,
  workspace_id: l.workspace_id, created_at: l.created_at, updated_at: l.updated_at,
});

const commentJson = (c: Doc<"review_comments">) => ({
  id: c._id, version: c.version, frame: c.frame, fps: c.fps, x: c.x, y: c.y, drawing: c.drawing, body: c.body, author_name: c.author_name,
  by_team: Boolean(c.author_user_id), mentions: c.mentions, parent_id: c.parent_id, resolved: c.resolved, resolved_by: c.resolved_by, created_at: c.created_at,
});

/** Validated strokes: up to 20 strokes of up to 400 points, coordinates as fractions of the frame. */
function cleanDrawing(d: unknown): { color: string; points: [number, number][] }[] | null {
  if (d === null || d === undefined) return null;
  if (!Array.isArray(d) || d.length > 20) fail("invalid drawing", "22023");
  const out = [];
  for (const s of d as unknown[]) {
    const stroke = s as { color?: unknown; points?: unknown };
    const color = typeof stroke.color === "string" && /^#[0-9a-fA-F]{6}$/.test(stroke.color) ? stroke.color : "#ff4d2e";
    if (!Array.isArray(stroke.points) || stroke.points.length < 1 || stroke.points.length > 400) fail("invalid drawing", "22023");
    const pts: [number, number][] = [];
    for (const p of stroke.points as unknown[]) {
      if (!Array.isArray(p) || p.length !== 2) fail("invalid drawing", "22023");
      const [x, y] = p as [unknown, unknown];
      if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) fail("invalid drawing", "22023");
      pts.push([Math.round(Math.min(1, Math.max(0, x as number)) * 10000) / 10000, Math.round(Math.min(1, Math.max(0, y as number)) * 10000) / 10000]);
    }
    out.push({ color, points: pts });
  }
  return out.length ? out : null;
}

/** People who can be @mentioned on a link: its team's members (with email, for notifying) and earlier commenters. */
async function mentionables(ctx: Ctx, l: Doc<"review_links">) {
  const people: { name: string; email: string | null }[] = [];
  const owner = await ctx.db.get(l.owner_id);
  if (owner) people.push({ name: nameOf(owner), email: owner.email ?? null });
  if (l.workspace_id) {
    for (const m of await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", l.workspace_id!)).take(60)) {
      if (m.status !== "active" || !m.user_id || m.user_id === l.owner_id) continue;
      const u = await ctx.db.get(m.user_id);
      if (u) people.push({ name: nameOf(u), email: m.email });
    }
  }
  return people;
}

// ── owner / team side ────────────────────────────────────────────────────────

export const server_review_create = internalMutation({
  args: {
    p_user_id: S, p_title: S, p_token_nonce: S, p_token_hash: S, p_workspace_id: oS, p_password_salt: oS, p_password_hash: oS, p_expires_at: oS,
    p_allow_download: B, p_version: versionArg,
  },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    if (!NONCE.test(a.p_token_nonce) || !HASH.test(a.p_token_hash)) fail("invalid token", "22023");
    let workspace: Id<"workspaces"> | null = null;
    if (a.p_workspace_id) {
      const wid = ctx.db.normalizeId("workspaces", a.p_workspace_id);
      const m = wid ? await membership(ctx, wid, u._id) : null;
      if (!m || m.role === "reviewer") fail("forbidden", "42501");
      workspace = wid;
    }
    if ((a.p_password_hash == null) !== (a.p_password_salt == null)) fail("invalid password", "22023");
    if (a.p_expires_at && Number.isNaN(Date.parse(a.p_expires_at))) fail("invalid expiry", "22007");
    const now = nowIso();
    const id = await ctx.db.insert("review_links", {
      owner_id: u._id, workspace_id: workspace, title: clean(a.p_title, 120) || "Untitled video", token_nonce: a.p_token_nonce, token_hash: a.p_token_hash,
      password_salt: a.p_password_salt ?? null, password_hash: a.p_password_hash ?? null, expires_at: a.p_expires_at ? new Date(Date.parse(a.p_expires_at)).toISOString() : null,
      revoked: false, allow_download: a.p_allow_download, decision: "open", decision_by: null, decision_note: null, decided_at: null,
      versions: [checkVersion(a.p_version)], pw_fail_count: 0, pw_fail_since: null, last_notified_at: null, created_at: now, updated_at: now,
    });
    if (workspace) await logActivity(ctx, workspace, u, "shared a video for review", a.p_title);
    return { id };
  },
});

export const server_review_add_version = internalMutation({
  args: { p_user_id: S, p_link_id: S, p_version: versionArg },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const l = await linkFor(ctx, a.p_link_id, u._id);
    if (l.versions.length >= MAX_VERSIONS) fail(`A review link holds up to ${MAX_VERSIONS} versions.`, "54000");
    const ver = checkVersion(a.p_version);
    await ctx.db.patch(l._id, { versions: [...l.versions, ver], decision: "open", decision_by: null, decision_note: null, decided_at: null, updated_at: nowIso() });
    if (l.workspace_id) await logActivity(ctx, l.workspace_id, u, "added a new version for review", l.title);
    return { index: l.versions.length };
  },
});

export const server_review_update = internalMutation({
  args: {
    p_user_id: S, p_link_id: S, p_title: oS, p_password_salt: oS, p_password_hash: oS, p_clear_password: oB, p_expires_at: oS, p_clear_expiry: oB,
    p_revoked: oB, p_allow_download: oB, p_token_nonce: oS, p_token_hash: oS,
  },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const l = await linkFor(ctx, a.p_link_id, u._id);
    const patch: Partial<Doc<"review_links">> = { updated_at: nowIso() };
    if (a.p_title != null) patch.title = clean(a.p_title, 120) || l.title;
    if (a.p_clear_password) Object.assign(patch, { password_salt: null, password_hash: null });
    else if (a.p_password_hash != null && a.p_password_salt != null) Object.assign(patch, { password_salt: a.p_password_salt, password_hash: a.p_password_hash, pw_fail_count: 0, pw_fail_since: null });
    if (a.p_clear_expiry) patch.expires_at = null;
    else if (a.p_expires_at != null) {
      if (Number.isNaN(Date.parse(a.p_expires_at))) fail("invalid expiry", "22007");
      patch.expires_at = new Date(Date.parse(a.p_expires_at)).toISOString();
    }
    if (a.p_revoked != null) patch.revoked = a.p_revoked;
    if (a.p_allow_download != null) patch.allow_download = a.p_allow_download;
    if (a.p_token_nonce != null || a.p_token_hash != null) {
      if (!NONCE.test(a.p_token_nonce ?? "") || !HASH.test(a.p_token_hash ?? "")) fail("invalid token", "22023");
      Object.assign(patch, { token_nonce: a.p_token_nonce, token_hash: a.p_token_hash });
    }
    await ctx.db.patch(l._id, patch);
    return true;
  },
});

/** Deletes a link and its comments. Returns its stored video keys for the server to delete. */
export const server_review_delete = internalMutation({
  args: { p_user_id: S, p_link_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const l = await linkFor(ctx, a.p_link_id, u._id);
    for (const c of await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(MAX_COMMENTS + 100)) await ctx.db.delete(c._id);
    await ctx.db.delete(l._id);
    if (l.workspace_id) await logActivity(ctx, l.workspace_id, u, "deleted a review link", l.title);
    return { video_keys: l.versions.map((x) => x.video_key) };
  },
});

/** The account's own review links and its current teams' links, newest first, with open-comment counts. */
export const server_review_list = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const own = await ctx.db.query("review_links").withIndex("by_owner_created", (q) => q.eq("owner_id", u._id)).order("desc").take(200);
    const seen = new Set(own.map((l) => l._id));
    const team: Doc<"review_links">[] = [];
    for (const m of (await ctx.db.query("workspace_members").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(50)).filter((x) => x.status === "active")) {
      for (const l of await ctx.db.query("review_links").withIndex("by_workspace_created", (q) => q.eq("workspace_id", m.workspace_id)).order("desc").take(200)) {
        if (!seen.has(l._id)) {
          seen.add(l._id);
          team.push(l);
        }
      }
    }
    const all = [...own, ...team].sort((x, y) => y.created_at.localeCompare(x.created_at)).slice(0, 300);
    const out = [];
    for (const l of all) {
      const comments = await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(MAX_COMMENTS);
      out.push({ ...linkSummary(l), token_nonce: l.token_nonce, mine: l.owner_id === u._id, comments: comments.length, open_comments: comments.filter((c) => !c.resolved && !c.parent_id).length });
    }
    return out;
  },
});

/** One link for its owner or team, with what the server needs to stream it and rebuild its share URL. */
export const server_review_manage_get = internalQuery({
  args: { p_user_id: S, p_link_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const l = await linkFor(ctx, a.p_link_id, u._id, ["owner", "editor", "reviewer"]);
    return { ...linkSummary(l), token_nonce: l.token_nonce, mine: l.owner_id === u._id, video_keys: l.versions.map((x) => x.video_key) };
  },
});

// ── reviewer side (by link token) ────────────────────────────────────────────

/**
 * What the server needs to open a link: its summary, password material and video keys. `locked`: too many wrong
 * passwords recently (the server refuses to check more until the window passes).
 */
export const server_review_open = internalQuery({
  args: { p_token_hash: S, p_user_id: oS },
  handler: async (ctx, a) => {
    const l = await byToken(ctx, a.p_token_hash);
    if (!l) return null;
    const locked = l.pw_fail_count >= PW_MAX_FAILS && l.pw_fail_since !== null && Date.parse(l.pw_fail_since) + PW_WINDOW_MS > Date.now();
    let member = false;
    let manage = false;
    let viewer: string | null = null;
    if (a.p_user_id) {
      const u = await userByRef(ctx, a.p_user_id);
      if (u) {
        member = await canManage(ctx, l, u._id, ["owner", "editor", "reviewer"]);
        manage = member && (await canManage(ctx, l, u._id));
        viewer = member ? nameOf(u) : null;
      }
    }
    return {
      ...linkSummary(l), password_salt: l.password_salt, password_hash: l.password_hash, locked, video_keys: l.versions.map((x) => x.video_key),
      member, viewer, can_manage: manage,
    };
  },
});

/** A wrong password: counted per link in a 15-minute window. */
export const server_review_password_failed = internalMutation({
  args: { p_token_hash: S },
  handler: async (ctx, a) => {
    const l = await byToken(ctx, a.p_token_hash);
    if (!l) return false;
    const fresh = !l.pw_fail_since || Date.parse(l.pw_fail_since) + PW_WINDOW_MS <= Date.now();
    await ctx.db.patch(l._id, fresh ? { pw_fail_count: 1, pw_fail_since: nowIso() } : { pw_fail_count: l.pw_fail_count + 1 });
    return true;
  },
});

export const server_review_comments = internalQuery({
  args: { p_token_hash: S },
  handler: async (ctx, a) => {
    const l = await requireToken(ctx, a.p_token_hash);
    const rows = await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(MAX_COMMENTS);
    return { comments: rows.map(commentJson), people: (await mentionables(ctx, l)).map((p) => p.name) };
  },
});

/**
 * A comment (or a reply). Returns who to email: the owner (at most every 10 minutes per link) and anyone @mentioned
 * who is on the team.
 */
export const server_review_comment_add = internalMutation({
  args: {
    p_token_hash: S, p_version: N, p_frame: N, p_fps: N, p_x: oN, p_y: oN, p_drawing: oA, p_body: S, p_author_name: S, p_author_key_hash: oS,
    p_user_id: oS, p_parent_id: oS,
  },
  handler: async (ctx, a) => {
    const l = await requireToken(ctx, a.p_token_hash);
    if (!Number.isInteger(a.p_version) || a.p_version < 0 || a.p_version >= l.versions.length) fail("invalid version", "22023");
    const ver = l.versions[a.p_version];
    if (!Number.isInteger(a.p_frame) || a.p_frame < 0 || a.p_frame > 24 * 3600 * 120) fail("invalid frame", "22023");
    if (a.p_fps !== ver.fps) fail("invalid fps", "22023");
    const body = clean(a.p_body, 4000);
    const drawing = cleanDrawing(a.p_drawing);
    if (!body && !drawing) fail("Write a comment or draw on the frame.", "22023");
    const inRange = (x: number | null | undefined) => x == null || (Number.isFinite(x) && x >= 0 && x <= 1);
    if (!inRange(a.p_x) || !inRange(a.p_y)) fail("invalid pin", "22023");
    if (a.p_author_key_hash != null && !HASH.test(a.p_author_key_hash)) fail("invalid key", "22023");
    const count = (await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(MAX_COMMENTS + 1)).length;
    if (count >= MAX_COMMENTS) fail("This review has reached its comment limit.", "54000");
    // a burst limit per link: 30 comments a minute
    const recent = await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id).gt("created_at", new Date(Date.now() - 60_000).toISOString())).take(31);
    if (recent.length >= 30) fail("Too many comments at once. Wait a moment.", "54000");

    let author: Doc<"users"> | null = null;
    if (a.p_user_id) {
      const u = await userByRef(ctx, a.p_user_id);
      if (u && (await canManage(ctx, l, u._id, ["owner", "editor", "reviewer"]))) author = u;
    }
    const name = author ? clean(nameOf(author), 80) : clean(a.p_author_name, 80);
    if (!name) fail("Add your name so the team knows who commented.", "22023");
    let parent: Id<"review_comments"> | null = null;
    if (a.p_parent_id) {
      const pid = ctx.db.normalizeId("review_comments", a.p_parent_id);
      const p = pid ? await ctx.db.get(pid) : null;
      if (!p || p.link_id !== l._id) fail("invalid reply", "22023");
      parent = p!.parent_id ?? p!._id;
    }
    const people = await mentionables(ctx, l);
    const mentioned = people.filter((p) => new RegExp(`(^|\\s)@${p.name.split(/\s+/)[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu").test(body));
    const id = await ctx.db.insert("review_comments", {
      link_id: l._id, version: a.p_version, frame: a.p_frame, fps: a.p_fps, x: a.p_x ?? null, y: a.p_y ?? null, drawing, body, author_name: name,
      author_user_id: author?._id ?? null, author_key_hash: author ? null : a.p_author_key_hash ?? null, mentions: mentioned.map((p) => p.name), parent_id: parent,
      resolved: false, resolved_by: null, created_at: nowIso(),
    });
    const notify: { to: string; reason: "comment" | "mention" }[] = [];
    const owner = await ctx.db.get(l.owner_id);
    const ownerIsAuthor = author?._id === l.owner_id;
    if (owner?.email && !ownerIsAuthor && (!l.last_notified_at || Date.parse(l.last_notified_at) + NOTIFY_EVERY_MS < Date.now())) {
      notify.push({ to: owner.email, reason: "comment" });
      await ctx.db.patch(l._id, { last_notified_at: nowIso() });
    }
    for (const p of mentioned) if (p.email && p.email !== owner?.email && p.email !== author?.email) notify.push({ to: p.email, reason: "mention" });
    return { id, comment: commentJson((await ctx.db.get(id))!), notify, title: l.title, author: name, owner_key: owner ? ownerKey(owner) : null };
  },
});

/** Resolve or reopen a comment: anyone holding the link (as in shared review tools). */
export const server_review_comment_resolve = internalMutation({
  args: { p_token_hash: S, p_comment_id: S, p_resolved: B, p_by: S },
  handler: async (ctx, a) => {
    const l = await requireToken(ctx, a.p_token_hash);
    const id = ctx.db.normalizeId("review_comments", a.p_comment_id);
    const c = id ? await ctx.db.get(id) : null;
    if (!c || c.link_id !== l._id) fail("not found", "P0002");
    await ctx.db.patch(c!._id, { resolved: a.p_resolved, resolved_by: a.p_resolved ? clean(a.p_by, 80) || "Someone" : null });
    return true;
  },
});

/** Deletes a comment: its author (by their browser key or account), or the link's owner and team editors. */
export const server_review_comment_delete = internalMutation({
  args: { p_token_hash: S, p_comment_id: S, p_author_key_hash: oS, p_user_id: oS },
  handler: async (ctx, a) => {
    const l = await requireToken(ctx, a.p_token_hash);
    const id = ctx.db.normalizeId("review_comments", a.p_comment_id);
    const c = id ? await ctx.db.get(id) : null;
    if (!c || c.link_id !== l._id) fail("not found", "P0002");
    let allowed = Boolean(a.p_author_key_hash && c!.author_key_hash && a.p_author_key_hash === c!.author_key_hash);
    if (!allowed && a.p_user_id) {
      const u = await userByRef(ctx, a.p_user_id);
      allowed = Boolean(u && (c!.author_user_id === u._id || (await canManage(ctx, l, u._id))));
    }
    if (!allowed) fail("Only the person who wrote it (or the video's owner) can delete this comment.", "42501");
    for (const r of (await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(MAX_COMMENTS)).filter((r) => r.parent_id === c!._id)) await ctx.db.delete(r._id);
    await ctx.db.delete(c!._id);
    return true;
  },
});

/** Approve or request changes on the latest version. Returns the owner's email to notify. */
export const server_review_decide = internalMutation({
  args: { p_token_hash: S, p_decision: S, p_by: S, p_note: oS, p_user_id: oS },
  handler: async (ctx, a) => {
    const l = await requireToken(ctx, a.p_token_hash);
    if (a.p_decision !== "approved" && a.p_decision !== "changes" && a.p_decision !== "open") fail("invalid decision", "22023");
    let by = clean(a.p_by, 80);
    if (a.p_user_id) {
      const u = await userByRef(ctx, a.p_user_id);
      if (u && (await canManage(ctx, l, u._id, ["owner", "editor", "reviewer"]))) by = clean(nameOf(u), 80);
    }
    if (!by) fail("Add your name.", "22023");
    const note = a.p_note ? clean(a.p_note, 1000) : null;
    const decision = a.p_decision as Doc<"review_links">["decision"];
    await ctx.db.patch(l._id, { decision, decision_by: decision === "open" ? null : by, decision_note: decision === "open" ? null : note, decided_at: decision === "open" ? null : nowIso(), updated_at: nowIso() });
    if (l.workspace_id && decision !== "open") {
      await logActivity(ctx, l.workspace_id, null, `${by} ${decision === "approved" ? "approved" : "requested changes on"}`, l.title);
    }
    const owner = await ctx.db.get(l.owner_id);
    return { decision, by, title: l.title, owner_email: decision === "open" ? null : owner?.email ?? null, version: l.versions.length };
  },
});

