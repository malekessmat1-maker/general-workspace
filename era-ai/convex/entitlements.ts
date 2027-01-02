import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, internalQuery, type MutationCtx, type QueryCtx } from "./_generated/server";
import { ownerUnlimited } from "./lib/entitlement";
import { nowIso } from "./lib/util";

/**
 * Giving, taking back and checking the owner's entitlement (lib/entitlement.ts). Internal functions that are not in the
 * gateway's list: only somebody who holds the deployment itself (dashboard, or `npx convex run` with its key) can call
 * them, never the website. The address is typed in there. It is compared, and never stored, returned or logged here.
 */
const one = { email: v.string() };

/** The one live account with exactly this confirmed address, which Era's own ownership records name as the owner's. */
async function owner(ctx: QueryCtx | MutationCtx, email: string): Promise<{ user: Doc<"users"> } | { error: string }> {
  const users = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", email)).take(10);
  if (users.length === 0) return { error: "no_account" };
  if (users.length > 1) return { error: "more_than_one_account" };
  const user = users[0];
  if (user.deleted_at || user.isAnonymous) return { error: "account_closed" };
  if (user.emailVerificationTime === undefined) return { error: "address_not_confirmed" };
  const named = await ctx.db.query("admin_emails").withIndex("by_email", (q) => q.eq("email", email)).take(2);
  if (named.length !== 1) return { error: "not_in_ownership_records" };
  return { user };
}

const rows = (ctx: QueryCtx | MutationCtx) => ctx.db.query("account_entitlements").take(100);

/** Once, for one account. Again for the same account changes nothing; for another one it is refused while one holds it. */
export const grantOwner = internalMutation({
  args: one,
  handler: async (ctx, a) => {
    const found = await owner(ctx, a.email);
    if ("error" in found) return { ok: false, error: found.error };
    const all = await rows(ctx);
    if (all.some((e) => e.revoked_at === null && e.user_id !== found.user._id)) return { ok: false, error: "another_account_holds_it" };
    const mine = all.find((e) => e.user_id === found.user._id);
    if (mine && mine.revoked_at === null) return { ok: true, already: true, user_id: found.user._id };
    if (mine) await ctx.db.patch("account_entitlements", mine._id, { revoked_at: null, granted_at: nowIso() });
    else await ctx.db.insert("account_entitlements", { user_id: found.user._id, kind: "owner_unlimited", granted_at: nowIso(), revoked_at: null });
    return { ok: true, already: false, user_id: found.user._id };
  },
});

/** Takes it back from whoever holds it. */
export const revokeOwner = internalMutation({
  args: {},
  handler: async (ctx) => {
    const held = (await rows(ctx)).filter((e) => e.revoked_at === null);
    for (const e of held) await ctx.db.patch("account_entitlements", e._id, { revoked_at: nowIso() });
    return { revoked: held.length };
  },
});

/** Starts nothing and costs nothing: does this account hold it, does nobody else, and what does its balance say? */
export const checkOwner = internalQuery({
  args: one,
  handler: async (ctx, a) => {
    const found = await owner(ctx, a.email);
    if ("error" in found) return { ok: false, error: found.error };
    const w = await ctx.db.query("claude_wallets").withIndex("by_user", (q) => q.eq("user_id", found.user._id)).unique();
    return {
      ok: true, user_id: found.user._id, unlimited: await ownerUnlimited(ctx, found.user), holders: (await rows(ctx)).filter((e) => e.revoked_at === null).length,
      paid_balance_tenths: w?.balance_tenths ?? 0,
    };
  },
});
