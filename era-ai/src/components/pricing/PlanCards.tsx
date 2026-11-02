"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarCheck, Check, Zap } from "lucide-react";
import { apiAccess, creditPacks, formatUsd, priority, savingsPercent, videosPerPack, BASE_CENTS_PER_CREDIT } from "@/content/pricing";
import { BYOK_BANNER, BYOK_BANNER_PLANS, CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, formatCredits } from "@/lib/claude/credits";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { CheckoutButton } from "./CheckoutButton";
import { PlanButton } from "./PlanButton";


/** Calculator rows: what an export costs depends on the edit (hybrid and full motion run on Opus). */
const kinds: { id: string; label: string; tenths: number }[] = [
  { id: "caption_only", label: "Captions only", tenths: CREDIT_TENTHS.export },
  { id: "other", label: "Captions with pop-ups, or another edit", tenths: CREDIT_TENTHS.export },
  { id: "hybrid", label: "Hybrid", tenths: CREDIT_TENTHS.opusExport },
  { id: "full_motion", label: "Full motion", tenths: CREDIT_TENTHS.opusExport },
];
const MAX_CHANGES = 10;

function Tick() {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white/12 ring-1 ring-white/15">
      <Check className="size-3.5" strokeWidth={2.5} aria-hidden />
    </span>
  );
}

/** Counts up to `to` the first time it scrolls into view (instantly with reduced motion). */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(to);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / 1400);
        setValue(Math.round(to * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return <span ref={ref} className="tabular-nums">{value.toLocaleString("en-US")}</span>;
}

/**
 * Cinematic plan pricing (dark stage in both themes): the five monthly plans, a
 * per-video calculator and the Priority add-on. A plan can be bought once Stripe is
 * configured and the plan has its price (`sellable`); until then its button is
 * disabled and says payments are coming soon.
 */
export function PlanCards({ headingId, heading, lead, sellable }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode; sellable: readonly string[] }) {
  const purchasable = sellable.length > 0;
  const [kindId, setKindId] = useState("other");
  const kind = kinds.find((k) => k.id === kindId)!;
  const [changes, setChanges] = useState(2);
  const [reference, setReference] = useState(false);
  const tenths = kind.tenths + Math.max(0, changes - FREE_REVISIONS_PER_EXPORT) * CREDIT_TENTHS.revision + (reference ? CREDIT_TENTHS.analysis : 0);
  const credits = tenths / 10;
  const featured = creditPacks.find((p) => p.recommended) ?? creditPacks[2];
  const ids = { kind: useId(), changes: useId(), reference: useId() };

  return (
    <div className="relative isolate overflow-hidden rounded-[32px] bg-stage px-4 pb-10 pt-14 text-white sm:px-8 md:px-12 md:pb-14 md:pt-20">
      {/* Glow: a soft blue light sweeping up behind the cards */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-[8%] h-[70%] w-[46%] -translate-x-1/2 rotate-[18deg] rounded-[50%] bg-[radial-gradient(closest-side,#3b6cff_0%,#1d3fd6_45%,transparent_100%)] opacity-70 blur-[60px] motion-safe:animate-[aurora_22s_ease-in-out_infinite_alternate]" />
        <div className="absolute left-[30%] top-[55%] h-[45%] w-[38%] -rotate-[24deg] rounded-[50%] bg-[radial-gradient(closest-side,#9fd2ff_0%,#2b5cff_40%,transparent_100%)] opacity-40 blur-[70px]" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_45%,transparent,rgba(4,4,6,0.9))]" />
      </div>

      {/* Giant faded word behind the heading */}
      <p
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-2 -z-10 select-none text-center font-display text-[clamp(5rem,19vw,15rem)] font-bold leading-none tracking-[-0.06em] text-transparent [background:linear-gradient(180deg,rgba(70,110,255,0.4),rgba(70,110,255,0.03)_80%)_text] md:top-4"
      >
        Pricing
      </p>

      <div className="relative mx-auto max-w-3xl pt-[clamp(1.5rem,6vw,4.5rem)] text-center">
        <p className="font-display text-xl font-semibold tracking-tight text-stage-accent sm:text-2xl">Era AI</p>
        <h2 id={headingId} className="t-h2 mt-3">{heading}</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-stage-muted">{lead}</p>
      </div>

      <ul className="relative mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {creditPacks.map((p) => {
          const saving = savingsPercent(p);
          return (
            <li
              key={p.id}
              className={cn(
                "group relative flex flex-col rounded-[28px] border p-6 backdrop-blur-2xl transition-[transform,box-shadow,border-color] duration-500 ease-[var(--ease-out-expo)] motion-safe:hover:-translate-y-1.5",
                "shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
                p.recommended
                  ? "border-stage-accent/60 bg-[linear-gradient(180deg,rgba(120,160,255,0.16),rgba(20,24,40,0.55))] shadow-[0_0_0_1px_rgba(156,196,255,0.25),0_0_40px_-6px_rgba(90,140,255,0.65),inset_0_1px_0_rgba(255,255,255,0.18)]"
                  : "border-stage-line-strong bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] hover:border-white/30",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-medium">{p.name}</h3>
                {p.recommended && <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-stage-accent ring-1 ring-white/15">Popular</span>}
              </div>
              <p className="mt-2 font-display text-[2.6rem] font-semibold leading-none tracking-[-0.04em]">
                {formatUsd(p.priceCents)}
                <span className="ml-1 text-lg font-normal tracking-normal text-stage-muted">/month</span>
              </p>
              <p className="mt-4 min-h-[2.75rem] text-sm leading-snug text-stage-muted">{p.blurb}</p>
              <ul className="mt-5 grid gap-3 text-sm text-white/85">
                <li className="flex items-start gap-3">
                  <Tick />
                  <span>
                    <span className="font-semibold text-white"><CountUp to={p.credits} /></span> credits
                    <span className="mt-0.5 block text-xs text-stage-muted">~{videosPerPack(p.credits)[0].toLocaleString("en-US")}–{videosPerPack(p.credits)[1].toLocaleString("en-US")} videos a month{saving > 0 ? ` · save ${saving}%` : ""}</span>
                  </span>
                </li>
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-3">
                    <Tick />
                    <span className="pt-0.5 leading-snug">{f}</span>
                  </li>
                ))}
              </ul>
              {BYOK_BANNER_PLANS.includes(p.id) && (
                <p className="mt-5 rounded-xl border border-stage-accent/40 bg-stage-accent/10 px-3 py-2 text-center text-xs font-medium text-stage-accent">
                  {BYOK_BANNER}
                  <span className="mt-0.5 block font-normal text-stage-muted">Jobs on your own AI key use no credits.</span>
                </p>
              )}
              <div className="mt-auto flex justify-center pt-8">
                {sellable.includes(p.id) ? (
                  <PlanButton plan={p.id} label={`Subscribe to ${p.name}`} className="w-full max-w-[12rem]" buttonClassName="h-10! border-0! bg-white! text-black! hover:bg-white/85! text-sm!" />
                ) : (
                  <Button variant="outline" disabled aria-disabled className="h-10! w-full max-w-[12rem] border-white/25! bg-transparent! text-sm! text-white!">
                    Payments coming soon
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-center text-xs text-stage-muted">Video counts assume 1 credit per video, or 1.5 for hybrid and full motion over 30 seconds; changes past the free two cost extra.</p>

      <p className="mt-8 flex items-start gap-3 text-[0.9375rem] text-white/80">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-black" aria-hidden>
          <CalendarCheck className="size-3.5" strokeWidth={2.5} />
        </span>
        <span>
          <span className="font-medium text-white">Billed monthly. Cancel anytime.</span> Each paid month adds your plan’s credits; credits are the only limit. Unused plan
          credits don’t roll over to the next month. A video is charged when it starts, and refunded in full if it fails. Upgrade whenever you need more (you get
          the difference in credits straight away), or cancel from Settings — your plan stays active until the end of the month you’ve paid for.
          {!purchasable && " Online payments are coming soon."}
        </span>
      </p>

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid gap-5 rounded-[28px] border border-stage-line-strong bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:p-6">
          <div className="grid gap-2">
            <label htmlFor={ids.kind} className="t-label text-stage-muted">What are you making?</label>
            <select
              id={ids.kind}
              value={kindId}
              onChange={(e) => setKindId(e.target.value)}
              className="h-11 rounded-xl border border-stage-line-strong bg-stage-raised px-3 text-white [&>option]:text-black"
            >
              {kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
          <div className="grid gap-2">
            <label htmlFor={ids.changes} className="t-label text-stage-muted">
              Changes you ask for · <span className="text-white">{changes}</span>
            </label>
            <input
              id={ids.changes}
              type="range"
              min={0}
              max={MAX_CHANGES}
              step={1}
              value={changes}
              onChange={(e) => setChanges(Number(e.target.value))}
              aria-valuetext={`${changes} changes`}
              className="w-full accent-stage-accent"
            />
          </div>
          <label htmlFor={ids.reference} className="flex items-center gap-3 text-sm text-white/80">
            <input id={ids.reference} type="checkbox" checked={reference} onChange={(e) => setReference(e.target.checked)} className="size-4 accent-stage-accent" />
            Match a reference video
          </label>
          <p className="text-sm text-stage-muted">
            An export costs {formatCredits(CREDIT_TENTHS.export)} credit ({formatCredits(CREDIT_TENTHS.opusExport)} for hybrid and full motion over 30 seconds). The first{" "}
            {FREE_REVISIONS_PER_EXPORT} changes to each export are free, then {formatCredits(CREDIT_TENTHS.revision)} each. Analysing a reference video costs{" "}
            {formatCredits(CREDIT_TENTHS.analysis)}.
          </p>
        </div>
        <div className="flex flex-col justify-center rounded-[28px] border border-stage-line-strong bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:p-6" aria-live="polite">
          <p className="t-label text-stage-muted">This video costs</p>
          <p className="mt-3 font-display text-6xl font-semibold leading-none tracking-[-0.045em] tabular-nums">
            {credits} <span className="t-label align-middle text-sm text-stage-muted">credits</span>
          </p>
          <p className="mt-4 text-sm text-stage-muted">
            About {formatUsd(Math.round(credits * BASE_CENTS_PER_CREDIT))} on {creditPacks[0].name}, less on bigger plans. A month of {featured.name} covers{" "}
            {Math.floor((featured.credits * 10) / tenths)} of them.
          </p>
        </div>
      </div>

      <div id="priority" className="mt-6 flex scroll-mt-24 flex-col gap-4 rounded-[28px] border border-stage-line-strong bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex max-w-2xl items-start gap-3 text-stage-muted">
          <Zap aria-hidden className="mt-1 size-4 shrink-0 text-stage-accent" fill="currentColor" />
          <span>
            <strong className="font-semibold text-white">Priority, {formatUsd(priority.priceCents)} once, yours for life.</strong> {priority.pitch} Around half the
            wait on processing, rendering and export.
          </span>
        </p>
        <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="outline" className="shrink-0 sm:w-64" buttonClassName="border-0! bg-white! text-black! hover:bg-white/85!" />
      </div>
      <p className="mt-4 text-center text-sm text-stage-muted">
        The developer API and API keys are included with Sequence and above, or {formatUsd(apiAccess.priceCents)} once.{" "}
        <a href="/developers" className="text-white underline underline-offset-4">Learn more</a>
      </p>
    </div>
  );
}
