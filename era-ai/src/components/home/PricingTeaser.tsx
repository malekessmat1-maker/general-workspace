import { PlanPricing } from "@/components/pricing/PlanPricing";

export function PricingTeaser() {
  return (
    <section id="pricing" aria-labelledby="pricing-teaser-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <PlanPricing
          headingId="pricing-teaser-title"
          heading={
            <>
              Plans, <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">not packs.</span>
            </>
          }
          lead="Generation credits and export minutes every billing period, with the full cost of each video set aside before it starts — so you’re only ever charged what it uses."
        />
      </div>
    </section>
  );
}
