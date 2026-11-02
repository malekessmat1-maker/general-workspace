"use client";

import { m, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMedia";

// Seeded so server and client draw the same clutter
let seed = 11;
const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const TRACKS = ["var(--track-footage)", "var(--track-captions)", "var(--track-motion)", "#f2c14e", "#12110f"];
const BARS = Array.from({ length: 64 }, (_, i) => {
  const row = Math.floor(r() * 9);
  return {
    i,
    left: (r() * 88).toFixed(2),
    top: (row * 11 + 2).toFixed(2),
    width: (5 + r() * 14).toFixed(2),
    color: TRACKS[Math.floor(r() * TRACKS.length)],
    delay: (r() * 0.3).toFixed(3),
  };
});

/**
 * The problem, then the fix. An ivory card pushes in on a timeline full of decisions; as you scroll
 * every clip collapses into one Ember line, and the only thing left to do is type a sentence.
 */
export function DraftsScene() {
  const root = useRef<HTMLElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress: p } = useScroll({ target: root, offset: ["start start", "end end"] });

  const scale = useTransform(p, [0, 0.22], [0.82, 1]);
  const radius = useTransform(p, [0, 0.22], [44, 20]);
  const a = useTransform(p, [0.38, 0.5], [1, 0]);
  const b = useTransform(p, [0.56, 0.68], [0, 1]);
  const by = useTransform(p, [0.56, 0.7], [28, 0]);

  useMotionValueEvent(p, "change", (v) => {
    bars.current?.style.setProperty("--c", String(Math.min(1, Math.max(0, (v - 0.22) / 0.42))));
  });

  const final = reduced;

  return (
    <section ref={root} aria-labelledby="drafts-title" className={`relative bg-[#08080a] ${final ? "" : "h-[300svh]"}`}>
      <div className={`${final ? "py-16" : "sticky top-0 h-svh"} flex items-center justify-center overflow-hidden px-3 pb-4 pt-[76px] md:px-6`}>
        <m.div
          style={final ? { borderRadius: 20 } : { scale, borderRadius: radius }}
          className="relative flex h-full max-h-[880px] w-full max-w-[1500px] flex-col overflow-hidden bg-[linear-gradient(180deg,#f8f5ec,#e9e4d6)] p-6 text-[#12110f] md:p-12"
        >
          <div className="relative min-h-[11rem] md:min-h-[12rem]">
            <m.div style={final ? { opacity: 0 } : { opacity: a }} className="absolute inset-x-0 top-0">
              <h2 id="drafts-title" className="t-h1 max-w-[15ch]">Your best ideas are sitting in drafts.</h2>
              <p className="mt-4 max-w-xl text-lg text-[#3a3731]">Pauses to cut, captions to time, graphics to place, music to level. Every clip asks for hundreds of small decisions.</p>
            </m.div>
            <m.div style={final ? {} : { opacity: b, y: by }} className="absolute inset-x-0 top-0">
              <p className="t-h1 max-w-[15ch]">Now it takes <span className="font-serif font-normal italic text-[#b8340a] [font-variation-settings:normal]">one</span> sentence.</p>
              <p className="mt-4 max-w-xl text-lg text-[#3a3731]">Say what you want. Era cuts, captions, animates and hands back the finished video.</p>
            </m.div>
          </div>

          <div ref={bars} aria-hidden style={{ "--c": final ? 1 : 0 } as React.CSSProperties} className="relative mt-6 min-h-0 flex-1">
            {BARS.map((bar) => (
              <i
                key={bar.i}
                className="absolute h-[7%] rounded-[3px]"
                style={{
                  left: `calc(${bar.left}% * (1 - var(--c)))`,
                  top: `calc(${bar.top}% * (1 - var(--c)) + 46% * var(--c))`,
                  width: `calc(${bar.width}% + (100% - ${bar.width}%) * var(--c))`,
                  background: bar.color,
                  opacity: `calc(1 - var(--c) * ${bar.i === 0 ? 0 : 1})`,
                }}
              />
            ))}
            <i className="absolute inset-x-0 top-[46%] h-[7%] rounded-[3px] bg-accent" style={{ opacity: "var(--c)" }} />
          </div>

          <m.div style={final ? {} : { opacity: b, y: by }} className="mt-4 flex items-center gap-3 rounded-[var(--radius-md)] bg-[#0d0d0b] py-3 pl-5 pr-3 text-[#f3f0e8] md:text-lg">
            <span className="min-w-0 flex-1">Make it like the viral ones</span>
            <a href="#create" aria-label="Go to the prompt box" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </a>
          </m.div>
        </m.div>
      </div>
    </section>
  );
}
