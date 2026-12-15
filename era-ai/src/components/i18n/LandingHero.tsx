"use client";

import { useState } from "react";
import { BeforeAfter } from "@/components/home/BeforeAfter";
import { cn } from "@/lib/cn";
import { HERO_RAW, heroLevels } from "@/content/work";
import type { LandingCopy } from "@/content/i18n";

/** The landing pages' before/after, with its labels, level names and footage credit in the page's language. */
export function LandingHero({ copy }: { copy: LandingCopy }) {
  const [level, setLevel] = useState<(typeof heroLevels)[number]["id"]>(heroLevels[0].id);
  return (
    <figure>
      <div className="overflow-hidden rounded-[var(--radius-lg)] shadow-[0_40px_120px_-40px_rgba(255,90,31,0.45)] ring-1 ring-white/15">
        <BeforeAfter raw={HERO_RAW} edit={level} priority labels={copy.compare} sliderLabel={copy.dragHint} playLabel={copy.play} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" className="flex flex-wrap gap-1.5">
          {heroLevels.map((l, i) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={level === l.id}
              onClick={() => setLevel(l.id)}
              className={cn("h-9 rounded-full border px-3.5 text-sm transition-colors", level === l.id ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink hover:text-ink")}
            >
              {copy.levels[i]}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted">{copy.dragHint}</p>
      </div>
      <figcaption className="mt-3 text-xs leading-relaxed text-muted">
        <span className="font-medium text-ink-2">{copy.heroLabel}.</span> {copy.editedBy}
      </figcaption>
    </figure>
  );
}
