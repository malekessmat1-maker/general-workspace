import type { Metadata } from "next";
import { Suspense } from "react";
import { Faq } from "@/components/home/Faq";
import { CheckoutNotice } from "@/components/pricing/CheckoutNotice";
import { PlanPricing } from "@/components/pricing/PlanPricing";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { apiAccess, priority } from "@/content/pricing";
import { site } from "@/content/site";
import { billingPlans } from "@/lib/billing/server";
import { paymentProvider } from "@/lib/payments";

export const metadata: Metadata = {
  title: "Pricing — plans",
  description: "Era AI plans include generation credits and a separate export allowance every billing period. Credit packs are no longer sold. Add Priority processing for $4.99, once.",
  alternates: { canonical: "/pricing" },
};

export default function PricingPage() {
  const plans = billingPlans().filter((p) => p.ready);
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${site.name} plans`,
    description: "Subscription plans and add-ons for motion graphics and video editing by Era AI.",
    brand: { "@type": "Brand", name: site.name },
    offers: [
      ...plans.map((p) => ({ "@type": "Offer", name: p.name, price: (p.priceCents! / 100).toFixed(2), priceCurrency: "USD", url: `${site.url}/pricing` })),
      { "@type": "Offer", name: "Priority (lifetime)", price: (priority.priceCents / 100).toFixed(2), priceCurrency: "USD", url: `${site.url}/pricing#priority` },
      { "@type": "Offer", name: "API access (lifetime)", price: (apiAccess.priceCents / 100).toFixed(2), priceCurrency: "USD", url: `${site.url}/developers` },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }} />
      <div className="container-era pb-20 pt-10 md:pt-14">
        <header className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow code="01">Pricing</Eyebrow>
            <h1 className="t-h1 mt-5">Plans, not packs.</h1>
          </div>
          <p className="t-lead lg:col-span-5">
            A plan gives you generation credits and export minutes every billing period. Every video sets aside its maximum cost before it starts, and you’re
            charged only what it uses.
          </p>
        </header>
        <Suspense>
          <CheckoutNotice />
        </Suspense>
        <PlanPricing
          headingId="plans-title"
          heading="Choose a plan."
          lead={plans.length ? "Every plan works for every output. Cancel any time in your billing portal." : "We’re finishing our plans. Here’s how they’ll work."}
        />
        <p className="mt-6 text-sm text-muted">
          Prices in US dollars. Payments are processed securely by {({ lemonsqueezy: "Lemon Squeezy", paypal: "PayPal", stripe: "Stripe" } as const)[paymentProvider() ?? "paypal"]}; we never see your card or account details.
        </p>
      </div>
      <Faq />
    </>
  );
}
