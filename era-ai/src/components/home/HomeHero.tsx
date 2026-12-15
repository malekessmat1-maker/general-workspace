"use client";

import { useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { HERO_LABEL, HERO_RAW, heroLevels } from "@/content/work";
import { BeforeAfter } from "./BeforeAfter";

/**
 * Homepage opener: the same seconds of a public interview, raw and finished, side by side. The edits were made by hand
 * by POWER studio as spec work; the copy says "what a finished edit looks like", never that Era's AI made them, and the
 * label under the player says whose footage it is.
 */
export function HomeHero() {
  const [level, setLevel] = useState<(typeof heroLevels)[number]["id"]>(heroLevels[0].id);
  return (
    <section aria-labelledby="hero-title" className="stage-dark relative -mt-[68px] overflow-hidden bg-[#08080a] pb-14 pt-[104px] text-ink md:pb-20 md:pt-[128px]">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_75%_30%,rgba(255,90,31,0.22),transparent_70%),radial-gradient(40%_40%_at_10%_90%,rgba(106,92,245,0.14),transparent_70%)]" />
      <div className="container-era relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <p className="t-label text-muted">AI video editor</p>
          <h1 id="hero-title" className="mt-4 font-display text-[clamp(2.5rem,5.6vw,5.25rem)] font-bold leading-[0.95] tracking-[-0.04em]">
            Footage in. <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">Motion</span> out.
          </h1>
          <p className="t-lead mt-5 max-w-xl text-ink-2">
            Upload your clips and say what you want. Era cuts, captions and animates them into a video that’s ready to post — on your brand, in your language.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="#create" size="lg" arrow>
              Start creating
            </ButtonLink>
            <ButtonLink href="#samples" size="lg" variant="outline">
              See finished edits
            </ButtonLink>
          </div>
        </div>

        <figure className="lg:col-span-7">
          <div className="overflow-hidden rounded-[var(--radius-lg)] shadow-[0_40px_120px_-40px_rgba(255,90,31,0.45)] ring-1 ring-white/15">
            <BeforeAfter raw={HERO_RAW} edit={level} priority labels={["Raw recording", "Finished edit"]} sliderLabel="Drag to compare the raw recording with the finished edit" />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Level of edit" className="flex flex-wrap gap-1.5">
              {heroLevels.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  aria-pressed={level === l.id}
                  title={l.detail}
                  onClick={() => setLevel(l.id)}
                  className={cn(
                    "h-9 rounded-full border px-3.5 text-sm transition-colors",
                    level === l.id ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink hover:text-ink",
                  )}
                >
                  {l.name}
                </button>
              ))}
            </div>
            <p className="text-sm text-muted">What a finished edit looks like — drag the divider.</p>
          </div>
          <figcaption className="mt-3 text-xs leading-relaxed text-muted">
            <span className="font-medium text-ink-2">{HERO_LABEL}.</span> Edited by hand by POWER studio.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
