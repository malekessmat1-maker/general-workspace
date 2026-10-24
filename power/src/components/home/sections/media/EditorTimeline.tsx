"use client";
import { useMemo, useRef } from "react";
import { LoopVideo, seeded, timecode, useVideoClock } from "./LoopVideo";

interface Clip {
  from: number; // 0..1 of the sequence
  to: number;
}

/** Edit points used on every track so the sequence reads like a real cut. */
const V1: Clip[] = [
  { from: 0, to: 0.27 },
  { from: 0.275, to: 0.52 },
  { from: 0.525, to: 0.79 },
  { from: 0.795, to: 1 },
];
const V2: Clip[] = [
  { from: 0.06, to: 0.34 },
  { from: 0.6, to: 0.86 },
];

function wavePath(seed: number, bars = 120) {
  const r = seeded(seed);
  let d = "";
  // plain arithmetic only (no Math.sin) so server and client produce byte-identical paths
  let env = 0.6;
  for (let i = 0; i < bars; i++) {
    env += (r() - 0.5) * 0.35;
    env = Math.min(1, Math.max(0.25, env));
    const h = Math.max(0.08, r() * env) * 9;
    d += `M${i * 2 + 1} ${(10 - h).toFixed(2)}V${(10 + h).toFixed(2)}`;
  }
  return d;
}

/**
 * A believable editing-suite view: program monitor playing the real footage, and a timeline
 * underneath whose playhead is locked to the video's clock.
 */
export function EditorTimeline({
  src,
  poster,
  strip,
  title,
  seed = 1,
  compact = false,
  active = true,
}: {
  src: string;
  poster: string;
  strip: string;
  title: string;
  seed?: number;
  compact?: boolean;
  active?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const tc = useRef<HTMLSpanElement>(null);
  const lower = useRef<HTMLDivElement>(null);
  const dialog = useMemo(() => V1.map((_, i) => wavePath(seed * 10 + i)), [seed]);
  const music = useMemo(() => wavePath(seed + 7, 120), [seed]);

  useVideoClock(video, (t, d) => {
    const p = Math.min(1, t / (d || 7.4));
    if (head.current) head.current.style.left = `${p * 100}%`;
    if (tc.current) tc.current.textContent = timecode(t);
    if (lower.current) {
      const on = V2.some((c) => p >= c.from && p <= c.to);
      lower.current.style.opacity = on ? "1" : "0";
      lower.current.style.transform = on ? "translateX(0)" : "translateX(-8px)";
    }
  });

  const tracks: { id: string; kind: "graphics" | "video" | "dialog" | "music" }[] = compact
    ? [
        { id: "V1", kind: "video" },
        { id: "A1", kind: "dialog" },
      ]
    : [
        { id: "V2", kind: "graphics" },
        { id: "V1", kind: "video" },
        { id: "A1", kind: "dialog" },
        { id: "A2", kind: "music" },
      ];

  return (
    <div className="absolute inset-0 flex flex-col bg-[#0d0d10] text-white">
      {!compact && (
        <div className="flex h-7 shrink-0 items-center justify-between border-b border-white/[0.06] px-3 pl-[150px] font-mono text-[9px] uppercase tracking-[0.14em] text-white/45 max-md:pl-[130px]">
          <span className="truncate">{title} · Sequence 01</span>
          <span className="hidden sm:inline">23.976 fps · 1920×1080</span>
        </div>
      )}

      {/* program monitor */}
      <div className="relative min-h-0 flex-1 p-2 pb-1">
        <div className="relative h-full overflow-hidden rounded-[6px] bg-black">
          <LoopVideo videoRef={video} src={src} poster={poster} active={active} style={{ filter: "contrast(1.06) saturate(1.08)" }} />
          {/* title-safe guide */}
          <div className="pointer-events-none absolute inset-[7%] rounded-[2px] border border-white/[0.08]" />
          {/* lower third graphic on V2 */}
          <div ref={lower} className="pointer-events-none absolute bottom-[14%] left-[7%] flex items-stretch gap-2 transition-all duration-300" style={{ opacity: 0 }}>
            <span className="w-[3px] rounded-full bg-crimson" />
            <span className="rounded-[3px] bg-black/55 px-2 py-1">
              <span className="block text-[11px] font-semibold leading-tight tracking-tight">Guest speaker</span>
              <span className="block font-mono text-[8px] uppercase tracking-[0.16em] text-white/60">Episode 24</span>
            </span>
          </div>
          <span ref={tc} className="absolute right-2 top-2 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[9px] tabular-nums tracking-wider text-white/85">
            00:00:00:00
          </span>
        </div>
      </div>

      {/* timeline */}
      <div className={`relative shrink-0 border-t border-white/[0.06] px-2 pb-2 pt-1 ${compact ? "h-[30%]" : "h-[38%]"}`}>
        <div className="flex h-full gap-1.5">
          <div className="flex w-6 shrink-0 flex-col gap-[3px] pt-3 font-mono text-[8px] text-white/35">
            {tracks.map((tr) => (
              <span key={tr.id} className="flex flex-1 items-center">
                {tr.id}
              </span>
            ))}
          </div>
          <div className="relative min-w-0 flex-1">
            {/* ruler */}
            <div className="relative h-3 border-b border-white/[0.08]">
              {Array.from({ length: 21 }).map((_, i) => (
                <span key={i} className={`absolute bottom-0 w-px bg-white/20 ${i % 5 === 0 ? "h-2" : "h-1"}`} style={{ left: `${i * 5}%` }} />
              ))}
            </div>
            <div className="absolute inset-x-0 bottom-0 top-3 flex flex-col gap-[3px] pt-[3px]">
              {tracks.map((tr) => (
                <div key={tr.id} className="relative min-h-0 flex-1 rounded-[3px] bg-white/[0.03]">
                  {tr.kind === "video" &&
                    V1.map((c, i) => (
                      <div
                        key={i}
                        className="absolute inset-y-0 overflow-hidden rounded-[3px] border border-white/15 bg-[#2a2a31]"
                        style={{ left: `${c.from * 100}%`, width: `${(c.to - c.from) * 100}%`, backgroundImage: `url(${strip})`, backgroundSize: "auto 100%", backgroundRepeat: "repeat-x", backgroundPosition: `${-i * 37}px 0` }}
                      >
                        <span className="absolute left-1 top-0.5 hidden font-mono text-[7px] uppercase tracking-wider text-white/80 drop-shadow sm:block">
                          {`A-cam_${String(i + 3).padStart(3, "0")}`}
                        </span>
                      </div>
                    ))}
                  {tr.kind === "graphics" &&
                    V2.map((c, i) => (
                      <div key={i} className="absolute inset-y-0 rounded-[3px] border border-crimson/60 bg-crimson/35 px-1" style={{ left: `${c.from * 100}%`, width: `${(c.to - c.from) * 100}%` }}>
                        <span className="block truncate font-mono text-[7px] uppercase leading-[1.9] tracking-wider text-white/80">Lower third</span>
                      </div>
                    ))}
                  {tr.kind === "dialog" &&
                    V1.map((c, i) => (
                      <div key={i} className="absolute inset-y-0 overflow-hidden rounded-[3px] border border-[#5f8f7a]/50 bg-[#22372f]" style={{ left: `${c.from * 100}%`, width: `${(c.to - c.from) * 100}%` }}>
                        <svg viewBox="0 0 240 20" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
                          <path d={dialog[i]} stroke="#7fc3a4" strokeWidth="1" opacity="0.85" />
                        </svg>
                      </div>
                    ))}
                  {tr.kind === "music" && (
                    <div className="absolute inset-y-0 left-0 right-0 overflow-hidden rounded-[3px] border border-[#6b6aa8]/50 bg-[#25243d]">
                      <svg viewBox="0 0 240 20" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
                        <path d={music} stroke="#a3a1e6" strokeWidth="1" opacity="0.7" />
                      </svg>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {/* playhead */}
            <div ref={head} className="pointer-events-none absolute inset-y-0 z-10 w-px bg-crimson" style={{ left: "0%" }}>
              <span className="absolute -left-[4px] top-0 h-0 w-0 border-x-[4.5px] border-t-[6px] border-x-transparent border-t-crimson" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
