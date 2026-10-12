"use client";

import { useEffect, useRef } from "react";
import type { StockClip } from "@/content/stock";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";

/**
 * Muted looping footage behind a preview. Downloads lazily, plays only while on
 * screen, and shows the poster still under reduced motion or when `paused`.
 */
export function VideoLayer({ clip, paused, className = "absolute inset-0 -z-10 size-full object-cover" }: { clip: StockClip; paused?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInViewport(ref, "200px");
  const reduced = usePrefersReducedMotion();
  const play = inView && !reduced && !paused;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (inView && v.networkState === HTMLMediaElement.NETWORK_EMPTY) v.load();
    if (play) v.play().catch(() => {});
    else v.pause();
  }, [play, inView, clip.src]);

  return (
    <video ref={ref} poster={clip.poster} muted loop playsInline preload="none" aria-hidden className={className}>
      {inView && (
        <>
          {clip.hasWebm && <source src={clip.src.replace(/\.mp4$/, ".webm")} type="video/webm" />}
          <source src={clip.src} type="video/mp4" />
        </>
      )}
    </video>
  );
}
