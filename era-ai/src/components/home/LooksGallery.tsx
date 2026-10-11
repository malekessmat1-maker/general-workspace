"use client";

import { useState } from "react";
import { LookPill } from "@/components/looks/LookPill";
import { LookScene } from "@/components/looks/LookScene";
import { ButtonLink } from "@/components/ui/Button";
import { type LookCategory, lookCategories, looks } from "@/content/looks";
import { cn } from "@/lib/cn";

/** "Looks" gallery — a dark screening-room grid of every motion style, filterable by category. */
export function LooksGallery() {
  const [category, setCategory] = useState<LookCategory | "all">("all");
  const shown = category === "all" ? looks : looks.filter((l) => l.category === category);

  return (
    <section id="looks" aria-labelledby="looks-title" className="defer-render scroll-mt-16 bg-[#161618] text-white">
      <div className="container-era section-y">
        <div className="mx-auto max-w-2xl text-center">
          <p className="t-label text-white/55">00:03 — Looks</p>
          <h2 id="looks-title" className="t-h2 mt-5">{looks.length} looks. Every one of them moves.</h2>
          <p className="mt-5 text-lg leading-relaxed text-white/70">
            A look is a complete visual language — type, colour, texture and timing. Pick one for an edit or a prompt, or describe
            your own.
          </p>
        </div>

        <div role="radiogroup" aria-label="Filter looks" className="mt-12 flex flex-wrap justify-center gap-2">
          {[{ id: "all" as const, name: "All" }, ...lookCategories].map((c) => {
            const count = c.id === "all" ? looks.length : looks.filter((l) => l.category === c.id).length;
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={category === c.id}
                onClick={() => setCategory(c.id)}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
                  category === c.id ? "border-white bg-white text-black" : "border-white/15 text-white/75 hover:border-white/40 hover:text-white",
                )}
              >
                {c.name}
                <span className={cn("font-mono text-xs", category === c.id ? "text-black/50" : "text-white/40")}>{count}</span>
              </button>
            );
          })}
        </div>

        <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((look) => (
            <li key={look.id}>
              <LookScene id={look.id} className="rounded-[var(--radius-md)] ring-1 ring-white/10" />
              <div className="mt-3 flex items-center justify-between gap-3">
                <LookPill look={look} />
                <span className="text-xs text-white/40">{lookCategories.find((c) => c.id === look.category)?.name}</span>
              </div>
              <p className="mt-2 text-sm leading-snug text-white/60">{look.vibe}</p>
            </li>
          ))}
        </ul>
        <div className="mt-14 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href="/create" size="lg" arrow>
            Create with a look
          </ButtonLink>
          <ButtonLink href="/style-lab" size="lg" variant="outline" className="border-white/25 text-white hover:border-white hover:bg-white/10">
            Take the style test
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
