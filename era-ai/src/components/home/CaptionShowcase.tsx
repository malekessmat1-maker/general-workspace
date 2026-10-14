"use client";

import { type ReactNode, useState } from "react";
import { CaptionPreview, type CaptionLook } from "@/components/previews/CaptionPreview";
import { SceneMonitor } from "@/components/previews/SceneMonitor";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type CaptionAnimationId, type CaptionStyle, type CaptionStyleId, captionAnimations, captionSpeed, captionStyles, everydayCaptionStyles, formatCaptionSpeed, templateFor } from "@/content/captions";
import { SpeedLine } from "@/components/ui/SpeedLine";
import { cn } from "@/lib/cn";
import { comparisonScene } from "@/content/stock";
import { CaptionPlayer, HoverPlay } from "@/components/previews/CaptionPlayer";
import { SampleVideo, TemplateViews } from "@/components/previews/TemplateSample";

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

// Creators-only templates live in Era for Creators, not here.
const templates = everydayCaptionStyles.filter((s) => s.template);
const plainLooks = captionStyles.filter((s) => !s.template);

function lookFor(style: CaptionStyleId, animation: CaptionAnimationId, size: CaptionLook["size"], position: CaptionLook["position"], speed = 1): CaptionLook {
  const tpl = templateFor(style);
  return { style, animation, textColor: tpl?.textColor ?? "#FFFFFF", highlightColor: tpl?.highlightColor ?? highlightFor[style] ?? "#FF5A1F", size, position, wordsPerLine: "few", speed };
}

function TemplateBadge() {
  return <span className="rounded-full bg-accent/15 px-1.5 py-px font-mono text-[10px] font-medium uppercase tracking-wide text-accent-ink">Template</span>;
}

/** One radio tile in the gallery; templates show their sample edit, looks the shared comparison shot. */
function Tile({ s, active, onPick, children }: { s: CaptionStyle; active: boolean; onPick: () => void; children: (playing: boolean) => ReactNode }) {
  return (
    <label
      className={cn(
        "group cursor-pointer overflow-hidden rounded-[var(--radius-md)] border bg-raised transition-[border-color,box-shadow] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]",
        active ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong",
      )}
    >
      <input type="radio" name="showcase-style" checked={active} onChange={onPick} className="sr-only" />
      <HoverPlay active={active}>{children}</HoverPlay>
      <span className="block px-3 py-2.5">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {s.name}
          {s.template && <TemplateBadge />}
        </span>
        <span className="block truncate text-xs text-muted">{s.bestFor}</span>
      </span>
    </label>
  );
}

export function CaptionShowcase() {
  // Opens on the Vu Blue template, so its sample edit is the first thing the section plays.
  const [style, setStyle] = useState<CaptionStyleId>("vu-blue");
  const [animation, setAnimation] = useState<CaptionAnimationId>(templateFor("vu-blue")?.animation ?? "pop");
  const [speed, setSpeed] = useState<number>(captionSpeed.default);
  const current = captionStyles.find((s) => s.id === style)!;
  const pick = (id: CaptionStyleId) => {
    setStyle(id);
    const tpl = templateFor(id);
    if (tpl) setAnimation(tpl.animation);
  };

  return (
    <section id="captions" aria-labelledby="captions-title" className="defer-render section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era">
        <SectionHeader
          id="captions-title"
          code="00:02"
          eyebrow="Captions"
          title="Captions people actually read."
          lead={`Most short-form is watched on mute. ${templates.length} templates with full sample edits, ${plainLooks.length} caption looks, ${captionAnimations.length} animations, any colour. Every look shows the same sentence over the same shot, so you’re judging the type — hover one to play it.`}
        />

        <div className="mt-14 grid gap-10 md:mt-20 lg:grid-cols-12 lg:gap-12">
          <fieldset className="order-2 lg:order-1 lg:col-span-7">
            <legend className="sr-only">Caption look</legend>
            <p className="t-label mb-4 text-muted" aria-hidden>
              Templates · sample edits
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {templates.map((s) => {
                const tpl = templateFor(s.id)!;
                return (
                  <Tile key={s.id} s={s} active={s.id === style} onPick={() => pick(s.id)}>
                    {(playing) => (
                      <span className="relative block aspect-video overflow-hidden bg-black">
                        <SampleVideo key={tpl.sample.src} sample={tpl.sample} playing={playing} decorative />
                      </span>
                    )}
                  </Tile>
                );
              })}
            </div>
            <p className="t-label mb-4 mt-10 text-muted" aria-hidden>
              Caption looks
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {plainLooks.map((s) => (
                <Tile key={s.id} s={s} active={s.id === style} onPick={() => pick(s.id)}>
                  {(playing) => (
                    <SceneMonitor ratio="4/5" scene={comparisonScene} paused={!playing} className="rounded-none">
                      <CaptionPreview look={lookFor(s.id, s.id === style ? animation : "pop", "m", "bottom", speed)} paused={!playing} />
                    </SceneMonitor>
                  )}
                </Tile>
              ))}
            </div>
          </fieldset>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <TemplateViews template={templateFor(style)} name={current.name} look={lookFor(style, animation, "m", "middle", speed)} editKey={`${animation}|${speed}`} className="mx-auto max-w-md">
                <div className="mx-auto max-w-[340px]">
                  <CaptionPlayer key={style} look={lookFor(style, animation, "m", "bottom", speed)} label={`${current.name} / ${captionAnimations.find((a) => a.id === animation)!.name} / ${formatCaptionSpeed(speed)}`} />
                </div>
              </TemplateViews>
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
              <SpeedLine className="mx-auto mt-8 max-w-md" value={speed} onChange={setSpeed} />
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
