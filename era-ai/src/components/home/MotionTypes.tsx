"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { MotionPreview } from "@/components/previews/MotionPreview";
import { SampleVideo } from "@/components/samples/SampleVideo";
import { ButtonLink } from "@/components/ui/Button";
import { Parallax } from "@/components/ui/Parallax";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TiltGroup } from "@/components/ui/TiltGroup";
import { type MotionTypeId, motionTypes } from "@/content/motion";
import { type SampleUse, sampleUses, samplesFor } from "@/content/samples";
import { MODEL_NAME } from "@/lib/credits";
import { cn } from "@/lib/cn";

export function MotionTypes() {
  const [active, setActive] = useState<MotionTypeId>("type1");
  const [use, setUse] = useState<SampleUse | "all">("all");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const type = motionTypes.find((t) => t.id === active)!;

  function onKey(e: KeyboardEvent, index: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (index + delta + motionTypes.length) % motionTypes.length;
    setActive(motionTypes[next].id);
    tabs.current[next]?.focus();
  }

  return (
    <section id="motion" aria-labelledby="motion-title" className="defer-render section-y relative isolate scroll-mt-16 overflow-hidden border-t border-line">
      {/* Track-colour glows drifting behind the section */}
      <Parallax speed={140} className="pointer-events-none absolute -right-[12%] top-[6%] -z-10 h-[40rem] w-[40rem]">
        <div className="glow-orb inset-0 size-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--track-motion)_22%,transparent),transparent)]" />
      </Parallax>
      <Parallax speed={-100} className="pointer-events-none absolute -left-[14%] top-[45%] -z-10 h-[36rem] w-[36rem]">
        <div className="glow-orb glow-orb-c inset-0 size-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--accent)_16%,transparent),transparent)]" />
      </Parallax>
      <div className="container-era">
        <Reveal>
        <SectionHeader
          id="motion-title"
          code="00:03"
          eyebrow="Motion graphics"
          title="Three ways to move. Pick one, then pick the pieces."
          lead="Every project starts with a motion type. Inside it you choose the exact elements you want — nothing gets added that you didn’t ask for."
        />
        </Reveal>

        <div role="tablist" aria-label="Motion types" className="mt-14 grid border-y border-line-strong sm:grid-cols-3 md:mt-20">
          {motionTypes.map((t, i) => {
            const selected = t.id === active;
            return (
              <button
                key={t.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={selected}
                aria-controls={`panel-${t.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(t.id)}
                onKeyDown={(e) => onKey(e, i)}
                className={cn(
                  "relative flex flex-col items-start gap-2 px-1 py-6 text-left transition-colors sm:px-6",
                  i > 0 && "border-t border-line sm:border-l sm:border-t-0",
                  selected ? "text-ink" : "text-muted hover:text-ink",
                )}
              >
                <span className={cn("absolute inset-x-0 -top-px h-0.5 origin-left bg-accent transition-transform duration-500 ease-[var(--ease-out-expo)]", selected ? "scale-x-100" : "scale-x-0")} aria-hidden />
                <span className="t-label text-accent-ink">{t.code}</span>
                <span className="font-display text-3xl font-semibold tracking-[-0.03em]">{t.name}</span>
                <span className="text-sm">{t.summary}</span>
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id={`panel-${type.id}`} aria-labelledby={`tab-${type.id}`} className="pt-10">
          <div className="grid gap-6 lg:grid-cols-12">
            <p className="t-lead lg:col-span-7">{type.description}</p>
            <p className="text-sm text-muted lg:col-span-5 lg:text-right">
              <span className="t-label mr-2 text-ink">Good for</span>
              {type.goodFor}
            </p>
          </div>
          <TiltGroup>
            <RevealGroup key={type.id} className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
              {type.elements.map((el) => (
                <RevealItem key={el.id}>
                  <div data-tilt="" className="relative rounded-[var(--radius-md)] shadow-[0_24px_60px_-34px_rgba(0,0,0,0.55)]">
                    <MotionPreview element={el.id} />
                  </div>
                  <h3 className="mt-4 font-medium">{el.name}</h3>
                  <p className="mt-1 text-sm leading-snug text-muted">{el.description}</p>
                </RevealItem>
              ))}
            </RevealGroup>
          </TiltGroup>
          <div className="mt-14 border-t border-line pt-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="t-h3">Real samples · {type.name}</h3>
                <p className="t-label mt-2 text-muted">Made with {MODEL_NAME} · real footage or generated from a prompt</p>
              </div>
              <div role="radiogroup" aria-label="Show samples for" className="flex flex-wrap gap-2">
                {sampleUses.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    role="radio"
                    aria-checked={use === u.id}
                    onClick={() => setUse(u.id)}
                    className={cn(
                      "inline-flex h-9 items-center rounded-full border px-4 text-sm transition-colors",
                      use === u.id ? "border-ink bg-ink text-bg" : "border-line-strong text-ink-2 hover:border-ink hover:text-ink",
                    )}
                  >
                    {u.label}
                    <span className={cn("ml-2 font-mono text-[11px]", use === u.id ? "text-bg/70" : "text-muted")}>{samplesFor(type.id, u.id).length}</span>
                  </button>
                ))}
              </div>
            </div>
            <TiltGroup>
            <RevealGroup key={`${type.id}-${use}`} className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-5 lg:gap-x-5" stagger={0.06}>
              {samplesFor(type.id, use).map((s) => (
                <RevealItem key={s.id}>
                  <div data-tilt="" className="relative rounded-[var(--radius-md)]">
                    <SampleVideo id={s.id} label={`${s.title} — ${type.name} sample`} className="rounded-[var(--radius-md)]" />
                    {s.generated && <span className="t-label pointer-events-none absolute left-2 top-2 rounded-full bg-black/60 px-2 py-1 text-[10px] text-white backdrop-blur">Generated · no footage</span>}
                  </div>
                  <h4 className="mt-4 font-medium">{s.title}</h4>
                  <p className="mt-1 text-sm leading-snug text-muted">{s.detail}</p>
                  <p className="t-label mt-2 text-[10px] text-muted">{s.use === "ads" ? "Brands & ads" : "Creators & YouTube"}</p>
                </RevealItem>
              ))}
            </RevealGroup>
            </TiltGroup>
          </div>
          <ButtonLink href="/style-lab" variant="ink" arrow className="mt-12">
            Choose your motion
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
