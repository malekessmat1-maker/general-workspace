import { v } from "convex/values";
import { internalAction } from "./_generated/server";

/**
 * Every 5 minutes, asks the Next.js server to publish scheduled social posts that are due (POST /api/social/due).
 * The route claims due posts through the token-gated gateway (rpc/social.ts), so overlapping runs don't post twice,
 * and does nothing when none are due. Tokens never leave the Next.js server, which holds the key that opens them.
 */
export const tick = internalAction({
  args: {},
  returns: v.null(),
  handler: async () => {
    const site = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
    const secret = process.env.CRON_SECRET ?? "";
    if (!/^https:\/\//.test(site)) return null;
    if (!secret) {
      console.warn("[social due] CRON_SECRET is not set in Convex; the route refuses unauthenticated calls");
      return null;
    }
    try {
      const res = await fetch(`${site}/api/social/due`, {
        method: "POST",
        headers: { authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(280_000),
      });
      if (!res.ok) console.warn(`[social due] route answered ${res.status}`);
    } catch (err) {
      console.warn("[social due] request failed:", (err as Error).message);
    }
    return null;
  },
});
