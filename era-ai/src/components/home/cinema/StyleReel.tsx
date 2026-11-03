"use client";

import { type MotionValue, m, useScroll, useTransform } from "motion/react";
import { useRef, useSyncExternalStore } from "react";
import { ReelClip } from "./ReelClip";
import type { ReelId } from "./reel";

type Chapter = { name: string; accent: string; line: string; clips: { id: ReelId; label: string }[] };

const CHAPTERS: Chapter[] = [
  {
    name: "Captions",
    accent: "Word by word.",
    line: "Timed to the speech, with the key word highlighted. Tracked captions follow the subject as they move.",
    clips: [{ id: "fashion", label: "Fashion walk" }, { id: "creator-tips", label: "Creator tips" }, { id: "dance", label: "Dance studio" }],
  },
  {
    name: "Pop-ups",
    accent: "On the beat.",
    line: "Callouts, counters and stickers land over your footage, right where the point gets made.",
    clips: [{ id: "steak", label: "Steak" }, { id: "fitness", label: "Fitness" }, { id: "house", label: "House buying" }],
  },
  {
    name: "Hybrid",
    accent: "Best of both.",
    line: "Your footage, split with motion panels, tracked labels and inserts, moment by moment.",
    clips: [{ id: "surf", label: "Surf camp" }, { id: "dubai", label: "Dubai travel" }, { id: "burger", label: "Burger launch" }],
  },
  {
    name: "Full motion",
    accent: "Every frame.",
    line: "Kinetic type, charts and titles, built around your voiceover or from a single prompt.",
    clips: [{ id: "year-recap", label: "Year recap" }, { id: "card-launch", label: "Card launch" }, { id: "kinetic", label: "Kinetic type" }],
  },
];

const QUERY = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
function usePinned() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(QUERY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

function Card({ clip, i, center, p }: { clip: Chapter["clips"][number]; i: number; center: number; p: MotionValue<number> }) {
  const span = 1 / (CHAPTERS.length - 1);
  const dir = i - 1;
  const range = [center - span, center, center + span];
  const rotateY = useTransform(p, range, [34 - dir * 12, dir * -9, -34 - dir * 12]);
  const z = useTransform(p, range, [-260, i === 1 ? 70 : -30, -260]);
  const y = useTransform(p, range, [90 * (i === 1 ? -1 : 1), i === 1 ? -14 : 26, -90 * (i === 1 ? -1 : 1)]);
  return (
    <m.figure style={{ rotateY, z, y }} className="w-[clamp(170px,min(18vw,34svh),330px)] shrink-0 [transform-style:preserve-3d]">
      <div className="overflow-hidden rounded-[var(--radius-md)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/15">
        <ReelClip id={clip.id} label={`${clip.label}, sample edit`} />
      </div>
      <figcaption className="mt-3 text-sm text-white/65">{clip.label}</figcaption>
    </m.figure>
  );
}

function PinnedChapter({ c, index, p }: { c: Chapter; index: number; p: MotionValue<number> }) {
  const center = index / (CHAPTERS.length - 1);
  const span = 1 / (CHAPTERS.length - 1);
  const wordX = useTransform(p, [center - span, center + span], ["18%", "-18%"]);
  return (
    <div className="relative flex h-svh w-screen shrink-0 items-center overflow-hidden [perspective:1400px]">
      <m.p aria-hidden style={{ x: wordX }} className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 whitespace-nowrap text-center font-display text-[24vw] font-bold leading-none tracking-[-0.05em] text-white/[0.045]">
        {c.name}
      </m.p>
      <div className="container-era relative grid w-full grid-cols-12 items-center gap-8">
        <div className="col-span-4">
          <p className="t-label text-accent">0{index + 1} / 0{CHAPTERS.length}</p>
          <h3 className="t-h1 mt-5">{c.name}</h3>
          <p className="mt-3 font-serif text-3xl italic text-accent">{c.accent}</p>
          <p className="mt-5 max-w-sm text-lg leading-relaxed text-white/75">{c.line}</p>
        </div>
        <div className="col-span-8 flex items-center justify-center gap-5 [transform-style:preserve-3d]">
          {c.clips.map((clip, i) => (
            <Card key={clip.id} clip={clip} i={i} center={center} p={p} />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The four edit styles. On large screens the section pins and scrolling travels sideways through
 * them while the clips turn in 3D. On phones, and with reduced motion, it's a plain stacked list
 * with swipeable clips.
 */
export function StyleReel() {
  const root = useRef<HTMLElement>(null);
  const pinned = usePinned();
  const { scrollYProgress: p } = useScroll({ target: root, offset: ["start start", "end end"] });
  const x = useTransform(p, [0, 1], ["0%", `-${(100 * (CHAPTERS.length - 1)) / CHAPTERS.length}%`]);

  if (pinned) {
    return (
      <section ref={root} id="motion" aria-label="Edit styles" className="relative scroll-mt-0 bg-[#08080a] text-white" style={{ height: `${CHAPTERS.length * 120}svh` }}>
        <div className="sticky top-0 h-svh overflow-hidden">
          <m.div style={{ x, width: `${CHAPTERS.length * 100}vw` }} className="flex">
            {CHAPTERS.map((c, i) => (
              <PinnedChapter key={c.name} c={c} index={i} p={p} />
            ))}
          </m.div>
        </div>
      </section>
    );
  }

  return (
    <section ref={root} id="motion" aria-label="Edit styles" className="scroll-mt-16 bg-[#08080a] py-16 text-white">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-16">
        {CHAPTERS.map((c, i) => (
          <div key={c.name}>
            <div className="container-era">
              <p className="t-label text-accent">0{i + 1} / 0{CHAPTERS.length}</p>
              <h3 className="t-h1 mt-4">{c.name}</h3>
              <p className="mt-2 font-serif text-2xl italic text-accent">{c.accent}</p>
              <p className="mt-3 max-w-md text-white/75">{c.line}</p>
            </div>
            <ul className="mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
              {c.clips.map((clip) => (
                <li key={clip.id} className="w-[62vw] max-w-[260px] shrink-0 snap-center">
                  <div className="overflow-hidden rounded-[var(--radius-md)] ring-1 ring-white/15">
                    <ReelClip id={clip.id} label={`${clip.label}, sample edit`} />
                  </div>
                  <p className="mt-2 text-sm text-white/65">{clip.label}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
