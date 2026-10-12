"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { outputCredits } from "@/lib/credits";
import { cn } from "@/lib/cn";

/**
 * Featured edit: an illustrative AI Director-style edit on licensed Mixkit footage
 * (five shots, one grade, cut on action; public/samples/craft.mp4). The titles, chapter rail,
 * narrative lines and end card are rendered live from the video's clock, and the edit plan
 * beside it is the same timeline — so every timestamp matches what is on screen.
 */
const CLIP = 11.2;

/** Shot boundaries in the edit (seconds). */
const chapters = [
  { at: 0, n: "01", name: "Centre" },
  { at: 2.2, n: "02", name: "Open" },
  { at: 4.2, n: "03", name: "Pull" },
  { at: 6.2, n: "04", name: "Trim" },
] as const;

const lines = [
  { from: 2.6, to: 4.05, text: "Every piece starts as a lump of clay." },
  { from: 4.45, to: 6.05, text: "Shaped by hand," },
  { from: 6.45, to: 8.6, text: "one slow turn at a time." },
] as const;

const steps = [
  { at: 0.15, tag: "TI", name: "Title “Made slowly.” mask-reveals word by word", kind: "Title" },
  { at: 0.6, tag: "CH", name: "Chapter rail fades in · 01 Centre", kind: "Chapters" },
  { at: 2.2, tag: "CT", name: "Cut on action to the opening · 02 Open", kind: "Edit" },
  { at: 2.6, tag: "L1", name: "Line 1 — “Every piece starts as a lump of clay.”", kind: "Caption" },
  { at: 4.2, tag: "CT", name: "Cut on action to the wall pull · 03 Pull", kind: "Edit" },
  { at: 4.45, tag: "L2", name: "Line 2 — “Shaped by hand,”", kind: "Caption" },
  { at: 6.2, tag: "SL", name: "Trimming shot slowed to 80% · 04 Trim", kind: "Speed" },
  { at: 6.45, tag: "L3", name: "Line 3 — “one slow turn at a time.”", kind: "Caption" },
  { at: 8.8, tag: "EC", name: "Frame dims to the end card; call to action lands", kind: "End card" },
] as const;

const timecode = (t: number) => `00:00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.floor((t % 1) * 30)).padStart(2, "0")}`;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0→1 progress of t between a and b, eased out. */
const ease = (t: number, a: number, b: number) => 1 - Math.pow(1 - clamp((t - a) / (b - a)), 3);

function Overlays({ t }: { t: number }) {
  const titleIn = ease(t, 0.15, 0.9);
  const titleOut = ease(t, 1.75, 2.15);
  const railIn = ease(t, 0.6, 1.1) * (1 - ease(t, 8.6, 8.9));
  const chapter = chapters.reduce((c, ch, i) => (t >= ch.at ? i : c), 0);
  const end = ease(t, 8.8, 9.4);
  const cta = ease(t, 9.6, 10.1);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 [container-type:inline-size]">
      {/* Scrims keep type readable over pale clay */}
      <div className="absolute inset-x-0 top-0 h-[60%] bg-gradient-to-b from-black/60 via-black/25 to-transparent" style={{ opacity: titleIn * (1 - titleOut) }} />
      <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-black/45 to-transparent" />
      {/* Title */}
      <div className="absolute inset-x-[8%] top-[22%] text-white" style={{ opacity: 1 - titleOut, filter: `blur(${titleOut * 6}px)` }}>
        <p className="font-mono text-[3.2cqw] uppercase tracking-[0.32em] text-white/80" style={{ opacity: titleIn }}>
          A studio film
        </p>
        <p className="mt-[2cqw] font-serif text-[15cqw] italic leading-[0.95] tracking-[-0.02em] [text-shadow:0_2px_24px_rgba(0,0,0,0.35)]">
          {["Made", "slowly."].map((w, i) => {
            const p = ease(t, 0.25 + i * 0.28, 0.95 + i * 0.28);
            return (
              <span key={w} className="mr-[0.22em] inline-block overflow-hidden px-[0.06em] pb-[0.14em] align-bottom">
                <span className="inline-block" style={{ transform: `translateY(${(1 - p) * 140}%)`, opacity: Math.min(1, p * 2.5) }}>
                  {w}
                </span>
              </span>
            );
          })}
        </p>
      </div>

      {/* Chapter rail */}
      <div className="absolute inset-x-[6%] top-[5%] text-white" style={{ opacity: railIn }}>
        <div className="flex gap-[1.4cqw]">
          {chapters.map((ch, i) => {
            const next = chapters[i + 1]?.at ?? 8.8;
            const fill = clamp((t - ch.at) / (next - ch.at));
            return (
              <span key={ch.n} className="h-[0.7cqw] flex-1 overflow-hidden rounded-full bg-white/25">
                <span className="block h-full rounded-full bg-white" style={{ width: `${fill * 100}%` }} />
              </span>
            );
          })}
        </div>
        <p className="mt-[2.4cqw] font-mono text-[3.3cqw] uppercase tracking-[0.2em]">
          <span className="text-[#FF8A5B]">{chapters[chapter].n}</span> — {chapters[chapter].name}
        </p>
      </div>

      {/* Narrative lines */}
      {lines.map((l) => {
        if (t < l.from - 0.05 || t > l.to + 0.4) return null;
        const out = ease(t, l.to, l.to + 0.35);
        const words = l.text.split(" ");
        return (
          <p key={l.from} className="absolute inset-x-[8%] bottom-[13%] text-center font-sans text-[6cqw] font-semibold leading-[1.15] tracking-[-0.01em] text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.5),0_4px_24px_rgba(0,0,0,0.45)]" style={{ opacity: 1 - out }}>
            {words.map((w, i) => {
              const p = ease(t, l.from + i * 0.09, l.from + i * 0.09 + 0.35);
              return (
                <span key={i} className="inline-block" style={{ opacity: p, transform: `translateY(${(1 - p) * 0.35}em)`, marginInline: "0.12em" }}>
                  {w}
                </span>
              );
            })}
          </p>
        );
      })}

      {/* End card */}
      <div className="absolute inset-0 bg-black" style={{ opacity: end * 0.55 }} />
      <div className="absolute inset-x-[8%] bottom-[16%] text-white" style={{ opacity: end, transform: `translateY(${(1 - end) * 4}cqw)` }}>
        <p className="font-mono text-[3cqw] uppercase tracking-[0.3em] text-white/75">Wheel-throwing classes</p>
        <p className="mt-[2cqw] font-serif text-[11cqw] italic leading-[1] tracking-[-0.02em]">Make something that lasts.</p>
        <span className="mt-[5cqw] inline-flex items-center rounded-full bg-white px-[5cqw] py-[2.4cqw] text-[3.8cqw] font-medium text-black" style={{ opacity: cta, transform: `scale(${0.9 + cta * 0.1})` }}>
          Book a seat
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
          title="Five shots. One clean edit."
          lead="An illustrative edit on licensed footage: titles, chapters, captions and an end card, cut on action under one colour grade. Each step of the plan lights up the moment it lands on screen."
        />
        <div className="mt-12 grid gap-6 md:mt-16 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-10">
          <figure className="mx-auto w-full max-w-[22rem]">
            <div className="relative aspect-[9/16] overflow-hidden rounded-[20px] bg-black shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
              <video
                ref={video}
                poster="/samples/craft.jpg"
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
                aria-label="Illustrative edit: a ceramicist centring, opening, pulling and trimming a pot"
              >
                <source src="/samples/craft.webm" type="video/webm" />
                <source src="/samples/craft.mp4" type="video/mp4" />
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
              <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">Studio film · 9:16 · {Math.round(CLIP)} s</h3>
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
