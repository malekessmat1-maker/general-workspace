"use client";

import { useEffect, useRef, useState } from "react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { type ReelId, reelPoster, reelSrc } from "./cinema/reel";

const SAMPLES: { id: ReelId; title: string; style: string }[] = [
  { id: "burger", title: "Burger spot", style: "Hybrid" },
  { id: "year-recap", title: "Year in review", style: "Full motion" },
  { id: "house", title: "Home tour", style: "Pop-ups" },
  { id: "fashion", title: "Fashion short", style: "Captions" },
  { id: "headphones", title: "Product ad", style: "Hybrid" },
  { id: "kinetic", title: "Kinetic type", style: "Full motion" },
  { id: "latte", title: "Café creator", style: "Creator" },
  { id: "road-trip", title: "Road trip", style: "Pop-ups" },
];

/** Downloads nothing until it's near the screen; plays only while visible; never autoplays for reduced motion. */
function Clip({ id, label }: { id: ReelId; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) el.controls = true;
    const ahead = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "500px 0px" });
    const io = new IntersectionObserver(([e]) => (e.isIntersecting && !reduced ? void el.play().catch(() => {}) : el.pause()), { threshold: 0.25 });
    ahead.observe(el);
    io.observe(el);
    return () => {
      ahead.disconnect();
      io.disconnect();
    };
  }, []);
  return (
    <video
      ref={ref}
      src={near ? reelSrc(id) : undefined}
      poster={near ? reelPoster(id) : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      className="block aspect-[9/16] w-full bg-screen object-cover"
    />
  );
}

/** One calm grid of finished edits from Era's sample library. Replaces the sliding "Made with Era" wall. */
export function SampleGrid() {
  return (
    <section id="samples" aria-labelledby="samples-title" className="stage-dark section-y scroll-mt-16 border-t border-line bg-[#08080a] text-ink">
      <div className="container-era">
        <SectionHeader id="samples-title" eyebrow="Examples" title="Made with Era." lead="Sample edits from Era's library: creator shorts, launches, ads and local businesses." />
        <ul className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4 md:mt-14 md:gap-4">
          {SAMPLES.map((s) => (
            <li key={s.id} className="min-w-0">
              <figure>
                <div className="overflow-hidden rounded-[var(--radius-md)] ring-1 ring-white/10">
                  <Clip id={s.id} label={`${s.title}, ${s.style.toLowerCase()} edit made with Era`} />
                </div>
                <figcaption className="mt-2.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-ink">{s.title}</span>
                  <span className="shrink-0 text-xs text-muted">{s.style}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
