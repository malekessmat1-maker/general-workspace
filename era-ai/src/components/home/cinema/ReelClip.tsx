"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { type ReelId, reelPoster, reelSrc } from "./reel";

/**
 * One muted sample clip. It loads and plays only while on screen. With reduced motion it stays on
 * its poster and shows native controls instead.
 */
export function ReelClip({ id, label, className }: { id: ReelId; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  // The poster downloads only once the clip is within a screen or so of the viewport.
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ahead = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "800px" });
    ahead.observe(el);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.controls = true;
      return () => ahead.disconnect();
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.15, rootMargin: "120px" },
    );
    io.observe(el);
    return () => {
      ahead.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <video
      ref={ref}
      src={reelSrc(id)}
      poster={near ? reelPoster(id) : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      className={cn("block aspect-[9/16] w-full bg-screen object-cover", className)}
    />
  );
}
