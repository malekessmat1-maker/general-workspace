import { PlanPricing } from "@/components/pricing/PlanPricing";

export function PricingTeaser() {
  return (
    <section id="pricing" aria-labelledby="pricing-teaser-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <PlanPricing
          headingId="pricing-teaser-title"
          heading={
            <>
              Simple <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">monthly plans.</span>
            </>
          }
          lead="Credits every month, and credits are the only limit: about one credit a video, 1.5 for hybrid and full motion over 30 seconds."
        />
      </div>
    </section>
  );
}
