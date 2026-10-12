"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Zap } from "lucide-react";
import { type MotionTypeId } from "@/content/motion";
import { apiAccess, creditPacks, formatUsd, per100, priority, savingsPercent, BASE_CENTS_PER_CREDIT } from "@/content/pricing";
import { durationsFor, outputCredits, type Output } from "@/lib/credits";
import { cn } from "@/lib/cn";
import { CheckoutButton } from "./CheckoutButton";

const REEL = outputCredits("director", 30);
const MOTION_30 = outputCredits("motion", 30);

/** Calculator rows: the four outputs, with AI Director split by motion type. */
const plans: { id: string; label: string; output: Output; type?: MotionTypeId; how: string }[] = [
  { id: "motion", label: "Motion graphics (from a prompt)", output: "motion", how: "3 credits per second of finished video" },
  { id: "director-1", label: "AI Director · pop-ups", output: "director", type: "type1", how: "Captions 20 + pop-ups 30 credits per minute of footage" },
  { id: "director-3", label: "AI Director · hybrid", output: "director", type: "type3", how: "Captions 20 + hybrid 60 credits per minute of footage" },
  { id: "director-2", label: "AI Director · full motion", output: "director", type: "type2", how: "Captions 20 + full motion 120 credits per minute of footage" },
  { id: "graphic", label: "Single graphic", output: "graphic", how: "3 credits per second of the graphic" },
  { id: "cut", label: "Just edit my video", output: "cut", how: "20 credits per minute of footage to cut and caption" },
];
const FOOTAGE_LENGTHS = Array.from({ length: 40 }, (_, i) => (i + 1) * 15); // 15 s … 10 min

const fmtLength = (s: number) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`);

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
 * Cinematic credit pricing (dark stage in both themes): one-time packs or
 * auto-refill, a per-video calculator and the Priority add-on. Colours come
 * from the brand accent and the editor's track colours.
 */
export function CreditPricing({ headingId, heading, lead, autoRefill = true, cardOption = false }: { headingId: string; heading: React.ReactNode; lead: React.ReactNode; autoRefill?: boolean; cardOption?: boolean }) {
  const [refillChoice, setRefill] = useState(true);
  const refill = autoRefill && refillChoice;
  const [planId, setPlanId] = useState("director-1");
  const plan = plans.find((p) => p.id === planId)!;
  const lengths = plan.output === "motion" || plan.output === "graphic" ? durationsFor(plan.output) : FOOTAGE_LENGTHS;
  const [lengthIndex, setLengthIndex] = useState(1);
  const index = Math.min(lengthIndex, lengths.length - 1);
  const seconds = lengths[index];
  const credits = outputCredits(plan.output, seconds, plan.type);
  const ids = { plan: useId(), length: useId() };

  return (
    <div className="relative isolate overflow-hidden rounded-[28px] bg-[#0a0a0b] px-4 py-10 text-white sm:px-8 md:px-12 md:py-14">
      {/* Aurora in brand colours */}
      <div aria-hidden className="pointer-events-none absolute -inset-[30%] -z-10 opacity-60 blur-[80px] motion-safe:animate-[aurora_22s_ease-in-out_infinite_alternate]">
        <div className="absolute left-[15%] top-[20%] size-[34%] rounded-full bg-accent" />
        <div className="absolute right-[12%] top-[14%] size-[30%] rounded-full bg-track-motion" />
        <div className="absolute bottom-[12%] left-[42%] size-[32%] rounded-full bg-track-footage" />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(80%_70%_at_50%_40%,transparent,rgba(10,10,11,0.85))]" />

      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="t-label flex items-center gap-2 text-accent">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden /> Credits
          </p>
          <h2 id={headingId} className="t-h2 mt-5">{heading}</h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/75">{lead}</p>
        </div>
        {autoRefill && (
        <div role="radiogroup" aria-label="How you pay" className="inline-flex shrink-0 self-start rounded-full border border-white/15 bg-white/[0.06] p-1 lg:self-auto">
          {[
            [false, "One-time"],
            [true, "Auto-refill"],
          ].map(([on, label]) => (
            <button
              key={String(label)}
              type="button"
              role="radio"
              aria-checked={refill === on}
              onClick={() => setRefill(on as boolean)}
              className={cn("h-10 rounded-full px-5 text-sm font-medium transition-colors", refill === on ? "bg-white text-black" : "text-white/75 hover:text-white")}
            >
              {label as string}
            </button>
          ))}
        </div>
        )}
      </div>

      <p className="mt-6 min-h-[3rem] max-w-3xl text-[0.9375rem] leading-relaxed text-white/70" aria-live="polite">
        {refill
          ? "Auto-refill: when your balance reaches zero, the same pack is bought again on your saved card and the credits land at once, so a video never stalls halfway. No monthly fee — you only pay after you’ve used every credit."
          : autoRefill
            ? "One-time: buy a pack and top up yourself whenever you need more. Credits never expire."
            : "Buy a pack once and top up whenever you need more. Pay with PayPal or a card. Credits never expire."}
      </p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 [perspective:1200px]">
        {creditPacks.map((p) => {
          const saving = savingsPercent(p);
          return (
            <li
              key={p.id}
              className={cn(
                "group relative flex flex-col rounded-[20px] p-5 transition-[transform,box-shadow] duration-500 ease-[var(--ease-out-expo)] [transform-style:preserve-3d] motion-safe:hover:[transform:translateY(-8px)_rotateX(5deg)] hover:shadow-[0_30px_70px_-20px_rgba(0,0,0,0.8)]",
                p.recommended ? "pricing-ring bg-[#121214]" : "border border-white/12 bg-white/[0.05] backdrop-blur-md",
              )}
            >
              {p.recommended && <span className="t-label absolute -top-3 left-5 rounded-full bg-accent px-2.5 py-1.5 text-[10px] text-on-accent">Recommended</span>}
              <h3 className="t-label text-white/70">{p.name}</h3>
              <p className="mt-4 font-display text-5xl font-semibold leading-none tracking-[-0.045em]">{formatUsd(p.priceCents)}</p>
              <p className="t-label mt-2 text-[10px] text-white/50">{refill ? "per refill" : "once"}</p>
              <p className="mt-4 font-display text-xl font-semibold">
                <span className="text-accent"><CountUp to={p.credits} /></span> credits
              </p>
              <p className="t-label mt-4 border-t border-white/10 pt-4 text-[10px] text-white/45">At 30 s each</p>
              <ul className="mt-2 grid gap-1.5 text-sm text-white/70">
                <li>≈ {Math.floor(p.credits / REEL)} AI Director reels</li>
                <li>≈ {Math.floor(p.credits / MOTION_30)} motion videos</li>
                <li>{saving > 0 ? `Save ${saving}%` : "Starter rate"} · {per100(p)} per 100</li>
              </ul>
              <div className="mt-auto pt-6">
                <CheckoutButton product={p.id} autoRefill={refill} cardOption={cardOption && !refill} cardClassName="text-white" label={refill ? "Start auto-refill" : `Buy ${p.name}`} variant={p.recommended ? "primary" : "outline"} buttonClassName={p.recommended ? undefined : "border-white/25! text-white! hover:border-white! hover:bg-white/10!"} />
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid gap-5 rounded-[20px] border border-white/12 bg-white/[0.05] p-5 backdrop-blur-md sm:p-6">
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
              className="w-full accent-[var(--accent)]"
            />
          </div>
          <p className="text-sm text-white/60">{plan.how}. Rounded up, minimum 10 credits per video.</p>
        </div>
        <div className="flex flex-col justify-center rounded-[20px] border border-white/12 bg-white/[0.05] p-5 backdrop-blur-md sm:p-6" aria-live="polite">
          <p className="t-label text-white/60">This video costs</p>
          <p className="mt-3 font-display text-6xl font-semibold leading-none tracking-[-0.045em] tabular-nums">
            {credits} <span className="t-label align-middle text-sm text-white/60">credits</span>
          </p>
          <p className="mt-4 text-sm text-white/70">
            About {formatUsd(Math.round(credits * BASE_CENTS_PER_CREDIT))} on {creditPacks[0].name}, less on bigger packs. The{" "}
            {creditPacks.find((p) => p.recommended)?.name ?? creditPacks[2].name} pack covers {Math.floor((creditPacks.find((p) => p.recommended) ?? creditPacks[2]).credits / credits)} of them.
          </p>
        </div>
      </div>

      <div id="priority" className="mt-6 flex scroll-mt-24 flex-col gap-4 rounded-[20px] border border-white/12 bg-white/[0.05] p-5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="flex max-w-2xl items-start gap-3 text-white/75">
          <Zap aria-hidden className="mt-1 size-4 shrink-0 text-accent" fill="currentColor" />
          <span>
            <strong className="font-semibold text-white">Priority, {formatUsd(priority.priceCents)} once, yours for life.</strong> {priority.pitch} Around half the
            wait on processing, rendering and export.
          </span>
        </p>
        <CheckoutButton product="priority" label={`Add Priority — ${formatUsd(priority.priceCents)}`} variant="primary" className="shrink-0 sm:w-64" cardOption={cardOption} cardClassName="text-white" />
      </div>
      <p className="mt-4 text-center text-sm text-white/60">
        API &amp; app connections (Claude, ChatGPT, Cursor) are included with Sequence and above, or {formatUsd(apiAccess.priceCents)} once.{" "}
        <a href="/developers" className="text-white underline underline-offset-4">Learn more</a>
      </p>
    </div>
  );
}
