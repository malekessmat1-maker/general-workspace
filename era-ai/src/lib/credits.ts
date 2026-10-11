import { creditRates } from "@/content/pricing";
import type { MotionTypeId } from "@/content/motion";

/** CLIENT-APPROVAL: credits per second for videos generated from a prompt alone. */
export const GENERATE_CREDITS_PER_SECOND = 3;
export const GENERATE_DURATIONS = [15, 30, 45, 60, 90] as const;
export const MIN_PROJECT_CREDITS = 10;

/** Credits for editing uploaded footage: captions + chosen motion type, per started minute of footage. */
export function editCredits(totalSeconds: number, motionType: MotionTypeId = "type1"): number {
  const perMinute = creditRates.captions + creditRates[motionType];
  return Math.max(MIN_PROJECT_CREDITS, Math.ceil((totalSeconds / 60) * perMinute));
}

/** Credits for generating a new video from a prompt. */
export function generateCredits(seconds: number): number {
  return Math.max(MIN_PROJECT_CREDITS, Math.ceil(seconds * GENERATE_CREDITS_PER_SECOND));
}

export const FREE_SIGNUP_CREDITS = 80;
