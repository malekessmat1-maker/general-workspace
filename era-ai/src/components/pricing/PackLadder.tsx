import { creditPacks, creditRates, formatUsd, per100, savingsPercent } from "@/content/pricing";
import { cn } from "@/lib/cn";
import { CheckoutButton } from "./CheckoutButton";

const captionsPlusPopups = creditRates.captions + creditRates.type1;

export function PackLadder() {
  return (
    <div className="grid overflow-hidden rounded-[var(--radius-md)] border border-line-strong sm:grid-cols-2 lg:grid-cols-5">
      {creditPacks.map((p, i) => {
        const saving = savingsPercent(p);
        return (
          <article
            key={p.id}
            aria-labelledby={`pack-${p.id}`}
            className={cn(
              "relative flex flex-col p-6 xl:p-7",
              i > 0 && "border-t border-line lg:border-l lg:border-t-0",
              i === 1 && "sm:border-l sm:border-t-0",
              i === 3 && "sm:border-l",
              p.recommended ? "bg-raised" : "bg-bg",
            )}
          >
            {p.recommended && <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-accent" />}
            <div className="flex items-center justify-between gap-3">
              <h3 id={`pack-${p.id}`} className="font-display text-xl font-semibold tracking-[-0.02em]">
                {p.name}
              </h3>
              {p.recommended ? (
                <span className="t-label rounded-full bg-accent px-2.5 py-1.5 text-[10px] text-on-accent">Recommended</span>
              ) : saving > 0 ? (
                <span className="t-label text-accent-ink">Save {saving}%</span>
              ) : null}
            </div>
            <p className="mt-6 font-display text-5xl font-semibold leading-none tracking-[-0.045em]">{formatUsd(p.priceCents)}</p>
            <p className="mt-3 font-mono text-sm">
              <span className="text-ink">{p.credits.toLocaleString("en-US")} credits</span>
            </p>
            <p className="font-mono text-xs text-muted">
              {per100(p)} per 100{p.recommended && saving > 0 ? ` · save ${saving}%` : ""}
            </p>
            <p className="mt-5 text-[0.9375rem] leading-snug text-ink-2">{p.blurb}</p>
            <p className="mt-4 border-t border-line pt-4 text-sm text-muted">
              ≈ <span className="font-medium text-ink">{Math.floor(p.credits / captionsPlusPopups)} minutes</span> of captions + pop-ups
            </p>
            <div className="mt-auto pt-6">
              <CheckoutButton product={p.id} label={`Buy ${p.name}`} variant={p.recommended ? "primary" : "outline"} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
