import { createAccount } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { internal } from "../_generated/api";
import { internalAction, internalMutation } from "../_generated/server";

/**
 * Throwaway accounts for end-to-end checks of a deployment (sign in on a preview, open the dashboard), run from the CLI:
 *   npx convex run migrate/smoke:createTestAccount '{"email":"check-1@era-smoke.invalid","password":"…"}'
 *   npx convex run migrate/smoke:deleteTestAccount '{"email":"check-1@era-smoke.invalid"}'
 * Internal only, and limited to the reserved .invalid domain so a real customer's account can never be touched.
 */
const SMOKE = /^[a-z0-9-]+@era-smoke\.invalid$/;

export const createTestAccount = internalAction({
  args: { email: v.string(), password: v.string() },
  returns: v.string(),
  handler: async (ctx, a) => {
    if (!SMOKE.test(a.email)) throw new Error("smoke accounts use the @era-smoke.invalid domain");
    if (a.password.length < 12) throw new Error("use a password of 12+ characters");
    const { user } = await createAccount(ctx, {
      provider: "password",
      account: { id: a.email, secret: a.password },
      profile: { email: a.email, name: "Smoke check", emailVerificationTime: Date.now() },
      shouldLinkViaEmail: false,
    });
    await ctx.runMutation(internal.migrate.smoke.markVerified, { email: a.email });
    return user._id;
  },
});

/** Mark the smoke account's email confirmed (as imported accounts are), so sign-in doesn't ask for a code. */
export const markVerified = internalMutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, a) => {
    if (!SMOKE.test(a.email)) throw new Error("smoke accounts use the @era-smoke.invalid domain");
    const acct = await ctx.db.query("authAccounts").withIndex("providerAndAccountId", (q) => q.eq("provider", "password").eq("providerAccountId", a.email)).unique();
    if (acct) await ctx.db.patch(acct._id, { emailVerified: a.email });
    return null;
  },
});

export const deleteTestAccount = internalMutation({
  args: { email: v.string() },
  returns: v.number(),
  handler: async (ctx, a) => {
    if (!SMOKE.test(a.email)) throw new Error("smoke accounts use the @era-smoke.invalid domain");
    const user = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", a.email)).unique();
    if (!user) return 0;
    let removed = 0;
    for (const s of await ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", user._id)).take(100)) {
      for (const r of await ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", s._id)).take(100)) {
        await ctx.db.delete(r._id);
      }
      await ctx.db.delete(s._id);
      removed++;
    }
    for (const acct of await ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", user._id)).take(10)) {
      await ctx.db.delete(acct._id);
      removed++;
    }
    await ctx.db.delete(user._id);
    return removed + 1;
  },
});
