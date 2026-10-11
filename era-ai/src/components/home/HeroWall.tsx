"use client";

import { useEffect, useRef } from "react";

/**
 * Hero background: an 18-second loop of a tilted wall made from Era's own
 * samples. It starts once the page is idle, and stays on the still poster
 * for reduced motion or data saver.
 */
export function HeroWall() {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.preload = "auto";
    el.play().catch(() => {});
  }, []);

  return (
    <video
      ref={video}
      src="/hero/wall.mp4"
      poster="/hero/wall.jpg"
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      tabIndex={-1}
      className="absolute inset-0 size-full object-cover"
    />
  );
}
