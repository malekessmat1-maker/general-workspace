"use client";

import { useEffect, useRef } from "react";
import type { LookId } from "@/content/looks";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";

export const lookMedia = (id: LookId) => ({ poster: `/looks/${id}.webp`, mp4: `/looks/${id}.mp4`, webm: `/looks/${id}.webm` });

/**
 * A look's 5-second edit, 16:9. Downloads lazily and loops only while on screen;
 * `still` (and reduced motion) shows the poster frame. Pass `play` to control playback from the
 * parent (e.g. only the hovered tile in a grid), so many tiles never play at once. `onTime` reports playback
 * progress (0–1) for players that draw a progress bar.
 */
export function LookScene({
  id,
  className,
  still,
  play: playProp,
  onTime,
  onEnded,
  loop = true,
}: {
  id: LookId;
  className?: string;
  still?: boolean;
  play?: boolean;
  onTime?: (progress: number) => void;
  onEnded?: () => void;
  loop?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const inView = useInViewport(box, "200px");
  const reduced = usePrefersReducedMotion();
  const play = inView && !reduced && !still && playProp !== false;
  const media = lookMedia(id);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (play) {
      if (v.networkState === HTMLMediaElement.NETWORK_EMPTY) v.load();
      v.play().catch(() => {});
    } else v.pause();
  }, [play, id]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !onTime) return;
    const tick = () => onTime(v.duration ? v.currentTime / v.duration : 0);
    v.addEventListener("timeupdate", tick);
    return () => v.removeEventListener("timeupdate", tick);
  }, [onTime, id]);

  return (
    <div ref={box} aria-hidden className={cn("relative isolate aspect-video overflow-hidden bg-[#0B0B0C]", className)}>
      <video
        key={id}
        ref={ref}
        poster={media.poster}
        muted
        loop={loop}
        playsInline
        preload="none"
        onEnded={onEnded}
        className="absolute inset-0 size-full object-cover"
      >
        {play && (
          <>
            <source src={media.mp4} type="video/mp4" />
            <source src={media.webm} type="video/webm" />
          </>
        )}
      </video>
    </div>
  );
}
