import { billingPlans, paymentSelection } from "@/lib/billing/server";
import { PlanCards } from "./PlanCards";

/**
 * The plan price list (monthly plans from content/plans.ts with what each tier includes).
 * Plans can be bought once a payment provider is configured and every plan has its price
 * at that provider; until then the list is shown and each plan leads to Support.
 */
export function PlanPricing({ headingId, heading, lead }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode }) {
  const purchasable = Boolean(paymentSelection().provider) && billingPlans().every((p) => p.ready);
  return <PlanCards headingId={headingId} heading={heading} lead={lead} purchasable={purchasable} />;
}
