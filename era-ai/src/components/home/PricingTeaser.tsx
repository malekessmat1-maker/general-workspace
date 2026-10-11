import { Zap } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { creditPacks, formatUsd, per100, priority, savingsPercent } from "@/content/pricing";

const maxCredits = creditPacks[creditPacks.length - 1].credits;

export function PricingTeaser() {
  return (
    <section aria-labelledby="pricing-teaser-title" className="defer-render section-y border-t border-line">
      <div className="container-era">
        <SectionHeader
          id="pricing-teaser-title"
          code="00:05"
          eyebrow="Pricing"
          title="Credits, not contracts."
          lead="Buy a pack once, spend it on any mix of videos. Bigger packs cost less per credit. No subscription, nothing renews."
        />
        <div className="mt-14 border-t border-line-strong md:mt-20">
          {creditPacks.map((p) => {
            const saving = savingsPercent(p);
            return (
              <div key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 border-b border-line py-5 md:grid-cols-12">
                <div className="md:col-span-3">
                  <p className="font-display text-2xl font-semibold tracking-[-0.025em]">{p.name}</p>
                  <p className="font-mono text-xs text-muted">{per100(p)} / 100 credits</p>
                </div>
                <p className="text-right font-display text-2xl font-semibold tracking-[-0.02em] md:order-last md:col-span-2">{formatUsd(p.priceCents)}</p>
                <div className="col-span-2 flex items-center gap-4 md:col-span-7">
                  <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-surface" aria-hidden>
                    <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${Math.max(4, Math.sqrt(p.credits / maxCredits) * 100)}%` }} />
                  </span>
                  <span className="w-28 text-right font-mono text-sm">{p.credits.toLocaleString("en-US")} cr</span>
                  <span className="hidden w-20 text-right font-mono text-xs text-accent-ink sm:block">{saving > 0 ? `−${saving}%` : ""}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <p className="flex max-w-xl items-start gap-3 text-ink-2">
            <Zap aria-hidden className="mt-1 size-4 shrink-0 text-accent-ink" fill="currentColor" />
            <span>
              <strong className="font-semibold text-ink">Priority, {formatUsd(priority.priceCents)} lifetime.</strong> {priority.pitch} Around half
              the wait on processing, rendering and export.
            </span>
          </p>
          <ButtonLink href="/pricing" arrow size="lg">
            Compare packs
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
