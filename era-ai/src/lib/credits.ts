import { creditRates } from "@/content/pricing";
import type { MotionTypeId } from "@/content/motion";

/** CLIENT-APPROVAL: credits per second for videos generated from a prompt alone. */
export const GENERATE_CREDITS_PER_SECOND = 3;
export const GENERATE_DURATIONS = [15, 30, 45, 60, 90] as const;
export const MIN_PROJECT_CREDITS = 10;

/** One motion type or any combination of them (the style test allows all three). */
export type MotionTypes = MotionTypeId | readonly MotionTypeId[];

/**
 * Motion credits per minute for a selection: the most intensive selected type. Combining types
 * doesn't stack charges — Hybrid already mixes pop-ups and full motion.
 * CLIENT-APPROVAL: confirm this rule for combined selections.
 */
export function motionRate(types: MotionTypes): number {
  const list = typeof types === "string" ? [types] : types.length ? types : (["type1"] as const);
  return Math.max(...list.map((t) => creditRates[t]));
}

/** Credits for editing uploaded footage: captions + chosen motion type(s), per started minute of footage. */
export function editCredits(totalSeconds: number, motionTypes: MotionTypes = "type1"): number {
  const perMinute = creditRates.captions + motionRate(motionTypes);
  return Math.max(MIN_PROJECT_CREDITS, Math.ceil((totalSeconds / 60) * perMinute));
}

/** Credits for generating a new video from a prompt. */
export function generateCredits(seconds: number): number {
  return Math.max(MIN_PROJECT_CREDITS, Math.ceil(seconds * GENERATE_CREDITS_PER_SECOND));
}

/** No free tier: new accounts start with 0 credits (private.settings.free_signup_credits = 0). */
export const FREE_SIGNUP_CREDITS = 0;

/**
 * CLIENT-APPROVAL: credits for one further edit of a finished generated video
 * (a new version). Set to the existing project minimum until you choose a price.
 */
export const REVISION_CREDITS = MIN_PROJECT_CREDITS;

/** Credits for retention editing: captions + the retention rate, per started minute of footage. */
export function retentionCredits(totalSeconds: number): number {
  return Math.max(MIN_PROJECT_CREDITS, Math.ceil((totalSeconds / 60) * (creditRates.captions + creditRates.retention)));
}

/** Credits for a straight edit: cut, captions and colour, no motion graphics. */
export function cutCredits(totalSeconds: number): number {
  return Math.max(MIN_PROJECT_CREDITS, Math.ceil((totalSeconds / 60) * creditRates.captions));
}

/** Lengths offered for a single animated graphic (lower third, stat card, end card…). */
export const GRAPHIC_DURATIONS = [5, 10, 15] as const;

/** VIVI 2.0 is Era's video model; it powers every output below. */
export const MODEL_NAME = "VIVI 2.0";

/**
 * What the user asks VIVI to make. The two "generate" outputs start from a
 * prompt; the three "edit" outputs need footage.
 */
export type Output = "motion" | "director" | "retention" | "graphic" | "cut";

export const OUTPUT_IDS = ["motion", "director", "retention", "graphic", "cut"] as const satisfies readonly Output[];

export const outputs: readonly { id: Output; mode: "generate" | "edit"; name: string; hint: string; prefix: string }[] = [
  { id: "motion", mode: "generate", name: "Motion graphics", hint: "A full animated video from your prompt", prefix: "Motion graphics" },
  { id: "director", mode: "edit", name: "AI Director", hint: "Your footage, cut with captions and motion", prefix: "AI Director" },
  { id: "retention", mode: "edit", name: "Retention editing", hint: "Paced to keep people watching to the end", prefix: "Retention edit" },
  { id: "graphic", mode: "generate", name: "Single graphic", hint: "One animated element for your own edit", prefix: "Single graphic" },
  { id: "cut", mode: "edit", name: "Just edit my video", hint: "Clean cut, captions and colour", prefix: "Edit" },
] as const;

export const getOutput = (id: Output) => outputs.find((o) => o.id === id)!;

/** Lengths the user can pick for a generated output. */
export const durationsFor = (output: Output): readonly number[] => (output === "graphic" ? GRAPHIC_DURATIONS : GENERATE_DURATIONS);

/** One price for every output: the composer, the API preview and the server all use it. */
export function outputCredits(output: Output, seconds: number, motionTypes: MotionTypes = "type1"): number {
  if (output === "director") return editCredits(seconds, motionTypes);
  if (output === "retention") return retentionCredits(seconds);
  if (output === "cut") return cutCredits(seconds);
  return generateCredits(seconds);
}
