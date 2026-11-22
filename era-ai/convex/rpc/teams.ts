import type { Doc, Id } from "../_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "../_generated/server";
import { A, B, S, fail, nowIso, oS, ownerKey, userByRef } from "../lib/util";

/**
 * Teams (workspaces) for brands and agencies, reached only through the token-gated gateway: the Next.js server
 * checks the session, then passes the customer's uuid as p_user_id. Every function re-checks membership and role
 * here, so a wrong argument from the server can't widen anyone's access.
 *
 *  - Roles: owner (one per team, the account that made it), editor (shares videos, edits the brand kit, invites
 *    reviewers), reviewer (sees and comments on the team's videos).
 *  - An account owns at most one team and can belong to others. Its "current team" is the one it owns, else the one
 *    it joined most recently; brand rules and the no-training setting come from that team.
 *  - Seats aren't limited here: the plan cards list team seats as coming, and nothing in the plans enforces them yet.
 *    MAX_MEMBERS only stops abuse.
 */

type Ctx = QueryCtx | MutationCtx;
type Role = "owner" | "editor" | "reviewer";

const MAX_MEMBERS = 50;
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[A-Za-z]{2,24}$/;
const HASH = /^[0-9a-f]{64}$/;
const JSON_LIMIT = 40_000;

const clean = (s: string, max: number) => s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const nameOf = (u: Doc<"users"> | null) => (u ? (u.full_name || u.name || u.email || "Someone") : "Someone");

async function me(ctx: Ctx, ref: string) {
  const u = await userByRef(ctx, ref);
  if (!u || u.deleted_at) fail("unknown user", "P0002");
  return u!;
}

export async function membership(ctx: Ctx, workspaceId: Id<"workspaces">, userId: Id<"users">) {
  const rows = await ctx.db.query("workspace_members").withIndex("by_user", (q) => q.eq("user_id", userId)).take(200);
  return rows.find((m) => m.workspace_id === workspaceId && m.status === "active") ?? null;
}

async function requireRole(ctx: Ctx, workspaceRef: string, userId: Id<"users">, roles: Role[]) {
  const id = ctx.db.normalizeId("workspaces", workspaceRef);
  const ws = id ? await ctx.db.get(id) : null;
  if (!ws) fail("team not found", "P0002");
  const m = await membership(ctx, ws!._id, userId);
  if (!m || !roles.includes(m.role)) fail("forbidden", "42501");
  return { ws: ws!, m: m! };
}

/** The team whose rules and settings apply to this account: the one it owns, else its most recent membership. */
export async function currentWorkspace(ctx: Ctx, userId: Id<"users">): Promise<{ ws: Doc<"workspaces">; role: Role } | null> {
  const owned = await ctx.db.query("workspaces").withIndex("by_owner", (q) => q.eq("owner_id", userId)).first();
  if (owned) return { ws: owned, role: "owner" };
  const rows = (await ctx.db.query("workspace_members").withIndex("by_user", (q) => q.eq("user_id", userId)).take(200))
    .filter((m) => m.status === "active")
    .sort((a, b) => (b.joined_at ?? "").localeCompare(a.joined_at ?? ""));
  for (const m of rows) {
    const ws = await ctx.db.get(m.workspace_id);
    if (ws) return { ws, role: m.role };
  }
  return null;
}

export async function logActivity(ctx: MutationCtx, workspaceId: Id<"workspaces">, actor: Doc<"users"> | null, action: string, target: string | null) {
  await ctx.db.insert("workspace_activity", {
    workspace_id: workspaceId, actor_id: actor?._id ?? null, actor: clean(nameOf(actor), 120), action: clean(action, 80), target: target ? clean(target, 200) : null, created_at: nowIso(),
  });
}

function jsonSize(x: unknown) {
  try {
    return JSON.stringify(x ?? null).length;
  } catch {
    return Infinity;
  }
}

async function teamView(ctx: Ctx, ws: Doc<"workspaces">, role: Role, viewer: Id<"users">) {
  const members = await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", ws._id)).take(MAX_MEMBERS + 10);
  const out = [];
  for (const m of members) {
    const u = m.user_id ? await ctx.db.get(m.user_id) : null;
    out.push({
      id: m._id, role: m.role, status: m.status, name: u ? nameOf(u) : null,
      // Reviewers see who is on the team, not their addresses.
      email: role === "reviewer" ? null : m.email,
      joined_at: m.joined_at, invite_expires: role === "reviewer" ? null : m.invite_expires, is_owner: m.role === "owner", is_me: m.user_id === viewer,
    });
  }
  return {
    id: ws._id, name: ws.name, role, no_training: ws.no_training, brand_kit: ws.brand_kit, brand_rules: ws.brand_rules,
    created_at: ws.created_at, members: out,
  };
}

/** The account's teams: the current one in full, the others by name, and invites waiting for its email. */
export const server_team_get = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const cur = await currentWorkspace(ctx, u._id);
    const memberships = (await ctx.db.query("workspace_members").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(200)).filter((m) => m.status === "active");
    const teams = [];
    for (const m of memberships) {
      const ws = await ctx.db.get(m.workspace_id);
      if (ws) teams.push({ id: ws._id, name: ws.name, role: m.role });
    }
    const email = (u.email ?? "").toLowerCase();
    const invites = [];
    if (email) {
      const pending = await ctx.db.query("workspace_members").withIndex("by_email", (q) => q.eq("email", email)).take(100);
      for (const m of pending.filter((p) => p.status === "invited")) {
        const ws = await ctx.db.get(m.workspace_id);
        if (ws && (!m.invite_expires || m.invite_expires > nowIso())) invites.push({ id: m._id, team: ws.name, role: m.role });
      }
    }
    return { current: cur ? await teamView(ctx, cur.ws, cur.role, u._id) : null, teams, invites, owns_team: Boolean(cur && cur.role === "owner") };
  },
});

export const server_team_create = internalMutation({
  args: { p_user_id: S, p_name: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    if (await ctx.db.query("workspaces").withIndex("by_owner", (q) => q.eq("owner_id", u._id)).first()) fail("You already have a team.", "23505");
    const name = clean(a.p_name, 80);
    if (name.length < 2) fail("Give the team a name.", "22023");
    const now = nowIso();
    const id = await ctx.db.insert("workspaces", { name, owner_id: u._id, no_training: false, brand_kit: u.brand_kit ?? null, brand_rules: null, created_at: now, updated_at: now });
    await ctx.db.insert("workspace_members", {
      workspace_id: id, user_id: u._id, email: (u.email ?? "").toLowerCase(), role: "owner", status: "active", invite_hash: null, invite_expires: null, invited_by: u._id, created_at: now, joined_at: now,
    });
    await logActivity(ctx, id, u, "created the team", name);
    return { id };
  },
});

export const server_team_rename = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_name: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner"]);
    const name = clean(a.p_name, 80);
    if (name.length < 2) fail("Give the team a name.", "22023");
    await ctx.db.patch(ws._id, { name, updated_at: nowIso() });
    await logActivity(ctx, ws._id, u, "renamed the team", name);
    return true;
  },
});

/** Invites an email address. Owners invite editors and reviewers; editors invite reviewers. Re-inviting refreshes the link. */
export const server_team_invite = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_email: S, p_role: S, p_invite_hash: S, p_expires_at: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws, m } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner", "editor"]);
    const email = a.p_email.trim().toLowerCase();
    if (!EMAIL.test(email)) fail("That email address doesn't look right.", "22023");
    if (a.p_role !== "editor" && a.p_role !== "reviewer") fail("invalid role", "22023");
    if (m.role === "editor" && a.p_role !== "reviewer") fail("Only the team owner can add editors.", "42501");
    if (!HASH.test(a.p_invite_hash)) fail("invalid invite", "22023");
    if (Number.isNaN(Date.parse(a.p_expires_at))) fail("invalid expiry", "22007");
    const existing = await ctx.db.query("workspace_members").withIndex("by_workspace_email", (q) => q.eq("workspace_id", ws._id).eq("email", email)).first();
    if (existing?.status === "active") fail("They're already on the team.", "23505");
    const count = (await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", ws._id)).take(MAX_MEMBERS + 1)).length;
    if (!existing && count >= MAX_MEMBERS) fail(`A team can have up to ${MAX_MEMBERS} people.`, "54000");
    const now = nowIso();
    const row = { email, role: a.p_role as Role, status: "invited" as const, invite_hash: a.p_invite_hash, invite_expires: new Date(Date.parse(a.p_expires_at)).toISOString(), invited_by: u._id };
    const id = existing ? (await ctx.db.patch(existing._id, row), existing._id) : await ctx.db.insert("workspace_members", { ...row, workspace_id: ws._id, user_id: null, created_at: now, joined_at: null });
    await logActivity(ctx, ws._id, u, `invited a${a.p_role === "editor" ? "n editor" : " reviewer"}`, email);
    return { id, team: ws.name, inviter: nameOf(u) };
  },
});

/** Accepts an invite. The signed-in account's email must be the invited address. */
export const server_team_accept = internalMutation({
  args: { p_user_id: S, p_invite_hash: oS, p_member_id: oS },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    let inv: Doc<"workspace_members"> | null = null;
    if (a.p_member_id) {
      // From the team page: an invite to this account's own address, accepted without the email link.
      const id = ctx.db.normalizeId("workspace_members", a.p_member_id);
      inv = id ? await ctx.db.get(id) : null;
    } else {
      if (!a.p_invite_hash || !HASH.test(a.p_invite_hash)) fail("This invite link isn't valid.", "P0002");
      inv = await ctx.db.query("workspace_members").withIndex("by_invite_hash", (q) => q.eq("invite_hash", a.p_invite_hash!)).first();
    }
    if (!inv || inv.status !== "invited") fail("This invite link isn't valid any more.", "P0002");
    if (inv!.invite_expires && inv!.invite_expires < nowIso()) fail("This invite has expired. Ask for a new one.", "P0002");
    if ((u.email ?? "").toLowerCase() !== inv!.email) fail(`This invite is for ${inv!.email}. Log in with that address to accept it.`, "42501");
    const ws = await ctx.db.get(inv!.workspace_id);
    if (!ws) fail("This team no longer exists.", "P0002");
    if (await membership(ctx, ws!._id, u._id)) {
      await ctx.db.delete(inv!._id);
      return { id: ws!._id, name: ws!.name, no_training: ws!.no_training };
    }
    const now = nowIso();
    await ctx.db.patch(inv!._id, { user_id: u._id, status: "active", invite_hash: null, invite_expires: null, joined_at: now });
    await logActivity(ctx, ws!._id, u, "joined the team", inv!.role);
    return { id: ws!._id, name: ws!.name, no_training: ws!.no_training };
  },
});

export const server_team_set_role = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_member_id: S, p_role: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner"]);
    if (a.p_role !== "editor" && a.p_role !== "reviewer") fail("invalid role", "22023");
    const id = ctx.db.normalizeId("workspace_members", a.p_member_id);
    const m = id ? await ctx.db.get(id) : null;
    if (!m || m.workspace_id !== ws._id) fail("not found", "P0002");
    if (m!.role === "owner") fail("The owner's role can't be changed.", "42501");
    await ctx.db.patch(m!._id, { role: a.p_role as Role });
    await logActivity(ctx, ws._id, u, `made someone ${a.p_role === "editor" ? "an editor" : "a reviewer"}`, m!.email);
    return true;
  },
});

/** Removes a member or cancels an invite (owner), or leaves the team (anyone but the owner, for themselves). */
export const server_team_remove = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_member_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const wid = ctx.db.normalizeId("workspaces", a.p_workspace_id);
    const ws = wid ? await ctx.db.get(wid) : null;
    if (!ws) fail("team not found", "P0002");
    const id = ctx.db.normalizeId("workspace_members", a.p_member_id);
    const m = id ? await ctx.db.get(id) : null;
    if (!m || m.workspace_id !== ws!._id) fail("not found", "P0002");
    if (m!.role === "owner") fail("The owner can't be removed. Delete the team instead.", "42501");
    const self = m!.user_id === u._id;
    if (!self) await requireRole(ctx, a.p_workspace_id, u._id, ["owner"]);
    await ctx.db.delete(m!._id);
    await logActivity(ctx, ws!._id, u, self ? "left the team" : m!.status === "invited" ? "cancelled an invite" : "removed someone", m!.email);
    return true;
  },
});

/** The team's data choices. Returns every active member's uuid so the server can switch their training choice off. */
export const server_team_settings = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_no_training: B },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner"]);
    await ctx.db.patch(ws._id, { no_training: a.p_no_training, updated_at: nowIso() });
    await logActivity(ctx, ws._id, u, a.p_no_training ? "turned on: footage is never used for training" : "turned off the no-training setting", null);
    const members = (await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", ws._id)).take(MAX_MEMBERS + 10))
      .filter((m) => m.status === "active" && m.user_id);
    const ids = [];
    for (const m of members) {
      const mu = await ctx.db.get(m.user_id!);
      if (mu) ids.push(ownerKey(mu));
    }
    return { no_training: a.p_no_training, member_ids: ids };
  },
});

/** The team's brand kit and rules (shapes checked by the Next.js server: src/lib/teams/brand-rules.ts). */
export const server_team_brand = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_brand_kit: A, p_brand_rules: A },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner", "editor"]);
    if (jsonSize(a.p_brand_kit) > JSON_LIMIT || jsonSize(a.p_brand_rules) > JSON_LIMIT) fail("too large", "54000");
    await ctx.db.patch(ws._id, { brand_kit: a.p_brand_kit ?? null, brand_rules: a.p_brand_rules ?? null, updated_at: nowIso() });
    await logActivity(ctx, ws._id, u, "updated the brand kit and rules", null);
    return true;
  },
});

export const server_team_activity = internalQuery({
  args: { p_user_id: S, p_workspace_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner", "editor", "reviewer"]);
    const rows = await ctx.db.query("workspace_activity").withIndex("by_workspace_created", (q) => q.eq("workspace_id", ws._id)).order("desc").take(100);
    return rows.map((r) => ({ id: r._id, actor: r.actor, action: r.action, target: r.target, created_at: r.created_at }));
  },
});

/** The brand kit and rules that apply to this account's renders (its current team's), or null. */
export const server_team_rules_for = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return null;
    const cur = await currentWorkspace(ctx, u._id);
    if (!cur || !cur.ws.brand_rules) return null;
    return { team: cur.ws.name, rules: cur.ws.brand_rules, brand_kit: cur.ws.brand_kit };
  },
});

/** Whether any team this account is on promises its footage is never used for training. */
export const server_team_training_locked = internalQuery({
  args: { p_user_id: S },
  handler: async (ctx, a) => {
    const u = await userByRef(ctx, a.p_user_id);
    if (!u) return false;
    const rows = (await ctx.db.query("workspace_members").withIndex("by_user", (q) => q.eq("user_id", u._id)).take(200)).filter((m) => m.status === "active");
    for (const m of rows) if ((await ctx.db.get(m.workspace_id))?.no_training) return true;
    return false;
  },
});

/** Everything the team stored, for the owner (data export). Video files are listed by name, not included. */
export const server_team_export = internalQuery({
  args: { p_user_id: S, p_workspace_id: S },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner"]);
    const members = await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", ws._id)).take(MAX_MEMBERS + 10);
    const activity = await ctx.db.query("workspace_activity").withIndex("by_workspace_created", (q) => q.eq("workspace_id", ws._id)).take(5000);
    const links = await ctx.db.query("review_links").withIndex("by_workspace_created", (q) => q.eq("workspace_id", ws._id)).take(1000);
    const reviews = [];
    for (const l of links) {
      const comments = await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(5000);
      reviews.push({
        title: l.title, created_at: l.created_at, decision: l.decision, decision_by: l.decision_by, decision_note: l.decision_note, decided_at: l.decided_at,
        versions: l.versions.map((x) => ({ label: x.label, duration: x.duration, added_at: x.added_at })),
        comments: comments.map((c) => ({ version: c.version, frame: c.frame, fps: c.fps, body: c.body, author: c.author_name, resolved: c.resolved, created_at: c.created_at })),
      });
    }
    return {
      team: { name: ws.name, created_at: ws.created_at, no_training: ws.no_training, brand_kit: ws.brand_kit, brand_rules: ws.brand_rules },
      members: members.map((m) => ({ email: m.email, role: m.role, status: m.status, joined_at: m.joined_at })),
      activity: activity.map((x) => ({ actor: x.actor, action: x.action, target: x.target, at: x.created_at })),
      reviews,
      exported_at: nowIso(),
    };
  },
});

/** Deletes the team and everything it stored. Returns the stored video keys for the server to delete. */
export const server_team_delete = internalMutation({
  args: { p_user_id: S, p_workspace_id: S, p_confirm: oS },
  handler: async (ctx, a) => {
    const u = await me(ctx, a.p_user_id);
    const { ws } = await requireRole(ctx, a.p_workspace_id, u._id, ["owner"]);
    if ((a.p_confirm ?? "").trim() !== ws.name) fail("Type the team's name to confirm.", "22023");
    const keys: string[] = [];
    for (const l of await ctx.db.query("review_links").withIndex("by_workspace_created", (q) => q.eq("workspace_id", ws._id)).take(1000)) {
      for (const c of await ctx.db.query("review_comments").withIndex("by_link_created", (q) => q.eq("link_id", l._id)).take(5000)) await ctx.db.delete(c._id);
      keys.push(...l.versions.map((x) => x.video_key));
      await ctx.db.delete(l._id);
    }
    for (const m of await ctx.db.query("workspace_members").withIndex("by_workspace", (q) => q.eq("workspace_id", ws._id)).take(MAX_MEMBERS + 10)) await ctx.db.delete(m._id);
    for (const x of await ctx.db.query("workspace_activity").withIndex("by_workspace_created", (q) => q.eq("workspace_id", ws._id)).take(5000)) await ctx.db.delete(x._id);
    await ctx.db.delete(ws._id);
    return { deleted: true, video_keys: keys };
  },
});
