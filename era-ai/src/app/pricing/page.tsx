import type { Metadata } from "next";
import { Suspense } from "react";
import { Faq } from "@/components/home/Faq";
import { CheckoutNotice } from "@/components/pricing/CheckoutNotice";
import { PlanDial } from "@/components/pricing/PlanDial";
import { PlanPricing } from "@/components/pricing/PlanPricing";
import { TiltGroup } from "@/components/ui/TiltGroup";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { creditPacks, displayPlanCredits, priority } from "@/content/pricing";
import { site } from "@/content/site";
import { activeProviderName } from "@/lib/billing/payments/choice";
import { billingPlans } from "@/lib/billing/server";

export const metadata: Metadata = {
  title: "Pricing — monthly plans from $20",
  description: `Era AI monthly plans from $20: ${displayPlanCredits(creditPacks[0]).toLocaleString("en-US")} credits a month on Take up to ${displayPlanCredits(creditPacks[creditPacks.length - 1]).toLocaleString("en-US")} on Studio, and credits are the only limit. Add Priority processing for $4.99, once.`,
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  const plans = billingPlans();
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${site.name} plans`,
    description: "Subscription plans and add-ons for motion graphics and video editing by Era AI.",
    brand: { "@type": "Brand", name: site.name },
    offers: [
      ...plans.filter((p) => p.priceCents).map((p) => ({ "@type": "Offer", name: `${p.name} (monthly)`, price: (p.priceCents! / 100).toFixed(2), priceCurrency: "USD", url: `${site.url}/pricing` })),
      { "@type": "Offer", name: "Priority (lifetime)", price: (priority.priceCents / 100).toFixed(2), priceCurrency: "USD", url: `${site.url}/pricing#priority` },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }} />
      <div className="container-era pb-20 pt-10 md:pt-14">
        <header className="mb-10">
          <Eyebrow code="01">Pricing</Eyebrow>
          <h1 className="t-display mt-5 max-w-[11ch]">
            Pay for <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">finished</span> videos.
          </h1>
          <p className="t-lead mt-6 max-w-2xl">
            Every plan edits your footage with captions. Bigger plans add motion styles, your own voice, dubbing and more, cost less per credit, and you
            can upgrade or cancel at any time.
          </p>
        </header>
        <PlanDial />
        <Suspense>
          <CheckoutNotice />
        </Suspense>
        <TiltGroup selector="li.group" max={5}>
          <PlanPricing
            headingId="plans-title"
            heading="Choose a plan."
            lead="Every plan works for every output: motion graphics, AI Director edits, single graphics and straight cuts."
          />
        </TiltGroup>
        <p className="mt-6 text-sm text-muted">
          Prices in US dollars. Payments are processed securely by {({ stripe: "Stripe", kashier: "Kashier", mock: "our payment provider" } as const)[activeProviderName(process.env) ?? "mock"]}; we never see your card details.
        </p>
      </div>
      <Faq />
    </>
  );
}
