import { autoRefillAvailable, paymentProvider } from "@/lib/payments";
import { FREE_SIGNUP_CREDITS, GENERATE_CREDITS_PER_SECOND } from "@/lib/credits";
import { freeAllowanceExamples } from "@/lib/pricing-guide";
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
  description: "Credit packs from $20 for 250 credits to $800 for 16,000. Videos from an idea are priced by finished length; edits by the length of your footage. One-time purchases.",
  alternates: { canonical: "/pricing" },
};

/** Editing rates: credits per minute of uploaded footage (input length). */
const rateRows = [
  { label: "Cut and captions", detail: "Every edit includes this", rate: creditRates.captions, base: true },
  { label: "+ Pop-ups", detail: "Icons, callouts, stickers, lower thirds", rate: creditRates.type1 },
  { label: "+ Hybrid motion", detail: "Tracked labels, split screens, inserts", rate: creditRates.type3 },
  { label: "+ Full motion", detail: "Kinetic type, charts, full-screen scenes", rate: creditRates.type2 },
  { label: "+ Retention pacing", detail: "Hook, tight cuts, punch-ins, text pops, sound design", rate: creditRates.retention },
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
        <header className="mb-10 grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <Eyebrow>Pricing</Eyebrow>
            <h1 className="t-h1 mt-5">Know the cost before you create.</h1>
          </div>
          <p className="t-lead lg:col-span-5">
            Pay with credits. New accounts get {FREE_SIGNUP_CREDITS} free — enough for {freeAllowanceExamples()[0]}. Packs are one-time purchases from $20.
          </p>
        </header>
        <Suspense>
          <CheckoutNotice />
        </Suspense>
        <CreditPricing
          autoRefill={autoRefillAvailable()}
          headingId="packs-title"
          heading="What it costs"
          lead="Videos from an idea are priced by the length you choose. Edits are priced by the length of the footage you upload."
        />
        <p className="mt-6 text-sm text-ink-2">
          Prices in US dollars.{" "}
          {paymentProvider()
            ? `Payments are processed securely by ${({ lemonsqueezy: "Lemon Squeezy", paypal: "PayPal", stripe: "Stripe" } as const)[paymentProvider()!]}; we never see your card or account details.`
            : "Checkout isn’t connected in this environment, so purchases can’t be completed here."}
        </p>
      </div>

      <section aria-labelledby="rates-title" className="section-y border-t border-line bg-surface">
        <div className="container-era">
          <SectionHeader
            id="rates-title"
            eyebrow="Rates"
            title="The rates behind every estimate."
            lead={`Videos from an idea and graphics: ${GENERATE_CREDITS_PER_SECOND} credits per second of the finished video. Edits: credits per minute of the footage you upload, below.`}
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
            <p className="max-w-xl text-sm text-ink-2">The composer shows the exact cost before you send. Edits are prorated to the second; every project is at least 10 credits.</p>
            <ButtonLink href="/create" variant="ink" arrow>
              See the cost of your video
            </ButtonLink>
          </div>
        </div>
      </section>

      <Faq />
    </>
  );
}
