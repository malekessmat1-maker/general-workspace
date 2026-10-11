"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * A muted, looping sample clip. It plays while it is on screen and pauses
 * when it scrolls away; with reduced motion it waits for a tap instead.
 */
export const SampleVideo = forwardRef<HTMLVideoElement, { id: string; label: string; className?: string; fill?: boolean; onTimeUpdate?: () => void }>(function SampleVideo(
  { id, label, className, fill, onTimeUpdate },
  ref,
) {
  const video = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(true);
  useImperativeHandle(ref, () => video.current!, []);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className={cn("relative overflow-hidden bg-screen", className)}>
      <video
        ref={video}
        src={`/samples/${id}.mp4`}
        poster={`/samples/${id}.jpg`}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
        onPlay={() => setPaused(false)}
        onPause={() => setPaused(true)}
        onTimeUpdate={onTimeUpdate}
        onClick={(e) => (e.currentTarget.paused ? e.currentTarget.play().catch(() => {}) : e.currentTarget.pause())}
        className={cn("block aspect-[9/16] w-full cursor-pointer object-cover", fill && "md:absolute md:inset-0 md:aspect-auto md:h-full")}
      />
      {paused && (
        <button
          type="button"
          onClick={() => video.current?.play().catch(() => {})}
          aria-label={`Play ${label}`}
          className="absolute inset-0 flex items-center justify-center bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[var(--focus)]"
        >
          <span className="flex size-12 items-center justify-center rounded-full bg-white/90 text-black shadow-lg">
            <Play className="ml-0.5 size-5" fill="currentColor" aria-hidden />
          </span>
        </button>
      )}
    </div>
  );
});
