import { epochToken } from "../epoch/token.ts";
import { EPOCH_MODELS } from "./epoch-video.ts";
import type { ShotAspect, ShotTier } from "./tiers.ts";

/**
 * SERVER ONLY (never import from a component): which provider model serves each premium tier, the inputs it takes,
 * its list price and the feature switch. Customers only ever see the tier names in tiers.ts.
 *
 * Plain module (no "server-only" marker) so node:test can load it; tests/premium.test.ts checks no client code imports it.
 *
 * Models (fal.ai queue API, checked against fal's model pages, 2026-11): Kling 4.0 only, for both tiers.
 *   premium  text  kling/v4/text-to-video  image  kling/v4/image-to-video   720p   $0.157 a second
 *   ultra    text  kling/v4/text-to-video  image  kling/v4/image-to-video   1080p  $0.235 a second
 * Inputs: prompt, duration (3-30 s), resolution (720p | 1080p); text also aspect_ratio (16:9 | 9:16 | 1:1 | 21:9),
 * image start_image_url (the shot takes the image's shape). Kling 4.0 makes no sound.
 *
 * Or Epoch, Era's own engine (PREMIUM_PROVIDER=epoch, or no FAL_KEY while Epoch is configured): Wan 2.2 on Modal, text
 * to video only (epoch-video.ts). Both tiers use Epoch's quality tier (the 14B model, fast mode) at 720p, upscaled to
 * 1080p; one H100, about $0.15 a second as a ceiling (a cold start is most of it). Customer prices (tiers.ts) are the same
 * whichever provider makes the shot.
 */
export type ShotProvider = "fal" | "epoch";

const KLING_4 = { text: "kling/v4/text-to-video", image: "kling/v4/image-to-video" } as const;

export const MODELS: Readonly<Record<ShotTier, { text: string; image: string; usdPerSecond: number; resolution: "720p" | "1080p" }>> = {
  premium: { ...KLING_4, usdPerSecond: 0.157, resolution: "720p" },
  ultra: { ...KLING_4, usdPerSecond: 0.235, resolution: "1080p" },
};

/** Epoch's GPU cost per generated second (estimates for the spend caps; Epoch keeps its own ceilings too). */
const EPOCH_USD_PER_SECOND: Record<ShotTier, number> = { premium: 0.15, ultra: 0.15 };

export function modelFor(tier: ShotTier, withImage: boolean, provider: ShotProvider = "fal"): string {
  if (provider === "epoch") return EPOCH_MODELS[tier];
  return withImage ? MODELS[tier].image : MODELS[tier].text;
}

/** Estimated provider cost of one shot (USD, rounded to the micro-dollar): what the spend caps add up. */
export function estimateUsd(tier: ShotTier, seconds: number, provider: ShotProvider = "fal"): number {
  const perSecond = provider === "epoch" ? EPOCH_USD_PER_SECOND[tier] : MODELS[tier].usdPerSecond;
  return Math.round(perSecond * seconds * 1e6) / 1e6;
}

export type ShotRequest = { tier: ShotTier; prompt: string; durationS: number; aspect: ShotAspect; imageUrl: string | null; provider?: ShotProvider };

/** The provider input for a shot (Kling 4.0 on fal; fal's own safety checks always apply). */
export function buildInput(r: ShotRequest): { model: string; input: Record<string, unknown> } {
  const model = modelFor(r.tier, Boolean(r.imageUrl), r.provider);
  const base = { prompt: r.prompt, duration: r.durationS, resolution: MODELS[r.tier].resolution };
  return r.imageUrl
    ? { model, input: { ...base, start_image_url: r.imageUrl } } // the shot takes the image's shape
    : { model, input: { ...base, aspect_ratio: r.aspect } };
}

export type PremiumEnv = {
  /** PREMIUM_VIDEO_ENABLED=true and the provider configured (FAL_KEY for fal; EPOCH_API_URL + EPOCH_SERVICE_TOKEN for Epoch). */
  enabled: boolean;
  falKey: string | null;
  /** PREMIUM_PROVIDER: "epoch" or "fal"; unset: fal when FAL_KEY is set, else Epoch when it is configured. */
  provider: ShotProvider;
  epoch: { url: string; token: string } | null;
  /** PREMIUM_VIDEO_ADMIN_ONLY: true unless set to "false" (pre-launch). */
  adminOnly: boolean;
  dailyUsd: number;
  monthlyUsd: number;
};

const usd = (raw: string | undefined, fallback: number) => {
  const n = Number(raw?.trim());
  return raw !== undefined && raw.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 100_000 ? n : fallback;
};

export function parsePremiumEnv(env: Record<string, string | undefined>): PremiumEnv {
  const falKey = env.FAL_KEY?.trim() || null;
  const url = env.EPOCH_API_URL?.trim() ?? "";
  const token = epochToken(env);
  const epoch = /^https:\/\//.test(url) && token ? { url, token } : null;
  const asked = env.PREMIUM_PROVIDER?.trim().toLowerCase();
  const provider: ShotProvider = asked === "epoch" || asked === "fal" ? asked : !falKey && epoch ? "epoch" : "fal";
  const ready = provider === "epoch" ? Boolean(epoch) : Boolean(falKey);
  return {
    enabled: env.PREMIUM_VIDEO_ENABLED?.trim().toLowerCase() === "true" && ready,
    falKey,
    provider,
    epoch,
    adminOnly: env.PREMIUM_VIDEO_ADMIN_ONLY?.trim().toLowerCase() !== "false",
    dailyUsd: usd(env.PREMIUM_DAILY_USD, 10),
    monthlyUsd: usd(env.PREMIUM_MONTHLY_USD, 30),
  };
}

