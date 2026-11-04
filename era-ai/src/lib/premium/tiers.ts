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

/** The largest start image a customer may give a shot (JPG, PNG or WebP). */
export const MAX_START_IMAGE_BYTES = 8 * 1024 * 1024;
export const START_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

// ── camera moves and templates ─────────────────────────────────────────────
//
// Both only shape the prompt and the panel's defaults: the price is always the tier's per-second price × the length
// (shotTenths above), whatever preset or template is picked. The server validates the ids against these lists.

export type ShotPresetId =
  | "dolly_in" | "dolly_out" | "orbit" | "crane_up" | "drone_flyover" | "handheld" | "slow_motion" | "static_tripod" | "product_turntable"; // prettier-ignore

export type ShotPreset = {
  id: ShotPresetId;
  label: string;
  hint: string;
  /** The camera direction added to the customer's prompt (English, sent to the model). */
  instruction: string;
};

export const SHOT_PRESETS: readonly ShotPreset[] = [
  { id: "dolly_in", label: "Dolly in", hint: "The camera glides slowly toward the subject", instruction: "Slow, smooth dolly-in toward the subject." },
  { id: "dolly_out", label: "Dolly out", hint: "The camera pulls back to reveal the scene", instruction: "Slow, smooth dolly-out pulling back to reveal the scene." },
  { id: "orbit", label: "Orbit", hint: "The camera circles around the subject", instruction: "The camera orbits smoothly around the subject, keeping it centred." },
  { id: "crane_up", label: "Crane up", hint: "The camera rises up and over", instruction: "Crane shot: the camera rises smoothly upward, revealing more of the scene." },
  { id: "drone_flyover", label: "Drone fly-over", hint: "A high aerial pass over the scene", instruction: "Aerial drone shot flying smoothly forward over the scene from above." },
  { id: "handheld", label: "Handheld", hint: "Natural, slightly shaky, close to the action", instruction: "Handheld camera with subtle natural shake, close to the action." },
  { id: "slow_motion", label: "Slow motion", hint: "Movement slowed down, every detail visible", instruction: "Slow-motion footage, movement slowed down with fine detail." },
  { id: "static_tripod", label: "Static tripod", hint: "A locked-off camera, only the subject moves", instruction: "Static locked-off tripod shot, the camera does not move." },
  { id: "product_turntable", label: "Product turntable", hint: "The product turns slowly on a clean surface", instruction: "Product turntable: the product rotates slowly on a clean surface, the camera stays still." },
];

export type ShotTemplateId = "product_ad" | "ugc" | "shorts_hook" | "cinematic_broll" | "real_estate";

export type ShotTemplate = {
  id: ShotTemplateId;
  label: string;
  hint: string;
  aspect: ShotAspect;
  durationS: number;
  /** The suggested quality; the customer can change it (and the price follows the tier they pick). */
  tier: ShotTier;
  /** The suggested camera move, if any. */
  preset: ShotPresetId | null;
  /** A starting prompt the customer edits. */
  scaffold: string;
};

export const SHOT_TEMPLATES: readonly ShotTemplate[] = [
  {
    id: "product_ad", label: "Product ad", hint: "A hero shot of your product", aspect: "1:1", durationS: 5, tier: "premium", preset: "product_turntable",
    scaffold: "Hero shot of [your product] on [a surface], soft studio light, clean background, crisp reflections, premium look.",
  },
  {
    id: "ugc", label: "UGC style", hint: "Phone-filmed, natural light", aspect: "9:16", durationS: 5, tier: "premium", preset: "handheld",
    scaffold: "Filmed on a phone in natural daylight: [a person] [using your product] at [home / a café], casual and authentic.",
  },
  {
    id: "shorts_hook", label: "Shorts hook", hint: "Bold, fast first second", aspect: "9:16", durationS: 5, tier: "premium", preset: "dolly_in",
    scaffold: "Bold, eye-catching opening: [a striking subject] [doing something surprising], vivid colours, fast action from the first second.",
  },
  {
    id: "cinematic_broll", label: "Cinematic b-roll", hint: "Moody, filmic cutaway footage", aspect: "16:9", durationS: 8, tier: "ultra", preset: "slow_motion",
    scaffold: "Cinematic b-roll of [a place or detail], golden-hour light, shallow depth of field, film grain, rich colour grade.",
  },
  {
    id: "real_estate", label: "Real-estate walkthrough", hint: "A smooth walk through a space", aspect: "16:9", durationS: 10, tier: "premium", preset: "dolly_in",
    scaffold: "Smooth walkthrough of [a bright, modern living room / the property], wide angle, natural light through large windows, tidy and inviting.",
  },
];

export const SHOT_PRESET_IDS: readonly ShotPresetId[] = SHOT_PRESETS.map((p) => p.id);
export const SHOT_TEMPLATE_IDS: readonly ShotTemplateId[] = SHOT_TEMPLATES.map((t) => t.id);
export const isShotPreset = (v: unknown): v is ShotPresetId => typeof v === "string" && (SHOT_PRESET_IDS as readonly string[]).includes(v);
export const isShotTemplate = (v: unknown): v is ShotTemplateId => typeof v === "string" && (SHOT_TEMPLATE_IDS as readonly string[]).includes(v);
export const shotPreset = (id: string | null | undefined) => SHOT_PRESETS.find((p) => p.id === id) ?? null;
export const shotTemplate = (id: string | null | undefined) => SHOT_TEMPLATES.find((t) => t.id === id) ?? null;

/**
 * The prompt the model gets: the customer's text, then the camera move's direction. The result must stay within
 * MAX_SHOT_PROMPT_CHARS (checked by the route and by Convex); maxCustomerPromptChars says how much room that leaves.
 */
export function composeShotPrompt(prompt: string, preset: string | null | undefined): string {
  const text = prompt.trim();
  const p = shotPreset(preset);
  return p ? `${text}\n\nCamera: ${p.instruction}` : text;
}

/** How long the customer's own text may be with this camera move. */
export function maxCustomerPromptChars(preset: string | null | undefined): number {
  return MAX_SHOT_PROMPT_CHARS - (composeShotPrompt("", preset).length);
}
