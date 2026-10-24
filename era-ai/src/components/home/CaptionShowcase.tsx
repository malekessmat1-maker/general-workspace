"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight } from "lucide-react";
import type { CaptionLook } from "@/components/previews/CaptionPreview";
import { ButtonLink } from "@/components/ui/Button";
import { ChoiceGroup } from "@/components/ui/Choice";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TiltGroup } from "@/components/ui/TiltGroup";
import { type CaptionAnimationId, type CaptionStyleId, captionAnimations, captionSpeed, captionStyles, templateFor } from "@/content/captions";
import { SpeedLine } from "@/components/ui/SpeedLine";
import { cn } from "@/lib/cn";
import { HoverPlay } from "@/components/previews/CaptionPlayer";
import { SampleVideo, TemplateViews } from "@/components/previews/TemplateSample";

/** Every option here is a template with a real sample edit; the plain looks live in the Style Test. */
const templates = captionStyles.filter((s) => s.template);
const plainLookCount = captionStyles.length - templates.length;

function lookFor(style: CaptionStyleId, animation: CaptionAnimationId, speed: number): CaptionLook {
  const tpl = templateFor(style)!;
  return { style, animation, textColor: tpl.textColor, highlightColor: tpl.highlightColor, size: "m", position: "middle", wordsPerLine: "few", speed };
}

export function CaptionShowcase() {
  // Opens on the Vu Blue template, so its sample edit is the first thing the section plays.
  const [style, setStyle] = useState<CaptionStyleId>("vu-blue");
  const [animation, setAnimation] = useState<CaptionAnimationId>(templateFor("vu-blue")!.animation);
  const [speed, setSpeed] = useState<number>(captionSpeed.default);
  const current = captionStyles.find((s) => s.id === style)!;
  const pick = (id: CaptionStyleId) => {
    setStyle(id);
    setAnimation(templateFor(id)!.animation);
  };

  return (
    <section id="captions" aria-labelledby="captions-title" className="defer-render section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era">
        <Reveal>
        <SectionHeader
          id="captions-title"
          code="00:02"
          eyebrow="Captions"
          title="Captions people actually read."
          lead={`Most short-form is watched on mute. ${templates.length} caption templates, each with a real sample edit — watch one, then make it yours in any colour, with ${captionAnimations.length} animations at any speed.`}
        />
        </Reveal>

        <div className="mt-14 grid gap-10 md:mt-20 lg:grid-cols-12 lg:gap-12">
          <fieldset className="order-2 lg:order-1 lg:col-span-7">
            <legend className="sr-only">Caption template</legend>
            <p className="t-label mb-4 text-muted" aria-hidden>
              Templates · real sample edits
            </p>
            <TiltGroup>
            <RevealGroup as="div" className="grid grid-cols-2 gap-3 sm:grid-cols-3" stagger={0.05}>
              {templates.map((s) => {
                const tpl = templateFor(s.id)!;
                const active = s.id === style;
                return (
                  <RevealItem as="div" key={s.id}>
                  <label
                    data-tilt=""
                    className={cn(
                      "group relative block cursor-pointer overflow-hidden rounded-[var(--radius-md)] border bg-raised transition-[border-color,box-shadow] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]",
                      active ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong",
                    )}
                  >
                    <input type="radio" name="showcase-style" checked={active} onChange={() => pick(s.id)} className="sr-only" />
                    <HoverPlay active={active}>
                      {(playing) => (
                        <span className="relative block aspect-video overflow-hidden bg-black">
                          <SampleVideo key={tpl.sample.src} sample={tpl.sample} playing={playing} decorative />
                        </span>
                      )}
                    </HoverPlay>
                    <span className="block px-3 py-2.5">
                      <span className="block text-sm font-medium">{s.name}</span>
                      <span className="block truncate text-xs text-muted">{s.bestFor}</span>
                    </span>
                  </label>
                  </RevealItem>
                );
              })}
            </RevealGroup>
            </TiltGroup>
            <Link href="/style-lab" className="group mt-6 inline-flex items-center gap-1.5 text-sm text-ink-2 underline-offset-4 hover:text-ink hover:underline">
              Prefer a plain look? {plainLookCount} more caption looks in the Style Test
              <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </fieldset>

          <div className="order-1 lg:order-2 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <TemplateViews template={templateFor(style)} name={current.name} look={lookFor(style, animation, speed)} editKey={`${animation}|${speed}`} className="mx-auto max-w-md">
                {null}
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
