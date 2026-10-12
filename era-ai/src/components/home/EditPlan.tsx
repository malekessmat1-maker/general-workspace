"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { outputCredits } from "@/lib/credits";
import { cn } from "@/lib/cn";

/**
 * Featured edit: an illustrative trending-style short on licensed Mixkit skate footage
 * (public/samples/skate.*): hook in the first second, 15 cuts on the beat, snap zooms, white flash
 * hits, two speed ramps, an impact shake and a teal-orange grade, all baked into the video. The
 * captions, hook, speed tag and end card are rendered live from the video's clock, and the edit
 * plan is the same timeline — every timestamp matches what is on screen.
 */
const CLIP = 12;

/** Caption beats (seconds into the edit). `hi` is the index of the word painted yellow. */
const beats = [
  { from: 2.4, to: 4.3, words: ["WAIT", "FOR", "IT…"], hi: 2 },
  { from: 5.35, to: 7.0, words: ["3", "YEARS", "OF", "FALLING"], hi: 3 },
  { from: 7.05, to: 8.3, words: ["FOR", "MOMENTS", "LIKE", "THIS"], hi: 3 },
  { from: 8.35, to: 9.8, words: ["EVERY.", "SINGLE.", "DAY."], hi: -1, slam: true },
] as const;

const steps = [
  { at: 0, tag: "HK", name: "Hook in the first second — “POV: you finally landed it”", kind: "Hook" },
  { at: 1.2, tag: "TR", name: "Snap zoom + white flash on the beat", kind: "Transition" },
  { at: 2.4, tag: "CP", name: "“WAIT FOR IT…” builds the tension", kind: "Caption" },
  { at: 3.1, tag: "SR", name: "Speed ramp — the trick slowed to 40%", kind: "Speed ramp" },
  { at: 4.37, tag: "IM", name: "Landing: “CLEAN.” slam with camera shake", kind: "Impact" },
  { at: 4.63, tag: "TR", name: "Flash cut to the overhead shot", kind: "Transition" },
  { at: 5.35, tag: "CP", name: "Word-by-word captions, payoff word in yellow", kind: "Captions" },
  { at: 8.35, tag: "SR", name: "Second ramp on the pop · “EVERY. SINGLE. DAY.”", kind: "Speed ramp" },
  { at: 10.43, tag: "CT", name: "Slow push-out + “Follow for part 2”", kind: "Call to action" },
] as const;

const timecode = (t: number) => `00:00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.floor((t % 1) * 30)).padStart(2, "0")}`;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0→1 progress of t between a and b, eased out. */
const ease = (t: number, a: number, b: number) => 1 - Math.pow(1 - clamp((t - a) / (b - a)), 3);
/** Overshooting pop (0→1.12→1). */
const pop = (t: number, a: number, d = 0.18) => {
  const x = clamp((t - a) / d);
  return x <= 0 ? 0 : x < 0.7 ? (x / 0.7) * 1.12 : 1.12 - ((x - 0.7) / 0.3) * 0.12;
};

/** Bold short-form caption type: heavy, uppercase, thick outline and drop shadow. */
const capType = "font-display font-extrabold uppercase leading-[0.95] tracking-[-0.02em] [-webkit-text-stroke:0.035em_#000] [paint-order:stroke_fill] [text-shadow:0_0.06em_0_#000,0_0.12em_0.4em_rgba(0,0,0,0.45)]";

function Overlays({ t }: { t: number }) {
  const hookOut = ease(t, 2.05, 2.3);
  const clean = t >= 4.37 && t < 5.25 ? pop(t, 4.37, 0.16) : 0;
  const cleanFade = 1 - ease(t, 5.0, 5.25);
  const shake = t >= 4.37 && t < 4.6 ? Math.sin((t - 4.37) * 90) * 1.4 * (1 - (t - 4.37) / 0.23) : 0;
  const slow = (t >= 3.1 && t < 4.37) || (t >= 8.83 && t < 9.83);
  const end = ease(t, 10.5, 10.9);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 [container-type:inline-size]">
      {/* Retention bar */}
      <div className="absolute inset-x-0 top-0 h-[0.9cqw] bg-white/15">
        <div className="h-full bg-white" style={{ width: `${clamp(t / CLIP) * 100}%` }} />
      </div>

      {/* Hook */}
      <div className="absolute inset-x-[6%] top-[13%] text-center text-white" style={{ opacity: 1 - hookOut }}>
        <p className={cn(capType, "text-[7cqw] text-[#FFE14D]")} style={{ transform: `scale(${pop(t, 0.05)})` }}>
          POV:
        </p>
        <p className={cn(capType, "mt-[1.5cqw] text-[10.5cqw]")}>
          {["YOU", "FINALLY", "LANDED", "IT"].map((w, i) => (
            <span key={w} className="mx-[0.12em] inline-block" style={{ transform: `scale(${pop(t, 0.18 + i * 0.12)})` }}>
              {w}
            </span>
          ))}
        </p>
      </div>

      {/* Speed tag during the ramps */}
      <span className="absolute right-[5%] top-[5%] rounded-full bg-black/55 px-[2.6cqw] py-[1cqw] font-mono text-[3.2cqw] font-semibold text-white ring-1 ring-white/25" style={{ opacity: slow ? 1 : 0, transition: "opacity 120ms" }}>
        {t < 6 ? "0.4×" : "0.5×"} SLOW-MO
      </span>

      {/* Caption beats */}
      {beats.map((b) => {
        if (t < b.from || t > b.to + 0.15) return null;
        const out = ease(t, b.to, b.to + 0.15);
        const step = (b.to - b.from - 0.3) / b.words.length;
        return (
          <p key={b.from} className={cn(capType, "absolute inset-x-[5%] bottom-[20%] text-center text-[11.5cqw] text-white")} style={{ opacity: 1 - out }}>
            {b.words.map((w, i) => {
              const at = b.from + i * Math.min(0.28, step);
              if (t < at) return null;
              const active = "slam" in b ? i === b.words.findLastIndex((_, k) => t >= b.from + k * Math.min(0.28, step)) : i === b.hi;
              return (
                <span key={i} className={cn("mx-[0.1em] inline-block", active && "text-[#FFE14D]")} style={{ transform: `scale(${pop(t, at, 0.14)}) rotate(${"slam" in b ? (i % 2 ? 2 : -2) : 0}deg)` }}>
                  {w}
                </span>
              );
            })}
          </p>
        );
      })}

      {/* Landing slam */}
      {clean > 0 && (
        <p className={cn(capType, "absolute inset-x-0 top-[38%] text-center text-[21cqw] text-[#FFE14D]")} style={{ opacity: cleanFade, transform: `translate(${shake}cqw, ${-shake * 0.6}cqw) scale(${clean === 0 ? 1 : 2.2 - 1.2 * Math.min(1, clean)})` }}>
          CLEAN.
        </p>
      )}

      {/* End card */}
      <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-black/70 to-transparent" style={{ opacity: end }} />
      <div className="absolute inset-x-[6%] bottom-[11%] flex flex-col items-center text-center text-white" style={{ opacity: end }}>
        <p className={cn(capType, "text-[9cqw]")} style={{ transform: `scale(${pop(t, 10.5, 0.2)})` }}>
          PART 2 TOMORROW
        </p>
        <span className="mt-[4cqw] inline-flex items-center gap-[1.5cqw] rounded-full bg-[#FF2E55] px-[5cqw] py-[2.4cqw] text-[4.2cqw] font-bold text-white shadow-[0_1cqw_4cqw_rgba(255,46,85,0.5)]" style={{ transform: `scale(${pop(t, 10.9, 0.2)})` }}>
          + Follow for part 2
        </span>
      </div>
    </div>
  );
}

export function EditPlan() {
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
    <section ref={section} aria-labelledby="edit-plan-title" className="stage-dark defer-render section-y border-t border-white/[0.06] bg-[#0b0b0c] text-ink">
      <div className="container-era">
        <SectionHeader
          id="edit-plan-title"
          eyebrow="AI Director · edit plan"
          title="Built to stop the scroll."
          lead="A trending-style short: a hook in the first second, 15 cuts on the beat, speed ramps, impact zooms and punchy word-by-word captions. An illustrative edit on licensed footage — each step of the plan lights up the moment it lands."
        />
        <div className="mt-12 grid gap-6 md:mt-16 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-10">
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
                aria-label="Illustrative edit: a fast-cut street skate short with a trick in slow motion"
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
              <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Street-skate short · 9:16 · {Math.round(CLIP)} s</h3>
              <span className="t-label inline-flex items-center gap-2 text-white/60">
                <span className={cn("size-1.5 rounded-full", playing ? "bg-accent" : "bg-white/40")} aria-hidden />
                {playing ? "Playing" : "Paused"} · {timecode(Math.min(t, CLIP))}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
              <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (t / CLIP) * 100)}%` }} />
            </div>
            <ol className="grid gap-1" aria-label="Edit plan">
              {steps.map((s, i) => {
                const state = i < current ? "done" : i === current ? "now" : "next";
                return (
                  <li
                    key={`${s.tag}-${s.at}`}
                    aria-current={state === "now" ? "step" : undefined}
                    className={cn(
                      "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors duration-200 sm:grid-cols-[6.5rem_auto_minmax(0,1fr)_auto]",
                      state === "now" ? "border-accent/70 bg-accent/10 text-white" : "border-transparent",
                      state === "done" ? "text-white/80" : state === "next" ? "text-white/45" : "",
                    )}
                  >
                    <span className="hidden font-mono text-xs tabular-nums sm:block">{timecode(s.at)}</span>
                    <span className={cn("flex size-6 items-center justify-center rounded-md font-mono text-[10px] font-semibold", state === "now" ? "bg-accent text-on-accent" : state === "done" ? "bg-white/85 text-black" : "bg-white/10 text-white/60")}>{s.tag}</span>
                    <span className="min-w-0">{s.name}</span>
                    <span className="t-label hidden text-[10px] text-white/50 sm:block">{s.kind}</span>
                  </li>
                );
              })}
            </ol>
            <dl className="mt-auto grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                ["Mode", "AI Director"],
                [`This edit · ${Math.round(CLIP)} s`, `${outputCredits("director", CLIP, ["type3"])} credits`],
                ["Same edit, 60 s", `${outputCredits("director", 60, ["type3"])} credits`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/10 bg-black/30 px-4 py-3">
                  <dt className="t-label text-white/55">{k}</dt>
                  <dd className="mt-1.5 font-display text-xl font-semibold tracking-[-0.02em] tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
