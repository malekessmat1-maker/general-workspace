import { autoRefillAvailable, paymentProvider } from "@/lib/payments";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Faq } from "@/components/home/Faq";
import { CheckoutNotice } from "@/components/pricing/CheckoutNotice";
import { AddOns, CreditCalculator, CreditPricing, PlanComparison } from "@/components/pricing/CreditPricing";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { creditPacks, creditRates, priority } from "@/content/pricing";
import { FREE_SIGNUP_CREDITS } from "@/lib/credits";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Pricing — credit packs from $20",
  description: "One-time credit packs for video editing, captions and motion graphics: 250 credits for $20 up to 16,000 credits for $800. Starter exports in 1080p; every larger pack unlocks 4K.",
  alternates: { canonical: "/pricing" },
};

const rateRows = [
  { label: "Captions", detail: "Any caption style and animation — the base of every edit", rate: creditRates.captions, base: true },
  { label: "Type 1 · Pop-ups", detail: "Icons, callouts, stickers, lower thirds", rate: creditRates.type1 },
  { label: "Type 3 · Hybrid", detail: "Tracked labels, split-screens, screen inserts, text behind subject", rate: creditRates.type3 },
  { label: "Type 2 · Full motion", detail: "Kinetic type, animated charts, shape transitions, titles", rate: creditRates.type2 },
];

const productLd = {
  "@context": "https://schema.org",
  "@type": "Product",
  name: `${site.name} editing credits`,
  description: "Credits for motion graphics and video editing by Era AI.",
  brand: { "@type": "Brand", name: site.name },
  offers: [
    ...creditPacks.map((p) => ({
      "@type": "Offer",
      name: `${p.name} — ${p.credits} credits`,
      price: (p.priceCents / 100).toFixed(2),
      priceCurrency: "USD",
      url: `${site.url}/pricing`,
    })),
    { "@type": "Offer", name: "Priority (lifetime)", price: (priority.priceCents / 100).toFixed(2), priceCurrency: "USD", url: `${site.url}/pricing#priority` },
  ],
};

export default function PricingPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }} />
      <div className="container-era pb-16 pt-12 md:pt-16">
        <header className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow code="01">Pricing</Eyebrow>
            <h1 className="t-headline mt-5">Buy credits once. Spend them on any edit.</h1>
          </div>
          <p className="t-lead lg:col-span-5">
            Every pack opens every tool and the full template library. Larger packs cost less per credit and export in 4K. Credits don’t expire while your account is open.
          </p>
        </header>
        <Suspense>
          <CheckoutNotice />
        </Suspense>
        <CreditPricing autoRefill={autoRefillAvailable()} />
        <p className="mt-6 text-sm text-muted">
          Prices in US dollars. Payments are processed securely by {({ lemonsqueezy: "Lemon Squeezy", paypal: "PayPal", stripe: "Stripe" } as const)[paymentProvider() ?? "paypal"]}; we never see your card or account details. New accounts start with {FREE_SIGNUP_CREDITS} free credits and 1080p exports.
        </p>
      </div>

      <section aria-labelledby="compare-title" className="section-y border-t border-line">
        <div className="container-era">
          <SectionHeader id="compare-title" code="00:01" eyebrow="Compare" title="What each pack includes." lead="Only three things change between packs: how many credits you get, the price per credit, and the highest export resolution. API access is included from Sequence up." />
          <div className="mt-12">
            <PlanComparison />
          </div>
        </div>
      </section>

      <section aria-labelledby="calc-title" className="section-y border-t border-line bg-surface">
        <div className="container-era">
          <SectionHeader id="calc-title" code="00:02" eyebrow="Estimate" title="What one video costs." lead="The same calculation runs when you submit, so this is the number you’ll be charged." />
          <div className="mt-12">
            <CreditCalculator />
          </div>
          <div className="mt-14 border-t border-line-strong">
            {rateRows.map((r) => (
              <div key={r.label} className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-b border-line py-5 md:grid-cols-12">
                <p className="text-lg font-semibold tracking-[-0.02em] md:col-span-4">{r.label}</p>
                <p className="col-span-2 row-start-2 text-sm text-muted md:col-span-6 md:row-start-auto">{r.detail}</p>
                <p className="text-right font-mono text-sm md:col-span-2">
                  {r.base ? "" : "+"}
                  {r.rate} cr / min
                </p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-sm text-muted">Credits per finished minute of footage. Combining motion types in one edit is charged at the most involved type you choose.</p>
            <ButtonLink href="/style-lab" variant="outline" arrow>
              Get my estimate
            </ButtonLink>
          </div>
        </div>
      </section>

      <section aria-labelledby="addons-title" className="section-y border-t border-line">
        <div className="container-era">
          <SectionHeader id="addons-title" code="00:03" eyebrow="Add-ons" title="Optional, one-time." />
          <div className="mt-12">
            <AddOns />
          </div>
        </div>
      </section>

      <Faq />
    </>
  );
}
