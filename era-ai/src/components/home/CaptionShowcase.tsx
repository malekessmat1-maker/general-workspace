"use client";

import { useState } from "react";
import { CaptionPreview } from "@/components/previews/CaptionPreview";
import { Monitor } from "@/components/previews/Monitor";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type CaptionAnimationId, type CaptionStyleId, captionAnimations, captionStyles } from "@/content/captions";
import { cn } from "@/lib/cn";

export function CaptionShowcase() {
  const [style, setStyle] = useState<CaptionStyleId>("punch");
  const [animation, setAnimation] = useState<CaptionAnimationId>("pop");
  const current = captionStyles.find((s) => s.id === style)!;

  return (
    <section id="captions" aria-labelledby="captions-title" className="defer-render section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era">
        <SectionHeader
          id="captions-title"
          code="00:02"
          eyebrow="Captions"
          title="Captions people actually read."
          lead="Most short-form is watched on mute. Pick a look and an animation below — this is exactly how the style test works, with every option playing live."
        />

        <div className="mt-14 grid gap-10 md:mt-20 lg:grid-cols-12 lg:gap-12">
          <div className="order-2 lg:order-1 lg:col-span-7">
            <fieldset>
              <legend className="t-label mb-4 text-muted">Caption look</legend>
              <ul className="border-t border-line-strong">
                {captionStyles.map((s, i) => {
                  const active = s.id === style;
                  return (
                    <li key={s.id} className="border-b border-line">
                      <label className="group flex cursor-pointer items-baseline gap-4 py-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)] sm:gap-6">
                        <input type="radio" name="showcase-style" checked={active} onChange={() => setStyle(s.id)} className="sr-only" />
                        <span className={cn("font-mono text-xs", active ? "text-accent-ink" : "text-muted")}>0{i + 1}</span>
                        <span className={cn("font-display text-2xl font-semibold tracking-[-0.025em] transition-colors sm:text-3xl", active ? "text-ink" : "text-muted group-hover:text-ink")}>
                          {s.name}
                        </span>
                        <span className="ml-auto hidden text-right text-sm text-muted sm:block">{s.bestFor}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
            <p className="mt-6 max-w-lg text-[1.0625rem] leading-relaxed text-ink-2" aria-live="polite">
              <strong className="font-semibold text-ink">{current.name}.</strong> {current.description}
            </p>
            <ChoiceGroup
              className="mt-8"
              legend="Animation"
              options={captionAnimations.map((a) => ({ id: a.id, label: a.name }))}
              value={animation}
              onChange={setAnimation}
            />
            <ButtonLink href="/style-lab" variant="ink" arrow className="mt-10">
              Build your full caption look
            </ButtonLink>
          </div>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <div className="mx-auto max-w-[360px] lg:sticky lg:top-24">
              <Monitor plate="coast" ratio="9/16" label={`${current.name} / ${captionAnimations.find((a) => a.id === animation)!.name}`}>
                <CaptionPreview
                  look={{ style, animation, textColor: "#FFFFFF", highlightColor: "#FF5A1F", size: "m", position: "bottom", wordsPerLine: "few" }}
                />
              </Monitor>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
