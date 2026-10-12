"use client";

import { useId, useState } from "react";
import { Check, Minus } from "lucide-react";
import type { MotionTypeId } from "@/content/motion";
import {
  API_INCLUDED_PACKS,
  BASE_CENTS_PER_CREDIT,
  apiAccess,
  creditPacks,
  creditRates,
  formatUsd,
  includedInEveryPack,
  per100,
  priority,
  resolutionLabel,
  savingsPercent,
} from "@/content/pricing";
import { templates } from "@/content/templates";
import { durationsFor, outputCredits, type Output } from "@/lib/credits";
import { cn } from "@/lib/cn";
import { CheckoutButton } from "./CheckoutButton";

/** A 60-second captioned edit with pop-ups — the reference job used for "≈ minutes" on each pack. */
const PER_MINUTE_POPUPS = creditRates.captions + creditRates.type1;

const calcPlans: { id: string; label: string; output: Output; types?: MotionTypeId[]; how: string }[] = [
  { id: "director-1", label: "Edit my footage · captions + pop-ups", output: "director", types: ["type1"], how: `Captions ${creditRates.captions} + pop-ups ${creditRates.type1} credits per minute of footage` },
  { id: "director-3", label: "Edit my footage · captions + hybrid", output: "director", types: ["type3"], how: `Captions ${creditRates.captions} + hybrid ${creditRates.type3} credits per minute of footage` },
  { id: "director-2", label: "Edit my footage · captions + full motion", output: "director", types: ["type2"], how: `Captions ${creditRates.captions} + full motion ${creditRates.type2} credits per minute of footage` },
  { id: "cut", label: "Just edit my video (cut + captions)", output: "cut", how: `${creditRates.captions} credits per minute of footage` },
  { id: "motion", label: "Motion graphics from a prompt", output: "motion", how: "3 credits per second of finished video" },
  { id: "graphic", label: "Single animated graphic", output: "graphic", how: "3 credits per second of the graphic" },
];
const FOOTAGE_LENGTHS = Array.from({ length: 40 }, (_, i) => (i + 1) * 15);
const fmtLength = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`);

/**
 * Pricing: one-time credit packs compared on what actually differs between
 * them — credits, export resolution and API access — plus what every pack
 * includes, a per-video calculator and the add-ons. No monthly numbers are
 * shown because none have been approved.
 */
export function CreditPricing({ autoRefill = false, compact = false }: { autoRefill?: boolean; compact?: boolean }) {
  // Recurring charges are never switched on by default.
  const [refill, setRefill] = useState(false);
  const useRefill = autoRefill && refill;

  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {creditPacks.map((p) => {
          const saving = savingsPercent(p);
          const api = API_INCLUDED_PACKS.includes(p.id);
          return (
            <li
              key={p.id}
              className={cn(
                "relative flex flex-col rounded-[var(--radius-lg)] border p-6 transition-[box-shadow,border-color] duration-300",
                p.recommended ? "border-accent bg-accent text-on-accent shadow-[var(--shadow-lift)]" : "border-line bg-raised hover:border-line-strong hover:shadow-[var(--shadow-lift)]",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold tracking-[-0.02em]">{p.name}</h3>
                {saving > 0 && <span className={cn("rounded-full px-2.5 py-1 text-[11px] font-semibold", p.recommended ? "bg-champagne text-charcoal" : "bg-surface text-ink-2")}>Save {saving}%</span>}
              </div>
              <p className="mt-4 font-serif text-[3.25rem] leading-none tracking-[-0.02em]">
                {formatUsd(p.priceCents)}
                <span className={cn("ml-1.5 font-sans text-sm tracking-normal", p.recommended ? "text-on-accent/70" : "text-muted")}>{useRefill ? "per refill" : "one-time"}</span>
              </p>
              <p className={cn("mt-3 min-h-[2.75rem] text-sm leading-snug", p.recommended ? "text-on-accent/80" : "text-ink-2")}>{p.blurb}</p>
              {p.recommended && <p className="mt-2 text-xs font-medium text-champagne">Recommended</p>}

              <dl className={cn("mt-5 grid gap-2.5 border-t pt-5 text-sm", p.recommended ? "border-white/15" : "border-line")}>
                <Fact label="Credits" value={p.credits.toLocaleString("en-US")} strong accent={p.recommended} />
                <Fact label="≈ edited minutes" value={`${Math.floor(p.credits / PER_MINUTE_POPUPS)} min`} accent={p.recommended} hint="Captions + pop-ups" />
                <Fact label="Max export" value={resolutionLabel[p.maxResolution]} accent={p.recommended} />
                <Fact label="API & MCP" value={api ? "Included" : "Add-on"} accent={p.recommended} />
                <Fact label="Per 100" value={per100(p)} accent={p.recommended} />
              </dl>

              {!compact && (
                <div className="mt-auto pt-6">
                  <CheckoutButton
                    product={p.id}
                    autoRefill={useRefill}
                    label={useRefill ? `Start auto-refill` : `Buy ${p.name}`}
                    variant={p.recommended ? "outline" : "primary"}
                    className="w-full"
                    buttonClassName={p.recommended ? "w-full border-0! bg-ivory! text-charcoal! hover:bg-white!" : "w-full"}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-6 grid gap-6 rounded-[var(--radius-lg)] border border-line bg-surface p-6 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <p className="t-label text-muted">Every pack includes</p>
          <ul className="mt-3 grid gap-2 text-sm text-ink-2 sm:grid-cols-2">
            {includedInEveryPack.map((t) => (
              <li key={t} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden />
                <span>{t === includedInEveryPack[1] ? `${t} (${templates.length} templates)` : t}</span>
              </li>
            ))}
          </ul>
        </div>
        {autoRefill && !compact && (
          <div className="flex items-start gap-3 md:max-w-xs">
            <button
              type="button"
              role="switch"
              aria-checked={refill}
              aria-label="Auto-refill"
              onClick={() => setRefill(!refill)}
              className={cn("relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors", refill ? "bg-accent" : "bg-line-strong")}
            >
              <span className={cn("absolute top-1 size-5 rounded-full bg-ivory transition-[left] duration-300", refill ? "left-6" : "left-1")} />
            </button>
            <p className="text-sm text-ink-2" aria-live="polite">
              <span className="font-medium text-ink">Auto-refill {refill ? "on" : "off"}.</span>{" "}
              {refill ? "When your balance runs out, the same pack is bought again on your saved card. Turn it off any time in Settings." : "Packs are bought once. Turn this on only if you want the same pack re-bought when credits run out."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function Fact({ label, value, hint, strong, accent }: { label: string; value: string; hint?: string; strong?: boolean; accent?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className={accent ? "text-on-accent/70" : "text-muted"}>
        {label}
        {hint && <span className="sr-only"> ({hint})</span>}
      </dt>
      <dd className={cn("text-right tabular-nums", strong && "text-base font-semibold")}>{value}</dd>
    </div>
  );
}

/** Feature-by-feature comparison of the packs. Every row is true of the product today. */
export function PlanComparison() {
  const rows: { label: string; cells: (p: (typeof creditPacks)[number]) => React.ReactNode }[] = [
    { label: "Price (one-time)", cells: (p) => formatUsd(p.priceCents) },
    { label: "Credits", cells: (p) => p.credits.toLocaleString("en-US") },
    { label: "Price per 100 credits", cells: (p) => per100(p) },
    { label: "Max export resolution", cells: (p) => resolutionLabel[p.maxResolution] },
    { label: `Template library (${templates.length})`, cells: () => <Yes /> },
    { label: "Captions, motion types, looks", cells: () => <Yes /> },
    { label: "AI Director, motion graphics, single graphics, edits", cells: () => <Yes /> },
    { label: "API, MCP & connected apps", cells: (p) => (API_INCLUDED_PACKS.includes(p.id) ? <Yes /> : <span className="text-muted">{formatUsd(apiAccess.priceCents)} add-on</span>) },
    { label: "Priority queue", cells: () => <span className="text-muted">{formatUsd(priority.priceCents)} add-on</span> },
    { label: "Support", cells: () => "Email" },
  ];
  return (
    <div className="relative -mx-4 overflow-x-auto px-4">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <caption className="sr-only">What each pack includes</caption>
        <thead>
          <tr className="border-b border-line-strong">
            <th scope="col" className="w-[28%] py-4 text-left font-normal text-muted">
              <span className="sr-only">Feature</span>
            </th>
            {creditPacks.map((p) => (
              <th key={p.id} scope="col" className={cn("px-3 py-4 text-left text-base font-semibold tracking-[-0.01em]", p.recommended && "text-accent-ink")}>
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-b border-line">
              <th scope="row" className="py-3.5 pr-4 text-left font-normal text-ink-2">{r.label}</th>
              {creditPacks.map((p) => (
                <td key={p.id} className="px-3 py-3.5 tabular-nums">{r.cells(p)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Yes() {
  return (
    <>
      <Check className="size-4 text-accent-ink" aria-hidden />
      <span className="sr-only">Included</span>
    </>
  );
}

/** Per-video credit calculator, using the same pricing function as the server. */
export function CreditCalculator() {
  const [planId, setPlanId] = useState("director-1");
  const plan = calcPlans.find((p) => p.id === planId)!;
  const lengths = plan.output === "motion" || plan.output === "graphic" ? durationsFor(plan.output) : FOOTAGE_LENGTHS;
  const [lengthIndex, setLengthIndex] = useState(3);
  const index = Math.min(lengthIndex, lengths.length - 1);
  const seconds = lengths[index];
  const credits = outputCredits(plan.output, seconds, plan.types);
  const recommended = creditPacks.find((p) => p.recommended) ?? creditPacks[2];
  const ids = { plan: useId(), length: useId() };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="card grid gap-6 p-6">
        <div className="grid gap-2">
          <label htmlFor={ids.plan} className="t-label text-muted">What are you making?</label>
          <select id={ids.plan} value={planId} onChange={(e) => setPlanId(e.target.value)} className="h-12 w-full min-w-0 rounded-[var(--radius-sm)] border border-line-strong bg-bg px-3">
            {calcPlans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <div className="grid gap-3">
          <label htmlFor={ids.length} className="t-label text-muted">
            {plan.output === "motion" || plan.output === "graphic" ? "Finished length" : "Footage length"} · <span className="text-ink">{fmtLength(seconds)}</span>
          </label>
          <input id={ids.length} type="range" min={0} max={lengths.length - 1} step={1} value={index} onChange={(e) => setLengthIndex(Number(e.target.value))} aria-valuetext={fmtLength(seconds)} className="w-full accent-[var(--accent)]" />
        </div>
        <p className="text-sm text-muted">{plan.how}. Rounded up, minimum 10 credits per video.</p>
      </div>
      <div className="flex flex-col justify-center rounded-[var(--radius-md)] bg-charcoal p-6 text-ivory" aria-live="polite">
        <p className="t-label text-ivory/60">This video uses</p>
        <p className="mt-3 font-serif text-7xl leading-none tabular-nums">
          {credits} <span className="font-sans text-base text-ivory/60">credits</span>
        </p>
        <p className="mt-4 text-sm text-ivory/75">
          About {formatUsd(Math.round(credits * BASE_CENTS_PER_CREDIT))} at the {creditPacks[0].name} rate. {recommended.name} covers {Math.floor(recommended.credits / credits)} videos like this.
        </p>
      </div>
    </div>
  );
}

export function AddOns() {
  return (
    <div id="priority" className="grid scroll-mt-24 gap-4 md:grid-cols-2">
      <div className="card flex flex-col p-6">
        <p className="t-label text-muted">Add-on · {priority.billing}</p>
        <h3 className="t-h3 mt-2">{priority.name} — {formatUsd(priority.priceCents)}</h3>
        <p className="mt-2 text-sm text-ink-2">{priority.pitch} Priority jobs skip the shared queue for processing, rendering and export. It does not guarantee a delivery time.</p>
        <div className="mt-auto pt-5">
          <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="outline" />
        </div>
      </div>
      <div className="card flex flex-col p-6">
        <p className="t-label text-muted">Add-on · {apiAccess.billing}</p>
        <h3 className="t-h3 mt-2">{apiAccess.name} — {formatUsd(apiAccess.priceCents)}</h3>
        <p className="mt-2 text-sm text-ink-2">{apiAccess.detail} Included free with {API_INCLUDED_PACKS.map((id) => creditPacks.find((p) => p.id === id)!.name).join(", ")}.</p>
        <a href="/developers" className="mt-auto inline-flex pt-5 text-sm font-medium underline underline-offset-4">How API access works</a>
      </div>
    </div>
  );
}
