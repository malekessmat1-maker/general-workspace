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
// The own-key "save 30%" banner was dropped from the approved pricing card (2026-11); the own-key feature itself keeps
// working for the plans in BYOK_PLANS.

export function creditsFor(type: JobType, model: ClaudeModel, revisionsSoFar = 0): number {
  if (type === "revision") return revisionsSoFar < FREE_REVISIONS_PER_EXPORT ? 0 : CREDIT_TENTHS.revision;
  if (type === "analysis") return CREDIT_TENTHS.analysis;
  return model === OPUS ? CREDIT_TENTHS.opusExport : CREDIT_TENTHS.export;
}

/**
 * STORED units, for admin screens and the legal pages only: 15 → "1.5", 10 → "1", 3 → "0.3".
 * Customers see display credits (formatDisplayCredits) instead.
 */
export function formatCredits(tenths: number): string {
  return String(Math.round(tenths) / 10);
}

/**
 * DISPLAY SCALE (owner-approved pricing, 2026-11). Credits are stored, charged and refunded in tenths of a credit
 * (claude_credit_ledger, claude_wallets, every database function). Customers see them 40× bigger, so the same money
 * buys the same output:
 *
 *   1 stored credit = 10 stored tenths = 40 display credits      (so 1 tenth = 4 display credits)
 *
 * This is the ONLY place the factor lives. Every customer-facing credit number goes through these helpers;
 * nothing in the database changes.
 */
export const DISPLAY_CREDITS_PER_CREDIT = 40;
export const DISPLAY_CREDITS_PER_TENTH = DISPLAY_CREDITS_PER_CREDIT / 10;

/** Stored tenths → display credits: 10 → 40, 15 → 60, 5 → 20, 3 → 12. Always a whole number. */
export function displayCredits(tenths: number): number {
  if (!Number.isFinite(tenths)) return 0;
  return Math.round(tenths) * DISPLAY_CREDITS_PER_TENTH;
}

/** Stored whole credits (e.g. a plan's 10, or 1.5 for an export) → display credits: 10 → 400, 1.5 → 60. */
export function displayCreditsFromStored(credits: number): number {
  return displayCredits(Math.round(credits * 10));
}

/** Display credits → stored tenths (for inputs typed in display credits): 40 → 10, 60 → 15. Rounds to the nearest tenth. */
export function tenthsFromDisplay(display: number): number {
  return Math.round(display / DISPLAY_CREDITS_PER_TENTH);
}

/** "2,560" — a display amount for stored tenths. */
export function formatDisplayCredits(tenths: number): string {
  return displayCredits(tenths).toLocaleString("en-US");
}

/** "40 credits", "1 credit", "0 credits" — for stored tenths. */
export function creditsLabel(tenths: number): string {
  const n = displayCredits(tenths);
  return `${n.toLocaleString("en-US")} ${n === 1 ? "credit" : "credits"}`;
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
