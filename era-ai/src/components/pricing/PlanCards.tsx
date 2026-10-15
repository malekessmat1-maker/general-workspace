"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarCheck, Check, Zap } from "lucide-react";
import { type MotionTypeId } from "@/content/motion";
import { apiAccess, creditPacks, formatUsd, priority, savingsPercent, videosPerPack, BASE_CENTS_PER_CREDIT } from "@/content/pricing";
import { durationsFor, outputCredits, type Output } from "@/lib/credits";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/Button";
import { CheckoutButton } from "./CheckoutButton";
import { PlanButton } from "./PlanButton";


/** Calculator rows: every output, with AI Director split by motion type. */
const plans: { id: string; label: string; output: Output; type?: MotionTypeId; how: string }[] = [
  { id: "motion", label: "Motion graphics (from a prompt)", output: "motion", how: "3 credits per second of finished video" },
  { id: "director-1", label: "AI Director · pop-ups", output: "director", type: "type1", how: "Captions 20 + pop-ups 30 credits per minute of footage" },
  { id: "director-3", label: "AI Director · hybrid", output: "director", type: "type3", how: "Captions 20 + hybrid 60 credits per minute of footage" },
  { id: "director-2", label: "AI Director · full motion", output: "director", type: "type2", how: "Captions 20 + full motion 120 credits per minute of footage" },
  { id: "retention", label: "Retention editing", output: "retention", how: "Captions 20 + retention 60 credits per minute of footage" },
  { id: "graphic", label: "Single graphic", output: "graphic", how: "3 credits per second of the graphic" },
  { id: "cut", label: "Just edit my video", output: "cut", how: "20 credits per minute of footage to cut and caption" },
];
const FOOTAGE_LENGTHS = Array.from({ length: 40 }, (_, i) => (i + 1) * 15); // 15 s … 10 min

const fmtLength = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`);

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
 * per-video calculator and the Priority add-on. Plans can be bought once a payment
 * provider is configured (`purchasable`); until then each card leads to Support.
 */
export function PlanCards({ headingId, heading, lead, purchasable }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode; purchasable: boolean }) {
  const [planId, setPlanId] = useState("director-1");
  const plan = plans.find((p) => p.id === planId)!;
  const lengths = plan.output === "motion" || plan.output === "graphic" ? durationsFor(plan.output) : FOOTAGE_LENGTHS;
  const [lengthIndex, setLengthIndex] = useState(1);
  const index = Math.min(lengthIndex, lengths.length - 1);
  const seconds = lengths[index];
  const credits = outputCredits(plan.output, seconds, plan.type);
  const ids = { plan: useId(), length: useId() };

  return (
    <div className="relative isolate overflow-hidden rounded-[32px] bg-[#040406] px-4 pb-10 pt-14 text-white sm:px-8 md:px-12 md:pb-14 md:pt-20">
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
        <p className="font-display text-xl font-semibold tracking-tight text-[#9cc4ff] sm:text-2xl">Era AI</p>
        <h2 id={headingId} className="t-h2 mt-3">{heading}</h2>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-white/70">{lead}</p>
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
                  ? "border-[#9cc4ff]/60 bg-[linear-gradient(180deg,rgba(120,160,255,0.16),rgba(20,24,40,0.55))] shadow-[0_0_0_1px_rgba(156,196,255,0.25),0_0_40px_-6px_rgba(90,140,255,0.65),inset_0_1px_0_rgba(255,255,255,0.18)]"
                  : "border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] hover:border-white/30",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xl font-medium">{p.name}</h3>
                {p.recommended && <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[#cfe2ff] ring-1 ring-white/15">Popular</span>}
              </div>
              <p className="mt-2 font-display text-[2.6rem] font-semibold leading-none tracking-[-0.04em]">
                {formatUsd(p.priceCents)}
                <span className="ml-1 text-lg font-normal tracking-normal text-white/55">/month</span>
              </p>
              <p className="mt-4 min-h-[2.75rem] text-sm leading-snug text-white/65">{p.blurb}</p>
              <ul className="mt-5 grid gap-3 text-sm text-white/85">
                <li className="flex items-start gap-3">
                  <Tick />
                  <span>
                    <span className="font-semibold text-white"><CountUp to={p.credits} /></span> credits
                    <span className="mt-0.5 block text-xs text-white/50">~{videosPerPack(p.credits)[0].toLocaleString("en-US")}–{videosPerPack(p.credits)[1].toLocaleString("en-US")} videos a month{saving > 0 ? ` · save ${saving}%` : ""}</span>
                  </span>
                </li>
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-3">
                    <Tick />
                    <span className="pt-0.5 leading-snug">{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex justify-center pt-8">
                {purchasable ? (
                  <PlanButton plan={p.id} label={`Choose ${p.name}`} className="w-full max-w-[12rem]" buttonClassName="h-10! border-0! bg-white! text-black! hover:bg-white/85! text-sm!" />
                ) : (
                  <ButtonLink href={`/support?plan=${p.id}`} variant="outline" className="h-10! w-full max-w-[12rem] border-0! bg-white! text-sm! text-black! hover:bg-white/85!">
                    Choose {p.name}
                  </ButtonLink>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-center text-xs text-white/45">Video counts are estimates; the real number depends on length and motion type.</p>

      <p className="mt-8 flex items-start gap-3 text-[0.9375rem] text-white/80">
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-black" aria-hidden>
          <CalendarCheck className="size-3.5" strokeWidth={2.5} />
        </span>
        <span>
          <span className="font-medium text-white">Billed monthly. Cancel anytime.</span> Each paid month adds your plan’s credits and exports. Every video sets aside
          its estimated cost before it starts, and you’re charged only what it actually uses. Upgrade whenever you need more, or cancel from Settings — your
          plan stays active until the end of the month you’ve paid for.
          {!purchasable && " Online checkout opens soon; to start a plan now, contact us."}
        </span>
      </p>

      <div className="mt-10 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid gap-5 rounded-[28px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:p-6">
          <div className="grid gap-2">
            <label htmlFor={ids.plan} className="t-label text-white/60">What are you making?</label>
            <select
              id={ids.plan}
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className="h-11 rounded-xl border border-white/15 bg-[#161618] px-3 text-white [&>option]:text-black"
            >
              {plans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
          <div className="grid gap-2">
            <label htmlFor={ids.length} className="t-label text-white/60">
              {plan.output === "motion" || plan.output === "graphic" ? "Finished length" : "Footage length"} · <span className="text-white">{fmtLength(seconds)}</span>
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
              className="w-full accent-[#9cc4ff]"
            />
          </div>
          <p className="text-sm text-white/60">{plan.how}. Rounded up, minimum 10 credits per video.</p>
        </div>
        <div className="flex flex-col justify-center rounded-[28px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:p-6" aria-live="polite">
          <p className="t-label text-white/60">This video costs</p>
          <p className="mt-3 font-display text-6xl font-semibold leading-none tracking-[-0.045em] tabular-nums">
            {credits} <span className="t-label align-middle text-sm text-white/60">credits</span>
          </p>
          <p className="mt-4 text-sm text-white/70">
            About {formatUsd(Math.round(credits * BASE_CENTS_PER_CREDIT))} on {creditPacks[0].name}, less on bigger plans. A month of{" "}
            {creditPacks.find((p) => p.recommended)?.name ?? creditPacks[2].name} covers {Math.floor((creditPacks.find((p) => p.recommended) ?? creditPacks[2]).credits / credits)} of them.
          </p>
        </div>
      </div>

      <div id="priority" className="mt-6 flex scroll-mt-24 flex-col gap-4 rounded-[28px] border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,0.07),rgba(255,255,255,0.02))] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex max-w-2xl items-start gap-3 text-white/75">
          <Zap aria-hidden className="mt-1 size-4 shrink-0 text-[#9cc4ff]" fill="currentColor" />
          <span>
            <strong className="font-semibold text-white">Priority, {formatUsd(priority.priceCents)} once, yours for life.</strong> {priority.pitch} Around half the
            wait on processing, rendering and export.
          </span>
        </p>
        <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="outline" className="shrink-0 sm:w-64" buttonClassName="border-0! bg-white! text-black! hover:bg-white/85!" />
      </div>
      <p className="mt-4 text-center text-sm text-white/60">
        The developer API and API keys are included with Sequence and above, or {formatUsd(apiAccess.priceCents)} once.{" "}
        <a href="/developers" className="text-white underline underline-offset-4">Learn more</a>
      </p>
    </div>
  );
}
