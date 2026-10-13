"use client";

import { useId, useState } from "react";
import { Check, ChevronDown, RefreshCw, Zap } from "lucide-react";
import { type MotionTypeId } from "@/content/motion";
import { API_INCLUDED_PACKS, BASE_CENTS_PER_CREDIT, apiAccess, creditPacks, formatUsd, per100, priority, savingsPercent } from "@/content/pricing";
import { MIN_PROJECT_CREDITS, REVISION_CREDITS, durationsFor, outputCredits, type Output } from "@/lib/credits";
import { basisText, billingBasis, packSummary, priceExamples } from "@/lib/pricing-guide";
import { cn } from "@/lib/cn";
import { CheckoutButton } from "./CheckoutButton";

/** Calculator rows: every way to make something, priced by the shared credit rules. */
const plans: { id: string; label: string; output: Output; type?: MotionTypeId }[] = [
  { id: "idea", label: "Video from an idea", output: "motion" },
  { id: "graphic", label: "Animated graphic", output: "graphic" },
  { id: "cut", label: "Edit my footage · cut & captions", output: "cut" },
  { id: "director-1", label: "Edit my footage · + pop-ups", output: "director", type: "type1" },
  { id: "director-3", label: "Edit my footage · + hybrid motion", output: "director", type: "type3" },
  { id: "director-2", label: "Edit my footage · + full motion", output: "director", type: "type2" },
  { id: "retention", label: "Edit my footage · retention pacing", output: "retention" },
];
const FOOTAGE_LENGTHS = Array.from({ length: 40 }, (_, i) => (i + 1) * 15); // 15 s … 10 min
const PRIMARY = 3; // Take, Scene, Sequence up front; bigger packs behind "Compare larger packs"

const fmtLength = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`);
const glass = "rounded-[24px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]";

function Tick() {
  return (
    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent/20 text-accent" aria-hidden>
      <Check className="size-3" strokeWidth={3} />
    </span>
  );
}

/**
 * Pricing (dark stage, orange-led): what things cost first — a calculator and worked examples —
 * then the packs, how credits and refills behave, and the add-ons. `autoRefill` is true only when
 * the payment provider can really charge a saved card (see lib/payments.ts).
 */
export function CreditPricing({ headingId, heading, lead, autoRefill = false }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode; autoRefill?: boolean }) {
  const [planId, setPlanId] = useState("idea");
  const plan = plans.find((p) => p.id === planId)!;
  const basis = billingBasis(plan.output);
  const lengths = basis === "output" ? durationsFor(plan.output) : FOOTAGE_LENGTHS;
  const [lengthIndex, setLengthIndex] = useState(0);
  const index = Math.min(lengthIndex, lengths.length - 1);
  const seconds = lengths[index];
  const credits = outputCredits(plan.output, seconds, plan.type);
  const [showAll, setShowAll] = useState(false);
  const [refill, setRefill] = useState(false);
  const ids = { plan: useId(), length: useId(), more: useId() };
  const shown = showAll ? creditPacks : creditPacks.slice(0, PRIMARY);

  return (
    <div className="relative isolate overflow-hidden rounded-[32px] bg-[#0B0A09] px-4 pb-10 pt-12 text-white sm:px-8 md:px-12 md:pb-14 md:pt-16">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-[4%] h-[46%] w-[60%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgba(255,90,31,0.45),transparent_70%)] blur-[70px]" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_40%,transparent,rgba(11,10,9,0.92))]" />
      </div>

      <div className="relative mx-auto max-w-3xl text-center">
        <h2 id={headingId} className="t-h2">{heading}</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-white/80">{lead}</p>
      </div>

      {/* 1 · What things cost */}
      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className={cn(glass, "grid gap-5 p-5 sm:p-6")}>
          <p className="t-label text-white/75">Cost calculator</p>
          <div className="grid gap-2">
            <label htmlFor={ids.plan} className="text-sm font-medium text-white/90">What are you making?</label>
            <div className="relative">
              <select id={ids.plan} value={planId} onChange={(e) => { setPlanId(e.target.value); setLengthIndex(0); }} className="h-12 w-full appearance-none rounded-xl border border-white/20 bg-[#1A1816] pl-3 pr-9 text-white [&>option]:text-black">
                {plans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-white/70" aria-hidden />
            </div>
          </div>
          <div className="grid gap-2">
            <label htmlFor={ids.length} className="text-sm font-medium text-white/90">
              {basis === "output" ? "Length of the finished video" : "Length of your footage"}: <span className="text-white">{fmtLength(seconds)}</span>
            </label>
            <input
              id={ids.length}
              type="range"
              min={0}
              max={lengths.length - 1}
              step={1}
              value={index}
              onChange={(e) => setLengthIndex(Number(e.target.value))}
              aria-valuetext={fmtLength(seconds)}
              className="h-8 w-full accent-[var(--accent)]"
            />
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3 border-t border-white/10 pt-4" aria-live="polite">
            <p className="font-display text-5xl font-semibold leading-none tracking-[-0.04em] tabular-nums">
              {credits} <span className="text-base font-medium tracking-normal text-white/75">credits</span>
            </p>
            <p className="text-sm text-white/80">≈ {formatUsd(Math.round(credits * BASE_CENTS_PER_CREDIT))} at the {creditPacks[0].name} rate</p>
          </div>
          <p className="text-sm text-white/75">{basisText[basis]}</p>
        </div>

        <div className={cn(glass, "p-5 sm:p-6")}>
          <p className="t-label text-white/75">Worked examples</p>
          <ul className="mt-3 divide-y divide-white/10">
            {priceExamples.map((ex) => (
              <li key={ex.id} className="flex items-baseline justify-between gap-4 py-2.5">
                <span className="text-sm text-white/90">
                  {ex.label}
                  <span className="block text-xs text-white/65">{ex.basis === "output" ? "finished length" : "length of uploaded footage"}</span>
                </span>
                <span className="shrink-0 font-mono text-sm tabular-nums text-white">{ex.credits} cr</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* 2 · Packs */}
      <h3 className="mt-14 text-center font-display text-2xl font-semibold tracking-tight">Credit packs</h3>
      <p className="mx-auto mt-2 max-w-xl text-center text-white/80">
        {autoRefill && refill ? "Bought now, then again automatically when your balance runs low." : "One-time purchases. Credits don’t expire while your account is open."}
      </p>
      <ul id={ids.more} className={cn("mt-8 grid gap-4", showAll ? "md:grid-cols-2 xl:grid-cols-5" : "md:grid-cols-3")}>
        {shown.map((p) => {
          const saving = savingsPercent(p);
          return (
            <li
              key={p.id}
              className={cn(
                "relative flex flex-col rounded-[24px] border p-6",
                p.recommended ? "border-accent bg-[linear-gradient(180deg,rgba(255,90,31,0.16),rgba(255,90,31,0.03))] shadow-[0_0_40px_-12px_rgba(255,90,31,0.6)]" : "border-white/15 bg-white/[0.04]",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xl font-semibold">{p.name}</h4>
                {p.recommended && <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">Recommended</span>}
              </div>
              <p className="mt-2 font-display text-[2.5rem] font-semibold leading-none tracking-[-0.04em]">
                {formatUsd(p.priceCents)}
                <span className="ml-1.5 text-base font-normal tracking-normal text-white/75">{autoRefill && refill ? "per refill" : "one-time"}</span>
              </p>
              <p className="mt-3 text-sm text-white/80">{p.blurb}</p>
              <ul className="mt-5 grid gap-2.5 text-sm text-white/90">
                <li className="flex gap-2.5"><Tick /><span><strong className="font-semibold text-white">{p.credits.toLocaleString("en-US")} credits</strong> — {packSummary(p)}</span></li>
                <li className="flex gap-2.5"><Tick /><span>{per100(p)} per 100 credits{saving > 0 ? ` · ${saving}% less than ${creditPacks[0].name}` : ""}</span></li>
                <li className="flex gap-2.5"><Tick /><span>Every style, look and output</span></li>
                {API_INCLUDED_PACKS.includes(p.id) && <li className="flex gap-2.5"><Tick /><span>API, MCP and AI-app access included</span></li>}
              </ul>
              <div className="mt-auto pt-7">
                <CheckoutButton
                  product={p.id}
                  autoRefill={autoRefill && refill}
                  label={`Buy ${p.name} — ${formatUsd(p.priceCents)}`}
                  variant="outline"
                  className="w-full"
                  buttonClassName={cn("h-11! w-full! border-0! text-sm! font-semibold!", p.recommended ? "bg-accent! text-on-accent! hover:opacity-90!" : "bg-white! text-black! hover:bg-white/85!")}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex justify-center">
        <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} aria-controls={ids.more} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-medium text-white/90 hover:border-white/50">
          {showAll ? "Show fewer packs" : `Compare larger packs (${creditPacks.slice(PRIMARY).map((p) => p.name).join(", ")})`}
          <ChevronDown className={cn("size-4 transition-transform", showAll && "rotate-180")} aria-hidden />
        </button>
      </div>

      {/* 3 · Refills: real control only where the payment provider supports it */}
      <div className={cn(glass, "mt-8 p-5 sm:p-6")}>
        <div className="flex items-start gap-3">
          <RefreshCw className="mt-1 size-4 shrink-0 text-accent" aria-hidden />
          {autoRefill ? (
            <div className="grid gap-3">
              <label className="flex cursor-pointer items-center gap-3 font-medium">
                <input type="checkbox" checked={refill} onChange={(e) => setRefill(e.target.checked)} className="size-5 accent-[var(--accent)]" />
                Turn on auto-refill for this purchase (off by default)
              </label>
              <ul className="grid gap-1 text-sm text-white/80">
                <li><strong className="text-white">Trigger:</strong> after you spend credits, if your balance is below {MIN_PROJECT_CREDITS} credits (the smallest project).</li>
                <li><strong className="text-white">Amount:</strong> the same pack again, at its listed price, on the card you pay with now.</li>
                <li><strong className="text-white">Turn it off:</strong> any time in Settings → Usage &amp; billing. A failed charge turns it off and we email you.</li>
                <li><strong className="text-white">Limits:</strong> one refill at a time; there is no other spending cap.</li>
              </ul>
            </div>
          ) : (
            <p className="text-sm text-white/85">
              <strong className="text-white">No automatic charges.</strong> Every purchase is a one-time payment. Auto-refill isn’t available with our current checkout, so
              you top up yourself when you need more.
            </p>
          )}
        </div>
      </div>

      {/* 4 · How credits behave */}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className={cn(glass, "p-5 sm:p-6")}>
          <p className="t-label text-white/75">How your balance works</p>
          <ul className="mt-3 grid gap-2 text-sm text-white/85">
            <li>Credits are the only limit: there’s no monthly cap on exports or minutes.</li>
            <li>The cost is shown before you send; credits are taken when a project starts.</li>
            <li>If your balance is positive but too low for the next project, nothing is charged and it doesn’t start — top up or choose a shorter length.</li>
            <li>Changes to a finished generated video make a new version for {REVISION_CREDITS} credits.</li>
          </ul>
        </div>
        <div id="priority" className={cn(glass, "flex scroll-mt-24 flex-col gap-4 p-5 sm:p-6")}>
          <p className="flex items-start gap-3 text-sm text-white/85">
            <Zap aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" fill="currentColor" />
            <span>
              <strong className="font-semibold text-white">Priority — {formatUsd(priority.priceCents)} once.</strong> {priority.pitch} {priority.detail}
            </span>
          </p>
          <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="outline" className="sm:w-64" buttonClassName="border-0! bg-white! text-black! hover:bg-white/85!" />
        </div>
      </div>
      <p className="mt-5 text-center text-sm text-white/75">
        API keys, the MCP server and AI-app connections are included with {API_INCLUDED_PACKS.map((id) => creditPacks.find((p) => p.id === id)!.name).join(", ")}, or {formatUsd(apiAccess.priceCents)} once.{" "}
        <a href="/developers" className="text-white underline underline-offset-4">Learn more</a>
      </p>
    </div>
  );
}
