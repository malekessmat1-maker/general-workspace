"use client";

import { useState } from "react";
import { MotionPreview } from "@/components/previews/MotionPreview";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { palettes } from "@/content/palettes";
import { cn } from "@/lib/cn";

export function PaletteBand() {
  const [id, setId] = useState(palettes[0].id);
  const palette = palettes.find((p) => p.id === id)!;
  return (
    <section aria-labelledby="palette-title" className="defer-render section-y border-t border-line bg-surface">
      <div className="container-era grid gap-12 lg:grid-cols-12 lg:items-center">
        <Reveal className="lg:col-span-7">
          <SectionHeader
            id="palette-title"
            code="00:05"
            eyebrow="Colour"
            title="Your colours, carried through every frame."
            className="lg:grid-cols-1"
          />
          <p className="t-lead mt-6 max-w-xl">
            Choose a ready-made palette or enter your brand’s exact hex codes. Captions, stickers, charts and titles all pull from
            the same four colours, so every video looks like it came from the same place.
          </p>
          <fieldset className="mt-10">
            <legend className="t-label mb-4 text-muted">Try a palette</legend>
            <RevealGroup as="div" className="grid grid-cols-2 gap-3 sm:grid-cols-3" stagger={0.05}>
              {palettes.map((p) => (
                <RevealItem as="div" key={p.id}>
                <label
                  className={cn(
                    "block cursor-pointer rounded-[var(--radius-sm)] border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]",
                    p.id === id ? "border-ink bg-raised" : "border-line hover:border-line-strong",
                  )}
                >
                  <input type="radio" name="palette-band" className="sr-only" checked={p.id === id} onChange={() => setId(p.id)} />
                  <span className="flex h-8 overflow-hidden rounded-[3px]" aria-hidden>
                    {p.colors.map((c) => (
                      <span key={c} className="flex-1" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="mt-2.5 block text-sm font-medium">{p.name}</span>
                  <span className="block text-xs text-muted">{p.mood}</span>
                </label>
                </RevealItem>
              ))}
            </RevealGroup>
          </fieldset>
        </Reveal>
        <Reveal delay={0.15} className="grid grid-cols-2 gap-4 lg:col-span-5">
          <MotionPreview element="kinetic-type" colors={palette.colors} ratio="9/16" />
          <div className="flex flex-col gap-4">
            <MotionPreview element="stickers" colors={palette.colors} ratio="1/1" />
            <MotionPreview element="data-viz" colors={palette.colors} ratio="1/1" />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
