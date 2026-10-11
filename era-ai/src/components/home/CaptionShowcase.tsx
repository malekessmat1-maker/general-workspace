"use client";

import { useState } from "react";
import { CaptionPreview, type CaptionLook } from "@/components/previews/CaptionPreview";
import { SceneMonitor } from "@/components/previews/SceneMonitor";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type CaptionAnimationId, type CaptionStyleId, captionAnimations, captionStyles } from "@/content/captions";
import { cn } from "@/lib/cn";
import { captionScenes } from "@/content/stock";

const highlightFor: Partial<Record<CaptionStyleId, string>> = {
  highlight: "#7C3AED",
  marker: "#FACC15",
  gradient: "#FF4FA3",
  glow: "#00E5FF",
  stacked: "#E8FF3A",
  sticker: "#FF5A1F",
  glass: "#7DD3FC",
  duo: "#FFC857",
};

function lookFor(style: CaptionStyleId, animation: CaptionAnimationId, size: CaptionLook["size"], position: CaptionLook["position"]): CaptionLook {
  return { style, animation, textColor: "#FFFFFF", highlightColor: highlightFor[style] ?? "#FF5A1F", size, position, wordsPerLine: "few" };
}

export function CaptionShowcase() {
  const [style, setStyle] = useState<CaptionStyleId>("highlight");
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
          lead={`Most short-form is watched on mute. ${captionStyles.length} caption looks, seven animations, any colour — every option below is playing live, exactly as it does in the style test.`}
        />

        <div className="mt-14 grid gap-10 md:mt-20 lg:grid-cols-12 lg:gap-12">
          <fieldset className="order-2 lg:order-1 lg:col-span-7">
            <legend className="t-label mb-4 text-muted">Caption look</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {captionStyles.map((s) => {
                const active = s.id === style;
                return (
                  <label
                    key={s.id}
                    className={cn(
                      "group cursor-pointer overflow-hidden rounded-[var(--radius-md)] border bg-raised transition-[border-color,box-shadow] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]",
                      active ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong",
                    )}
                  >
                    <input type="radio" name="showcase-style" checked={active} onChange={() => setStyle(s.id)} className="sr-only" />
                    <SceneMonitor ratio="4/5" scene={captionScenes[s.id]} paused={!active} className="rounded-none">
                      <CaptionPreview look={lookFor(s.id, active ? animation : "pop", "s", "bottom")} />
                    </SceneMonitor>
                    <span className="block px-3 py-2.5">
                      <span className="block text-sm font-medium">{s.name}</span>
                      <span className="block truncate text-xs text-muted">{s.bestFor}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <div className="mx-auto max-w-[340px]">
                <SceneMonitor key={style} scene={captionScenes[style]} ratio="9/16" label={`${current.name} / ${captionAnimations.find((a) => a.id === animation)!.name}`} className="shadow-[0_40px_80px_-30px_rgba(0,0,0,0.5)]">
                  <CaptionPreview look={lookFor(style, animation, "m", "bottom")} />
                </SceneMonitor>
              </div>
              <p className="mx-auto mt-6 max-w-md text-[1.0625rem] leading-relaxed text-ink-2" aria-live="polite">
                <strong className="font-semibold text-ink">{current.name}.</strong> {current.description}
              </p>
              <ChoiceGroup
                className="mx-auto mt-6 max-w-md"
                legend="Animation"
                options={captionAnimations.map((a) => ({ id: a.id, label: a.name }))}
                value={animation}
                onChange={setAnimation}
              />
              <div className="mx-auto mt-8 max-w-md">
                <ButtonLink href="/style-lab" variant="ink" arrow>
                  Build your full caption look
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
