"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { INTRO_DONE_EVENT, introPlaying } from "../IntroOpening";
import { HeroSceneFallback } from "./HeroSceneFallback";

/**
 * The hero's 3D centerpiece. Server and first client render show the CSS fallback; on a desktop
 * with WebGL the three.js scene (./scene, its own lazily loaded chunk) mounts once the browser is
 * idle and the opening sequence has finished, then cross-fades in. Phones keep the static fallback.
 * With reduced motion the scene renders a single still frame.
 */
export function HeroScene({ className }: { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = wrap.current?.closest("section");
    if (!canvas || !container) return;
    if (!window.matchMedia("(min-width: 768px) and (hover: hover)").matches) return;
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cancelled = false;
    let dispose: (() => void) | undefined;
    let idle = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      import("./scene")
        .then(({ mountHeroScene }) => {
          if (cancelled) return;
          dispose = mountHeroScene({ canvas, container, reducedMotion, onReady: () => !cancelled && setReady(true) });
        })
        .catch(() => {
          /* keep the fallback */
        });
    };
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(load, { timeout: 1200 });
      else timer = setTimeout(load, 200);
    };
    if (introPlaying()) window.addEventListener(INTRO_DONE_EVENT, schedule, { once: true });
    else schedule();

    return () => {
      cancelled = true;
      window.removeEventListener(INTRO_DONE_EVENT, schedule);
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      clearTimeout(timer);
      dispose?.();
    };
  }, []);

  return (
    <div ref={wrap} aria-hidden className={cn("pointer-events-none", className)}>
      <HeroSceneFallback className={cn("transition-opacity duration-700", ready && "opacity-0")} />
      <canvas ref={canvasRef} data-era-scene className={cn("absolute inset-0 size-full opacity-0 transition-opacity duration-[1200ms] ease-[var(--ease-out-expo)]", ready && "opacity-100")} />
    </div>
  );
}
