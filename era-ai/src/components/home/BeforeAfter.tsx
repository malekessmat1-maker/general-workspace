"use client";

import { useEffect, useId, useRef, useState } from "react";
import { preload } from "react-dom";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { workPoster, workSrc } from "@/content/work";

/**
 * Frame-locked before/after: the raw recording underneath, the finished edit on top, cut by a divider you drag (or
 * move with the arrow keys: it's a native range input). Both clips are muted loops that play only while on screen;
 * the raw one follows the edit's clock. With reduced motion nothing plays until the play button is pressed.
 *
 * `priority` (the hero only): the posters are preloaded and the clips start downloading straight away. Everywhere else
 * nothing downloads until the player is near the viewport.
 */
export function BeforeAfter({
  raw,
  edit,
  aspect = "16:9",
  labels = ["Raw", "Edited"],
  priority = false,
  className,
  sliderLabel = "Compare raw and edited",
  playLabel = ["Play", "Pause"],
}: {
  raw: string;
  edit: string;
  aspect?: "16:9" | "9:16";
  labels?: readonly [string, string];
  priority?: boolean;
  className?: string;
  sliderLabel?: string;
  playLabel?: readonly [string, string];
}) {
  const root = useRef<HTMLDivElement>(null);
  const rawRef = useRef<HTMLVideoElement>(null);
  const editRef = useRef<HTMLVideoElement>(null);
  const [split, setSplit] = useState(50);
  const [near, setNear] = useState(priority);
  const [playing, setPlaying] = useState(false);
  const userPaused = useRef(false);
  const id = useId();

  if (priority) {
    preload(workPoster(edit), { as: "image", fetchPriority: "high" });
    preload(workPoster(raw), { as: "image", fetchPriority: "high" });
  }

  // Load when near the viewport; play while on screen (unless paused by hand or reduced motion).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ahead = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "600px 0px" });
    const io = new IntersectionObserver(
      ([e]) => {
        const a = editRef.current;
        const b = rawRef.current;
        if (!a || !b) return;
        if (e.isIntersecting && !reduced && !userPaused.current) {
          void a.play().catch(() => {});
          void b.play().catch(() => {});
        } else {
          a.pause();
          b.pause();
        }
      },
      { threshold: 0 },
    );
    ahead.observe(el);
    io.observe(el);
    return () => {
      ahead.disconnect();
      io.disconnect();
    };
  }, [near]);

  // Keep the raw clip on the edit's clock (they're the same seconds).
  useEffect(() => {
    const a = editRef.current;
    const b = rawRef.current;
    if (!a || !b) return;
    const sync = () => {
      if (Math.abs(b.currentTime - a.currentTime) > 0.12) b.currentTime = a.currentTime;
    };
    a.addEventListener("timeupdate", sync);
    a.addEventListener("seeked", sync);
    return () => {
      a.removeEventListener("timeupdate", sync);
      a.removeEventListener("seeked", sync);
    };
  }, [near, edit]);

  const toggle = () => {
    const a = editRef.current;
    const b = rawRef.current;
    if (!a || !b) return;
    if (a.paused) {
      userPaused.current = false;
      void a.play().catch(() => {});
      void b.play().catch(() => {});
    } else {
      userPaused.current = true;
      a.pause();
      b.pause();
    }
  };

  const video = "absolute inset-0 size-full object-cover";
  return (
    <div
      ref={root}
      className={cn("group relative isolate select-none overflow-hidden bg-screen", aspect === "16:9" ? "aspect-video" : "aspect-[9/16]", className)}
    >
      {/* Before: the raw recording */}
      <video
        ref={rawRef}
        key={`raw-${raw}`}
        src={near ? workSrc(raw) : undefined}
        poster={near ? workPoster(raw) : undefined}
        muted
        loop
        playsInline
        preload={priority ? "auto" : "none"}
        aria-hidden
        tabIndex={-1}
        className={video}
      />
      {/* After: the finished edit, revealed to the right of the divider */}
      <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${split}%)` }}>
        <video
          ref={editRef}
          key={`edit-${edit}`}
          src={near ? workSrc(edit) : undefined}
          poster={near ? workPoster(edit) : undefined}
          muted
          loop
          playsInline
          preload={priority ? "auto" : "none"}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onLoadedData={(e) => {
            if (!userPaused.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && root.current) {
              const r = root.current.getBoundingClientRect();
              if (r.bottom > 0 && r.top < window.innerHeight) {
                void e.currentTarget.play().catch(() => {});
                void rawRef.current?.play().catch(() => {});
              }
            }
          }}
          aria-hidden
          tabIndex={-1}
          className={video}
        />
      </div>

      {/* Labels */}
      <span className="t-label pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1.5 text-white backdrop-blur-sm">{labels[0]}</span>
      <span className="t-label pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1.5 text-white backdrop-blur-sm">{labels[1]}</span>

      {/* Divider + handle (decoration; the range input below does the work) */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.6)]" style={{ left: `${split}%` }}>
        <span className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-lg">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6l-6 6 6 6M15 6l6 6-6 6" />
          </svg>
        </span>
      </div>
      <label htmlFor={id} className="sr-only">
        {sliderLabel}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={1}
        value={split}
        onChange={(e) => setSplit(Number(e.target.value))}
        aria-valuetext={`${100 - split}% ${labels[1]}`}
        dir="ltr"
        className="ba-range absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-[var(--focus)] ring-offset-0 [.ba-range:focus-visible~&]:ring-2" />

      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? playLabel[1] : playLabel[0]}
        className="absolute bottom-3 end-3 z-10 flex size-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-black/75"
      >
        {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      </button>
    </div>
  );
}
