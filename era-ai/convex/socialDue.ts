import { v } from "convex/values";
import { internalAction } from "./_generated/server";

/**
 * Every 5 minutes, asks the Next.js server to publish scheduled social posts that are due (POST /api/social/due).
 * The route claims due posts through the token-gated gateway (rpc/social.ts), so overlapping runs don't post twice,
 * and does nothing when none are due. Tokens never leave the Next.js server, which holds the key that opens them.
 *
 * SECURITY (part-C finding C-5): the route now requires `Authorization: Bearer $ERA_SERVER_TOKEN` (the
 * same token this deployment already holds for `gateway:call`), so an outsider can't call it directly.
 */
export const tick = internalAction({
  args: {},
  returns: v.null(),
  handler: async () => {
    const site = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
    const token = process.env.ERA_SERVER_TOKEN;
    if (!/^https:\/\//.test(site) || !token) return null;
    try {
      const res = await fetch(`${site}/api/social/due`, { method: "POST", headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(280_000) });
      if (!res.ok) console.warn(`[social due] route answered ${res.status}`);
    } catch (err) {
      console.warn("[social due] request failed:", (err as Error).message);
    }
    return null;
  },
});
