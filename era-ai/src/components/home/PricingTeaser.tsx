import { CreditPricing } from "@/components/pricing/CreditPricing";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { FREE_SIGNUP_CREDITS } from "@/lib/credits";

export function PricingTeaser() {
  return (
    <section id="pricing" aria-labelledby="pricing-teaser-title" className="section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era">
        <SectionHeader
          id="pricing-teaser-title"
          code="05"
          eyebrow="Pricing"
          title="Credits you buy once."
          lead={`Start with ${FREE_SIGNUP_CREDITS} free credits. Every pack opens every tool; larger packs cost less per credit and export in 4K.`}
        />
        <div className="mt-12">
          <CreditPricing compact />
        </div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/pricing" arrow>
            See pricing and compare packs
          </ButtonLink>
          <ButtonLink href="/signup" variant="outline">
            Start free
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
