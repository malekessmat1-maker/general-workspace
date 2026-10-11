"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { HybridTile } from "@/components/hybrid/HybridTile";
import { samplesFor } from "@/content/hybrid";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type MotionTypeId, motionTypes } from "@/content/motion";
import { cn } from "@/lib/cn";

const mixedMedia = { id: "mixed-media" as const, name: "Mixed media", description: "Cut-outs, doodles, frames and paper textures woven around the footage." };

export function MotionTypes() {
  const [active, setActive] = useState<MotionTypeId>("type1");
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
    <section id="motion" aria-labelledby="motion-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <SectionHeader
          id="motion-title"
          code="00:03"
          eyebrow="Motion graphics"
          title="Three ways to move. Pick one, then pick the pieces."
          lead="Every project starts with a motion type. Inside it you choose the exact elements you want — nothing gets added that you didn’t ask for."
        />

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
          <p className="mt-10 text-sm text-muted">Real footage with our motion layered on top. Hover a sample to play it — or tap on your phone.</p>
          <div className="mt-6 grid gap-12">
            {[...type.elements, ...(type.id === "type3" ? [mixedMedia] : [])].map((el) => {
              const samples = samplesFor(el.id);
              if (samples.length === 0) return null;
              return (
                <div key={el.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="font-display text-2xl font-semibold tracking-[-0.02em]">{el.name}</h3>
                    <p className="text-sm text-muted">
                      {el.description} <span className="font-mono text-xs">· {samples.length} samples</span>
                    </p>
                  </div>
                  <ul className="-mx-4 mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:mx-0 sm:px-0">
                    {samples.map((s) => (
                      <li key={s.id} className="w-[44%] shrink-0 snap-start sm:w-[200px]">
                        <HybridTile sample={s} />
                        <p className="mt-2 text-sm font-medium">{s.name}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <ButtonLink href="/style-lab" variant="ink" arrow className="mt-12">
            Choose your motion
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
