"use client";

import { m, useMotionTemplate, useScroll, useTransform } from "motion/react";
import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";

const STAGES = [
  { ratio: "9:16", where: "Reels · TikTok · Shorts" },
  { ratio: "1:1", where: "Feed" },
  { ratio: "16:9", where: "YouTube" },
];

function useAutoplay(ref: React.RefObject<HTMLVideoElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, on]);
}

function Label({ p, i, range }: { p: ReturnType<typeof useScroll>["scrollYProgress"]; i: number; range: number[] }) {
  const opacity = useTransform(p, range, i === 0 ? [1, 1, 0.3, 0.3] : i === 2 ? [0.3, 0.3, 1, 1] : [0.3, 1, 1, 0.3]);
  return (
    <m.li style={{ opacity }} className="flex items-baseline gap-3">
      <span className="font-display text-2xl font-semibold tracking-[-0.03em] md:text-4xl">{STAGES[i].ratio}</span>
      <span className="t-label text-white/70">{STAGES[i].where}</span>
    </m.li>
  );
}

/** One real edit reshapes as you scroll: vertical, then square, then widescreen. */
export function FormatMorph() {
  const root = useRef<HTMLElement>(null);
  const vertical = useRef<HTMLVideoElement>(null);
  const wide = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress: p } = useScroll({ target: root, offset: ["start start", "end end"] });
  useAutoplay(vertical, !reduced);
  useAutoplay(wide, !reduced);

  // Blend three true shapes. Each is sized in CSS so it holds its ratio on any screen.
  const tall = useTransform(p, [0.08, 0.38], [1, 0]);
  const wideShape = useTransform(p, [0.62, 0.9], [0, 1]);
  const square = useTransform([tall, wideShape], ([a, b]: number[]) => 1 - a - b);
  const width = useMotionTemplate`calc(37.125svh * ${tall} + min(62svh, 92vw) * ${square} + min(84svh, 92vw) * ${wideShape})`;
  const height = useMotionTemplate`calc(66svh * ${tall} + min(62svh, 92vw) * ${square} + min(84svh, 92vw) * 0.5625 * ${wideShape})`;
  const wideOpacity = useTransform(p, [0.5, 0.66], [0, 1]);
  const radius = useTransform(p, [0.08, 0.9], [22, 10]);

  return (
    <section ref={root} id="formats" aria-labelledby="formats-title" className={cn("relative bg-[#08080a] text-white", !reduced && "h-[280svh]")}>
      <div className={cn("flex flex-col items-center gap-6 overflow-hidden px-4 pt-[84px]", reduced ? "py-20" : "sticky top-0 h-svh")}>
        <h2 id="formats-title" className="t-h2 text-center">
          One edit. <span className="font-serif font-normal italic text-accent [font-variation-settings:normal]">Every format.</span>
        </h2>
        <m.div
          style={reduced ? { width: "min(84svh, 92vw)", aspectRatio: "16 / 9", borderRadius: 10 } : { width, height, borderRadius: radius }}
          className="relative max-w-full overflow-hidden bg-black shadow-[0_50px_120px_-40px_rgba(255,90,31,0.45)] ring-1 ring-white/15"
        >
          <video ref={vertical} src="/reel/yc-v.mp4" poster="/reel/yc-v.jpg" muted loop playsInline preload="none" aria-label="The edit in vertical" className="absolute inset-0 size-full object-cover" />
          <m.video ref={wide} src="/reel/yc-w.mp4" poster="/reel/yc-w.jpg" muted loop playsInline preload="none" aria-label="The edit in widescreen" style={reduced ? undefined : { opacity: wideOpacity }} className="absolute inset-0 size-full object-cover" />
        </m.div>
        <ul className="flex flex-wrap items-baseline justify-center gap-x-8 gap-y-1">
          <Label p={p} i={0} range={[0, 0.2, 0.3, 1]} />
          <Label p={p} i={1} range={[0.2, 0.34, 0.58, 0.68]} />
          <Label p={p} i={2} range={[0, 0.66, 0.8, 1]} />
        </ul>
      </div>
    </section>
  );
}
