import { autoRefillAvailable, paymentProvider } from "@/lib/payments";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Faq } from "@/components/home/Faq";
import { CheckoutNotice } from "@/components/pricing/CheckoutNotice";
import { CreditPricing } from "@/components/pricing/CreditPricing";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { creditPacks, creditRates, priority } from "@/content/pricing";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: "Pricing — credit packs from $20",
  description: "Credit packs for motion graphics and video editing: 250 credits for $20 up to 16,000 credits for $800, bought once or on auto-refill. Add Priority processing for $4.99, once.",
  alternates: { canonical: "/pricing" },
};

const rateRows = [
  { label: "Captions", detail: "Any caption look and animation", rate: creditRates.captions, base: true },
  { label: "+ Type 1 · Pop-ups", detail: "Icons, callouts, stickers, lower thirds", rate: creditRates.type1 },
  { label: "+ Type 3 · Hybrid", detail: "Tracked labels, split-screens, inserts", rate: creditRates.type3 },
  { label: "+ Type 2 · Full motion", detail: "Kinetic type, charts, transitions, titles", rate: creditRates.type2 },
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
      <div className="container-era pb-20 pt-10 md:pt-14">
        <header className="mb-12 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow code="01">Pricing</Eyebrow>
            <h1 className="t-h1 mt-5">Buy credits once. Spend them on any video.</h1>
          </div>
          <p className="t-lead lg:col-span-5">
            Every pack unlocks every caption style, motion type and palette. Larger packs cost less per credit. Buy once, or turn on
            auto-refill and your pack renews only when your credits run out.
          </p>
        </header>
        <Suspense>
          <CheckoutNotice />
        </Suspense>
        <CreditPricing
          autoRefill={autoRefillAvailable()}
          headingId="packs-title"
          heading="Pick a pack."
          lead="Every pack works for every output: motion graphics, AI Director edits, single graphics and straight cuts."
        />
        <p className="mt-6 text-sm text-muted">Prices in US dollars. Payments are processed securely by {({ lemonsqueezy: "Lemon Squeezy", paypal: "PayPal", stripe: "Stripe" } as const)[paymentProvider() ?? "paypal"]}; we never see your card or account details.</p>
      </div>

      <section aria-labelledby="rates-title" className="section-y border-t border-line bg-surface">
        <div className="container-era">
          <SectionHeader
            id="rates-title"
            code="00:01"
            eyebrow="What credits cover"
            title="Priced by the minute and the motion."
            lead="Credits per finished minute of video. Captions are the base; add the motion type you chose in the style test."
          />
          <div className="mt-12 border-t border-line-strong">
            {rateRows.map((r) => (
              <div key={r.label} className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-b border-line py-5 md:grid-cols-12">
                <p className="font-display text-xl font-semibold tracking-[-0.02em] md:col-span-4">{r.label}</p>
                <p className="col-span-2 row-start-2 text-sm text-muted md:col-span-6 md:row-start-auto">{r.detail}</p>
                <p className="text-right font-mono text-sm md:col-span-2">
                  {r.base ? "" : "+"}
                  {r.rate} cr / min
                </p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-sm text-muted">Rates are guides for planning. Your exact estimate appears at the end of the style test.</p>
            <ButtonLink href="/style-lab" variant="ink" arrow>
              Get my estimate
            </ButtonLink>
          </div>
        </div>
      </section>

      <Faq />
    </>
  );
}
