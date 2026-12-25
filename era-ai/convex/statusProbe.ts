import { v } from "convex/values";
import { internalAction } from "./_generated/server";

/**
 * Every 5 minutes, asks the Next.js server to run the status page's health checks (GET /api/status?probe=1). The route
 * records the results through the token-gated gateway (rpc/status.ts) and emails ops when a service goes down, so the
 * status history keeps going even when nobody has the page open. No secret is needed: recording is throttled per
 * service, and the checks are the same ones any visitor of /status triggers.
 */
export const tick = internalAction({
  args: {},
  returns: v.null(),
  handler: async () => {
    const site = (process.env.SITE_URL ?? "").replace(/\/+$/, "");
    if (!/^https:\/\//.test(site)) {
      console.warn("[status probe] SITE_URL is not an https URL; skipped");
      return null;
    }
    try {
      const res = await fetch(`${site}/api/status?probe=1`, { signal: AbortSignal.timeout(50_000), headers: { "cache-control": "no-cache" } });
      if (!res.ok) console.warn(`[status probe] route answered ${res.status}`);
    } catch (err) {
      console.warn("[status probe] request failed:", (err as Error).message);
    }
    return null;
  },
});
