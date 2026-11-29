import { PlanPricing } from "@/components/pricing/PlanPricing";
import { Reveal } from "@/components/ui/Reveal";
import { TiltGroup } from "@/components/ui/TiltGroup";
import { CREDIT_TENTHS, displayCredits } from "@/lib/claude/credits";

export function PricingTeaser() {
  return (
    <section id="pricing" aria-labelledby="pricing-teaser-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <Reveal className="container-era">
        {/* Plan cards (the list items of PlanCards' first list) tilt toward the pointer */}
        <TiltGroup selector="li.group" max={5}>
        <PlanPricing
          headingId="pricing-teaser-title"
          heading={
            <>
              Simple <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">monthly plans.</span>
            </>
          }
          lead={`Credits every month, and credits are the only limit: about ${displayCredits(CREDIT_TENTHS.export)} credits a video, ${displayCredits(CREDIT_TENTHS.opusExport)} for hybrid and full motion over 30 seconds.`}
        />
        </TiltGroup>
      </Reveal>
    </section>
  );
}
