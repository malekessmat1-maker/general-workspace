/**
 * Subscription plans (monthly). Owner-approved values (2026-10-19; credits revised 2026-10-20 to 10 / 24 / 64 / 200 / 540): the five tiers and prices,
 * with credits as the only cap (no export allowance). Credits are spent on VIVI jobs:
 * an export costs 1 (1.5 for hybrid and full motion longer than 30 s), a change 0.5 after 2 free per export,
 * a reference-video analysis 0.5. Nothing rolls over at renewal.
 *
 * A plan is sold only when ALL of its values are filled in here AND its recurring
 * price at the payment provider is set in the server environment
 * (STRIPE_PRICE_<ID>, e.g. STRIPE_PRICE_TAKE) AND the payment provider is
 * configured. See docs/billing/configuration.md.
 *
 * Rules that apply to every plan:
 *  - The credits are granted once per verified, paid billing period.
 *  - Unused plan credits expire when the next period is paid (no rollover).
 *  - Upgrades grant only the positive difference, after the upgrade is paid.
 */
export type PlanId = "take" | "scene" | "sequence" | "feature" | "studio";

export type PlanConfig = {
  id: PlanId;
  name: string;
  /** Price per billing period in US cents; must equal the provider price's amount exactly. */
  priceCents: number | null;
  interval: "month" | "year" | null;
  /** Credits granted per paid period (whole credits). */
  credits: number | null;
  /** One line under the price. */
  blurb: string;
  recommended?: boolean;
};

export const plans: readonly PlanConfig[] = [
  { id: "take", name: "Take", priceCents: 2000, interval: "month", credits: 10, blurb: "Try a style on one or two short clips." },
  { id: "scene", name: "Scene", priceCents: 4000, interval: "month", credits: 24, blurb: "A week of short-form posts with captions and pop-ups." },
  { id: "sequence", name: "Sequence", priceCents: 10000, interval: "month", credits: 64, blurb: "A steady posting schedule, or one longer piece with full motion.", recommended: true },
  { id: "feature", name: "Feature", priceCents: 30000, interval: "month", credits: 200, blurb: "Ongoing channels and campaigns that need motion every week." },
  { id: "studio", name: "Studio", priceCents: 80000, interval: "month", credits: 540, blurb: "Teams and agencies running several brands through one account." },
];

/** "~6–10 videos a month": every video costs 1 credit, or 1.5 for hybrid and full motion longer than 30 s. */
export function videosPerMonth(credits: number): [number, number] {
  return [Math.floor(credits / 1.5), Math.floor(credits)];
}
