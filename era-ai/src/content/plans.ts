/**
 * Subscription plans (monthly). Owner-approved values (2026-10-15): the earlier
 * tiers and prices, now as monthly plans; exports are counted per finished video,
 * unlimited on Feature and Studio; nothing rolls over at renewal.
 *
 * A plan is sold only when ALL of its values are filled in here AND its recurring
 * price at the payment provider is set in the server environment
 * (BILLING_PRICE_<ID>, e.g. BILLING_PRICE_TAKE) AND the payment provider is
 * configured. See docs/billing/configuration.md.
 *
 * Rules that apply to every plan:
 *  - 1 Era generation credit = 1 Motionvid generation credit.
 *  - The allowance is granted once per verified, paid billing period.
 *  - Exports: 1 per finished video (a new video or an edit), with their own allowance.
 *  - Unused credits and exports expire when the next period is paid (no rollover).
 *  - Upgrades grant only the positive difference, after the upgrade is paid.
 */
export type PlanId = "take" | "scene" | "sequence" | "feature" | "studio";

export type PlanConfig = {
  id: PlanId;
  name: string;
  /** Price per billing period in US cents; must equal the provider price's amount exactly. */
  priceCents: number | null;
  interval: "month" | "year" | null;
  /** Generation credits granted per paid period. */
  generationCredits: number | null;
  /** Exports per paid period (1 per finished video), or "unlimited". */
  exports: number | "unlimited" | null;
  /** Most unused generation credits carried into the next period (0 = none). */
  generationRolloverLimit: number | null;
  /** Most unused exports carried into the next period (0 = none). */
  exportRollover: number | null;
  /** One line under the price. */
  blurb: string;
  recommended?: boolean;
};

export const plans: readonly PlanConfig[] = [
  { id: "take", name: "Take", priceCents: 2000, interval: "month", generationCredits: 250, exports: 30, generationRolloverLimit: 0, exportRollover: 0, blurb: "Try a style on one or two short clips." },
  { id: "scene", name: "Scene", priceCents: 4000, interval: "month", generationCredits: 600, exports: 50, generationRolloverLimit: 0, exportRollover: 0, blurb: "A week of short-form posts with captions and pop-ups." },
  { id: "sequence", name: "Sequence", priceCents: 10000, interval: "month", generationCredits: 1500, exports: 100, generationRolloverLimit: 0, exportRollover: 0, blurb: "A steady posting schedule, or one longer piece with full motion.", recommended: true },
  { id: "feature", name: "Feature", priceCents: 30000, interval: "month", generationCredits: 5000, exports: "unlimited", generationRolloverLimit: 0, exportRollover: 0, blurb: "Ongoing channels and campaigns that need motion every week." },
  { id: "studio", name: "Studio", priceCents: 80000, interval: "month", generationCredits: 16000, exports: "unlimited", generationRolloverLimit: 0, exportRollover: 0, blurb: "Teams and agencies running several brands through one account." },
];
