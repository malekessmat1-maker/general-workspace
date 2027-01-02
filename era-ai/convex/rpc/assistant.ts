import { v } from "convex/values";
import { internalMutation } from "../_generated/server";
import { fail, nowIso } from "../lib/util";

/**
 * VIVI's free-answer budget: one row per UTC day counting the calls the chat made to the free language model (Cloudflare
 * Workers AI). The Next.js server takes one call here before every model call and only calls the model when `ok` is true,
 * so the daily cap holds across every Worker instance. Rows older than 14 days are pruned.
 */
export const server_assistant_llm_take = internalMutation({
  args: { p_cap: v.number() },
  handler: async (ctx, a) => {
    if (!Number.isFinite(a.p_cap) || a.p_cap < 0 || a.p_cap > 100_000) fail("invalid cap", "22023");
    const day = nowIso().slice(0, 10);
    const row = await ctx.db.query("assistant_usage").withIndex("by_day", (q) => q.eq("day", day)).first();
    const used = row?.count ?? 0;
    if (used >= a.p_cap) return { ok: false, used, cap: a.p_cap };
    if (row) await ctx.db.patch(row._id, { count: used + 1 });
    else {
      await ctx.db.insert("assistant_usage", { day, count: 1 });
      const old = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
      for (const x of await ctx.db.query("assistant_usage").withIndex("by_day", (q) => q.lt("day", old)).take(50)) await ctx.db.delete(x._id);
    }
    return { ok: true, used: used + 1, cap: a.p_cap };
  },
});
