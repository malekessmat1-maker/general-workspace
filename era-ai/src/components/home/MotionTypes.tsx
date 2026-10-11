"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { MotionPreview } from "@/components/previews/MotionPreview";
import { SampleVideo } from "@/components/samples/SampleVideo";
import { ButtonLink } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type MotionTypeId, motionTypes } from "@/content/motion";
import { samplesFor } from "@/content/samples";
import { MODEL_NAME } from "@/lib/credits";
import { cn } from "@/lib/cn";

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
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
            {type.elements.map((el) => (
              <li key={el.id}>
                <MotionPreview element={el.id} />
                <h3 className="mt-4 font-medium">{el.name}</h3>
                <p className="mt-1 text-sm leading-snug text-muted">{el.description}</p>
              </li>
            ))}
          </ul>
          <div className="mt-14 border-t border-line pt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="t-h3">Real samples · {type.name}</h3>
              <p className="t-label text-muted">Made with {MODEL_NAME} · real footage, original graphics</p>
            </div>
            <ul key={type.id} className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
              {samplesFor(type.id).map((s) => (
                <li key={s.id}>
                  <SampleVideo id={s.id} label={`${s.title} — ${type.name} sample`} className="rounded-[var(--radius-md)]" />
                  <h4 className="mt-4 font-medium">{s.title}</h4>
                  <p className="mt-1 text-sm leading-snug text-muted">{s.detail}</p>
                </li>
              ))}
            </ul>
          </div>
          <ButtonLink href="/style-lab" variant="ink" arrow className="mt-12">
            Choose your motion
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
