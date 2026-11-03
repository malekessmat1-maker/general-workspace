"use client";

import { useState } from "react";
import { plans } from "@/content/plans";

const usd = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: cents % 100 ? 2 : 0 })}`;
const sellable = plans.filter((p): p is typeof p & { priceCents: number; credits: number } => p.priceCents != null && p.credits != null);

const KINDS = [
  { label: "Captions or pop-ups", cost: 1 },
  { label: "Hybrid or full motion, over 30 s", cost: 1.5 },
] as const;

/** Say what you make in a month and see which plan covers it. Same credit rule as the plan cards. */
export function PlanDial() {
  const [videos, setVideos] = useState(20);
  const [kind, setKind] = useState(0);
  const need = videos * KINDS[kind].cost;
  const plan = sellable.find((p) => p.credits >= need);
  const best = plan ?? sellable[sellable.length - 1];
  const fill = (videos / 400) * 100;

  return (
    <section aria-label="Find your plan" className="relative mb-16 grid gap-8 overflow-hidden rounded-[var(--radius-md)] border border-line-strong bg-surface p-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:p-10">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 bg-[radial-gradient(closest-side,rgba(255,90,31,0.22),transparent)]" />
      <div className="relative grid content-start gap-7">
        <div>
          <label htmlFor="dial-videos" className="flex items-baseline justify-between gap-4">
            <span className="text-lg font-medium">Videos you post a month</span>
            <output htmlFor="dial-videos" className="font-display text-5xl font-semibold tracking-[-0.04em] tabular-nums">{videos}</output>
          </label>
          <input
            id="dial-videos"
            type="range"
            min={1}
            max={400}
            value={videos}
            onChange={(e) => setVideos(Number(e.target.value))}
            style={{ background: `linear-gradient(90deg, var(--accent) ${fill}%, var(--line-strong) ${fill}%)` }}
            className="dial mt-4 w-full"
          />
        </div>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-lg font-medium">What kind?</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k, i) => (
              <label key={k.label} className={`flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-[0.9375rem] transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${i === kind ? "border-ink bg-ink text-bg" : "border-line-strong hover:border-ink"}`}>
                <input type="radio" name="dial-kind" className="sr-only" checked={i === kind} onChange={() => setKind(i)} />
                {k.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div aria-live="polite" className="relative flex flex-col justify-between gap-6 rounded-[var(--radius-sm)] bg-bg p-6 ring-1 ring-line">
        <div>
          <p className="t-label text-muted">{plan ? "Your plan" : "More than one plan covers"}</p>
          <p className="t-h1 mt-3 text-accent">{best.name}</p>
          <p className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] tabular-nums">{usd(best.priceCents)}<span className="text-base font-normal text-muted"> /month</span></p>
          <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">
            {plan
              ? `${best.credits} credits a month. This takes ${need} of them, about ${usd(Math.round((best.priceCents / best.credits) * KINDS[kind].cost))} a video.`
              : `You'd need ${need} credits a month, and Studio includes ${best.credits}. Talk to us about volume.`}
          </p>
        </div>
        <a href="#plans-title" className="inline-flex h-11 w-fit items-center rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-on-accent">See {best.name}</a>
      </div>
    </section>
  );
}
