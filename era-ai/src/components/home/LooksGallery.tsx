"use client";

import { useCallback, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { LookScene } from "@/components/looks/LookScene";
import { ButtonLink } from "@/components/ui/Button";
import { Parallax } from "@/components/ui/Parallax";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { TiltGroup } from "@/components/ui/TiltGroup";
import { type LookCategory, type LookId, lookCategories, looks } from "@/content/looks";
import { cn } from "@/lib/cn";

const pad = (n: number) => String(n).padStart(2, "0");
const categoryName = (id: LookCategory) => lookCategories.find((c) => c.id === id)?.name ?? id;

/**
 * "Looks" — a screening room. The stage plays each look's edit in turn (auto-advancing when a
 * clip ends); below, every look loops live in a filterable grid. Picking a tile puts it on stage.
 */
export function LooksGallery() {
  const [category, setCategory] = useState<LookCategory | "all">("all");
  const [activeId, setActiveId] = useState<LookId>(looks[0].id);
  const [progress, setProgress] = useState(0);
  const stage = useRef<HTMLDivElement>(null);

  const index = looks.findIndex((l) => l.id === activeId);
  const active = looks[index];
  const shown = category === "all" ? looks : looks.filter((l) => l.category === category);

  const next = useCallback(() => {
    setProgress(0);
    setActiveId((id) => looks[(looks.findIndex((l) => l.id === id) + 1) % looks.length].id);
  }, []);

  const pick = (id: LookId) => {
    setProgress(0);
    setActiveId(id);
    const el = stage.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section id="looks" aria-labelledby="looks-title" className="defer-render relative isolate scroll-mt-16 overflow-hidden bg-[#08080A] text-white">
      {/* Ambient glow picked up from the playing look */}
      <Parallax speed={120} className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[46rem] w-[90rem] -translate-x-1/2">
        <div
          className="glow-orb inset-0 size-full rounded-none opacity-40 blur-[120px] transition-[background] duration-1000"
          style={{ background: `radial-gradient(40% 50% at 35% 40%, ${active.dots[0]}55, transparent 70%), radial-gradient(35% 45% at 70% 45%, ${active.dots[1] ?? active.dots[0]}40, transparent 70%)` }}
        />
      </Parallax>
      {/* Second, slower glow lower down for depth */}
      <Parallax speed={-90} className="pointer-events-none absolute bottom-[10%] left-[-10%] -z-10 h-[36rem] w-[50rem]">
        <div className="glow-orb glow-orb-b inset-0 size-full bg-[radial-gradient(closest-side,rgba(255,90,31,0.14),transparent)]" />
      </Parallax>

      <div className="container-era section-y">
        <Reveal className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="t-label text-white/55">00:03 — Looks</p>
            <h2 id="looks-title" className="t-h2 mt-5">
              Edited like the pros.{" "}
              <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">Every look moves.</span>
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-white/70 lg:col-span-5">
            {looks.length} editing styles professional editors use: speed ramps, film burns, impact frames, text behind the subject. Each one below is a
            real edit. Pick one for your video, or describe your own.
          </p>
        </Reveal>

        {/* Stage */}
        <Reveal className="mt-12">
        <div ref={stage} className="grid scroll-mt-24 gap-4 lg:grid-cols-12">
          <div className="relative lg:col-span-8">
            <div className="relative overflow-hidden rounded-[22px] ring-1 ring-white/12 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
              <LookScene id={active.id} loop={false} onEnded={next} onTime={setProgress} />
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.5),transparent_20%)]" />
              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 font-mono text-[11px] uppercase tracking-[0.18em] text-white/80 sm:p-5">
                <span className="inline-flex items-center gap-2">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#FF3B30]" aria-hidden />
                  Now playing · {pad(index + 1)}/{pad(looks.length)}
                </span>
                <span className="hidden sm:inline">{categoryName(active.category)}</span>
              </div>
            </div>
            {/* Story-style progress: one segment per look */}
            <div className="mt-3 flex gap-1" aria-hidden>
              {looks.map((l, i) => (
                <span key={l.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/12">
                  <span className="block h-full rounded-full bg-white" style={{ width: i < index ? "100%" : i === index ? `${progress * 100}%` : "0%" }} />
                </span>
              ))}
            </div>
          </div>

          <aside className="flex flex-col rounded-[22px] border border-white/10 bg-white/[0.035] p-6 backdrop-blur-xl lg:col-span-4">
            <p className="t-label text-white/50">{pad(index + 1)} — {categoryName(active.category)}</p>
            <p className="mt-3 font-display text-[clamp(2.2rem,4vw,3.2rem)] font-semibold leading-none tracking-[-0.04em]" aria-live="polite">{active.name}</p>
            <p className="mt-4 text-lg leading-snug text-white/80">{active.vibe}</p>
            <dl className="mt-6 grid gap-4 text-sm">
              <div>
                <dt className="t-label text-white/45">Best for</dt>
                <dd className="mt-1.5 text-white/85">{active.bestFor}</dd>
              </div>
              <div>
                <dt className="t-label text-white/45">In the edit</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {active.techniques.map((t) => (
                    <span key={t} className="rounded-full border border-white/15 px-2.5 py-1 text-xs text-white/80">{t}</span>
                  ))}
                </dd>
              </div>
            </dl>
            <div className="mt-auto flex flex-col gap-2 pt-8">
              <ButtonLink href={`/create?look=${active.id}`} size="lg" arrow>
                Create with {active.name}
              </ButtonLink>
              <button type="button" onClick={next} className="h-11 rounded-full border border-white/15 text-sm text-white/80 transition-colors hover:border-white/40 hover:text-white">
                Next look
              </button>
            </div>
          </aside>
        </div>
        </Reveal>

        {/* Filters */}
        <div role="radiogroup" aria-label="Filter looks" className="mt-14 flex flex-wrap justify-center gap-2">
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

        {/* Live grid */}
        <TiltGroup selector="button[data-tilt]">
        <RevealGroup className="mt-8 grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-4 lg:grid-cols-4" stagger={0.06}>
          {shown.map((look) => {
            const on = look.id === activeId;
            return (
              <RevealItem key={look.id}>
                <button
                  type="button"
                  onClick={() => pick(look.id)}
                  aria-pressed={on}
                  aria-label={`Play ${look.name}`}
                  data-tilt=""
                  className={cn(
                    "group relative block w-full overflow-hidden rounded-[16px] text-left ring-1 transition-[box-shadow,transform] duration-500 ease-[var(--ease-out-expo)] motion-safe:hover:-translate-y-1",
                    on ? "ring-2 ring-accent shadow-[0_0_0_4px_rgba(255,90,31,0.15)]" : "ring-white/10 hover:ring-white/35",
                  )}
                >
                  <LookScene id={look.id} className="transition-transform duration-700 ease-[var(--ease-out-expo)] motion-safe:group-hover:scale-[1.04]" />
                  <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/50 px-2 py-0.5 font-mono text-[9px] sm:left-3 sm:top-3 sm:text-[10px] uppercase tracking-[0.14em] text-white/85 backdrop-blur">
                    {categoryName(look.category)}
                  </span>
                </button>
                <button type="button" onClick={() => pick(look.id)} tabIndex={-1} aria-hidden className="mt-3 flex w-full items-start justify-between gap-2 text-left">
                  <span>
                    <span className={cn("block font-display text-base font-semibold leading-tight tracking-[-0.02em] sm:text-lg", on ? "text-accent" : "text-white")}>{look.name}</span>
                    <span className="mt-0.5 hidden text-xs text-white/55 sm:block">{look.techniques.slice(0, 3).join(" · ")}</span>
                  </span>
                  <ArrowUpRight className="mt-1 size-4 shrink-0 text-white/50" aria-hidden />
                </button>
              </RevealItem>
            );
          })}
        </RevealGroup>
        </TiltGroup>

        <p className="mt-6 text-center text-xs text-white/40">Illustrative edits made for this site from licensed stock footage · <a href="/legal/credits" className="underline underline-offset-2 hover:text-white/70">Credits</a></p>

        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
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
