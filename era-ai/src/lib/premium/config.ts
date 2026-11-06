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
 */

const KLING_4 = { text: "kling/v4/text-to-video", image: "kling/v4/image-to-video" } as const;

export const MODELS: Readonly<Record<ShotTier, { text: string; image: string; usdPerSecond: number; resolution: "720p" | "1080p" }>> = {
  premium: { ...KLING_4, usdPerSecond: 0.157, resolution: "720p" },
  ultra: { ...KLING_4, usdPerSecond: 0.235, resolution: "1080p" },
};

export function modelFor(tier: ShotTier, withImage: boolean): string {
  return withImage ? MODELS[tier].image : MODELS[tier].text;
}

/** Estimated provider cost of one shot (USD, rounded to the micro-dollar): what the spend caps add up. */
export function estimateUsd(tier: ShotTier, seconds: number): number {
  return Math.round(MODELS[tier].usdPerSecond * seconds * 1e6) / 1e6;
}

export type ShotRequest = { tier: ShotTier; prompt: string; durationS: number; aspect: ShotAspect; imageUrl: string | null };

/** The provider input for a shot (Kling 4.0 on fal; fal's own safety checks always apply). */
export function buildInput(r: ShotRequest): { model: string; input: Record<string, unknown> } {
  const model = modelFor(r.tier, Boolean(r.imageUrl));
  const base = { prompt: r.prompt, duration: r.durationS, resolution: MODELS[r.tier].resolution };
  return r.imageUrl
    ? { model, input: { ...base, start_image_url: r.imageUrl } } // the shot takes the image's shape
    : { model, input: { ...base, aspect_ratio: r.aspect } };
}

export type PremiumEnv = {
  /** PREMIUM_VIDEO_ENABLED=true and FAL_KEY set. */
  enabled: boolean;
  falKey: string | null;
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
  return {
    enabled: env.PREMIUM_VIDEO_ENABLED?.trim().toLowerCase() === "true" && Boolean(falKey),
    falKey,
    adminOnly: env.PREMIUM_VIDEO_ADMIN_ONLY?.trim().toLowerCase() !== "false",
    dailyUsd: usd(env.PREMIUM_DAILY_USD, 10),
    monthlyUsd: usd(env.PREMIUM_MONTHLY_USD, 30),
  };
}

