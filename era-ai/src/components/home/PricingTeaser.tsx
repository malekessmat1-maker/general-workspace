import { autoRefillAvailable, paymentProvider } from "@/lib/payments";
import { CreditPricing } from "@/components/pricing/CreditPricing";

export function PricingTeaser() {
  return (
    <section id="pricing" aria-labelledby="pricing-teaser-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <CreditPricing
          autoRefill={autoRefillAvailable()}
          cardOption={paymentProvider() === "paypal"}
          headingId="pricing-teaser-title"
          heading={
            <>
              Buy once. <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">Never run dry.</span>
            </>
          }
          lead="Same packs, same prices. Spend credits on any mix of videos, and turn on auto-refill so your pack renews only when your credits hit zero."
        />
      </div>
    </section>
  );
}
