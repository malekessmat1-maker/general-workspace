import { plans, type PlanId } from "../../content/plans.ts";
import { OPUS, type ClaudeModel, type JobType } from "./models.ts";

/**
 * Claude studio credits. Stored in tenths so 0.3 and 1.5 stay exact; the database
 * (server_claude_start_job) is the authority, these mirror it for quotes and display.
 */
export const CREDIT_TENTHS = { export: 10, opusExport: 15, revision: 5, analysis: 5 } as const;
export const FREE_REVISIONS_PER_EXPORT = 2;
/** Exports a customer can start per UTC day, by plan (mirrors claude.export_limit). BYOK exports don't count. */
export const DAILY_EXPORT_LIMITS: Readonly<Record<PlanId, number>> = { take: 3, scene: 5, sequence: 10, feature: 25, studio: 60 };
/** For an account with credits but no plan (added by hand). */
export const NO_PLAN_EXPORT_LIMIT = 3;
/** Plans that may run jobs on the customer's own Anthropic key. */
export const BYOK_PLANS: readonly PlanId[] = ["sequence", "feature", "studio"];
/** Plans whose pricing card and settings carry the own-key banner (owner's copy, 2026-10-20). */
export const BYOK_BANNER_PLANS: readonly PlanId[] = ["feature", "studio"];
export const BYOK_BANNER = "Use your own Claude key — save 30%";

export function creditsFor(type: JobType, model: ClaudeModel, revisionsSoFar = 0): number {
  if (type === "revision") return revisionsSoFar < FREE_REVISIONS_PER_EXPORT ? 0 : CREDIT_TENTHS.revision;
  if (type === "analysis") return CREDIT_TENTHS.analysis;
  return model === OPUS ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export;
}

/** 15 → "1.5", 10 → "1", 3 → "0.3". */
export function formatCredits(tenths: number): string {
  return String(Math.round(tenths) / 10);
}

export type ClaudePlan = { id: PlanId; name: string; priceUsd: number; billing: "monthly"; creditsTenths: number; exportsPerDay: number; byok: boolean };

/** No free tier: credits come only from the five monthly plans (or an operator adjustment). Mirrors claude.plan_tenths. */
export const CLAUDE_PLANS: readonly ClaudePlan[] = plans.map((p) => ({
  id: p.id,
  name: p.name,
  priceUsd: (p.priceCents ?? 0) / 100,
  billing: "monthly",
  creditsTenths: (p.credits ?? 0) * 10,
  exportsPerDay: DAILY_EXPORT_LIMITS[p.id],
  byok: BYOK_PLANS.includes(p.id),
}));
