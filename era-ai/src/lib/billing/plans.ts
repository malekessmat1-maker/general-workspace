import { plans as catalogue, type PlanConfig, type PlanId } from "../../content/plans.ts";
import { minutesToQuarters } from "./units.ts";

/**
 * Which plans can be sold, from trusted server-side configuration only: the
 * catalogue in content/plans.ts plus each plan's Lemon Squeezy variant from the
 * environment. A plan with any value missing stays disabled and is never sold.
 */

/** What the ledger stores for a plan (export amounts in quarter-minutes). */
export type PlanTerms = { id: PlanId; generation: number; export: number; generation_rollover: number; export_rollover: number };

export type ResolvedPlan = PlanConfig & {
  variantId: string | null;
  ready: boolean;
  /** Human-readable list of what still has to be configured. */
  missing: string[];
  terms: PlanTerms | null;
};

export const variantEnvName = (id: PlanId) => `LEMONSQUEEZY_VARIANT_${id.toUpperCase()}`;

const positiveCents = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;
const wholeCount = (n: unknown, min: number): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= min;

export function resolvePlans(env: Record<string, string | undefined>, list: readonly PlanConfig[] = catalogue): ResolvedPlan[] {
  const variants = list.map((p) => (env[variantEnvName(p.id)] ?? "").trim());
  return list.map((p, i) => {
    const missing: string[] = [];
    if (!positiveCents(p.priceCents)) missing.push("price");
    if (p.interval !== "month" && p.interval !== "year") missing.push("billing interval");
    if (!wholeCount(p.generationCredits, 1)) missing.push("generation credits per period");
    const exportQ = p.exportMinutes === null ? null : minutesToQuarters(p.exportMinutes);
    if (exportQ === null) missing.push("export minutes per period (multiples of 0.25)");
    if (!wholeCount(p.generationRolloverLimit, 0)) missing.push("generation rollover limit");
    const exportRolloverQ = p.exportRolloverMinutes === null ? null : minutesToQuarters(p.exportRolloverMinutes);
    if (exportRolloverQ === null) missing.push("export rollover limit (minutes, multiples of 0.25)");
    const variantId = /^\d{1,12}$/.test(variants[i]) ? variants[i] : null;
    if (!variantId) missing.push(`Lemon Squeezy variant (${variantEnvName(p.id)})`);
    else if (variants.filter((v) => v === variantId).length > 1) missing.push("its own Lemon Squeezy variant (another plan uses the same one)");
    const ready = missing.length === 0;
    return {
      ...p,
      variantId,
      ready,
      missing,
      terms: ready
        ? { id: p.id, generation: p.generationCredits!, export: exportQ!, generation_rollover: p.generationRolloverLimit!, export_rollover: exportRolloverQ! }
        : null,
    };
  });
}

export const readyPlans = (resolved: readonly ResolvedPlan[]) => resolved.filter((p) => p.ready);

export const planById = (resolved: readonly ResolvedPlan[], id: string | null | undefined) => resolved.find((p) => p.id === id) ?? null;

/** The plan a Lemon Squeezy variant belongs to (ready plans only). */
export const planForVariant = (resolved: readonly ResolvedPlan[], variantId: string | number | null | undefined) =>
  variantId === null || variantId === undefined ? null : (resolved.find((p) => p.ready && p.variantId === String(variantId)) ?? null);

/**
 * Upgrades Era can sell from `currentId`: ready plans on the same billing interval
 * (a different interval would move the billing date), costing more, with at least
 * as much of both allowances. Downgrades are not offered: no downgrade policy is configured.
 */
export function upgradesFrom(resolved: readonly ResolvedPlan[], currentId: string | null): ResolvedPlan[] {
  const current = planById(resolved, currentId);
  if (!current?.terms) return [];
  return resolved.filter(
    (p) =>
      p.ready &&
      p.id !== current.id &&
      p.interval === current.interval &&
      p.priceCents! > current.priceCents! &&
      p.terms!.generation >= current.terms!.generation &&
      p.terms!.export >= current.terms!.export,
  );
}
