import "server-only";
import { after } from "next/server";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { currentPlan } from "@/lib/plan-access";
import { getStorage, storageFor } from "@/lib/storage";
import { serverRpc } from "@/lib/supabase/server";
import { parsePremiumEnv } from "./config";
import { createFalClient } from "./fal";
import { IMAGE_URL_SECONDS, createShotJobs } from "./jobs";
import { createPremiumRoutes, type PremiumRoutes } from "./routes";
import { createShotStore } from "./store";

/**
 * Premium AI video shots. Off unless PREMIUM_VIDEO_ENABLED=true and FAL_KEY are set (Next.js server env); admins only
 * while PREMIUM_VIDEO_ADMIN_ONLY isn't "false"; spend capped by PREMIUM_DAILY_USD / PREMIUM_MONTHLY_USD (provider USD,
 * defaults 10 / 30). See docs/premium-video.md.
 */

let cached: { key: string; routes: PremiumRoutes } | null = null;

function later(fn: () => Promise<void>) {
  const run = () => fn().catch((err) => console.error("[premium] background step failed:", (err as Error).message));
  try {
    after(run);
  } catch {
    void run(); // outside a request (scripts): run it without waiting
  }
}

export function premiumRoutes(): PremiumRoutes {
  const env = () => parsePremiumEnv(process.env);
  const key = env().falKey ?? "";
  if (cached?.key === key) return cached.routes;
  const fal = createFalClient({ key, timeoutMs: 30_000 });
  const store = createShotStore(serverRpc);
  const storage = getStorage();
  const routes = createPremiumRoutes({
    env,
    convex: onConvex,
    account: async () => {
      const a = await getAccount();
      return a ? { id: a.id, isAdmin: a.isAdmin, unlimited: a.unlimited } : null;
    },
    plan: (a) => currentPlan(a.id),
    store,
    jobs: createShotJobs({
      fal,
      store,
      put: async (k, body, contentType) => {
        const s = getStorage();
        if (!s) throw new Error("no storage configured");
        await s.put(k, body, contentType);
      },
      imageUrl: async (k) => {
        const s = getStorage();
        return s?.readUrl ? s.readUrl(k, IMAGE_URL_SECONDS).catch(() => null) : null;
      },
    }),
    later,
    storage: storage
      ? {
          canSign: () => typeof getStorage()?.readUrl === "function",
          exists: async (k) => ((await getStorage()?.objectSize(k).catch(() => null)) ?? 0) > 0,
          open: async (k, range) => {
            for (const driver of storageFor()) {
              if (range && driver.openRange) {
                const part = await driver.openRange(k, range).catch(() => null);
                if (part) return part;
              }
              const whole = await driver.open(k).catch(() => null);
              if (whole) return { ...whole, size: await driver.objectSize(k).catch(() => null), contentRange: null };
            }
            return null;
          },
        }
      : null,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  });
  cached = { key, routes };
  return routes;
}
