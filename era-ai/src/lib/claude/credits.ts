import { OPUS, type ClaudeModel, type JobType } from "./models.ts";

/**
 * Claude studio credits. Stored in tenths so 0.3 and 1.5 stay exact; the database
 * (server_claude_start_job) is the authority, these mirror it for quotes and display.
 */
export const CREDIT_TENTHS = { export: 10, opusExport: 15, revision: 3, analysis: 5 } as const;
export const FREE_REVISIONS_PER_EXPORT = 2;
export const DAILY_EXPORT_LIMIT = 5;

export function creditsFor(type: JobType, model: ClaudeModel, revisionsSoFar = 0): number {
  if (type === "revision") return revisionsSoFar < FREE_REVISIONS_PER_EXPORT ? 0 : CREDIT_TENTHS.revision;
  if (type === "analysis") return CREDIT_TENTHS.analysis;
  return model === OPUS ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export;
}

/** 15 → "1.5", 10 → "1", 3 → "0.3". */
export function formatCredits(tenths: number): string {
  return String(Math.round(tenths) / 10);
}

export type ClaudePlan = { id: "starter" | "pro"; name: string; priceUsd: number; billing: "one_time" | "monthly"; creditsTenths: number };

/** No free tier: credits come only from these plans (or an operator adjustment). */
export const CLAUDE_PLANS: readonly ClaudePlan[] = [
  { id: "starter", name: "Starter", priceUsd: 9, billing: "one_time", creditsTenths: 50 },
  { id: "pro", name: "Pro", priceUsd: 50, billing: "monthly", creditsTenths: 300 },
];
