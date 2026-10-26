"use client";
import { useRef } from "react";
import { LoopVideo, useVideoClock } from "./LoopVideo";

const GRADE_TINTS = [
  "radial-gradient(70% 80% at 55% 30%, rgba(255,160,110,0.6), rgba(255,160,110,0) 70%)", // warm skin
  "linear-gradient(to top, rgba(0,70,90,0.55), rgba(0,70,90,0) 60%)", // cool shadows
  "radial-gradient(120% 90% at 50% 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%)", // vignette
];

/**
 * Real footage shown twice, frame-locked: the left part is flattened to a log-style
 * "camera original", the right part carries the grade. The split sweeps slowly with the clip.
 */
export function GradeCompare({
  src,
  poster,
  active = true,
  large = false,
  rawSrc,
  rawPoster,
  labels,
}: {
  src: string;
  poster: string;
  active?: boolean;
  large?: boolean;
  /** Real camera original (frame-locked to `src`). When given, no simulated grade is applied. */
  rawSrc?: string;
  rawPoster?: string;
  labels?: [string, string];
}) {
  const real = !!rawSrc;
  const master = useRef<HTMLVideoElement>(null);
  const follower = useRef<HTMLVideoElement>(null);
  const rawLayer = useRef<HTMLDivElement>(null);
  const gradeLayers = useRef<(HTMLDivElement | null)[]>([]);
  const line = useRef<HTMLDivElement>(null);

  useVideoClock(master, (t, d) => {
    const f = follower.current;
    if (f && f.readyState >= 2 && !f.seeking && Math.abs(f.currentTime - t) > 0.06) f.currentTime = t;
    const pos = 50 + Math.sin((t / (d || 7.4)) * Math.PI * 2) * 22;
    if (rawLayer.current) rawLayer.current.style.clipPath = `inset(0 ${100 - pos}% 0 0)`;
    for (const el of gradeLayers.current) if (el) el.style.clipPath = `inset(0 0 0 ${pos}%)`;
    if (line.current) line.current.style.left = `${pos}%`;
  });

  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      {/* graded */}
      <LoopVideo videoRef={master} src={src} poster={poster} active={active} style={real ? undefined : { filter: "contrast(1.14) saturate(1.22) brightness(0.96)" }} />
      {/* each tint is clipped on its own: a clipped wrapper would isolate the soft-light blend from the video */}
      {(real ? [] : GRADE_TINTS).map((background, i) => (
        <div
          key={i}
          ref={(el) => {
            gradeLayers.current[i] = el;
          }}
          className={`pointer-events-none absolute inset-0 ${i < 2 ? "mix-blend-soft-light" : ""}`}
          style={{ background, clipPath: "inset(0 0 0 50%)" }}
        />
      ))}

      {/* camera original: flat, lifted blacks, desaturated */}
      <div ref={rawLayer} className="absolute inset-0" style={{ clipPath: "inset(0 50% 0 0)" }}>
        {real ? (
          <LoopVideo videoRef={follower} src={rawSrc} poster={rawPoster ?? poster} active={active} />
        ) : (
          <>
            <LoopVideo videoRef={follower} src={src} poster={poster} active={active} style={{ filter: "saturate(0.3) contrast(0.68) brightness(1.13)" }} />
            <div className="absolute inset-0 bg-[rgba(128,128,124,0.10)]" />
          </>
        )}
      </div>

      <div ref={line} className="absolute inset-y-0 w-px -translate-x-1/2 bg-white/90 shadow-[0_0_12px_rgba(255,255,255,0.6)]" style={{ left: "50%" }}>
        <span className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 bg-black/30" />
      </div>

      <span className="absolute left-3 top-11 rounded-md bg-black/50 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white/80">{labels?.[0] ?? "S-Log3 · Original"}</span>
      <span className={`absolute rounded-md bg-crimson px-2 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-white ${large ? "right-20 top-6" : "right-3 top-3"}`}>{labels?.[1] ?? "Graded"}</span>
    </div>
  );
}
