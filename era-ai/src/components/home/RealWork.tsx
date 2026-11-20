"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { type WorkItem, work, workLabel, workPoster, workSrc } from "@/content/work";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";

/** A muted loop that downloads nothing until it's near the viewport and only plays while on screen. */
function WorkClip({ item }: { item: WorkItem }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) el.controls = true;
    // One observer starts the download a little ahead; the other plays only while the clip is on screen.
    const ahead = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduced) void el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.2 },
    );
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
      src={near ? workSrc(item.id) : undefined}
      poster={near ? workPoster(item.id) : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={`${item.title}: ${item.blurb}`}
      onLoadedData={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (r.bottom > 0 && r.top < window.innerHeight && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) void e.currentTarget.play().catch(() => {});
      }}
      className={cn("block w-full bg-screen object-cover", item.aspect === "9:16" ? "aspect-[9/16]" : "aspect-video")}
    />
  );
}

/**
 * Finished edits from POWER studio: spec edits of public interviews and podcasts, and POWER's own motion pieces. Every
 * card says which it is (content/work.ts).
 */
export function RealWork() {
  const tall = work.filter((w) => w.aspect === "9:16");
  const wide = work.filter((w) => w.aspect === "16:9");
  return (
    <section id="samples" aria-labelledby="samples-title" className="stage-dark section-y scroll-mt-16 border-t border-line bg-[#08080a] text-ink">
      <div className="container-era">
        <Reveal>
          <SectionHeader
            id="samples-title"
            eyebrow="Samples"
            title="What finished looks like."
            lead="Edits cut by hand by POWER studio — the bar for pacing, captions and graphics. Spec edits use public interviews and podcasts; the footage belongs to its creators."
          />
        </Reveal>
        <ul className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 md:mt-16 lg:grid-cols-5 lg:gap-4">
          {tall.map((w) => (
            <Card key={w.id} item={w} />
          ))}
        </ul>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:mt-4 lg:grid-cols-4 lg:gap-4">
          {wide.map((w, i) => (
            <Card key={w.id} item={w} className={i < 2 || i >= wide.length - 2 ? "lg:col-span-2" : ""} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function Card({ item, className }: { item: WorkItem; className?: string }) {
  return (
    <li className={cn("min-w-0", className)}>
      <figure>
        <div className="overflow-hidden rounded-[var(--radius-md)] ring-1 ring-white/10">
          <WorkClip item={item} />
        </div>
        <figcaption className="mt-2.5">
          <span className="block text-sm font-semibold text-ink">{item.title}</span>
          <span className="mt-0.5 block text-[11px] leading-snug text-muted">
            {workLabel(item)}
            {item.credit ? ` · ${item.credit}` : ""}
          </span>
        </figcaption>
      </figure>
    </li>
  );
}
