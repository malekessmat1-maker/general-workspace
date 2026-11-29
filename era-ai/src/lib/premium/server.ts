import "server-only";
import { after } from "next/server";
import { getAccount } from "@/lib/account";
import { onConvex } from "@/lib/backend";
import { currentPlan } from "@/lib/plan-access";
import { getStorage, storageFor } from "@/lib/storage";
import { serverRpc } from "@/lib/supabase/server";
import { parsePremiumEnv, type PremiumEnv } from "./config";
import { createEpochShotClient } from "./epoch-video";
import { createFalClient } from "./fal";
import { startImageUrl } from "./image";
import { IMAGE_URL_SECONDS, createShotJobs } from "./jobs";
import { createPremiumRoutes, type PremiumRoutes } from "./routes";
import { createShotStore } from "./store";
import { createAiVideoRoutes, type AiVideoRoutes } from "./ai-video-routes";
import { epochSwitches } from "@/lib/epoch/server";

/**
 * Premium AI video shots. Off unless PREMIUM_VIDEO_ENABLED=true and FAL_KEY are set (Next.js server env); admins only
 * while PREMIUM_VIDEO_ADMIN_ONLY isn't "false"; spend capped by PREMIUM_DAILY_USD / PREMIUM_MONTHLY_USD (provider USD,
 * defaults 10 / 30). See docs/premium-video.md.
 */

let cached: { key: string; routes: PremiumRoutes } | null = null;

/** Epoch's GPUs start cold when idle (a first shot can take ~15-20 minutes): give its shots longer than fal's. */
const EPOCH_SHOT_TIMEOUT_MS = 35 * 60_000; // the large video model takes ~20 min from a cold start

function later(fn: () => Promise<void>) {
  const run = () => fn().catch((err) => console.error("[premium] background step failed:", (err as Error).message));
  try {
    after(run);
  } catch {
    void run(); // outside a request (scripts): run it without waiting
  }
}

/**
 * Background sweep (POST /api/cron/premium-sweep, called by the Convex cron with a one-time token): refreshes up to
 * `limit` unfinished shots, so a shot nobody is watching still finishes, or fails and is refunded, before fal drops it.
 */
export async function sweepPremiumShots(token: string, limit = 20) {
  const env = parsePremiumEnv(process.env);
  if (!env.enabled) return { status: 200, body: { skipped: "premium video is off" } };
  if (!onConvex()) return { status: 200, body: { skipped: "not on Convex" } };
  const store = createShotStore(serverRpc);
  if (!/^[a-f0-9]{48}$/.test(token) || !(await store.claimSweep(token).catch(() => false))) return { status: 404, body: { error: "Not found" } };
  const jobs = premiumJobs(env, store);
  const shots = await store.open(limit);
  const counts: Record<string, number> = { checked: shots.length, succeeded: 0, failed: 0, open: 0 };
  for (const shot of shots) {
    const after = await jobs.refresh(shot).catch(() => shot);
    counts[after.status === "succeeded" ? "succeeded" : after.status === "failed" ? "failed" : "open"]++;
  }
  return { status: 200, body: counts };
}

/** A start image for the provider: a signed link (S3 / R2), else a checked data URI read from storage (Vercel Blob, local). */
async function imageUrl(key: string): Promise<string | null> {
  const s = getStorage();
  if (!s) return null;
  return startImageUrl({ readUrl: s.readUrl?.bind(s), objectSize: (k) => s.objectSize(k), open: (k) => s.open(k) }, key, IMAGE_URL_SECONDS).catch(() => null);
}

/** The shot provider's client: Epoch (Era's own engine) or fal, with the same interface. */
function providerClient(env: PremiumEnv) {
  return env.provider === "epoch" && env.epoch
    ? createEpochShotClient({ url: env.epoch.url, token: env.epoch.token, timeoutMs: 30_000 })
    : createFalClient({ key: env.falKey ?? "", timeoutMs: 30_000 });
}

function premiumJobs(env: PremiumEnv, store: ReturnType<typeof createShotStore>) {
  return createShotJobs({
    fal: providerClient(env),
    provider: env.provider,
    timeoutMs: env.provider === "epoch" ? EPOCH_SHOT_TIMEOUT_MS : undefined,
    store,
    put: async (k, body, contentType) => {
      const s = getStorage();
      if (!s) throw new Error("no storage configured");
      await s.put(k, body, contentType);
    },
    imageUrl,
  });
}

export function premiumRoutes(): PremiumRoutes {
  const env = () => parsePremiumEnv(process.env);
  const e = env();
  const key = `${e.provider}:${e.provider === "epoch" ? (e.epoch?.url ?? "") : (e.falKey ?? "")}`;
  if (cached?.key === key) return cached.routes;
  const fal = providerClient(e);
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
      provider: e.provider,
      timeoutMs: e.provider === "epoch" ? EPOCH_SHOT_TIMEOUT_MS : undefined,
      store,
      put: async (k, body, contentType) => {
        const s = getStorage();
        if (!s) throw new Error("no storage configured");
        await s.put(k, body, contentType);
      },
      imageUrl,
    }),
    later,
    storage: storage
      ? {
          size: async (k) => (await getStorage()?.objectSize(k).catch(() => null)) ?? null,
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
    siteUrl: process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL,
    // No durable character/consent table yet (HANDOVER §15): a start image is refused everywhere until one
    // exists (fail closed — see characters.ts `imageHasConsent` and part-C finding C-1a). Share the same
    // instance as aiVideoRoutes() once a real store lands, so consent recorded on either surface counts.
    characters: null,
  });
  cached = { key, routes };
  return routes;
}

let aiCached: { routes: AiVideoRoutes; premium: PremiumRoutes } | null = null;

/**
 * /api/premium/ai-video/*: sketch → footage, AI effects, AI characters (ai-video-routes.ts), on the same provider,
 * store, caps and jobs as premium shots. Characters have no durable store yet (they need a new table: HANDOVER §15),
 * so their routes answer "coming soon" (503 storage_pending) even with the switch on.
 */
export function aiVideoRoutes(): AiVideoRoutes {
  const premium = premiumRoutes();
  if (aiCached?.premium === premium) return aiCached.routes;
  const e = parsePremiumEnv(process.env);
  const store = createShotStore(serverRpc);
  const storage = getStorage();
  const routes = createAiVideoRoutes({
    env: () => parsePremiumEnv(process.env),
    convex: onConvex,
    account: async () => {
      const a = await getAccount();
      return a ? { id: a.id, isAdmin: a.isAdmin, unlimited: a.unlimited } : null;
    },
    plan: (a) => currentPlan(a.id),
    features: (a) => epochSwitches(a),
    store,
    jobs: premiumJobs(e, store),
    later,
    storage: storage
      ? {
          size: async (k) => (await getStorage()?.objectSize(k).catch(() => null)) ?? null,
          open: async (k) => {
            const f = await getStorage()?.open(k).catch(() => null);
            return f ? { ...f, size: null, contentRange: null } : null;
          },
        }
      : null,
    characters: null,
    siteUrl: process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL,
  });
  aiCached = { routes, premium };
  return routes;
}

/** Whether premium AI video is on for this customer (the switch, the provider key, admins only while pre-launch). */
export function premiumReadyFor(account: { isAdmin: boolean } | null): boolean {
  const e = parsePremiumEnv(process.env);
  return Boolean(account) && e.enabled && onConvex() && (!e.adminOnly || account!.isAdmin);
}
