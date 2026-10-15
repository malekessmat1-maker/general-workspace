import { plans as catalogue, type PlanConfig, type PlanId } from "../../content/plans.ts";
import { minutesToQuarters } from "./units.ts";

/**
 * Which plans can be sold, from trusted server-side configuration only: the
 * catalogue in content/plans.ts plus each plan's price reference at the payment
 * provider (BILLING_PRICE_<ID>) from the environment. A plan with any value
 * missing stays disabled and is never sold. No provider is assumed: the price
 * reference is whatever id the selected provider gives the recurring price.
 */

/** What the ledger stores for a plan (export amounts in quarter-minutes). */
export type PlanTerms = { id: PlanId; generation: number; export: number; generation_rollover: number; export_rollover: number };

export type ResolvedPlan = PlanConfig & {
  /** The recurring price's id at the payment provider. */
  priceRef: string | null;
  ready: boolean;
  /** Human-readable list of what still has to be configured. */
  missing: string[];
  terms: PlanTerms | null;
};

export const priceEnvName = (id: PlanId) => `BILLING_PRICE_${id.toUpperCase()}`;

/** Provider price ids are short opaque tokens (e.g. `price_…`, `pri_…`, digits). */
const PRICE_REF = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;

const positiveCents = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;
const wholeCount = (n: unknown, min: number): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= min;

export function resolvePlans(env: Record<string, string | undefined>, list: readonly PlanConfig[] = catalogue): ResolvedPlan[] {
  const prices = list.map((p) => (env[priceEnvName(p.id)] ?? "").trim());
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
    const priceRef = PRICE_REF.test(prices[i]) ? prices[i] : null;
    if (!priceRef) missing.push(`price reference at the payment provider (${priceEnvName(p.id)})`);
    else if (prices.filter((v) => v === priceRef).length > 1) missing.push("its own price reference (another plan uses the same one)");
    const ready = missing.length === 0;
    return {
      ...p,
      priceRef,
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

/** The plan a provider price belongs to (ready plans only). */
export const planForPrice = (resolved: readonly ResolvedPlan[], priceRef: string | null | undefined) =>
  !priceRef ? null : (resolved.find((p) => p.ready && p.priceRef === priceRef) ?? null);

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
