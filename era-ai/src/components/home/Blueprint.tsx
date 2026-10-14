"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { cn } from "@/lib/cn";

/**
 * “How it works” as a blueprint: one raw clip is drafted, cut, captioned, given motion and
 * rendered as you scroll. A sticky stage reads scroll progress (smoothed every frame, so it
 * glides instead of stepping) and draws everything from that single number. Reduced motion
 * shows the finished blueprint with all five steps listed.
 *
 * Replaces <Process /> on the homepage; the previous section is kept in Process.tsx
 * (see design-backups/README.md to switch back).
 */

const chapters = [
  { n: "01", title: "The raw clip", body: "You upload your footage as it is — pauses, retakes and all. Your style test answers become the brief that travels with it." },
  { n: "02", title: "The cut", body: "Dead air, breaths and retakes come out. The story tightens and the strongest moment moves to the front as the hook." },
  { n: "03", title: "Captions", body: "Word-by-word captions in the look you picked, timed to the speed you set, with the key word highlighted." },
  { n: "04", title: "Motion", body: "Pop-ups, callouts and punch-in zooms land on the beat — in your palette, never covering what matters." },
  { n: "05", title: "Delivered", body: "A finished edit, ready to post. Open it in the timeline to tweak anything, or ask for a precise change." },
] as const;

/** Where each chapter starts and ends on the 0–1 scroll track. */
const SPANS: readonly [number, number][] = [
  [0.0, 0.2],
  [0.2, 0.4],
  [0.4, 0.58],
  [0.58, 0.76],
  [0.76, 0.94],
];

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Timeline geometry (SVG units). The raw clip alternates keep / dead air; the cut removes the dead parts.
const TL_X = 70;
const RAW: readonly { keep: boolean; w: number }[] = [
  { keep: true, w: 150 }, { keep: false, w: 70 }, { keep: true, w: 175 }, { keep: false, w: 95 },
  { keep: true, w: 160 }, { keep: false, w: 60 }, { keep: true, w: 150 },
];
const KEEP_TOTAL = RAW.filter((s) => s.keep).reduce((n, s) => n + s.w, 0);
const RAW_TOTAL = RAW.reduce((n, s) => n + s.w, 0);
/** Start of each segment on the raw clip, and where the kept ones end up after the cut. */
const RAW_X = RAW.map((_, i) => TL_X + RAW.slice(0, i).reduce((n, s) => n + s.w, 0));
const KEPT_X = RAW.map((_, i) => TL_X + RAW.slice(0, i).filter((s) => s.keep).reduce((n, s) => n + s.w, 0));

const INK = "rgba(243,240,232,0.82)";
const FAINT = "rgba(243,240,232,0.28)";
const ORANGE = "#FF5A1F";
const TEAL = "#2F8F89";
const VIOLET = "#6A5CF5";

export function Blueprint() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const small = window.matchMedia("(max-width: 640px)");
    const onSmall = () => setCompact(small.matches);
    onSmall();
    small.addEventListener("change", onSmall);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- media query read after mount
    setReduced(mq.matches);
    if (mq.matches) {
      setP(1);
      return () => small.removeEventListener("change", onSmall);
    }
    let raf = 0;
    let current = 0;
    const target = () => {
      const el = trackRef.current;
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      return span > 0 ? clamp(-r.top / span) : 0;
    };
    // Glide toward the scroll position each frame (cinematic easing, no stepping on wheel ticks).
    const tick = () => {
      const goal = target();
      current += (goal - current) * 0.11;
      if (Math.abs(goal - current) < 0.0004) current = goal;
      setP((prev) => (Math.abs(prev - current) > 0.0002 ? current : prev));
      raf = Math.abs(goal - current) > 0 ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    current = target();
    setP(current);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      small.removeEventListener("change", onSmall);
    };
  }, []);

  const active = Math.max(0, SPANS.findLastIndex(([a]) => p >= a - 0.001));

  return (
    <section id="process" data-dark-stage aria-labelledby="process-title" className="stage-dark relative scroll-mt-16 border-t border-white/[0.06] bg-[#0b0b0c] text-white">
      <div ref={trackRef} className={cn("relative", reduced ? "" : "h-[460vh] md:h-[520vh]")}>
        <div className={cn("overflow-hidden", reduced ? "relative py-20" : "sticky top-0 h-svh")}>
          <Grid p={p} />
          <div className="container-era relative flex h-full flex-col justify-center gap-4 pb-6 pt-20 md:pt-24 lg:grid lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-0">
            {/* Copy */}
            <div className="order-2 lg:order-1 lg:col-span-4">
              <div className="hidden lg:block">
                <Eyebrow code="00:01">How it works</Eyebrow>
                <h2 id="process-title" className="mt-4 font-display text-[clamp(2rem,3.4vw,3rem)] font-semibold leading-[1.04] tracking-[-0.035em]">
                  The blueprint of an Era edit.
                </h2>
              </div>
              <h2 className="sr-only lg:hidden">The blueprint of an Era edit</h2>
              <ol className="relative mt-2 lg:mt-8">
                {chapters.map((c, i) => {
                  const on = i === active;
                  const done = i < active;
                  return (
                    <li
                      key={c.n}
                      className={cn(
                        "transition-[opacity,transform] duration-500 ease-out",
                        reduced ? "mb-5" : "absolute inset-x-0 top-0 lg:static lg:mb-4",
                        !reduced && (on ? "opacity-100" : "pointer-events-none opacity-0 lg:pointer-events-auto lg:opacity-35"),
                        !reduced && !on && "max-lg:translate-y-3",
                      )}
                      aria-current={on ? "step" : undefined}
                    >
                      <div className="flex items-baseline gap-3">
                        <span className={cn("font-mono text-xs transition-colors", on || reduced ? "text-accent" : "text-white/40")}>{c.n}</span>
                        <h3 className={cn("font-display text-lg font-semibold tracking-[-0.02em] md:text-xl", done && "text-white/70")}>{c.title}</h3>
                      </div>
                      <p className={cn("ml-8 mt-1 max-w-sm text-sm leading-relaxed text-white/65 transition-all duration-500 md:text-[0.9375rem]", !reduced && !on && "lg:max-h-0 lg:overflow-hidden lg:opacity-0", !reduced && on && "lg:max-h-40")}>
                        {c.body}
                      </p>
                    </li>
                  );
                })}
              </ol>
              {/* Spacer so the absolutely positioned chapters on small screens keep their height. */}
              {!reduced && <div className="h-24 lg:hidden" aria-hidden />}
              <div className={cn("mt-6 flex flex-wrap gap-2 transition-all duration-700", p > 0.9 || reduced ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0")}>
                <Link href="/style-lab" className="group inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent">
                  Take the style test <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
                <Link href="/upload" className="inline-flex h-11 items-center rounded-full border border-white/15 px-5 text-sm text-white/85 hover:border-white/40">Upload footage</Link>
                <Link href="/pricing" className="inline-flex h-11 items-center rounded-full px-3 text-sm text-white/70 underline-offset-4 hover:text-white hover:underline">Pricing</Link>
              </div>
            </div>

            {/* Drawing */}
            <div className="order-1 min-h-0 lg:order-2 lg:col-span-8">
              <Drawing p={p} compact={compact} />
            </div>
          </div>

          {!reduced && <Hud p={p} active={active} />}
        </div>
      </div>
    </section>
  );
}

/** Blueprint paper: fine and major grid lines drifting slightly with scroll, plus a slow scan line. */
function Grid({ p }: { p: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className="absolute -inset-24 opacity-90"
        style={{
          backgroundImage:
            "linear-gradient(rgba(243,240,232,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(243,240,232,0.045) 1px, transparent 1px), linear-gradient(rgba(243,240,232,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(243,240,232,0.08) 1px, transparent 1px)",
          backgroundSize: "24px 24px, 24px 24px, 120px 120px, 120px 120px",
          transform: `translate3d(${-p * 60}px, ${-p * 90}px, 0)`,
        }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_60%_45%,transparent,#0b0b0c_92%)]" />
      <div className="absolute inset-x-0 h-px bg-[linear-gradient(90deg,transparent,rgba(255,90,31,0.5),transparent)] motion-safe:animate-[bp-scan_7s_linear_infinite]" />
    </div>
  );
}

/** Corner read-outs: timecode, step and render progress — the camera-monitor feel. */
function Hud({ p, active }: { p: number; active: number }) {
  const frames = Math.round(p * 32 * 30);
  const tc = `00:00:${String(Math.floor(frames / 30)).padStart(2, "0")}:${String(frames % 30).padStart(2, "0")}`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 hidden items-end justify-between px-6 pb-5 font-mono text-[10px] tracking-[0.14em] text-white/40 md:flex">
      <span>
        <span className="mr-2 inline-block size-1.5 rounded-full bg-accent align-middle motion-safe:animate-pulse" />
        REC · {tc}
      </span>
      <span>STEP {String(active + 1).padStart(2, "0")}/05 · {chapters[active].title.toUpperCase()}</span>
      <span className="flex items-center gap-2">
        RENDER
        <span className="relative h-1 w-28 overflow-hidden rounded-full bg-white/10">
          <span className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${Math.round(p * 100)}%` }} />
        </span>
        {String(Math.round(p * 100)).padStart(3, "0")}%
      </span>
    </div>
  );
}

/** Draws a path from 0 to `t` (0–1) using a normalised dash. */
const draw = (t: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - clamp(t) });

function Drawing({ p, compact }: { p: number; compact: boolean }) {
  // Per-chapter local progress.
  const s1 = seg(p, 0.02, 0.2);
  const s2 = seg(p, 0.2, 0.4);
  const s3 = seg(p, 0.4, 0.58);
  const s4 = seg(p, 0.58, 0.76);
  const s5 = seg(p, 0.76, 0.94);
  const render = easeInOut(s5);

  // Camera: starts tilted and pulled back, settles flat and close — then pushes in a touch on render.
  const settle = easeOut(seg(p, 0, 0.35));
  const tilt = (1 - settle) * 18;
  const scale = 0.86 + settle * 0.14 + render * 0.03;

  // Frame (9:16) geometry.
  const F = { x: 360, y: 46, w: 270, h: 480 };
  const cx = F.x + F.w / 2;

  // Cut: dead segments flash, then close up.
  const cutMark = seg(s2, 0, 0.45);
  const close = easeInOut(seg(s2, 0.45, 1));
  const blocks = RAW.map((s, i) => {
    const x0 = RAW_X[i];
    return { ...s, x: s.keep ? lerp(x0, KEPT_X[i], close) : x0, w: s.keep ? s.w : s.w * (1 - close), x0 };
  });
  const tlEnd = lerp(TL_X + RAW_TOTAL, TL_X + KEEP_TOTAL, close);

  // Captions: three words, one at a time, highlight jumps to the newest.
  const words = ["SMALL", "CHANGES", "ADD UP"];
  const wordT = words.map((_, i) => easeOut(seg(s3, 0.12 + i * 0.25, 0.32 + i * 0.25)));
  const lit = wordT.filter((t) => t > 0.6).length - 1;

  // Motion: callout card, arrow, zoom brackets.
  const card = easeOut(seg(s4, 0, 0.45));
  const arrow = seg(s4, 0.3, 0.65);
  const zoom = easeInOut(seg(s4, 0.45, 1));

  // Render: ink lines fade to a filled picture; playhead sweeps the cut.
  const sketch = 1 - render * 0.75;
  const playX = lerp(TL_X, tlEnd, seg(s5, 0.15, 1));

  const TL = { y: 590 };
  const tracks = [
    { y: TL.y, label: "V1", color: TEAL },
    { y: TL.y + 38, label: "C1", color: ORANGE },
    { y: TL.y + 76, label: "G1", color: VIOLET },
  ];

  return (
    <div className="mx-auto w-full max-w-[min(100%,calc((100svh-15rem)*1.32))] lg:max-w-[min(100%,calc((100svh-7rem)*1.32))]" style={{ perspective: "1600px" }}>
      <svg
        viewBox={compact ? "60 30 880 700" : "0 0 1000 760"}
        className="h-auto w-full overflow-visible"
        aria-hidden
        style={{ transform: `rotateX(${tilt}deg) rotateZ(${-tilt * 0.12}deg) scale(${scale})`, transformOrigin: "50% 60%", willChange: "transform" }}
      >
        <defs>
          <linearGradient id="bp-footage" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0" stopColor="#1C2A44" />
            <stop offset="0.55" stopColor="#4B2B3A" />
            <stop offset="1" stopColor="#FF5A1F" stopOpacity="0.85" />
          </linearGradient>
          <radialGradient id="bp-light" cx="0.62" cy="0.28" r="0.6">
            <stop offset="0" stopColor="#FFD9BF" stopOpacity="0.55" />
            <stop offset="1" stopColor="#FFD9BF" stopOpacity="0" />
          </radialGradient>
          <pattern id="bp-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke={ORANGE} strokeWidth="2" strokeOpacity="0.55" />
          </pattern>
          <clipPath id="bp-frame">
            <rect x={F.x} y={F.y} width={F.w} height={F.h} rx="22" />
          </clipPath>
          <filter id="bp-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* ── 01 Frame & dimensions ───────────────────────────────── */}
        <g clipPath="url(#bp-frame)">
          {/* The rendered picture fades in under the drawing. */}
          <g opacity={render}>
            <rect x={F.x} y={F.y} width={F.w} height={F.h} fill="url(#bp-footage)" />
            <rect x={F.x} y={F.y} width={F.w} height={F.h} fill="url(#bp-light)" />
          </g>
          {/* Punch-in zoom scales the subject. */}
          <g style={{ transform: `scale(${1 + zoom * 0.14})`, transformOrigin: `${cx}px 250px` }}>
            {/* Rule-of-thirds guides */}
            <g stroke={FAINT} strokeWidth="1" opacity={seg(s1, 0.4, 0.8) * sketch}>
              <line x1={F.x + F.w / 3} y1={F.y} x2={F.x + F.w / 3} y2={F.y + F.h} strokeDasharray="3 5" />
              <line x1={F.x + (2 * F.w) / 3} y1={F.y} x2={F.x + (2 * F.w) / 3} y2={F.y + F.h} strokeDasharray="3 5" />
              <line x1={F.x} y1={F.y + F.h / 3} x2={F.x + F.w} y2={F.y + F.h / 3} strokeDasharray="3 5" />
              <line x1={F.x} y1={F.y + (2 * F.h) / 3} x2={F.x + F.w} y2={F.y + (2 * F.h) / 3} strokeDasharray="3 5" />
            </g>
            {/* Subject: head and shoulders, sketched then shaded on render */}
            <g fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round">
              <circle cx={cx + 6} cy={235} r={48} {...draw(seg(s1, 0.35, 0.7))} opacity={sketch} />
              <path d={`M ${cx - 104} 470 C ${cx - 92} 360, ${cx - 46} 318, ${cx + 6} 316 C ${cx + 58} 318, ${cx + 104} 360, ${cx + 116} 470`} {...draw(seg(s1, 0.5, 0.95))} opacity={sketch} />
              <circle cx={cx + 6} cy={235} r={48} fill="#0E1220" stroke="none" opacity={render * 0.9} />
              <path d={`M ${cx - 104} 470 C ${cx - 92} 360, ${cx - 46} 318, ${cx + 6} 316 C ${cx + 58} 318, ${cx + 104} 360, ${cx + 116} 470 L ${cx + 140} 560 L ${cx - 130} 560 Z`} fill="#0E1220" stroke="none" opacity={render * 0.9} />
              {/* construction crosshair on the face */}
              <g stroke={ORANGE} strokeWidth="1.2" opacity={seg(s1, 0.6, 0.9) * sketch}>
                <line x1={cx - 10} y1={235} x2={cx + 22} y2={235} />
                <line x1={cx + 6} y1={219} x2={cx + 6} y2={251} />
              </g>
            </g>
          </g>

          {/* ── 03 Captions ──────────────────────────────────────── */}
          <g fontFamily="var(--font-display), ui-sans-serif" fontWeight="800" fontSize="25" textAnchor="middle">
            {words.map((w, i) => {
              const t = wordT[i];
              const y = 420 + (i === 2 ? 34 : 0);
              const x = i === 2 ? cx : i === 0 ? cx - 64 : cx + 52;
              const bw = w.length * 16 + 18;
              const on = i === lit;
              return (
                <g key={w} opacity={t} style={{ transform: `translateY(${(1 - t) * 14}px) scale(${0.85 + t * 0.15})`, transformOrigin: `${x}px ${y}px` }}>
                  <rect x={x - bw / 2} y={y - 24} width={bw} height="32" rx="6" fill={on ? ORANGE : "none"} stroke={on ? "none" : FAINT} strokeDasharray={on ? undefined : "4 4"} opacity={on ? 1 : sketch} />
                  <text x={x} y={y} fill={on ? "#12110F" : "#FFFFFF"}>{w}</text>
                </g>
              );
            })}
          </g>

          {/* ── 04 Motion: callout card + arrow ───────────────────── */}
          <g opacity={card} style={{ transform: `translate(${(1 - card) * 30}px, ${(1 - card) * -10}px)` }}>
            <rect x={F.x + 150} y={F.y + 64} width="104" height="50" rx="10" fill={render > 0.2 ? "#FFFFFF" : "none"} stroke={VIOLET} strokeWidth="2" />
            <circle cx={F.x + 174} cy={F.y + 89} r="12" fill={VIOLET} />
            <path d={`M ${F.x + 168} ${F.y + 89} l 4 4 l 8 -9`} stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <text x={F.x + 194} y={F.y + 86} fontSize="11" fontWeight="700" fill={render > 0.2 ? "#12110F" : "#fff"} fontFamily="var(--font-display), ui-sans-serif">TIP #1</text>
            <text x={F.x + 194} y={F.y + 100} fontSize="8.5" fill={render > 0.2 ? "#5E5A52" : FAINT} fontFamily="var(--font-mono), monospace">key point</text>
          </g>
          <path d={`M ${F.x + 160} ${F.y + 118} C ${F.x + 130} ${F.y + 150}, ${cx + 50} 190, ${cx + 40} 205`} fill="none" stroke={VIOLET} strokeWidth="2.2" strokeLinecap="round" {...draw(arrow)} />
        </g>

        {/* Frame outline + device details */}
        <rect x={F.x} y={F.y} width={F.w} height={F.h} rx="22" fill="none" stroke={INK} strokeWidth="2.2" {...draw(easeOut(seg(s1, 0, 0.45)))} filter="url(#bp-glow)" />
        <rect x={cx - 26} y={F.y + 10} width="52" height="7" rx="3.5" fill="none" stroke={FAINT} opacity={seg(s1, 0.4, 0.6)} />

        {/* Zoom brackets close in on the face */}
        <g stroke={ORANGE} strokeWidth="2.4" fill="none" opacity={seg(s4, 0.4, 0.55) * (1 - render * 0.85)}>
          {(() => {
            const bx0 = lerp(F.x + 10, cx - 70, zoom);
            const bx1 = lerp(F.x + F.w - 10, cx + 82, zoom);
            const by0 = lerp(F.y + 10, 160, zoom);
            const by1 = lerp(F.y + F.h - 10, 320, zoom);
            const L = 18;
            return (
              <>
                <path d={`M ${bx0} ${by0 + L} V ${by0} H ${bx0 + L}`} />
                <path d={`M ${bx1 - L} ${by0} H ${bx1} V ${by0 + L}`} />
                <path d={`M ${bx0} ${by1 - L} V ${by1} H ${bx0 + L}`} />
                <path d={`M ${bx1 - L} ${by1} H ${bx1} V ${by1 - L}`} />
                <text x={bx1 + 8} y={by0 + 10} fill={ORANGE} stroke="none" fontSize="11" fontFamily="var(--font-mono), monospace">ZOOM {Math.round(100 + zoom * 18)}%</text>
              </>
            );
          })()}
        </g>

        {/* Dimension lines */}
        <g stroke={FAINT} strokeWidth="1" fill={FAINT} fontFamily="var(--font-mono), monospace" fontSize="11" opacity={seg(s1, 0.25, 0.6)}>
          <line x1={F.x} y1={F.y - 18} x2={F.x + F.w} y2={F.y - 18} {...draw(seg(s1, 0.25, 0.6))} />
          <line x1={F.x} y1={F.y - 24} x2={F.x} y2={F.y - 12} />
          <line x1={F.x + F.w} y1={F.y - 24} x2={F.x + F.w} y2={F.y - 12} />
          <text x={cx} y={F.y - 26} textAnchor="middle" stroke="none">1080</text>
          <line x1={F.x - 22} y1={F.y} x2={F.x - 22} y2={F.y + F.h} {...draw(seg(s1, 0.3, 0.65))} />
          <line x1={F.x - 28} y1={F.y} x2={F.x - 16} y2={F.y} />
          <line x1={F.x - 28} y1={F.y + F.h} x2={F.x - 16} y2={F.y + F.h} />
          <text x={F.x - 30} y={F.y + F.h / 2} textAnchor="middle" stroke="none" transform={`rotate(-90 ${F.x - 30} ${F.y + F.h / 2})`}>1920 · 9:16</text>
        </g>

        {/* Annotations with leader lines */}
        <Note x={F.x + F.w + 30} y={150} toX={cx + 54} toY={235} t={seg(s1, 0.6, 1)} fade={1 - render} label="SUBJECT · LOCKED" sub="face tracked, headroom 12%" />
        <Note x={F.x - 230} y={300} toX={F.x + 4} toY={300} t={seg(s2, 0.2, 0.7)} fade={1 - render} label="CUT · DEAD AIR OUT" sub="pauses, breaths, retakes" color={ORANGE} />
        <Note x={F.x - 230} y={430} toX={cx - 100} toY={415} t={seg(s3, 0.2, 0.7)} fade={1 - render} label="CAPTIONS · HIGHLIGHT BOX" sub="word by word · 1× speed" color={ORANGE} />
        <Note x={F.x + F.w + 30} y={92} toX={F.x + F.w - 14} toY={F.y + 90} t={seg(s4, 0.1, 0.6)} fade={1 - render} label="POP-UP · CALLOUT" sub="lands on the beat" color={VIOLET} />

        {/* Render stamp */}
        <g opacity={seg(s5, 0.7, 1)} style={{ transform: `scale(${0.9 + seg(s5, 0.7, 1) * 0.1})`, transformOrigin: `${F.x + F.w + 120}px 330px` }}>
          <rect x={F.x + F.w + 40} y={300} width="164" height="62" rx="12" fill="rgba(255,90,31,0.12)" stroke={ORANGE} strokeWidth="1.5" />
          <text x={F.x + F.w + 58} y={326} fill={ORANGE} fontSize="13" fontWeight="700" fontFamily="var(--font-mono), monospace">● READY</text>
          <text x={F.x + F.w + 58} y={346} fill="rgba(243,240,232,0.75)" fontSize="11" fontFamily="var(--font-mono), monospace">00:32 · 1080×1920</text>
        </g>

        {/* ── Timeline ──────────────────────────────────────────── */}
        <g opacity={seg(s1, 0.55, 0.95)} fontFamily="var(--font-mono), monospace">
          <line x1={TL_X} y1={TL.y - 22} x2={TL_X + RAW_TOTAL} y2={TL.y - 22} stroke={FAINT} />
          {Array.from({ length: 18 }, (_, i) => (
            <g key={i}>
              <line x1={TL_X + i * 50} y1={TL.y - 26} x2={TL_X + i * 50} y2={TL.y - 18} stroke={FAINT} />
              {i % 2 === 0 && (
                <text x={TL_X + i * 50 + 3} y={TL.y - 29} fontSize="9" fill={FAINT}>
                  {`0:${String(i * 2).padStart(2, "0")}`}
                </text>
              )}
            </g>
          ))}
          {tracks.map((tr, i) => (
            <text key={tr.label} x={TL_X - 40} y={tr.y + 18} fontSize="11" fill={FAINT} opacity={i === 0 ? 1 : i === 1 ? seg(s3, 0, 0.3) : seg(s4, 0, 0.3)}>
              {tr.label}
            </text>
          ))}

          {/* V1: raw clip → cut */}
          {blocks.map((b, i) =>
            b.keep ? (
              <g key={i}>
                <rect x={b.x + 1} y={TL.y} width={b.w - 2} height="26" rx="5" fill={TEAL} fillOpacity={0.22 + render * 0.5} stroke={TEAL} strokeWidth="1.5" />
                {Array.from({ length: Math.floor(b.w / 34) }, (_, k) => (
                  <rect key={k} x={b.x + 6 + k * 34} y={TL.y + 5} width="26" height="16" rx="2" fill="rgba(243,240,232,0.08)" />
                ))}
              </g>
            ) : (
              b.w > 0.5 && (
                <g key={i} opacity={1 - close}>
                  <rect x={b.x + 1} y={TL.y} width={Math.max(0, b.w - 2)} height="26" rx="5" fill="url(#bp-hatch)" stroke={ORANGE} strokeOpacity={0.3 + cutMark * 0.7} strokeDasharray="4 3" />
                  {/* scissor marks */}
                  <g stroke={ORANGE} strokeWidth="2" opacity={cutMark}>
                    <line x1={b.x0} y1={TL.y - 8} x2={b.x0} y2={TL.y + 34} />
                    <line x1={b.x0 + RAW[i].w} y1={TL.y - 8} x2={b.x0 + RAW[i].w} y2={TL.y + 34} />
                  </g>
                </g>
              )
            ),
          )}

          {/* C1: caption blocks follow the cut */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
            const w = (tlEnd - TL_X) / 8;
            const t = seg(s3, k * 0.09, k * 0.09 + 0.25);
            return <rect key={k} x={TL_X + k * w + 2} y={TL.y + 40} width={Math.max(0, (w - 4) * t)} height="18" rx="4" fill={ORANGE} fillOpacity={0.35 + render * 0.45} />;
          })}

          {/* G1: graphics and zoom keyframes */}
          {[
            { at: 0.08, w: 0.16 },
            { at: 0.38, w: 0.12 },
            { at: 0.62, w: 0.2 },
          ].map((g, k) => {
            const span = tlEnd - TL_X;
            const t = seg(s4, k * 0.2, k * 0.2 + 0.35);
            return (
              <g key={k} opacity={t}>
                <rect x={TL_X + g.at * span} y={TL.y + 78} width={g.w * span * t} height="18" rx="4" fill={VIOLET} fillOpacity={0.4 + render * 0.4} />
                <path d={`M ${TL_X + g.at * span} ${TL.y + 104} l 5 5 l -5 5 l -5 -5 z`} fill={ORANGE} />
              </g>
            );
          })}

          {/* Playhead */}
          <g opacity={seg(p, 0.05, 0.15)} style={{ transform: `translateX(${playX - TL_X}px)` }}>
            <path d={`M ${TL_X - 6} ${TL.y - 38} h 12 l -6 8 z`} fill={ORANGE} />
            <line x1={TL_X} y1={TL.y - 30} x2={TL_X} y2={TL.y + 116} stroke={ORANGE} strokeWidth="2" filter="url(#bp-glow)" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/** A labelled callout with a leader line drawn from the label to the point it explains. */
function Note({ x, y, toX, toY, t, fade, label, sub, color = INK }: { x: number; y: number; toX: number; toY: number; t: number; fade: number; label: string; sub: string; color?: string }) {
  const left = x < toX;
  const anchorX = left ? x + 200 : x;
  return (
    <g opacity={Math.min(1, t * 1.6) * fade} fontFamily="var(--font-mono), monospace">
      <path d={`M ${anchorX} ${y + 6} L ${left ? anchorX + 14 : anchorX - 14} ${y + 6} L ${toX} ${toY}`} fill="none" stroke={color} strokeWidth="1.2" strokeOpacity="0.8" {...draw(t)} />
      <circle cx={toX} cy={toY} r={3.5 * clamp(t * 2)} fill={color} />
      <text x={left ? anchorX - 4 : anchorX + 4} y={y} fontSize="11.5" fontWeight="700" fill={color} textAnchor={left ? "end" : "start"} letterSpacing="0.06em">
        {label}
      </text>
      <text x={left ? anchorX - 4 : anchorX + 4} y={y + 16} fontSize="10" fill={FAINT} textAnchor={left ? "end" : "start"}>
        {sub}
      </text>
    </g>
  );
}
