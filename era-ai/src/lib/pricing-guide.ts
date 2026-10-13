/**
 * Plain-language pricing, computed from the real rates in content/pricing.ts and lib/credits.ts so
 * every page explains the same numbers. Nothing here changes a price.
 *
 * Two billing bases exist:
 * - output length: videos made from an idea and animated graphics are charged on the length of the
 *   finished video you choose;
 * - input length: edits of your footage are charged on the length of the footage you upload.
 */
import { type CreditPack, creditPacks, creditRates } from "../content/pricing.ts";
import type { MotionTypeId } from "../content/motion.ts";
import { FREE_SIGNUP_CREDITS, GENERATE_CREDITS_PER_SECOND, MIN_PROJECT_CREDITS, getOutput, outputCredits, type Output } from "./credits.ts";

export type Basis = "output" | "input";

export const billingBasis = (output: Output): Basis => (getOutput(output).mode === "generate" ? "output" : "input");

export const basisText: Record<Basis, string> = {
  output: "Charged on the length of the finished video you choose (minimum 10 credits).",
  input: "Charged on the total length of the footage you upload, to the second (minimum 10 credits).",
};

/** Credits per minute of uploaded footage for each kind of edit (input-length billing). */
export function editRatePerMinute(output: Output, motion: MotionTypeId = "type1"): number {
  if (output === "cut") return creditRates.captions;
  if (output === "retention") return creditRates.captions + creditRates.retention;
  if (output === "director") return creditRates.captions + creditRates[motion];
  throw new Error(`${output} is billed on output length`);
}

export type PriceExample = { id: string; label: string; output: Output; seconds: number; motion?: MotionTypeId; credits: number; basis: Basis };

const example = (id: string, label: string, output: Output, seconds: number, motion?: MotionTypeId): PriceExample => ({
  id,
  label,
  output,
  seconds,
  motion,
  credits: outputCredits(output, seconds, motion ?? "type1"),
  basis: billingBasis(output),
});

/** Worked examples shown on pricing, the homepage and the composer. */
export const priceExamples: readonly PriceExample[] = [
  example("idea-15", "A 15-second video from an idea", "motion", 15),
  example("idea-30", "A 30-second video from an idea", "motion", 30),
  example("graphic-10", "A 10-second animated graphic", "graphic", 10),
  example("cut-3m", "3 minutes of footage, cut and captioned", "cut", 180),
  example("director-1m", "1 minute of footage with captions and pop-ups", "director", 60, "type1"),
  example("retention-1m", "1 minute of footage, retention-edited", "retention", 60),
];

export const getExample = (id: string) => priceExamples.find((e) => e.id === id)!;

/** Whole minutes of footage a credit amount covers for an edit (rounded down). */
export const footageMinutes = (credits: number, output: Output, motion?: MotionTypeId) => Math.floor(credits / editRatePerMinute(output, motion));

/** Concrete things a credit amount buys, each tied to one mode and one length. */
export function whatCreditsBuy(credits: number): string[] {
  const idea15 = getExample("idea-15").credits;
  const lines = [
    `${Math.floor(credits / idea15)} × 15-second videos from an idea (${idea15} credits each)`,
    `about ${footageMinutes(credits, "cut")} minutes of footage cut and captioned (${editRatePerMinute("cut")} credits a minute)`,
    `about ${footageMinutes(credits, "director", "type1")} minutes of footage with pop-ups (${editRatePerMinute("director", "type1")} a minute)`,
    `about ${footageMinutes(credits, "retention")} minutes of footage retention-edited (${editRatePerMinute("retention")} a minute)`,
  ];
  return lines;
}

/** What the welcome allowance covers, as examples that genuinely fit inside it. */
export function freeAllowanceExamples(credits = FREE_SIGNUP_CREDITS): string[] {
  const idea15 = getExample("idea-15").credits;
  const graphic10 = getExample("graphic-10").credits;
  const out: string[] = [];
  if (idea15 + graphic10 <= credits) out.push(`a 15-second video from an idea and a 10-second graphic (${idea15} + ${graphic10} credits)`);
  else if (idea15 <= credits) out.push(`a 15-second video from an idea (${idea15} credits)`);
  out.push(`about ${footageMinutes(credits, "cut")} minutes of footage cut and captioned`);
  if (editRatePerMinute("retention") <= credits) out.push(`up to ${footageMinutes(credits, "retention")} minute of footage retention-edited`);
  return out;
}

/**
 * The composer's estimate. Same precedence as the server (lib/projects.ts): motion chosen in the
 * composer, else the Style Test brief's motion types, else Pop-ups. Footage edits need the footage
 * length; until it's known there is no total (null).
 */
export function estimateFor(args: {
  output: Output;
  durationSeconds: number;
  footageSeconds: number;
  chosenTypes?: readonly MotionTypeId[];
  briefTypes?: readonly MotionTypeId[];
}): number | null {
  const types = args.chosenTypes ?? args.briefTypes ?? (["type1"] as const);
  if (getOutput(args.output).mode === "generate") return outputCredits(args.output, args.durationSeconds);
  return args.footageSeconds > 0 ? outputCredits(args.output, args.footageSeconds, types) : null;
}

/** What happens when a balance can't cover a job: nothing is charged and the job doesn't start. */
export function shortfall(balance: number, cost: number): number {
  return Math.max(0, cost - balance);
}

/** One-line summary for a pack card, derived from the rates. */
export function packSummary(pack: CreditPack): string {
  const idea15 = getExample("idea-15").credits;
  return `${Math.floor(pack.credits / idea15)} fifteen-second videos, or about ${footageMinutes(pack.credits, "cut")} minutes of footage cut and captioned.`;
}

export { FREE_SIGNUP_CREDITS, GENERATE_CREDITS_PER_SECOND, MIN_PROJECT_CREDITS, creditPacks };
