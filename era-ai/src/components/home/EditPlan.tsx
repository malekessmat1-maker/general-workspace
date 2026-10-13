"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, Heart, MessageCircle, Pause, Play, Send } from "lucide-react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { editRatePerMinute } from "@/lib/pricing-guide";
import { cn } from "@/lib/cn";

/**
 * Featured edit: an illustrative 16.5 s street-skate short on licensed Mixkit footage
 * (public/samples/skate.*) that uses all three motion types. Baked into the video: 15 cuts on the
 * beat, snap zooms, flash hits, two speed ramps with frame interpolation, a Day 1 / Day 1000 split
 * screen, a phone screen insert, and "NO DAYS OFF." keyed behind the rider (sky luminance key, so
 * he genuinely occludes the type). Rendered live from the video's clock: the pop-ups, the tracked
 * label and callout (keyframed to the skater and the board), the three full-motion cards and the
 * end card. The edit plan is the same timeline, so every timestamp matches what is on screen.
 */
const CLIP = 16.5;

type TypeKey = "t1" | "t2" | "t3";
const typeInfo: Record<TypeKey, { code: string; name: string; dot: string }> = {
  t1: { code: "Type 1", name: "Pop-ups", dot: "bg-[#FFB020]" },
  t2: { code: "Type 2", name: "Full motion", dot: "bg-[#FF5A1F]" },
  t3: { code: "Type 3", name: "Hybrid", dot: "bg-[#5B8CFF]" },
};

const steps: readonly { at: number; tag: string; name: string; kind: string; type: TypeKey | null }[] = [
  { at: 0, tag: "ST", name: "Hook — “POV” sticker + “you finally landed it”", kind: "Sticker", type: "t1" },
  { at: 1.2, tag: "IC", name: "Fire icon pops on the drop-in", kind: "Icon pop", type: "t1" },
  { at: 1.8, tag: "LT", name: "Lower third slides in — Sunday session", kind: "Lower third", type: "t1" },
  { at: 2.4, tag: "TL", name: "“THAT’S YOU” label tracks the skater", kind: "Tracked label", type: "t3" },
  { at: 3.1, tag: "CO", name: "Ramp to 40% · callout arrow follows the board", kind: "Callout", type: "t1" },
  { at: 4.37, tag: "IM", name: "Landing — “CLEAN.” slam with camera shake", kind: "Emphasis", type: null },
  { at: 5.33, tag: "KT", name: "Circle wipe into kinetic type: 3 years of falling", kind: "Kinetic type", type: "t2" },
  { at: 6.83, tag: "SS", name: "Split screen — Day 1 vs Day 1000", kind: "Split screen", type: "t3" },
  { at: 8.63, tag: "DV", name: "Wipe into an animated chart · 1,000 tries", kind: "Data viz", type: "t2" },
  { at: 10.03, tag: "SI", name: "The clip on a phone, likes climbing", kind: "Screen insert", type: "t3" },
  { at: 11.63, tag: "TB", name: "“NO DAYS OFF.” passes behind the rider", kind: "Text behind", type: "t3" },
  { at: 13.4, tag: "ST", name: "“UNREAL” sticker slaps on the smoke shot", kind: "Sticker", type: "t1" },
  { at: 14.7, tag: "LR", name: "Logo reveal + follow button", kind: "Logo reveal", type: "t2" },
];

/** Skater's head and the board, keyframed from the footage (percent of frame, x / y). */
const headKeys: readonly (readonly [number, number, number])[] = [
  [2.4, 10, 33], [2.65, 38, 25], [2.85, 35, 4], [3.1, 36, 5],
];
const boardKeys: readonly (readonly [number, number, number])[] = [
  [3.1, 87, 65], [3.25, 90, 60], [3.45, 73, 68], [3.65, 82, 68], [3.85, 85, 70], [4.05, 88, 70], [4.37, 88, 68],
];

const timecode = (t: number) => `00:00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.floor((t % 1) * 30)).padStart(2, "0")}`;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0→1 progress of t between a and b, eased out. */
const ease = (t: number, a: number, b: number) => 1 - Math.pow(1 - clamp((t - a) / (b - a)), 3);
/** Overshooting pop (0→1.12→1). */
const pop = (t: number, a: number, d = 0.18) => {
  const x = clamp((t - a) / d);
  return x <= 0 ? 0 : x < 0.7 ? (x / 0.7) * 1.12 : 1.12 - ((x - 0.7) / 0.3) * 0.12;
};
/** Linear interpolation through keyframes. */
function track(keys: readonly (readonly [number, number, number])[], t: number): [number, number] {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) {
    const [t1, x1, y1] = keys[i];
    const [t0, x0, y0] = keys[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
    }
  }
  const last = keys[keys.length - 1];
  return [last[1], last[2]];
}
const within = (t: number, a: number, b: number) => t >= a && t < b;

/** Bold short-form caption type: heavy, uppercase, thick outline and drop shadow. */
const capType = "font-display font-extrabold uppercase leading-[0.95] tracking-[-0.02em] [-webkit-text-stroke:0.035em_#000] [paint-order:stroke_fill] [text-shadow:0_0.06em_0_#000,0_0.12em_0.4em_rgba(0,0,0,0.45)]";
const tag = "rounded-[1.4cqw] px-[2.4cqw] py-[1cqw] font-display font-extrabold uppercase tracking-[-0.01em] shadow-[0_1cqw_3cqw_rgba(0,0,0,0.35)]";

function Overlays({ t }: { t: number }) {
  const hookOut = ease(t, 2.05, 2.3);
  const clean = t >= 4.37 && t < 5.25 ? pop(t, 4.37, 0.16) : 0;
  const shake = t >= 4.37 && t < 4.6 ? Math.sin((t - 4.37) * 90) * 1.4 * (1 - (t - 4.37) / 0.23) : 0;
  const slow = within(t, 3.1, 4.37);
  const [hx, hy] = track(headKeys, t);
  const [bx, by] = track(boardKeys, t);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden [container-type:inline-size]">
      {/* Retention bar */}
      <div className="absolute inset-x-0 top-0 z-30 h-[0.9cqw] bg-white/15">
        <div className="h-full bg-white" style={{ width: `${clamp(t / CLIP) * 100}%` }} />
      </div>

      {/* Hook — POV sticker */}
      {t < 2.3 && (
        <div className="absolute inset-x-[6%] top-[12%] flex flex-col items-center text-white" style={{ opacity: 1 - hookOut }}>
          <span className={cn(tag, "-rotate-3 bg-[#FFE14D] text-[6.5cqw] text-black")} style={{ transform: `scale(${pop(t, 0.05)}) rotate(-3deg)` }}>
            POV:
          </span>
          <p className={cn(capType, "mt-[2.5cqw] text-center text-[10.5cqw]")}>
            {["YOU", "FINALLY", "LANDED", "IT"].map((w, i) => (
              <span key={w} className="mx-[0.12em] inline-block" style={{ transform: `scale(${pop(t, 0.18 + i * 0.12)})` }}>
                {w}
              </span>
            ))}
          </p>
        </div>
      )}

      {/* Icon pop on the drop-in */}
      {within(t, 1.2, 1.8) && (
        <span className="absolute left-[64%] top-[22%] flex size-[16cqw] items-center justify-center rounded-full bg-[#FF5A1F] text-white shadow-[0_1.5cqw_5cqw_rgba(255,90,31,0.6)]" style={{ transform: `scale(${pop(t, 1.25, 0.22)}) rotate(${(t - 1.2) * 20}deg)` }}>
          <Flame className="size-[9cqw]" strokeWidth={2.4} />
        </span>
      )}

      {/* Lower third */}
      {within(t, 1.8, 2.45) && (
        <div className="absolute bottom-[14%] left-[6%] flex items-stretch" style={{ transform: `translateX(${(1 - ease(t, 1.8, 2.05)) * -110}%)` }}>
          <span className="w-[1.4cqw] bg-[#FF5A1F]" />
          <div className="bg-black/80 px-[3.2cqw] py-[1.8cqw] text-white backdrop-blur">
            <p className="font-display text-[5.2cqw] font-extrabold uppercase leading-none tracking-[-0.01em]">Sunday session</p>
            <p className="mt-[0.8cqw] font-mono text-[2.9cqw] uppercase tracking-[0.18em] text-white/70">Local skatepark · 6 PM</p>
          </div>
        </div>
      )}

      {/* Tracked label: follows the skater's head */}
      {within(t, 2.4, 3.1) && (
        <div className="absolute flex items-center gap-[1.2cqw]" style={{ left: `${hx + 7}%`, top: `${Math.min(hy + 4, 70)}%`, opacity: ease(t, 2.4, 2.55) }}>
          <span className="h-[0.5cqw] w-[6cqw] bg-white" />
          <span className={cn(tag, "bg-white text-[4.6cqw] text-black")}>That’s you</span>
        </div>
      )}

      {/* Callout arrow: follows the board through the slow-mo */}
      {slow && (
        <>
          <svg className="absolute inset-0 size-full" viewBox="0 0 100 177.8" preserveAspectRatio="none" style={{ opacity: ease(t, 3.15, 3.35) }}>
            <defs>
              <marker id="arrowhead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto">
                <path d="M0 0 L10 5 L0 10 z" fill="#FFE14D" />
              </marker>
            </defs>
            <path d={`M 40 ${0.52 * 177.8} Q ${(40 + bx) / 2} ${0.44 * 177.8} ${bx - 4} ${(by / 100) * 177.8}`} stroke="#FFE14D" strokeWidth="0.9" fill="none" markerEnd="url(#arrowhead)" strokeDasharray="160" strokeDashoffset={160 * (1 - ease(t, 3.15, 3.5))} />
          </svg>
          <span className={cn(tag, "absolute left-[6%] top-[49%] bg-[#FFE14D] text-[4.4cqw] text-black")} style={{ transform: `scale(${pop(t, 3.15)})` }}>
            Watch the board
          </span>
        </>
      )}

      {/* Speed tags */}
      {(slow || within(t, 6.83, 8.63)) && (
        <span className="absolute right-[5%] top-[5%] z-20 rounded-full bg-black/60 px-[2.6cqw] py-[1cqw] font-mono text-[3.2cqw] font-semibold text-white ring-1 ring-white/25">
          {slow ? "0.4×" : "0.5×"} SLOW-MO
        </span>
      )}

      {/* Tension caption */}
      {within(t, 2.4, 4.3) && (
        <p className={cn(capType, "absolute inset-x-[5%] bottom-[18%] text-center text-[11.5cqw] text-white")}>
          {["WAIT", "FOR", "IT…"].map((w, i) => (t < 2.4 + i * 0.28 ? null : (
            <span key={w} className={cn("mx-[0.1em] inline-block", i === 2 && "text-[#FFE14D]")} style={{ transform: `scale(${pop(t, 2.4 + i * 0.28, 0.14)})` }}>
              {w}
            </span>
          )))}
        </p>
      )}

      {/* Landing slam */}
      {clean > 0 && (
        <p className={cn(capType, "absolute inset-x-0 top-[38%] text-center text-[21cqw] text-[#FFE14D]")} style={{ opacity: 1 - ease(t, 5.0, 5.25), transform: `translate(${shake}cqw, ${-shake * 0.6}cqw) scale(${2.2 - 1.2 * Math.min(1, clean)})` }}>
          CLEAN.
        </p>
      )}

      {/* Full motion A: circle wipe → kinetic type */}
      {within(t, 5.333, 6.833) && (
        <div className="absolute inset-0 bg-[#0B0B0C]" style={{ clipPath: `circle(${ease(t, 5.333, 5.6) * 120}% at 50% 50%)` }}>
          <div className="absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_45%,rgba(255,90,31,0.35),transparent)]" />
          <div className="absolute inset-x-[7%] top-[22%] text-white">
            <p className="font-display text-[48cqw] font-extrabold leading-[0.8] tracking-[-0.06em] text-[#FF5A1F]" style={{ transform: `translateY(${(1 - ease(t, 5.45, 5.75)) * 30}%)`, opacity: ease(t, 5.45, 5.6) }}>
              3
            </p>
            {["YEARS", "OF", "FALLING."].map((w, i) => {
              const at = 5.75 + i * 0.25;
              return (
                <p key={w} className="font-display text-[15cqw] font-extrabold uppercase leading-[0.95] tracking-[-0.04em]" style={{ clipPath: `inset(0 ${100 - ease(t, at, at + 0.3) * 100}% 0 0)`, transform: `translateX(${(1 - ease(t, at, at + 0.3)) * -8}%)` }}>
                  {w}
                </p>
              );
            })}
          </div>
        </div>
      )}

      {/* Split screen labels */}
      {within(t, 6.833, 8.633) && (
        <>
          <span className={cn(tag, "absolute left-[5%] top-[4%] bg-white text-[5cqw] text-black")} style={{ transform: `scale(${pop(t, 6.9)})` }}>
            Day 1
          </span>
          <span className={cn(tag, "absolute left-[5%] top-[54%] bg-[#FFE14D] text-[5cqw] text-black")} style={{ transform: `scale(${pop(t, 7.2)})` }}>
            Day 1000
          </span>
        </>
      )}

      {/* Full motion B: diagonal wipe → data viz */}
      {within(t, 8.633, 10.033) && (
        <div className="absolute inset-0 bg-[#0B0B0C] text-white" style={{ clipPath: `polygon(0 0, ${ease(t, 8.633, 8.9) * 220}% 0, ${ease(t, 8.633, 8.9) * 220 - 100}% 100%, 0 100%)` }}>
          <p className="absolute left-[8%] top-[13%] font-mono text-[3.4cqw] uppercase tracking-[0.25em] text-white/75">Tries to land it</p>
          <p className="absolute left-[8%] top-[17%] font-display text-[24cqw] font-extrabold leading-none tracking-[-0.05em] tabular-nums">
            {Math.round(1000 * ease(t, 8.85, 9.75)).toLocaleString("en-US")}
          </p>
          <div className="absolute inset-x-[8%] bottom-[16%] flex h-[42%] items-end gap-[2.5cqw] border-b border-white/30">
            {[8, 14, 22, 35, 58, 100].map((v, i) => {
              const g = ease(t, 8.9 + i * 0.12, 9.3 + i * 0.12);
              return (
                <div key={i} className="flex h-full flex-1 flex-col justify-end">
                  <div className={cn("w-full rounded-t-[1cqw]", i === 5 ? "bg-[#FF5A1F]" : "bg-white/80")} style={{ height: `${v * g}%` }} />
                </div>
              );
            })}
          </div>
          <div className="absolute inset-x-[8%] bottom-[11%] flex justify-between font-mono text-[2.8cqw] text-white/75">
            {["M1", "M6", "Y1", "Y1.5", "Y2", "Y3"].map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        </div>
      )}

      {/* Screen insert UI */}
      {within(t, 10.033, 11.633) && (
        <>
          <span className={cn(tag, "absolute left-1/2 top-[13%] -translate-x-1/2 bg-white text-[3.8cqw] text-black")} style={{ opacity: ease(t, 10.1, 10.3) }}>
            Posted ✓
          </span>
          <div className="absolute right-[4%] top-[50%] flex flex-col items-center gap-[4cqw] text-white" style={{ opacity: ease(t, 10.2, 10.45) }}>
            {[
              [Heart, `${(48.2 * ease(t, 10.2, 11.5)).toFixed(1)}K`],
              [MessageCircle, Math.round(1204 * ease(t, 10.3, 11.5)).toLocaleString("en-US")],
              [Send, "Share"],
            ].map(([Icon, label], i) => {
              const I = Icon as typeof Heart;
              return (
                <span key={i} className="flex flex-col items-center gap-[0.8cqw]">
                  <I className={cn("size-[7cqw]", i === 0 && "fill-[#FF2E55] text-[#FF2E55]")} />
                  <span className="font-display text-[3cqw] font-bold tabular-nums">{label as string}</span>
                </span>
              );
            })}
          </div>
        </>
      )}

      {/* Sticker on the smoke shot */}
      {within(t, 13.4, 14.1) && (
        <span className={cn(tag, "absolute left-[12%] top-[60%] bg-[#FF2E55] text-[9cqw] text-white")} style={{ transform: `scale(${pop(t, 13.45, 0.16)}) rotate(-8deg)` }}>
          Unreal
        </span>
      )}

      {/* Full motion C: logo reveal */}
      {t >= 14.7 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B0B0C] text-white" style={{ clipPath: `circle(${ease(t, 14.7, 14.95) * 120}% at 50% 55%)` }}>
          <svg viewBox="0 0 80 80" className="size-[28cqw]">
            <rect x="6" y="6" width="68" height="68" rx="20" fill="none" stroke="#FF5A1F" strokeWidth="5" strokeDasharray="260" strokeDashoffset={260 * (1 - ease(t, 14.95, 15.5))} />
            <path d="M24 46 Q40 58 56 46 M28 30 h24" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" strokeDasharray="60" strokeDashoffset={60 * (1 - ease(t, 15.2, 15.6))} />
          </svg>
          <p className="mt-[5cqw] font-display text-[12cqw] font-extrabold uppercase leading-none tracking-[-0.04em]">
            {"SKATE DAILY".split("").map((c, i) => (
              <span key={i} className="inline-block whitespace-pre" style={{ opacity: ease(t, 15.4 + i * 0.03, 15.6 + i * 0.03), transform: `translateY(${(1 - ease(t, 15.4 + i * 0.03, 15.6 + i * 0.03)) * 40}%)` }}>
                {c}
              </span>
            ))}
          </p>
          <p className="mt-[2.5cqw] font-mono text-[3.2cqw] uppercase tracking-[0.3em] text-white/75" style={{ opacity: ease(t, 15.75, 16) }}>
            Part 2 tomorrow
          </p>
          <span className="mt-[6cqw] rounded-full bg-[#FF2E55] px-[6cqw] py-[2.6cqw] text-[4.4cqw] font-bold" style={{ transform: `scale(${pop(t, 15.95, 0.2)})` }}>
            + Follow
          </span>
        </div>
      )}
    </div>
  );
}

export function EditPlan({ embedded = false }: { embedded?: boolean }) {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const current = steps.reduce((n, s, i) => (t >= s.at ? i : n), -1);

  // Follow the video's clock every frame while it plays.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      setT(video.current?.currentTime ?? 0);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  // Play only while on screen (never under reduced motion unless asked).
  useEffect(() => {
    const el = section.current;
    const v = video.current;
    if (!el || !v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reduced && !userPaused) void v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced, userPaused]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      setUserPaused(false);
      void v.play().catch(() => {});
    } else {
      setUserPaused(true);
      v.pause();
    }
  };

  return (
    <section
      ref={section}
      aria-labelledby={embedded ? undefined : "edit-plan-title"}
      aria-label={embedded ? "Demonstration edit" : undefined}
      className={cn("stage-dark text-ink", embedded ? "" : "defer-render section-y border-t border-white/[0.06] bg-[#0b0b0c]")}
    >
      <div className={embedded ? "" : "container-era"}>
        {!embedded && (
          <SectionHeader
            id="edit-plan-title"
            eyebrow="Illustrative edit"
            title="Every motion type. One edit."
            lead="Pop-ups, full motion and hybrid in one 16.5-second short. Made by hand by the Era team from licensed stock footage to show what each motion type looks like — not an automatic output."
          />
        )}
        <div className={cn("grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-10", !embedded && "mt-12 md:mt-16")}>
          <figure className="mx-auto w-full max-w-[22rem]">
            <div className="relative aspect-[9/16] overflow-hidden rounded-[20px] bg-black shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
              <video
                ref={video}
                poster="/samples/skate.jpg"
                muted
                loop
                playsInline
                preload="metadata"
                onPlay={() => setPlaying(true)}
                onPause={() => {
                  setPlaying(false);
                  setT(video.current?.currentTime ?? 0);
                }}
                className="absolute inset-0 size-full object-cover"
                aria-label="Illustrative edit: a fast-cut street skate short using pop-ups, full-motion cards and hybrid effects"
              >
                <source src="/samples/skate.webm" type="video/webm" />
                <source src="/samples/skate.mp4" type="video/mp4" />
              </video>
              <Overlays t={reduced && !playing ? 0.95 : t} />
              <button
                type="button"
                onClick={toggle}
                aria-label={playing ? "Pause the edit" : "Play the edit"}
                className="absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full bg-black/45 text-white ring-1 ring-white/20 backdrop-blur transition-colors hover:bg-black/65"
              >
                {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
              </button>
            </div>
            <figcaption className="mt-3 text-center text-xs text-muted">Illustrative edit · footage licensed from Mixkit</figcaption>
          </figure>

          <div className="flex min-w-0 flex-col gap-5 rounded-[20px] border border-white/10 bg-white/[0.03] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Street-skate short · all 3 motion types · {CLIP} s</h3>
              <span className="t-label inline-flex items-center gap-2 text-white/75">
                <span className={cn("size-1.5 rounded-full", playing ? "bg-accent" : "bg-white/40")} aria-hidden />
                {playing ? "Playing" : "Paused"} · {timecode(Math.min(t, CLIP))}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (t / CLIP) * 100)}%` }} />
            </div>
            <ul className="hidden flex-wrap gap-2 sm:flex" aria-label="Motion types in this edit">
              {(Object.keys(typeInfo) as TypeKey[]).map((k) => (
                <li key={k} className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-white/75">
                  <span className={cn("size-2 rounded-full", typeInfo[k].dot)} aria-hidden />
                  {typeInfo[k].code} · {typeInfo[k].name} · {steps.filter((s) => s.type === k).length} moments
                </li>
              ))}
            </ul>
            <ol className="hidden gap-1 sm:grid" aria-label="Edit plan">
              {steps.map((s, i) => {
                const state = i < current ? "done" : i === current ? "now" : "next";
                return (
                  <li
                    key={`${s.tag}-${s.at}`}
                    aria-current={state === "now" ? "step" : undefined}
                    className={cn(
                      "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors duration-200 sm:grid-cols-[6.5rem_auto_minmax(0,1fr)_auto]",
                      state === "now" ? "border-accent/70 bg-accent/10 text-white" : "border-transparent",
                      state === "done" ? "text-white/80" : state === "next" ? "text-white/70" : "",
                    )}
                  >
                    <span className="hidden font-mono text-xs tabular-nums sm:block">{timecode(s.at)}</span>
                    <span className={cn("flex size-6 items-center justify-center rounded-md font-mono text-[10px] font-semibold", state === "now" ? "bg-accent text-on-accent" : state === "done" ? "bg-white/85 text-black" : "bg-white/10 text-white/75")}>{s.tag}</span>
                    <span className="min-w-0">{s.name}</span>
                    <span className="t-label hidden items-center gap-1.5 text-[10px] text-white/75 sm:inline-flex">
                      {s.type ? <span className={cn("size-1.5 rounded-full", typeInfo[s.type].dot)} aria-hidden /> : null}
                      {s.type ? `${typeInfo[s.type].name} · ${s.kind}` : s.kind}
                    </span>
                  </li>
                );
              })}
            </ol>
            <dl className="mt-auto grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                ["How this was made", "By hand, illustrative"],
                ["To order an edit like it", "Edit my footage · full motion"],
                ["Cost of that edit", `${editRatePerMinute("director", "type2")} credits / min of your footage`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/10 bg-black/30 px-4 py-3">
                  <dt className="t-label text-white/70">{k}</dt>
                  <dd className="mt-1.5 font-display text-base font-semibold tracking-[-0.01em]">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
