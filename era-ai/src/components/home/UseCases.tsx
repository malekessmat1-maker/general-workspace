"use client";

import Link from "next/link";
import { useState } from "react";
import { Play } from "lucide-react";
import { LookScene } from "@/components/looks/LookScene";
import { type LookId, getLook } from "@/content/looks";
import { editRatePerMinute } from "@/lib/pricing-guide";
import type { Output } from "@/lib/credits";
import type { MotionTypeId } from "@/content/motion";
import { cn } from "@/lib/cn";

const cases: { look: LookId; title: string; text: string; how: string; output: Output; motion?: MotionTypeId; href: string }[] = [
  {
    look: "multicam",
    title: "Podcasts & talking heads",
    text: "Turn a conversation into a short with captions and camera changes on the lines that land.",
    how: "Edit my footage · natural pacing · captions",
    output: "cut",
    href: "/create?output=cut",
  },
  {
    look: "velocity",
    title: "Sport & action",
    text: "Speed ramps, punch-ins and a flash on the moment, paced so nobody scrolls away.",
    how: "Edit my footage · retention pacing",
    output: "retention",
    href: "/create?output=retention",
  },
  {
    look: "luxe",
    title: "Brands & products",
    text: "Slow motion, a soft grade and a serif title revealed through a mask.",
    how: "Edit my footage · hybrid motion",
    output: "director",
    motion: "type3",
    href: "/create?output=director&look=luxe",
  },
];

/** Three curated examples. One plays at a time (hover, focus or tap); the rest show a still. */
export function UseCases() {
  const [active, setActive] = useState<LookId | null>(null);
  return (
    <section aria-labelledby="examples-title" className="section-y border-t border-line">
      <div className="container-era">
        <div className="max-w-2xl">
          <h2 id="examples-title" className="t-h2">Three things people make.</h2>
          <p className="mt-4 text-lg text-ink-2">
            Each clip is an illustrative edit made by hand by the Era team from licensed stock footage, to show the style. Hover or tap to play.
          </p>
        </div>
        <ul className="mt-10 grid gap-6 md:grid-cols-3">
          {cases.map((c) => {
            const on = active === c.look;
            return (
              <li key={c.look} className="flex flex-col">
                <button
                  type="button"
                  onMouseEnter={() => setActive(c.look)}
                  onMouseLeave={() => setActive((a) => (a === c.look ? null : a))}
                  onFocus={() => setActive(c.look)}
                  onBlur={() => setActive((a) => (a === c.look ? null : a))}
                  onClick={() => setActive((a) => (a === c.look ? null : c.look))}
                  aria-pressed={on}
                  aria-label={`${on ? "Pause" : "Play"} the ${getLook(c.look)!.name} example`}
                  className="group relative block overflow-hidden rounded-[var(--radius-md)] ring-1 ring-line focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus)]"
                >
                  <LookScene id={c.look} play={on} />
                  {!on && (
                    <span className="pointer-events-none absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/25 backdrop-blur">
                      <Play className="size-4 translate-x-px" aria-hidden />
                    </span>
                  )}
                  <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">Illustrative</span>
                </button>
                <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em]">{c.title}</h3>
                <p className="mt-1.5 text-ink-2">{c.text}</p>
                <dl className="mt-4 grid gap-1 text-sm">
                  <div className="flex gap-2"><dt className="text-muted">To make it:</dt><dd className="text-ink">{c.how}</dd></div>
                  <div className="flex gap-2"><dt className="text-muted">Cost:</dt><dd className="text-ink">{editRatePerMinute(c.output, c.motion)} credits per minute of your footage</dd></div>
                </dl>
                <Link href={c.href} className={cn("mt-4 inline-flex min-h-11 items-center self-start text-[0.9375rem] font-medium underline decoration-line-strong underline-offset-4 hover:decoration-accent")}>
                  Start an edit like this
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-8 text-sm text-ink-2">
          Browse every look on the <Link href="/looks" className="underline underline-offset-2">Looks page</Link>.
        </p>
      </div>
    </section>
  );
}
