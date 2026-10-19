import { billingPlans, paymentSelection } from "@/lib/billing/server";
import { PlanCards } from "./PlanCards";

/**
 * The plan price list (monthly plans from content/plans.ts with what each tier includes).
 * A plan's Subscribe button works once Stripe is configured and that plan's price is set
 * (STRIPE_PRICE_<PLAN>); until then it is disabled with "Payments coming soon".
 */
export function PlanPricing({ headingId, heading, lead }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode }) {
  const sellable = paymentSelection().provider ? billingPlans().filter((p) => p.ready).map((p) => p.id) : [];
  return <PlanCards headingId={headingId} heading={heading} lead={lead} sellable={sellable} />;
}
