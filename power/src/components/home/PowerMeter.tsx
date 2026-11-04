"use client";
import { useEffect, useRef } from "react";

const SEGMENTS = 32;

/** An editor's audio meter on the page edge: the level rises to the top as you reach the end of the site. */
export function PowerMeter() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const lit = Math.round((max > 0 ? window.scrollY / max : 0) * SEGMENTS);
      root.current?.querySelectorAll<HTMLElement>("i").forEach((seg, i) => seg.toggleAttribute("data-lit", SEGMENTS - 1 - i < lit));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={root} aria-hidden="true" className="pointer-events-none fixed bottom-6 left-3 z-40 hidden flex-col gap-[3px] lg:flex">
      {Array.from({ length: SEGMENTS }).map((_, i) => (
        <i key={i} className="block h-[5px] w-3 rounded-[1px] bg-stone/30 transition-colors duration-200 data-[lit]:bg-crimson" />
      ))}
    </div>
  );
}
