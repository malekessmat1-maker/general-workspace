import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { creditPacks, formatUsd } from "@/content/pricing";
import { FREE_SIGNUP_CREDITS } from "@/lib/credits";
import { freeAllowanceExamples, priceExamples } from "@/lib/pricing-guide";

/** Homepage pricing: worked examples and the free start, with the full detail on /pricing. */
export function PricingTeaser() {
  const shown = priceExamples.filter((e) => ["idea-15", "idea-30", "graphic-10", "cut-3m", "director-1m"].includes(e.id));
  return (
    <section id="pricing" aria-labelledby="pricing-teaser-title" className="stage-dark section-y scroll-mt-16 bg-[#0b0b0c] text-ink">
      <div className="container-era grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 id="pricing-teaser-title" className="t-h2">What it costs</h2>
          <p className="mt-4 text-lg text-white/85">
            Videos from an idea are priced by the length you choose. Edits are priced by the length of the footage you upload. Packs are one-time
            purchases from {formatUsd(creditPacks[0].priceCents)}.
          </p>
          <div className="mt-8 rounded-[var(--radius-md)] border border-accent/60 bg-accent/10 p-5">
            <p className="font-display text-2xl font-semibold tracking-tight">{FREE_SIGNUP_CREDITS} free credits to start</p>
            <p className="mt-2 text-white/85">Enough for {freeAllowanceExamples()[0]} — or {freeAllowanceExamples()[1]}. No card needed.</p>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <ButtonLink href="/signup?next=/create" arrow>Start free</ButtonLink>
            <Link href="/pricing" className="inline-flex min-h-11 items-center font-medium underline decoration-white/40 underline-offset-4 hover:decoration-accent">See packs and the calculator</Link>
          </div>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <ul className="divide-y divide-white/10 rounded-[var(--radius-md)] border border-white/12 bg-white/[0.03] px-5">
            {shown.map((ex) => (
              <li key={ex.id} className="flex items-baseline justify-between gap-4 py-4">
                <span>
                  <span className="block text-white">{ex.label}</span>
                  <span className="text-sm text-white/70">Priced on {ex.basis === "output" ? "the finished length" : "the footage you upload"}</span>
                </span>
                <span className="shrink-0 font-display text-2xl font-semibold tabular-nums">{ex.credits}<span className="ml-1 text-sm font-normal text-white/70">cr</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-white/70">{creditPacks[0].name}: {creditPacks[0].credits} credits for {formatUsd(creditPacks[0].priceCents)}. Credits don’t expire while your account is open.</p>
        </div>
      </div>
    </section>
  );
}
