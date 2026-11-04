import { displayCredits, tenthsFromDisplay } from "../claude/credits.ts";
import type { PlanFeature } from "../plan-features.ts";

/**
 * Premium AI video shots: what customers choose from and what it costs them. Safe for the browser and for Convex
 * (convex/rpc/premium.ts charges from these same numbers): tier names and prices only. Which model serves a tier, its
 * inputs and its provider cost are server-only (lib/premium/config.ts) and never shown to customers.
 *
 * Prices (owner-approved, 2026-11), in display credits (lib/claude/credits.ts; stored as tenths, ÷4):
 *   Premium            24 credits a second: 5 s = 120, 10 s = 240           (plan feature ai_shots, Sequence and above)
 *   Ultra (with sound) 40 credits a second: 4 s = 160, 6 s = 240, 8 s = 320  (plan feature ai_shots_top, Feature and above)
 */
export type ShotTier = "premium" | "ultra";
export type ShotAspect = "9:16" | "16:9" | "1:1";

export type TierInfo = {
  id: ShotTier;
  label: string;
  /** A short line under the label. */
  hint: string;
  displayPerSecond: number;
  durations: readonly number[];
  aspects: readonly ShotAspect[];
  /** Whether the shot comes with generated sound. */
  audio: boolean;
  feature: PlanFeature;
};

export const SHOT_TIERS: Readonly<Record<ShotTier, TierInfo>> = {
  premium: {
    id: "premium", label: "Premium", hint: "Cinematic motion, no sound", displayPerSecond: 24, durations: [5, 10], aspects: ["9:16", "16:9", "1:1"],
    audio: false, feature: "ai_shots",
  },
  ultra: {
    id: "ultra", label: "Ultra", hint: "Our best quality, 1080p, with sound", displayPerSecond: 40, durations: [4, 6, 8], aspects: ["9:16", "16:9"],
    audio: true, feature: "ai_shots_top",
  },
};

export const SHOT_TIER_IDS: readonly ShotTier[] = ["premium", "ultra"];
export const MAX_SHOT_PROMPT_CHARS = 1_500;
/** Shots one customer may have in progress at once (also enforced in convex/rpc/premium.ts). */
export const MAX_SHOTS_IN_FLIGHT = 3;

export const isShotTier = (v: unknown): v is ShotTier => v === "premium" || v === "ultra";

/** Whether a duration (seconds) is offered for a tier. */
export function validDuration(tier: ShotTier, seconds: number): boolean {
  return SHOT_TIERS[tier].durations.includes(seconds);
}

/** Display credits a shot costs: Premium 5 s → 120, Ultra 8 s → 320. */
export function shotDisplayCredits(tier: ShotTier, seconds: number): number {
  return SHOT_TIERS[tier].displayPerSecond * seconds;
}

/** Stored tenths a shot is charged (what the database charges): Premium 5 s → 30, Ultra 8 s → 80. */
export function shotTenths(tier: ShotTier, seconds: number): number {
  const tenths = tenthsFromDisplay(shotDisplayCredits(tier, seconds));
  // every offered price divides evenly by 4; keep it that way so customers are charged exactly what they were shown
  if (displayCredits(tenths) !== shotDisplayCredits(tier, seconds)) throw new Error("shot price must be a whole number of tenths");
  return tenths;
}
