import { z } from "zod";
import { creditsLabel, displayCredits } from "../claude/credits.ts";
import { isRowId } from "../ids.ts";
import { FEATURE_MIN_PLAN, UPGRADE_CODE, planAllows, upgradeMessage, type PlanFeature } from "../plan-features.ts";
import { rateLimit } from "../rate-limit.ts";
import { imageHasConsent, type CharacterStore } from "./characters.ts";
import { estimateUsd, modelFor, type PremiumEnv } from "./config.ts";
import { publicShot, isTerminal, type PremiumShot, type ShotJobs, type ShotRefusal, type ShotStore } from "./jobs.ts";
import { CONTENT_REFUSED_MESSAGE, moderatePrompt } from "./moderation.ts";
import {
  MAX_SHOTS_IN_FLIGHT, MAX_SHOT_PROMPT_CHARS, MAX_START_IMAGE_BYTES, SHOT_PRESETS, SHOT_TEMPLATES, SHOT_TIERS, SHOT_TIER_IDS, composeShotPrompt, isShotPreset,
  isShotTemplate, maxCustomerPromptChars, shotDisplayCredits, isShotTier, type ShotAspect,
} from "./tiers.ts";

/**
 * The /api/premium/* routes against injected dependencies (route.ts files are thin wrappers, server.ts wires the real
 * ones), like lib/epoch/routes.ts.
 *
 * Off unless PREMIUM_VIDEO_ENABLED=true and FAL_KEY are set: every route answers 404 and nothing is read. While
 * PREMIUM_VIDEO_ADMIN_ONLY (the default) is on, only admins see it (404 for everyone else). On a backend other than
 * Convex the routes answer 503. Shots are read with the owner's id, so one customer never sees another's.
 */

export type PremiumAccount = { id: string; isAdmin: boolean; unlimited?: boolean };

export type StoredFile = { stream: ReadableStream; contentType: string; size: number | null; contentRange: string | null };

export type PremiumRouteDeps = {
  env: () => PremiumEnv;
  /** Whether the app runs on Convex (lib/backend.ts): the shots live there only. */
  convex: () => boolean;
  account: () => Promise<PremiumAccount | null>;
  /** The customer's plan (take … studio, or null). Admins and unlimited accounts are never gated. */
  plan: (a: PremiumAccount) => Promise<string | null>;
  store: ShotStore;
  jobs: ShotJobs;
  /** Work after the response is sent (Next's after()). */
  later: (fn: () => Promise<void>) => void;
  /**
   * Era's file storage, or null when none is configured (then start images are refused). A start image reaches the
   * provider as a signed link when the storage can make one, else inline as a data URI (image.ts), so any storage works.
   */
  storage: {
    /** Size in bytes of a stored object, or null when it doesn't exist. */
    size: (key: string) => Promise<number | null>;
    open: (key: string, range: string | null) => Promise<StoredFile | null>;
  } | null;
  siteUrl?: string;
  /** Per-customer rate limiter (lib/rate-limit.ts unless given). */
  rateLimit?: (key: string, max: number, windowMs: number) => { ok: boolean; retryAfter: number };
  /**
   * Where characters and their consents are kept; null until a durable table exists (ai-video-routes.ts).
   * A start image is refused unless it's bound to a non-revoked consent record here — see `ownImageKey`'s
   * caller in `create()`. Shared with `AiVideoDeps.characters` so consent recorded through either surface
   * covers the same picture.
   */
  characters?: CharacterStore | null;
};

const NO_STORE = { "Cache-Control": "private, no-store" };
const json = (body: unknown, status = 200, headers: Record<string, string> = NO_STORE) => Response.json(body, { status, headers });
const err = (status: number, message: string, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
const notFound = () => err(404, "Not found.");
export const BUSY_MESSAGE = "Premium video is busy right now, try again later.";

function sameOrigin(req: Request, siteUrl?: string): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(req.url).host || origin === siteUrl;
  } catch {
    return false;
  }
}

function limited(d: PremiumRouteDeps, bucket: string, userId: string, max: number): Response | null {
  const r = (d.rateLimit ?? rateLimit)(`premium-${bucket}:${userId}`, max, 60_000);
  return r.ok ? null : json({ error: "Too many requests. Please wait a moment and try again." }, 429, { ...NO_STORE, "Retry-After": String(r.retryAfter) });
}

/** Keys a start image may have: the customer's own uploads or results, a still image, nothing climbing out. */
function ownImageKey(key: string, userId: string): boolean {
  if (key.includes("..") || key.length > 400) return false;
  if (!key.startsWith(`uploads/${userId}/`) && !key.startsWith(`results/${userId}/`)) return false;
  return /^[A-Za-z0-9._/-]+\.(jpe?g|png|webp)$/i.test(key);
}

export function refusal(r: ShotRefusal): Response {
  switch (r.error) {
    case "insufficient_credits": {
      const need = displayCredits(r.required_tenths ?? 0);
      const have = displayCredits(r.balance_tenths ?? 0);
      return err(402, `This needs ${creditsLabel(r.required_tenths ?? 0)} and you have ${have.toLocaleString("en-US")}.`, { code: "insufficient_credits", need, have });
    }
    case "payment_past_due":
      return err(402, "Your last plan payment didn't go through, so new jobs are paused.", { code: "payment_past_due" });
    case "too_many_in_flight":
      return err(429, `You already have ${r.limit ?? MAX_SHOTS_IN_FLIGHT} videos in progress. Wait for one to finish.`, { code: "too_many_in_flight" });
    case "high_demand":
      return err(503, BUSY_MESSAGE, { code: "high_demand" });
    default:
      return notFound();
  }
}

const createSchema = z.object({
  prompt: z.string().trim().min(1, "Describe the shot.").max(MAX_SHOT_PROMPT_CHARS, `Up to ${MAX_SHOT_PROMPT_CHARS.toLocaleString("en-US")} characters.`),
  tier: z.enum(["premium", "ultra"]),
  durationS: z.number().int(),
  aspect: z.enum(["9:16", "16:9", "1:1"]).default("9:16"),
  imageKey: z.string().min(1).max(400).nullable().optional(),
  requestId: z.string().regex(/^[A-Za-z0-9_-]{8,80}$/).optional(),
  /** Camera move and template ids (tiers.ts); neither changes the price. */
  preset: z.string().max(40).nullable().optional(),
  template: z.string().max(40).nullable().optional(),
});

export function createPremiumRoutes(d: PremiumRouteDeps) {
  type Gate = { account: PremiumAccount; env: PremiumEnv };

  /** The signed-in customer when premium video is on for them; otherwise the response to send. */
  async function gate(req: Request, write = false): Promise<Gate | Response> {
    const env = d.env();
    if (!env.enabled) return notFound();
    if (!d.convex()) return err(503, "Premium video isn't available right now.", { code: "not_available" });
    if (write && !sameOrigin(req, d.siteUrl)) return err(403, "Cross-site request blocked.");
    const account = await d.account();
    if (!account) return err(401, "Log in first.", { code: "auth_required" });
    if (env.adminOnly && !account.isAdmin) return notFound();
    return { account, env };
  }

  async function planOk(account: PremiumAccount, feature: PlanFeature): Promise<boolean> {
    if (account.isAdmin || account.unlimited) return true;
    return planAllows(await d.plan(account).catch(() => null), feature);
  }

  async function availability(g: Gate) {
    const tiers = await Promise.all(SHOT_TIER_IDS.map(async (id) => {
      const t = SHOT_TIERS[id];
      const allowed = await planOk(g.account, t.feature);
      return {
        id, label: t.label, hint: t.hint, audio: t.audio, aspects: t.aspects, allowed, upgrade: allowed ? null : upgradeMessage(t.feature),
        durations: t.durations.map((seconds) => ({ seconds, credits: g.account.unlimited ? 0 : shotDisplayCredits(id, seconds) })),
      };
    })); // prettier-ignore
    return {
      available: true, tiers, startImage: Boolean(d.storage) && g.env.provider !== "epoch", maxStartImageBytes: MAX_START_IMAGE_BYTES, maxPromptChars: MAX_SHOT_PROMPT_CHARS, maxInFlight: MAX_SHOTS_IN_FLIGHT,
      presets: SHOT_PRESETS.map((p) => ({ id: p.id, label: p.label, hint: p.hint, maxPromptChars: maxCustomerPromptChars(p.id) })),
      templates: SHOT_TEMPLATES.map((t) => ({ id: t.id, label: t.label, hint: t.hint, aspect: t.aspect, durationS: t.durationS, tier: t.tier, preset: t.preset, scaffold: t.scaffold })),
    }; // prettier-ignore
  }

  /** A stale shot is read from the provider; on any trouble it's returned as it was. */
  const fresh = (s: PremiumShot) => (isTerminal(s.status) ? Promise.resolve(s) : d.jobs.refresh(s).catch(() => s));

  return {
    /** GET /api/premium/shots: the customer's latest shots (stale ones refreshed), or `?availability=1`. */
    async list(req: Request): Promise<Response> {
      const g = await gate(req);
      if (g instanceof Response) return g;
      if (new URL(req.url).searchParams.get("availability") === "1") return json(await availability(g));
      const busy = limited(d, "read", g.account.id, 120);
      if (busy) return busy;
      const rows = await d.store.list(g.account.id, 20);
      return json({ shots: (await Promise.all(rows.map(fresh))).map(publicShot) });
    },

    /** POST /api/premium/shots: checks, charges and starts a shot; it goes to the provider after the response. */
    async create(req: Request): Promise<Response> {
      const g = await gate(req, true);
      if (g instanceof Response) return g;
      const busy = limited(d, "create", g.account.id, 5);
      if (busy) return busy;
      let raw: unknown;
      try {
        const text = await req.text();
        if (text.length > 8_000) return err(413, "Request too large.");
        raw = JSON.parse(text);
      } catch {
        return err(400, "Invalid request body.");
      }
      const parsed = createSchema.safeParse(raw);
      if (!parsed.success) return err(400, parsed.error.issues[0]?.message ?? "Invalid request.");
      const b = parsed.data;
      if (!isShotTier(b.tier)) return err(400, "Pick a quality.");
      const tier = SHOT_TIERS[b.tier];
      if (!tier.durations.includes(b.durationS)) return err(400, `${tier.label} shots are ${tier.durations.join(", ")} seconds long.`);
      if (!(tier.aspects as readonly string[]).includes(b.aspect)) return err(400, `${tier.label} shots come in ${tier.aspects.join(", ")}.`);
      if (!(await planOk(g.account, tier.feature))) {
        return err(403, upgradeMessage(tier.feature), { code: UPGRADE_CODE, feature: tier.feature, plan: FEATURE_MIN_PLAN[tier.feature] });
      }
      const preset = b.preset ?? null;
      const template = b.template ?? null;
      if (preset !== null && !isShotPreset(preset)) return err(400, "Pick one of the camera moves.", { code: "invalid_preset" });
      if (template !== null && !isShotTemplate(template)) return err(400, "Pick one of the templates.", { code: "invalid_template" });
      // the customer's own text is what's checked; the camera direction added to it is ours
      const mod = moderatePrompt(b.prompt);
      if (!mod.ok) {
        if (mod.code === "content_refused") console.info(JSON.stringify({ evt: "premium_prompt_refused", user: g.account.id, rule: mod.rule }));
        return err(422, mod.code === "content_refused" ? CONTENT_REFUSED_MESSAGE : "Describe the shot (up to 1,500 characters).", { code: mod.code });
      }
      if (composeShotPrompt(b.prompt, preset).length > MAX_SHOT_PROMPT_CHARS) {
        const room = maxCustomerPromptChars(preset).toLocaleString("en-US");
        return err(400, `With this camera move, describe the shot in up to ${room} characters.`, { code: "prompt_too_long" });
      }
      const imageKey = b.imageKey ?? null;
      if (imageKey) {
        if (!d.storage || g.env.provider === "epoch") return err(400, "Start images can't be used here yet. Make the shot from a description instead.", { code: "start_image_unsupported" });
        if (!ownImageKey(imageKey, g.account.id)) return err(400, "Pick one of your own uploaded photos (JPG, PNG or WebP).", { code: "invalid_image" });
        const size = await d.storage.size(imageKey).catch(() => null);
        if (!size || size <= 0) return err(400, "That photo isn't stored any more. Upload it again.", { code: "invalid_image" });
        if (size > MAX_START_IMAGE_BYTES) return err(400, `Start images can be up to ${MAX_START_IMAGE_BYTES / 1024 / 1024} MB.`, { code: "image_too_large" });
        // SECURITY (part-C finding C-1a): owning the file isn't consent to animate the face in it — a
        // non-revoked character/consent record must exist for this exact key. See characters.ts.
        if (!(await imageHasConsent(d.characters ?? null, g.account.id, imageKey))) {
          return err(422, "This photo needs a saved AI character with recorded consent before it can be used to start a video. Create a character with it first.", { code: "consent_required" });
        }
      }
      const started = await d.store.start({
        userId: g.account.id, tier: tier.id, model: modelFor(tier.id, Boolean(imageKey), g.env.provider), prompt: b.prompt, imageKey, aspect: b.aspect as ShotAspect,
        durationS: b.durationS, costUsd: estimateUsd(tier.id, b.durationS, g.env.provider), dailyCapUsd: g.env.dailyUsd, monthlyCapUsd: g.env.monthlyUsd, requestId: b.requestId ?? null,
        preset, template,
      }); // prettier-ignore
      if (!started.ok) return refusal(started);
      if (!started.duplicate) {
        const shot = started.shot;
        d.later(async () => {
          await d.jobs.submit(shot);
        });
      }
      return json({ shot: publicShot(started.shot) }, started.duplicate ? 200 : 202);
    },

    /** GET /api/premium/shots/<id>: one of the customer's shots; asks the provider when it's had no news for a while. */
    async get(req: Request, id: string): Promise<Response> {
      const g = await gate(req);
      if (g instanceof Response) return g;
      if (!isRowId(id, "convex")) return notFound();
      const busy = limited(d, "read", g.account.id, 120);
      if (busy) return busy;
      const row = await d.store.get(id, g.account.id);
      if (!row) return notFound();
      return json({ shot: publicShot(await fresh(row)) });
    },

    /** GET /api/premium/shots/<id>/file: the finished MP4, for its owner only, with Range support (players seek). */
    async file(req: Request, id: string): Promise<Response> {
      const g = await gate(req);
      if (g instanceof Response) return g;
      if (!isRowId(id, "convex") || !d.storage) return notFound();
      const row = await d.store.get(id, g.account.id);
      if (!row || row.status !== "succeeded" || !row.result_key) return notFound();
      if (!row.result_key.startsWith(`results/${g.account.id}/shots/`) || row.result_key.includes("..")) return notFound();
      const range = req.headers.get("range");
      const file = await d.storage.open(row.result_key, range && /^bytes=\d*-\d*$/.test(range) ? range : null).catch(() => null);
      if (!file) return err(404, "The video file is no longer stored.");
      // every premium shot is AI-generated: said in the file name and a header (ai-video.ts AI_GENERATED_LABEL)
      const headers = new Headers({ "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "X-Era-AI-Generated": "true", ...NO_STORE });
      if (file.size) headers.set("Content-Length", String(file.size));
      if (file.contentRange) headers.set("Content-Range", file.contentRange);
      if (new URL(req.url).searchParams.get("download") === "1") headers.set("Content-Disposition", `attachment; filename="era-ai-generated-${id.slice(0, 8)}.mp4"`);
      return new Response(file.stream, { status: file.contentRange ? 206 : 200, headers });
    },

    /** GET /api/admin/premium: the switch, the caps and the estimated provider spend. Admins only (404 otherwise). */
    async admin(): Promise<Response> {
      const account = await d.account();
      if (!account?.isAdmin) return notFound();
      const env = d.env();
      const base = { enabled: env.enabled, keySet: env.provider === "epoch" ? Boolean(env.epoch) : Boolean(env.falKey), provider: env.provider, adminOnly: env.adminOnly, caps: { dailyUsd: env.dailyUsd, monthlyUsd: env.monthlyUsd } };
      if (!d.convex()) return json({ ...base, spend: null, note: "Premium shots need the Convex backend." });
      const spend = await d.store.spend().catch(() => null);
      return json({ ...base, spend });
    },
  };
}

export type PremiumRoutes = ReturnType<typeof createPremiumRoutes>;
