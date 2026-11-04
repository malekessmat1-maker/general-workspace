import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";

/**
 * Background finishing for premium shots. Fal results are only kept about an hour, so a shot nobody is watching must
 * still be fetched (or failed and refunded). Every 2 minutes, if any shot is unfinished, this hands the Next.js route
 * POST /api/cron/premium-sweep a one-time token; the route claims it through the token-gated gateway
 * (server_premium_sweep_claim) and refreshes the open shots. No secret is shared between Convex and Vercel.
 */

export const pending = internalQuery({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    for (const status of ["running", "preparing"] as const) {
      if (await ctx.db.query("premium_shots").withIndex("by_status_updated", (q) => q.eq("status", status)).first()) return true;
    }
    return false;
  },
});

export const issue = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const now = new Date();
    await ctx.db.insert("premium_sweeps", { token, created_at: now.toISOString(), used: false });
    const old = new Date(now.getTime() - 60 * 60_000).toISOString();
    for (const t of await ctx.db.query("premium_sweeps").withIndex("by_created", (q) => q.lt("created_at", old)).take(50)) await ctx.db.delete(t._id);
    return token;
  },
});

export const tick = internalAction({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    if (!(await ctx.runQuery(internal.premiumSweep.pending, {}))) return null;
    const site = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
    if (!/^https:\/\//.test(site)) {
      console.warn("[premium sweep] SITE_URL is not an https URL; skipped");
      return null;
    }
    const token = await ctx.runMutation(internal.premiumSweep.issue, {});
    try {
      const res = await fetch(`${site}/api/cron/premium-sweep`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(55_000),
      });
      if (!res.ok) console.warn(`[premium sweep] route answered ${res.status}`);
    } catch (err) {
      console.warn("[premium sweep] request failed:", (err as Error).message);
    }
    return null;
  },
});
