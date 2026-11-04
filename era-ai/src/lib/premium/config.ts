import type { ShotAspect, ShotTier } from "./tiers.ts";

/**
 * SERVER ONLY (never import from a component): which provider model serves each premium tier, the inputs it takes,
 * its list price and the feature switch. Customers only ever see the tier names in tiers.ts.
 *
 * Plain module (no "server-only" marker) so node:test can load it; tests/premium.test.ts checks no client code imports it.
 *
 * Models (fal.ai queue API, verified against fal's OpenAPI, 2026-11):
 *   premium  text  fal-ai/kling-video/v3/standard/text-to-video    image  fal-ai/kling-video/v3/standard/image-to-video
 *   ultra    text  fal-ai/veo3.1/fast                              image  fal-ai/veo3.1/fast/image-to-video
 */

export const MODELS: Readonly<Record<ShotTier, { text: string; image: string; usdPerSecond: number }>> = {
  // Kling v3 standard, without audio: $0.084 a second
  premium: { text: "fal-ai/kling-video/v3/standard/text-to-video", image: "fal-ai/kling-video/v3/standard/image-to-video", usdPerSecond: 0.084 },
  // Veo 3.1 fast with audio, 720p / 1080p: $0.15 a second
  ultra: { text: "fal-ai/veo3.1/fast", image: "fal-ai/veo3.1/fast/image-to-video", usdPerSecond: 0.15 },
};

export function modelFor(tier: ShotTier, withImage: boolean): string {
  return withImage ? MODELS[tier].image : MODELS[tier].text;
}

/** Estimated provider cost of one shot (USD, rounded to the micro-dollar): what the spend caps add up. */
export function estimateUsd(tier: ShotTier, seconds: number): number {
  return Math.round(MODELS[tier].usdPerSecond * seconds * 1e6) / 1e6;
}

export type ShotRequest = { tier: ShotTier; prompt: string; durationS: number; aspect: ShotAspect; imageUrl: string | null };

/** The provider input for a shot. Provider safety checks always stay on. */
export function buildInput(r: ShotRequest): { model: string; input: Record<string, unknown> } {
  const model = modelFor(r.tier, Boolean(r.imageUrl));
  if (r.tier === "premium") {
    const base = { prompt: r.prompt, duration: String(r.durationS), generate_audio: false, enable_safety_checker: true };
    return r.imageUrl
      ? { model, input: { ...base, start_image_url: r.imageUrl } } // the aspect comes from the image
      : { model, input: { ...base, aspect_ratio: r.aspect, negative_prompt: "blur, distort, and low quality" } };
  }
  const base = { prompt: r.prompt, duration: `${r.durationS}s`, resolution: "1080p", generate_audio: true, safety_tolerance: "2" };
  const aspect = r.aspect === "1:1" ? "9:16" : r.aspect; // Ultra offers 16:9 and 9:16 only (tiers.ts)
  return r.imageUrl
    ? { model, input: { ...base, image_url: r.imageUrl, aspect_ratio: "auto" } }
    : { model, input: { ...base, aspect_ratio: aspect, auto_fix: true } };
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

