"use client";

import { m, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, type MotionValue } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Maps a 0..1 scroll progress to a value, or holds `rest` while the visitor prefers reduced
 * motion. Starts at `rest` on the server and during hydration (so markup always matches), then
 * follows the scroll once mounted.
 */
export function useScrollLinked(progress: MotionValue<number>, map: (p: number) => number, rest = 0) {
  const reduce = useReducedMotion();
  const out = useMotionValue(rest);
  const state = useRef({ reduce, map, rest });
  useEffect(() => {
    state.current = { reduce, map, rest };
    out.set(reduce ? rest : map(progress.get()));
  });
  useMotionValueEvent(progress, "change", (p) => {
    const s = state.current;
    out.set(s.reduce ? s.rest : s.map(p));
  });
  return out;
}

/**
 * A layer that drifts vertically against the scroll (`speed` in px over the element's pass
 * through the viewport; negative moves it the other way). Decorative layers only; static with
 * reduced motion.
 */
export function Parallax({ children, speed = 80, className }: { children?: ReactNode; speed?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useScrollLinked(scrollYProgress, (p) => Math.round(speed - 2 * speed * p));
  return (
    <m.div ref={ref} aria-hidden className={className} style={{ y }}>
      {children}
    </m.div>
  );
}
