import "server-only";
import { after } from "next/server";
import { serverRpc } from "@/lib/supabase/server";
import { getStorage } from "@/lib/storage";
import { openStoredFile } from "@/lib/storage/read";
import type { EpochHook } from "@/lib/claude/service";
import { getAccount } from "@/lib/account";
import { paidAllowed } from "@/lib/paid-access-server";
import { currentPlan } from "@/lib/plan-access";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";
import { createEpochClient } from "./client";
import { epochToken } from "./token";
import { featuresForAccount, parseFeatures, type EpochFeature } from "./features";
import { createEpochGen } from "./jobs";
import { EPOCH_PRICES_CONFIRMED } from "./pricing";
import { createEpochRoutes, type EpochRoutes } from "./routes";
import { createSupabaseGenStore } from "./store";
import { webhookSecrets } from "./webhook";
import { sequentialReader } from "./stream";
import { createEpochPlanner, parseMode, type EpochMode, type EpochPlanner, type EpochRun, type FootageFile, type PreparedFootage } from "./planner";
import { parseBrandKit, type BrandKit } from "./editing";

/**
 * Epoch is on when EPOCH_API_URL and EPOCH_SERVICE_TOKEN are set (the token must match Epoch's own
 * EPOCH_SERVICE_TOKEN). EPOCH_MODE sets everyone's default (off | shadow | on, default off); /admin can set
 * one user to another mode. Without the two settings Era runs on Claude exactly as before.
 */
export function epochConfig(): { url: string; token: string; mode: EpochMode } | null {
  const url = process.env.EPOCH_API_URL?.trim();
  const token = epochToken();
  if (!url || !token || !/^https?:\/\//.test(url)) return null;
  return { url, token, mode: parseMode(process.env.EPOCH_MODE) };
}

/** The creator's brand kit, or null (also while the migration isn't applied). Also used for launch films (render/server.ts). */
export async function brandKit(userId: string): Promise<BrandKit | null> {
  return parseBrandKit(await serverRpc<unknown>("server_brand_kit_get", { p_user_id: userId }).catch(() => null));
}

const LOGO_CONTENT: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** The brand kit's logo, read like footage. */
async function logo(key: string): Promise<FootageFile | null> {
  const file = await footage(key);
  const ext = key.split(".").pop() ?? "";
  return file && LOGO_CONTENT[ext] ? { ...file, contentType: LOGO_CONTENT[ext] } : null;
}

/** Footage read front to back, one part at a time (the upload asks for parts in order). */
async function footage(key: string): Promise<FootageFile | null> {
  const storage = getStorage();
  const size = storage ? await storage.objectSize(key).catch(() => null) : null;
  if (!size) return null;
  return {
    name: key.split("/").pop() ?? "footage.mp4",
    size,
    contentType: "video/mp4",
    read: sequentialReader(async () => {
      const opened = await openStoredFile(key);
      return opened ? (opened.stream as ReadableStream<Uint8Array>) : null;
    }),
  };
}

/** Which Epoch assets an export's early import started (epoch-prep/<job id>.json in Era's storage, until the plan). */
const PREP_PREFIX = "epoch-prep/";
const preparedStore = {
  async get(jobId: string): Promise<PreparedFootage | null> {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) return null;
    const opened = await openStoredFile(`${PREP_PREFIX}${jobId}.json`).catch(() => null);
    if (!opened) return null;
    const text = await new Response(opened.stream as ReadableStream<Uint8Array>).text();
    const p = JSON.parse(text) as PreparedFootage;
    const ok = (v: unknown) => typeof v === "string" && /^as_[A-Za-z0-9]{1,60}$/.test(v);
    if (p.main !== undefined && !ok(p.main)) return null;
    if (p.takes !== undefined && (!Array.isArray(p.takes) || !p.takes.every(ok))) return null;
    if (p.reference !== undefined && (!ok(p.reference?.asset) || typeof p.reference?.style !== "string" || !/^ref-[\w-]{1,56}$/.test(p.reference.style))) delete p.reference;
    return p;
  },
  async set(jobId: string, p: PreparedFootage): Promise<void> {
    const storage = getStorage();
    if (!storage || !/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) return;
    await storage.putRecord(`${PREP_PREFIX}${jobId}.json`, p);
  },
  async drop(jobId: string): Promise<void> {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(jobId)) return;
    await getStorage()?.remove([`${PREP_PREFIX}${jobId}.json`]);
  },
};

let cached: { key: string; planner: EpochPlanner } | null = null;

export function getEpochPlanner(): EpochPlanner | null {
  const cfg = epochConfig();
  if (!cfg) return null;
  const key = `${cfg.url}|${cfg.mode}`;
  if (cached?.key === key) return cached.planner;
  const planner = createEpochPlanner({
    client: createEpochClient({ url: cfg.url, token: cfg.token }),
    defaultMode: cfg.mode,
    userMode: async (userId) => parseModeOrNull(await serverRpc<string | null>("server_epoch_mode", { p_user_id: userId })),
    footage,
    record: (run: EpochRun) => serverRpc("server_epoch_record_run", { p_run: run }),
    runFor: (jobId) => serverRpc<EpochRun | null>("server_epoch_run", { p_job_id: jobId }),
    brandKit,
    logo,
    readUrl: async (key, seconds) => {
      const storage = getStorage();
      return storage?.readUrl ? storage.readUrl(key, seconds) : null;
    },
    prepared: preparedStore,
  });
  cached = { key, planner };
  return planner;
}

function parseModeOrNull(v: string | null): EpochMode | null {
  return v === "off" || v === "shadow" || v === "on" ? v : null;
}

/** The hook the Claude service calls. Shadow runs happen after the response is sent (they can take minutes). */
export function epochHook(): EpochHook | undefined {
  const planner = getEpochPlanner();
  if (!planner) return undefined;
  return {
    applies: (job) => planner.applies(job),
    isLaunch: (job) => planner.isLaunch(job),
    launch: (job) => planner.launch(job),
    modeFor: (userId) => planner.modeFor(userId),
    plan: (job) => planner.plan(job),
    prepare(job) {
      const run = () => planner.prepare(job).catch((err) => console.error("[epoch] early import failed:", (err as Error).message));
      try {
        after(run);
      } catch {
        void run();
      }
    },
    shadow(job) {
      const run = () => planner.shadow(job).catch((err) => console.error("[epoch] shadow run failed:", (err as Error).message));
      try {
        after(run);
      } catch {
        void run(); // outside a request (scripts, tests): run it without waiting
      }
    },
  };
}

/** Called when a render of an export starts: if Epoch planned it, Epoch hears it was exported (opt-in learning). */
export function epochExported(exportJobId: string, userId: string): void {
  const planner = getEpochPlanner();
  if (!planner) return;
  const run = () => planner.exported(exportJobId, userId, () => serverRpc<boolean>("server_epoch_mark_final", { p_job_id: exportJobId }));
  try {
    after(run);
  } catch {
    void run();
  }
}

export async function epochAdminStatus() {
  const cfg = epochConfig();
  if (!cfg) return { configured: false as const };
  // authenticated deep check: a token Epoch refuses shows as unhealthy; authVerified false = older Epoch, token unproven
  const { healthy, authVerified } = await createEpochClient({ url: cfg.url, token: cfg.token }).deepHealth();
  const summary = await serverRpc<Record<string, unknown>>("server_epoch_summary", {}).catch(() => null);
  const training = await createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 8_000 }).trainingStats().catch(() => null);
  return { configured: true as const, url: cfg.url, mode: cfg.mode, healthy, authVerified, summary, training };
}

// ── Features: voice, dub, lipsync, languages, export (features.ts) ─────────────

let health: { key: string; at: number; ok: boolean } | null = null;
let healthCheck: { key: string; promise: Promise<boolean> } | null = null;

/** How long a known answer is trusted: a healthy box for 2 min, a failed check for 15 s (so a recovery shows soon).
 * The check itself allows 60 s: the engine sleeps when idle and a cold start takes up to about a minute. */
const HEALTH_OK_MS = 120_000;
const HEALTH_FAIL_MS = 15_000;
/** The longest a page waits for a fresh answer before drawing with the last known one. */
const HEALTH_WAIT_MS = 1_500;

/**
 * Epoch's health for the Voice, Clips and Studio pages. Pages render on it, so it must never hold a page change: one
 * check at a time per server instance (concurrent requests share it), a page waits at most HEALTH_WAIT_MS, and a slow
 * check keeps running and updates the cache for the next request. Until a first answer arrives, a slow box counts as
 * not healthy, as before.
 */
async function epochHealthy(cfg: { url: string; token: string }): Promise<boolean> {
  const known = health?.key === cfg.url ? health : null;
  if (known && Date.now() - known.at < (known.ok ? HEALTH_OK_MS : HEALTH_FAIL_MS)) return known.ok;

  if (healthCheck?.key !== cfg.url) {
    const promise = createEpochClient({ url: cfg.url, token: cfg.token })
      .health()
      .catch(() => false)
      .then((ok) => {
        health = { key: cfg.url, at: Date.now(), ok };
        return ok;
      })
      .finally(() => {
        if (healthCheck?.promise === promise) healthCheck = null;
      });
    healthCheck = { key: cfg.url, promise };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const fallback = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(known?.ok ?? false), HEALTH_WAIT_MS);
  });
  try {
    return await Promise.race([healthCheck.promise, fallback]);
  } finally {
    clearTimeout(timer);
  }
}

/** EPOCH_FEATURES: everyone's default features (empty = none). */
export function epochDefaultFeatures(): EpochFeature[] {
  return parseFeatures(process.env.EPOCH_FEATURES);
}

/**
 * The Epoch features this customer can use now. Without EPOCH_API_URL and EPOCH_SERVICE_TOKEN this returns [] at
 * once: no database call, no network call. Any doubt (Epoch down, the migration not applied) also means [].
 */
export async function epochFeaturesFor(account: { id: string; isAdmin: boolean } | null): Promise<EpochFeature[]> {
  const cfg = epochConfig();
  if (!cfg || !account || !(await paidAllowed(account.id))) return []; // what costs money is there for invited people only
  return featuresForAccount(account, {
    config: cfg,
    defaults: epochDefaultFeatures(),
    pricesConfirmed: EPOCH_PRICES_CONFIRMED,
    user: (userId) => serverRpc<{ mode: string | null; features: string[] | null } | null>("server_epoch_user", { p_user_id: userId }),
    healthy: () => (cfg ? epochHealthy(cfg) : Promise.resolve(false)),
  });
}

let routes: { key: string; routes: EpochRoutes } | null = null;

/** The /api/epoch/* handlers, or null when Epoch isn't configured (the routes then answer 404). */
export function epochRoutes(): EpochRoutes | null {
  const cfg = epochConfig();
  if (!cfg) return null;
  if (routes?.key === cfg.url) return routes.routes;
  const client = createEpochClient({ url: cfg.url, token: cfg.token, timeoutMs: 30_000 });
  const store = createSupabaseGenStore(serverRpc);
  const claude = createSupabaseClaudeStore(serverRpc);
  const r = createEpochRoutes({
    account: async () => {
      const a = await getAccount();
      return a ? { id: a.id, isAdmin: a.isAdmin, unlimited: a.unlimited } : null;
    },
    features: epochFeaturesFor,
    plan: (a) => currentPlan(a.id),
    client,
    store,
    gen: createEpochGen({ client, store, footage }),
    claudeJob: (id, userId) => claude.getJob(id, userId),
    thread: (id, userId) => claude.getThread(id, userId),
    run: (jobId) => serverRpc<EpochRun | null>("server_epoch_run", { p_job_id: jobId }),
    later: (fn) => {
      const run = () => fn().catch((err) => console.error("[epoch] background step failed:", (err as Error).message));
      try {
        after(run);
      } catch {
        void run();
      }
    },
    webhookSecrets: () => webhookSecrets(process.env.EPOCH_WEBHOOK_SECRET),
    siteUrl: process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL,
    brand: {
      get: (userId) => serverRpc<unknown>("server_brand_kit_get", { p_user_id: userId }),
      set: (userId, kit) => serverRpc<unknown>("server_brand_kit_set", { p_user_id: userId, p_kit: kit }),
    },
    readUrl: async (key, seconds) => {
      const storage = getStorage();
      return storage?.readUrl ? storage.readUrl(key, seconds) : null;
    },
    objectSize: async (key) => (await getStorage()?.objectSize(key).catch(() => null)) ?? null,
    youtubeKey: () => process.env.YOUTUBE_API_KEY || undefined,
    files: {
      async put(key, body, contentType) {
        const storage = getStorage();
        if (!storage) throw new Error("storage is not configured");
        await storage.put(key, body, contentType);
      },
      open: (key) => openStoredFile(key),
      async remove(keys) {
        await getStorage()?.remove(keys);
      },
    },
  });
  routes = { key: cfg.url, routes: r };
  return r;
}

const NOT_FOUND = () => Response.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });

/** For route.ts files: the handler when Epoch is configured, else a 404 (nothing is called). */
export function withEpoch<A extends unknown[]>(pick: (r: EpochRoutes) => (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    const r = epochRoutes();
    return r ? pick(r)(...args) : NOT_FOUND();
  };
}

/** For the chat pages: the Epoch features its plans can use (dub, export, editing), or undefined (nothing renders). */
export async function chatEpochFeatures(account: { id: string; isAdmin: boolean }): Promise<EpochFeature[] | undefined> {
  const f = (await epochFeaturesFor(account)).filter((x) => x === "dub" || x === "lipsync" || x === "export" || x === "editing");
  return f.includes("dub") || f.includes("export") || f.includes("editing") ? f : undefined;
}
