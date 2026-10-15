/**
 * Subscription plans. CLIENT-APPROVAL: every commercial value below is
 * deliberately left empty (null). A plan is offered and can be bought only when
 * ALL of its values are filled in here AND its recurring price at the payment
 * provider is set in the server environment (BILLING_PRICE_<ID>, e.g.
 * BILLING_PRICE_TAKE), AND a payment provider has been selected. No provider is
 * selected yet. See docs/billing/configuration.md.
 *
 * Rules that apply to every plan (approved):
 *  - 1 Era generation credit = 1 Motionvid generation credit.
 *  - The allowance is granted once per verified, paid billing period.
 *  - Unused generation credits roll over at renewal up to `generationRolloverLimit`.
 *  - Exports have their own allowance, in minutes (quarter-minute precision, the
 *    smallest unit Motionvid charges), with their own rollover limit.
 *  - Upgrades grant only the positive difference, after the upgrade is paid.
 *
 * The plan names reuse the existing tier names. The old one-time pack amounts
 * (e.g. 250 credits for $20) were in Era's old credit units and are NOT reused.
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
  /** Export allowance per paid period, in minutes (multiples of 0.25). */
  exportMinutes: number | null;
  /** Most unused generation credits carried into the next period (0 = none). */
  generationRolloverLimit: number | null;
  /** Most unused export minutes carried into the next period (0 = none). */
  exportRolloverMinutes: number | null;
};

export const plans: readonly PlanConfig[] = [
  { id: "take", name: "Take", priceCents: null, interval: null, generationCredits: null, exportMinutes: null, generationRolloverLimit: null, exportRolloverMinutes: null },
  { id: "scene", name: "Scene", priceCents: null, interval: null, generationCredits: null, exportMinutes: null, generationRolloverLimit: null, exportRolloverMinutes: null },
  { id: "sequence", name: "Sequence", priceCents: null, interval: null, generationCredits: null, exportMinutes: null, generationRolloverLimit: null, exportRolloverMinutes: null },
  { id: "feature", name: "Feature", priceCents: null, interval: null, generationCredits: null, exportMinutes: null, generationRolloverLimit: null, exportRolloverMinutes: null },
  { id: "studio", name: "Studio", priceCents: null, interval: null, generationCredits: null, exportMinutes: null, generationRolloverLimit: null, exportRolloverMinutes: null },
];
