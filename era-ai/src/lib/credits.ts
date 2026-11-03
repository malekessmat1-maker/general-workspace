import type { MotionTypeId } from "../content/motion.ts";
import { CREDIT_TENTHS, creditsLabel, displayCredits } from "./claude/credits.ts";
import type { EffortTier } from "./claude/models.ts";

/**
 * Studio projects (/create, the API and MCP, made by our team) cost the same credits as VIVI jobs,
 * from the same balance: 10 stored tenths on Lite or Medium, 15 on High (40 and 60 display credits).
 * Length and website sample choice don't change the price.
 */
export const GENERATE_DURATIONS = [15, 30, 45, 60, 90] as const;

/** One motion type or any combination of them (the style test allows all three). */
export type MotionTypes = MotionTypeId | readonly MotionTypeId[];

/** Legacy helper kept for backward compatibility. */
export function isHeavyMotion(types: MotionTypes): boolean {
  const list: readonly MotionTypeId[] = typeof types === "string" ? [types] : types;
  return list.includes("type2") || list.includes("type3");
}

/** No free tier: new accounts start with 0 credits. */
export const FREE_SIGNUP_CREDITS = 0;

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

/** Credits, in tenths, for one project. Lite & Medium cost 10 tenths (1 credit); High (Opus) costs 15 tenths (1.5 credits). */
export function outputCreditsTenths(output: Output, motionTypes: MotionTypes = "type1", effort?: EffortTier): number {
  if (effort) return effort === "high" ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export;
  if (output === "motion") return CREDIT_TENTHS.opusExport;
  if (output === "director") return isHeavyMotion(motionTypes) ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export;
  return CREDIT_TENTHS.export;
}

/** The same, in display credits as customers see them (40 or 60; lib/claude/credits.ts). */
export const outputCredits = (output: Output, motionTypes: MotionTypes = "type1", effort?: EffortTier) =>
  displayCredits(outputCreditsTenths(output, motionTypes, effort));

/** What a project cost: new projects store tenths; older ones were in the retired per-minute credits. */
export function projectCostLabel(p: { credits: number; credits_tenths?: number | null }): string {
  if (p.credits_tenths != null) return p.credits_tenths ? creditsLabel(p.credits_tenths) : "Included";
  return p.credits ? `${p.credits} old studio credits` : "Included";
}
