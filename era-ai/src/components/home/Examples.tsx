"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { TemplatePreview } from "@/components/templates/TemplatePreview";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type MotionTypeId, motionTypes } from "@/content/motion";
import { getTemplate, getTemplateCategory, type Template } from "@/content/templates";
import { cn } from "@/lib/cn";

/** Curated finished examples — one per field, covering all three motion types. */
const curated = [
  "podcast-studio-cut",
  "skincare-routine",
  "brand-film",
  "city-creator",
  "fitness-promo",
  "finance-explainer",
  "stream-highlight",
  "headphones-ad",
].map((id) => getTemplate(id)!);

export function Examples() {
  const [filter, setFilter] = useState<MotionTypeId | "all">("all");
  const [playing, setPlaying] = useState<string | null>(curated[0].id);
  const list = filter === "all" ? curated : curated.filter((t) => t.types.includes(filter));

  return (
    <section id="examples" aria-labelledby="examples-title" className="section-y scroll-mt-16">
      <div className="container-era">
        <SectionHeader
          id="examples-title"
          code="01"
          eyebrow="Examples"
          title={
            <>
              Finished edits, <em className="italic">not mock-ups.</em>
            </>
          }
          lead="Sample edits across fields and motion types. Hover or tap to play. Footage is licensed stock; the captions and graphics are the work."
        />

        <div role="tablist" aria-label="Filter examples by motion type" className="mt-10 flex flex-wrap gap-2">
          {[{ id: "all" as const, name: "All" }, ...motionTypes.map((t) => ({ id: t.id, name: t.name }))].map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn("h-10 rounded-full border px-4 text-sm transition-colors", filter === f.id ? "border-accent bg-accent text-on-accent" : "border-line-strong text-ink-2 hover:border-ink hover:text-ink")}
            >
              {f.name}
            </button>
          ))}
        </div>

        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {list.map((t) => (
            <ExampleCard key={t.id} template={t} playing={playing === t.id} onPlay={(on) => setPlaying(on ? t.id : null)} />
          ))}
        </ul>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
          <p className="text-sm text-muted">Names, brands and figures in samples are placeholders.</p>
          <Link href="/templates" className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
            Browse the template library <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

function ExampleCard({ template, playing, onPlay }: { template: Template; playing: boolean; onPlay: (on: boolean) => void }) {
  const types = motionTypes.filter((m) => template.types.includes(m.id));
  return (
    <li className="group" onPointerEnter={(e) => e.pointerType === "mouse" && onPlay(true)}>
      <div className="relative overflow-hidden rounded-[var(--radius-md)] bg-screen shadow-[0_1px_0_rgba(0,0,0,0.04)] transition-[box-shadow,transform] duration-300 ease-[var(--ease-out-expo)] group-hover:shadow-[var(--shadow-lift)] motion-safe:group-hover:-translate-y-0.5">
        <TemplatePreview template={template} playing={playing} ratio="9/16" />
        <button
          type="button"
          onClick={() => onPlay(!playing)}
          aria-pressed={playing}
          aria-label={`${playing ? "Pause" : "Play"} ${template.name}`}
          className="absolute inset-0 flex items-end justify-end p-3 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--focus)]"
        >
          <span className={cn("flex size-10 items-center justify-center rounded-full bg-ivory/90 text-charcoal shadow-md transition-opacity", playing ? "opacity-0 group-hover:opacity-100" : "opacity-100")}>
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="ml-0.5 size-4" fill="currentColor" aria-hidden />}
          </span>
        </button>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium leading-snug">{template.name}</p>
          <p className="mt-0.5 text-sm text-muted">
            {getTemplateCategory(template.category).name} · {types.map((x) => x.name).join(" + ")}
          </p>
        </div>
        <Link href={`/style-lab?template=${template.id}`} className="shrink-0 rounded-full px-2 py-1 text-xs text-ink-2 underline-offset-4 hover:underline">
          Use
          <span className="sr-only"> the {template.name} template</span>
        </Link>
      </div>
    </li>
  );
}
