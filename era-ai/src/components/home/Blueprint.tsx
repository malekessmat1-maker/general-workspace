"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { cn } from "@/lib/cn";

/**
 * “How it works” as a working drawing of an edit suite. A blueprint-blue sheet carries the media
 * bin, a 16:9 program monitor, 9:16 and 1:1 deliverables, an inspector and a five-track timeline
 * with real waveforms. As you scroll, a camera moves across the sheet while the edit is drafted,
 * cut (red-pencil revision clouds), captioned, animated and finally rendered: the real footage
 * replaces the traced line art in every format and the title block is stamped APPROVED.
 *
 * Everything is driven by one smoothed scroll value. Reduced motion shows the finished sheet.
 * The previous homepage section is kept in Process.tsx (see design-backups/README.md).
 */

const chapters = [
  { n: "01", title: "The raw clip", body: "You upload your footage as it is — pauses, retakes and all. Your style test answers become the brief that travels with it." },
  { n: "02", title: "The cut", body: "Dead air, breaths and retakes come out. The story tightens and the strongest moment moves to the front as the hook." },
  { n: "03", title: "Captions", body: "Word-by-word captions in the look you picked, timed to the speed you set, with the key word highlighted." },
  { n: "04", title: "Motion", body: "Pop-ups, callouts and punch-in zooms land on the beat — in your palette, never covering what matters." },
  { n: "05", title: "Delivered", body: "One edit, every format: 16:9, 9:16 and 1:1, ready to post. Open it in the timeline to tweak anything." },
] as const;

const SPANS: readonly [number, number][] = [
  [0.0, 0.19],
  [0.19, 0.38],
  [0.38, 0.56],
  [0.56, 0.74],
  [0.74, 0.95],
];

// Footage (licensed stock, credited on /legal/credits).
const CLIP = { mp4: "/stock/blueprint/podcast-host.mp4", webm: "/stock/blueprint/podcast-host.webm", poster: "/stock/blueprint/podcast-host.webp" };
/** Where the host's face sits in the frame (fractions), for crops and the punch-in. */
const FACE = { x: 0.6, y: 0.32 };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ── Sheet geometry (board units: 1600 × 900) ────────────────────────────
const BW = 1600;
const BH = 900;
const MON = { x: 360, y: 96, w: 720, h: 405 }; // program monitor, 16:9
const V916 = { x: 1110, y: 96, w: 150, h: 267 }; // vertical deliverable
const V11 = { x: 1290, y: 96, w: 250, h: 250 }; // square deliverable
const BIN = { x: 48, y: 96, w: 286, h: 405 };
const INSP = { x: 1110, y: 384, w: 430, h: 117 };
const TL = { x: 48, y: 528, w: 1492, head: 84 };
const TRACK_X = TL.x + TL.head;
const TRACK_W = TL.w - TL.head;
const ROW = 46;
const RULER_Y = TL.y + 18;
const TRACKS = [
  { id: "V3", name: "GRAPHICS" },
  { id: "V2", name: "CAPTIONS" },
  { id: "V1", name: "FOOTAGE" },
  { id: "A1", name: "DIALOGUE" },
  { id: "A2", name: "MUSIC" },
] as const;
const trackY = (i: number) => TL.y + 34 + i * ROW;

// Raw clip: keep / dead air, laid out across the full track width (48 s raw).
const RAW: readonly { keep: boolean; w: number }[] = [
  { keep: true, w: 250 }, { keep: false, w: 105 }, { keep: true, w: 290 }, { keep: false, w: 130 },
  { keep: true, w: 225 }, { keep: false, w: 95 }, { keep: true, w: 313 },
];
const RAW_W = RAW.reduce((n, s) => n + s.w, 0);
const KEEP_W = RAW.filter((s) => s.keep).reduce((n, s) => n + s.w, 0);
const RAW_X = RAW.map((_, i) => TRACK_X + (RAW.slice(0, i).reduce((n, s) => n + s.w, 0) / RAW_W) * TRACK_W);
const KEPT_X = RAW.map((_, i) => TRACK_X + (RAW.slice(0, i).filter((s) => s.keep).reduce((n, s) => n + s.w, 0) / RAW_W) * TRACK_W);
const SEG_W = RAW.map((s) => (s.w / RAW_W) * TRACK_W);
const RAW_SECONDS = 48;
const CUT_SECONDS = Math.round((KEEP_W / RAW_W) * RAW_SECONDS);

// Dialogue waveform: deterministic “speech” envelope, near-silent in the dead segments.
const WAVE_STEP = 4;
const WAVE = Array.from({ length: Math.floor(RAW_W / WAVE_STEP) }, (_, i) => {
  const x = i * WAVE_STEP;
  let acc = 0;
  let keep = true;
  for (const s of RAW) {
    if (x < acc + s.w) {
      keep = s.keep;
      break;
    }
    acc += s.w;
  }
  const n = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const syll = 0.55 + 0.45 * Math.abs(Math.sin(i * 0.31) * Math.sin(i * 0.071));
  return keep ? 0.18 + 0.82 * syll * (0.55 + 0.45 * n) : 0.03 + 0.05 * n;
});
const MUSIC = Array.from({ length: 160 }, (_, i) => 0.35 + 0.25 * Math.abs(Math.sin(i * 0.5)) + 0.15 * ((Math.abs(Math.sin(i * 7.7)) * 10) % 1));

// Ink and markup colours on blueprint paper.
const LINE = "rgba(232,243,255,0.9)";
const SOFT = "rgba(232,243,255,0.42)";
const FAINT = "rgba(232,243,255,0.2)";
const RED = "#FF5A1F"; // Era orange as the red pencil
const TEAL = "#5EEAD4";
const VIOLET = "#A5B4FC";
const MONO = "var(--font-jetbrains), ui-monospace, monospace";
const DISPLAY = "var(--font-bricolage), ui-sans-serif, system-ui";

/** Camera keyframes: board focus point and zoom, per chapter (desktop). */
const SHOTS = [
  { p: 0.0, x: 800, y: 450, z: 0.94, tilt: 14 },
  { p: 0.12, x: 690, y: 330, z: 1.06, tilt: 0 },
  { p: 0.27, x: 800, y: 660, z: 1.28, tilt: 0 },
  { p: 0.47, x: 720, y: 300, z: 1.24, tilt: 0 },
  { p: 0.65, x: 930, y: 330, z: 1.1, tilt: 0 },
  { p: 0.84, x: 800, y: 450, z: 1.0, tilt: 0 },
  { p: 1.0, x: 800, y: 450, z: 1.0, tilt: 0 },
];
/** On narrow screens the camera works closer and visits each area in turn. */
const SHOTS_SMALL = [
  { p: 0.0, x: 560, y: 300, z: 1.9, tilt: 10 },
  { p: 0.12, x: 720, y: 300, z: 2.3, tilt: 0 },
  { p: 0.27, x: 640, y: 660, z: 2.4, tilt: 0 },
  { p: 0.33, x: 1100, y: 660, z: 2.4, tilt: 0 },
  { p: 0.47, x: 720, y: 330, z: 2.4, tilt: 0 },
  { p: 0.65, x: 900, y: 300, z: 2.2, tilt: 0 },
  { p: 0.82, x: 1300, y: 230, z: 2.3, tilt: 0 },
  { p: 1.0, x: 800, y: 450, z: 1.25, tilt: 0 },
];

function camera(p: number, small: boolean) {
  const shots = small ? SHOTS_SMALL : SHOTS;
  let i = 0;
  while (i < shots.length - 2 && p > shots[i + 1].p) i++;
  const a = shots[i];
  const b = shots[i + 1];
  const t = easeInOut(clamp((p - a.p) / (b.p - a.p)));
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), tilt: lerp(a.tilt, b.tilt, t) };
}

export function Blueprint() {
  const trackRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [view, setView] = useState({ w: 1200, h: 675, small: false });

  useEffect(() => {
    const el = viewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      setView({ w, h: e.contentRect.height, small: w < 700 });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- media query read after mount
    setReduced(mq.matches);
    if (mq.matches) {
      setP(1);
      return;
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
    // Glide toward the scroll position each frame, like a dolly on rails.
    const tick = () => {
      const goal = target();
      current += (goal - current) * 0.09;
      if (Math.abs(goal - current) < 0.0003) current = goal;
      setP((prev) => (Math.abs(prev - current) > 0.0002 ? current : prev));
      raf = goal !== current ? requestAnimationFrame(tick) : 0;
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
    };
  }, []);

  const active = Math.max(0, SPANS.findLastIndex(([a]) => p >= a - 0.001));
  const cam = reduced ? { x: 800, y: 450, z: view.small ? 1.25 : 1, tilt: 0 } : camera(p, view.small);
  // Board drawn at the viewport's width; the camera scales and moves it.
  const s = view.w / BW;
  const tx = view.w / 2 - cam.x * s * cam.z;
  const ty = view.h / 2 - cam.y * s * cam.z;

  return (
    <section id="process" data-dark-stage aria-labelledby="process-title" className="stage-dark relative scroll-mt-16 border-t border-white/[0.06] bg-[#07182C] text-white">
      <div ref={trackRef} className={cn("relative", reduced ? "" : "h-[520vh]")}>
        <div className={cn("flex flex-col overflow-hidden", reduced ? "relative py-16" : "sticky top-0 h-svh")}>
          {/* Heading row */}
          <div className="container-era relative z-10 flex shrink-0 flex-col gap-3 pb-4 pt-[84px] md:flex-row md:items-end md:justify-between md:gap-10 md:pt-24">
            <div className="shrink-0">
              <Eyebrow code="00:01">How it works</Eyebrow>
              <h2 id="process-title" className="mt-3 font-display text-[clamp(1.6rem,3vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.035em]">
                The blueprint of an Era edit.
              </h2>
            </div>
            <ol className="relative min-h-[5.5rem] md:max-w-md md:flex-1">
              {chapters.map((c, i) => {
                const on = reduced || i === active;
                return (
                  <li
                    key={c.n}
                    aria-current={i === active ? "step" : undefined}
                    className={cn(
                      reduced ? "mb-3" : "absolute inset-x-0 bottom-0 transition-[opacity,transform] duration-500 ease-out",
                      !reduced && (on ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"),
                    )}
                  >
                    <p className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs text-accent">{c.n}</span>
                      <span className="font-display text-lg font-semibold tracking-[-0.02em]">{c.title}</span>
                      {!reduced && <span className="ml-auto font-mono text-[10px] text-white/40">{c.n} / 05</span>}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-white/65">{c.body}</p>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* The sheet, seen through a moving camera */}
          <div className="container-era relative min-h-0 flex-1 pb-4">
            <div
              ref={viewRef}
              className="relative mx-auto h-full max-h-[calc((100vw-2rem)*0.5625*1.1)] overflow-hidden rounded-[14px] border border-[#8EC5FF]/15 bg-[#0B2A4D] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] max-sm:max-h-none"
              style={{ perspective: "1800px", aspectRatio: reduced && !view.small ? "16 / 9" : undefined }}
            >
              <div
                className="absolute left-0 top-0 origin-top-left will-change-transform"
                style={{
                  width: view.w,
                  height: view.w * (BH / BW),
                  transform: `translate3d(${tx}px, ${ty}px, 0) scale(${cam.z}) rotateX(${cam.tilt}deg)`,
                  transformOrigin: `${cam.x * s}px ${cam.y * s}px`,
                }}
              >
                <Sheet p={p} />
              </div>
              {/* lens vignette + scan line */}
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(75%_70%_at_50%_50%,transparent_55%,rgba(3,12,24,0.75))]" />
              {!reduced && <div aria-hidden className="pointer-events-none absolute inset-x-0 h-px bg-[linear-gradient(90deg,transparent,rgba(142,197,255,0.55),transparent)] motion-safe:animate-[bp-scan_6s_linear_infinite]" />}
              {!reduced && <Hud p={p} active={active} />}
            </div>
          </div>

          <div className={cn("container-era flex shrink-0 flex-wrap gap-2 pb-5 transition-all duration-700", p > 0.93 || reduced ? "opacity-100" : "pointer-events-none opacity-0")}>
            <Link href="/style-lab" className="group inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-on-accent">
              Take the style test <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link href="/upload" className="inline-flex h-11 items-center rounded-full border border-white/15 px-5 text-sm text-white/85 hover:border-white/40">Upload footage</Link>
            <Link href="/pricing" className="inline-flex h-11 items-center rounded-full px-3 text-sm text-white/70 underline-offset-4 hover:text-white hover:underline">Pricing</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Hud({ p, active }: { p: number; active: number }) {
  const frames = Math.round(p * CUT_SECONDS * 30);
  const tc = `00:00:${String(Math.floor(frames / 30)).padStart(2, "0")}:${String(frames % 30).padStart(2, "0")}`;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3 font-mono text-[10px] tracking-[0.14em] text-[#CFE6FF]/60">
      <span>
        <span className="mr-2 inline-block size-1.5 rounded-full bg-accent align-middle motion-safe:animate-pulse" />
        REC · {tc}
      </span>
      <span className="hidden sm:inline">REV {"ABCDE"[active]} · {chapters[active].title.toUpperCase()}</span>
      <span>{String(Math.round(p * 100)).padStart(3, "0")}%</span>
    </div>
  );
}

/** Stroke a path from 0 to t using a normalised dash. */
const draw = (t: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - clamp(t) });
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
/** Absolutely position an HTML layer over the board at board coordinates. */
const place = (r: { x: number; y: number; w: number; h: number }): CSSProperties => ({ position: "absolute", left: pct(r.x, BW), top: pct(r.y, BH), width: pct(r.w, BW), height: pct(r.h, BH) });

/** The drawing sheet: real footage layers underneath, the blueprint drawn over them. */
function Sheet({ p }: { p: number }) {
  const s1 = seg(p, 0.01, 0.19);
  const s2 = seg(p, 0.19, 0.38);
  const s3 = seg(p, 0.38, 0.56);
  const s4 = seg(p, 0.56, 0.74);
  const s5 = seg(p, 0.74, 0.95);
  const render = easeInOut(seg(s5, 0.05, 0.6));
  const ink = 1 - render * 0.72; // line work recedes once the picture is rendered

  // Video: fetched only as the render approaches, played only while visible.
  const [load, setLoad] = useState(false);
  if (!load && p > 0.55) setLoad(true);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const playing = render > 0.02;
  useEffect(() => {
    for (const v of vids.current) {
      if (!v) continue;
      if (playing) void v.play().catch(() => {});
      else v.pause();
    }
  }, [playing, load]);

  const zoom = easeInOut(seg(s4, 0.45, 1)); // punch-in on the monitor
  const videoStyle = (extra: CSSProperties = {}): CSSProperties => ({ width: "100%", height: "100%", objectFit: "cover", ...extra });
  const video = (i: number, style: CSSProperties) => (
    <video
      ref={(el) => {
        vids.current[i] = el;
      }}
      muted
      loop
      playsInline
      preload="none"
      poster={CLIP.poster}
      style={style}
      aria-hidden
    >
      {load && <source src={CLIP.webm} type="video/webm" />}
      {load && <source src={CLIP.mp4} type="video/mp4" />}
    </video>
  );

  return (
    <div className="relative size-full bg-[#0B2A4D]">
      {/* Paper: cyanotype gradient and grid */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_20%,#11406F,#0B2A4D_55%,#082240)]" />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          backgroundImage:
            "linear-gradient(rgba(190,225,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(190,225,255,0.06) 1px, transparent 1px), linear-gradient(rgba(190,225,255,0.11) 1px, transparent 1px), linear-gradient(90deg, rgba(190,225,255,0.11) 1px, transparent 1px)",
          backgroundSize: `${100 / 80}% ${100 / 45}%, ${100 / 80}% ${100 / 45}%, ${100 / 16}% ${100 / 9}%, ${100 / 16}% ${100 / 9}%`,
        }}
      />

      {/* Real footage, revealed by the render */}
      <div style={{ ...place(MON), opacity: render, overflow: "hidden", borderRadius: "0.4%" }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${1 + zoom * 0.12})`, transformOrigin: `${FACE.x * 100}% ${FACE.y * 100}%` }}>
          {video(1, videoStyle())}
        </div>
      </div>
      <div style={{ ...place(V916), opacity: render, overflow: "hidden", borderRadius: "3%" }}>{video(2, videoStyle({ objectPosition: `${FACE.x * 100}% 50%` }))}</div>
      <div style={{ ...place(V11), opacity: render, overflow: "hidden", borderRadius: "2%" }}>{video(3, videoStyle({ objectPosition: `${FACE.x * 100 + 4}% 40%` }))}</div>

      <svg viewBox={`0 0 ${BW} ${BH}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          {/* Trace real footage into line art: greyscale → edge detect → white ink with alpha. */}
          <filter id="bp-trace" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" />
            <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
            <feColorMatrix type="matrix" values="0 0 0 0 0.91  0 0 0 0 0.95  0 0 0 0 1  2.2 4.2 0.9 0 -0.05" />
          </filter>
          <pattern id="bp-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" stroke={RED} strokeWidth="1.6" strokeOpacity="0.7" />
          </pattern>
          <clipPath id="bp-mon">
            <rect x={MON.x} y={MON.y} width={MON.w} height={MON.h} />
          </clipPath>
          <clipPath id="bp-plot">
            <rect x={MON.x} y={MON.y} width={MON.w} height={MON.h * easeOut(seg(s1, 0.25, 0.85))} />
          </clipPath>
          <filter id="bp-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* ── Sheet border and header ───────────────────────────────── */}
        <g opacity={easeOut(seg(s1, 0, 0.35))}>
          <rect x="14" y="14" width={BW - 28} height={BH - 28} fill="none" stroke={SOFT} strokeWidth="1.2" />
          <rect x="22" y="22" width={BW - 44} height={BH - 44} fill="none" stroke={FAINT} strokeWidth="0.8" />
          {[...Array(16)].map((_, i) => (
            <text key={`c${i}`} x={22 + (i + 0.5) * ((BW - 44) / 16)} y="19" fontSize="7" fill={FAINT} textAnchor="middle" fontFamily={MONO}>{i + 1}</text>
          ))}
          {"ABCDEFGHI".split("").map((l, i) => (
            <text key={l} x="18" y={22 + (i + 0.5) * ((BH - 44) / 9)} fontSize="7" fill={FAINT} textAnchor="middle" fontFamily={MONO}>{l}</text>
          ))}
          <text x="48" y="66" fontSize="15" fontWeight="700" fill={LINE} fontFamily={MONO} letterSpacing="2">ERA AI — EDIT ASSEMBLY</text>
          <text x="48" y="82" fontSize="9" fill={SOFT} fontFamily={MONO} letterSpacing="1">CREATOR SHORT · 1920×1080 MASTER · 30 FPS · REC.709 · DIALOGUE −14 LUFS</text>
          <text x={BW - 48} y="66" textAnchor="end" fontSize="9" fill={SOFT} fontFamily={MONO} letterSpacing="1">DWG NO. ERA-ED-0001</text>
          <text x={BW - 48} y="82" textAnchor="end" fontSize="9" fill={SOFT} fontFamily={MONO} letterSpacing="1">{`RUNTIME ${p > 0.38 ? `00:00:${CUT_SECONDS}:00` : `00:00:${RAW_SECONDS}:00`}`}</text>
        </g>

        {/* ── Media bin ─────────────────────────────────────────────── */}
        <Panel r={BIN} t={seg(s1, 0.05, 0.4)} label="MEDIA BIN" sub="4 CLIPS · 2.1 GB" />
        {[0, 1, 2, 3].map((i) => {
          const cx = BIN.x + 14 + (i % 2) * 136;
          const cy = BIN.y + 34 + Math.floor(i / 2) * 150;
          const t = easeOut(seg(s1, 0.15 + i * 0.06, 0.45 + i * 0.06));
          const names = ["A001_C004.MOV", "A001_C005.MOV", "B002_C001.MOV", "ROOM_TONE.WAV"];
          const used = i < 2;
          return (
            <g key={i} opacity={t}>
              <rect x={cx} y={cy} width="122" height="94" fill="rgba(8,34,64,0.6)" stroke={used && p > 0.19 ? TEAL : SOFT} strokeWidth="1" />
              {i < 3 ? (
                <>
                  <image href={CLIP.poster} x={cx + 1} y={cy + 1} width="120" height="92" preserveAspectRatio="xMidYMid slice" filter="url(#bp-trace)" opacity={1 - render} />
                  <image href={CLIP.poster} x={cx + 1} y={cy + 1} width="120" height="92" preserveAspectRatio="xMidYMid slice" opacity={render * 0.95} />
                </>
              ) : (
                <path d={`M ${cx + 8} ${cy + 47} ${WAVE.slice(0, 26).map((a, k) => `L ${(cx + 8 + k * 4.2).toFixed(1)} ${(cy + 47 - a * 22).toFixed(1)} L ${(cx + 10 + k * 4.2).toFixed(1)} ${(cy + 47 + a * 22).toFixed(1)}`).join(" ")}`} fill="none" stroke={SOFT} strokeWidth="1" />
              )}
              <text x={cx} y={cy + 108} fontSize="8.5" fill={LINE} fontFamily={MONO}>{names[i]}</text>
              <text x={cx} y={cy + 120} fontSize="7.5" fill={SOFT} fontFamily={MONO}>{i === 3 ? "00:00:30:00 · 48 kHz" : `00:00:${[48, 22, 15][i]}:12 · 4K`}</text>
              {used && p > 0.19 && <text x={cx + 118} y={cy + 12} textAnchor="end" fontSize="7.5" fill={TEAL} fontFamily={MONO}>IN USE</text>}
            </g>
          );
        })}

        {/* ── Program monitor ───────────────────────────────────────── */}
        <Panel r={MON} t={seg(s1, 0.1, 0.45)} label="PROGRAM" sub={p > 0.74 ? "RENDERED · 16:9" : "16:9 · 1920 × 1080"} glow />
        <g clipPath="url(#bp-mon)">
          {/* Traced footage, plotted top to bottom */}
          <g clipPath="url(#bp-plot)" opacity={1 - render}>
            <g style={{ transform: `scale(${1 + zoom * 0.12})`, transformOrigin: `${MON.x + MON.w * FACE.x}px ${MON.y + MON.h * FACE.y}px` }}>
              <image href={CLIP.poster} x={MON.x} y={MON.y} width={MON.w} height={MON.h} preserveAspectRatio="xMidYMid slice" filter="url(#bp-trace)" />
            </g>
          </g>
          {/* plotter head */}
          {s1 > 0.25 && s1 < 0.85 && <line x1={MON.x} x2={MON.x + MON.w} y1={MON.y + MON.h * easeOut(seg(s1, 0.25, 0.85))} y2={MON.y + MON.h * easeOut(seg(s1, 0.25, 0.85))} stroke="#8EC5FF" strokeWidth="1.5" filter="url(#bp-glow)" />}
          {/* Safe areas and thirds */}
          <g fill="none" stroke={FAINT} strokeWidth="1" opacity={seg(s1, 0.45, 0.8) * ink}>
            <rect x={MON.x + MON.w * 0.035} y={MON.y + MON.h * 0.035} width={MON.w * 0.93} height={MON.h * 0.93} strokeDasharray="6 4" />
            <rect x={MON.x + MON.w * 0.05} y={MON.y + MON.h * 0.05} width={MON.w * 0.9} height={MON.h * 0.9} strokeDasharray="2 4" />
            <line x1={MON.x + MON.w / 3} y1={MON.y} x2={MON.x + MON.w / 3} y2={MON.y + MON.h} strokeDasharray="2 6" />
            <line x1={MON.x + (2 * MON.w) / 3} y1={MON.y} x2={MON.x + (2 * MON.w) / 3} y2={MON.y + MON.h} strokeDasharray="2 6" />
            <line x1={MON.x} y1={MON.y + MON.h / 3} x2={MON.x + MON.w} y2={MON.y + MON.h / 3} strokeDasharray="2 6" />
            <line x1={MON.x} y1={MON.y + (2 * MON.h) / 3} x2={MON.x + MON.w} y2={MON.y + (2 * MON.h) / 3} strokeDasharray="2 6" />
          </g>
          <Captions s3={s3} render={render} />
          <Motion s4={s4} render={render} />
        </g>
        <Dim x1={MON.x} y1={MON.y - 12} x2={MON.x + MON.w} y2={MON.y - 12} label="1920 px" t={seg(s1, 0.35, 0.7)} />
        <Dim x1={MON.x - 12} y1={MON.y} x2={MON.x - 12} y2={MON.y + MON.h} label="1080 px" t={seg(s1, 0.4, 0.75)} vertical />
        <ZoomBrackets zoom={zoom} t={seg(s4, 0.4, 0.55) * (1 - render * 0.8)} />

        {/* ── Deliverables ──────────────────────────────────────────── */}
        <Panel r={V916} t={seg(s1, 0.3, 0.6)} label="9:16" sub="1080 × 1920" />
        <Panel r={V11} t={seg(s1, 0.35, 0.65)} label="1:1" sub="1080 × 1080" />
        {[V916, V11].map((r, i) => (
          <g key={i} opacity={seg(s5, 0.1 + i * 0.1, 0.5 + i * 0.1) * ink} fill="none" stroke={RED} strokeWidth="1.2" strokeDasharray="5 4">
            <rect x={r.x + r.w * 0.12} y={r.y + r.h * 0.08} width={r.w * 0.76} height={r.h * 0.84} />
            <text x={r.x + r.w / 2} y={r.y + r.h / 2} textAnchor="middle" fontSize="9" fill={RED} stroke="none" fontFamily={MONO}>AUTO-REFRAME</text>
          </g>
        ))}
        <MiniCaption r={V916} render={render} />
        <MiniCaption r={V11} render={render} />

        {/* ── Inspector ─────────────────────────────────────────────── */}
        <Panel r={INSP} t={seg(s1, 0.4, 0.7)} label="INSPECTOR" sub="V1 · A001_C004" />
        {(() => {
          const scale = (100 + zoom * 18).toFixed(1);
          const rows: [string, string, boolean][] = [
            ["SCALE", `${scale} %`, s4 > 0.4],
            ["POSITION", "960, 540", false],
            ["CAPTIONS", p > 0.38 ? "HIGHLIGHT BOX · 1.0×" : "—", s3 > 0 && s3 < 1],
            ["GRADE", p > 0.74 ? "ERA WARM 03" : "LOG", s5 > 0 && s5 < 1],
            ["LOUDNESS", p > 0.19 ? "−14.0 LUFS" : "−22.6 LUFS", s2 > 0 && s2 < 1],
          ];
          return rows.map(([k, v, hot], i) => (
            <g key={k} opacity={seg(s1, 0.5 + i * 0.05, 0.75 + i * 0.05)} fontFamily={MONO} fontSize="9.5">
              <text x={INSP.x + 14} y={INSP.y + 36 + i * 17} fill={SOFT}>{k}</text>
              <text x={INSP.x + 140} y={INSP.y + 36 + i * 17} fill={hot ? RED : LINE}>{v}</text>
              <line x1={INSP.x + 14} y1={INSP.y + 41 + i * 17} x2={INSP.x + INSP.w - 14} y2={INSP.y + 41 + i * 17} stroke={FAINT} strokeWidth="0.6" />
              {hot && <path d={`M ${INSP.x + INSP.w - 26} ${INSP.y + 32 + i * 17} l 4 4 l -4 4 l -4 -4 z`} fill={RED} />}
            </g>
          ));
        })()}

        <Timeline p={p} s1={s1} s2={s2} s3={s3} s4={s4} s5={s5} render={render} />

        {/* ── Balloons (numbered callouts) ──────────────────────────── */}
        <Balloon n={1} x={MON.x + MON.w + 14} y={MON.y + 30} toX={MON.x + MON.w - 4} toY={MON.y + 30} t={seg(s1, 0.7, 1)} fade={ink} />
        <Balloon n={2} x={TRACK_X + 120} y={TL.y - 6} toX={RAW_X[1] + 30} toY={trackY(3) + 10} t={seg(s2, 0.1, 0.5)} fade={ink} red />
        <Balloon n={3} x={MON.x + 40} y={MON.y + MON.h + 14} toX={MON.x + MON.w / 2 - 80} toY={MON.y + MON.h * 0.8} t={seg(s3, 0.2, 0.6)} fade={ink} />
        <Balloon n={4} x={MON.x + MON.w - 40} y={MON.y + MON.h + 14} toX={MON.x + MON.w * (FACE.x + 0.15)} toY={MON.y + MON.h * 0.62} t={seg(s4, 0.2, 0.6)} fade={ink} />
        <Balloon n={5} x={V11.x + V11.w + 20} y={V11.y + V11.h + 10} toX={V11.x + V11.w - 6} toY={V11.y + V11.h - 6} t={seg(s5, 0.2, 0.6)} fade={1} />

        <TitleBlock p={p} s5={s5} t={easeOut(seg(s1, 0.5, 0.9))} />
      </svg>
    </div>
  );
}

/** A labelled panel outline that draws itself. */
function Panel({ r, t, label, sub, glow }: { r: { x: number; y: number; w: number; h: number }; t: number; label: string; sub: string; glow?: boolean }) {
  const e = easeOut(t);
  return (
    <g>
      <rect x={r.x} y={r.y} width={r.w} height={r.h} fill="none" stroke={LINE} strokeWidth="1.4" {...draw(e)} filter={glow ? "url(#bp-glow)" : undefined} />
      <g stroke={LINE} strokeWidth="1.4" opacity={e}>
        <path d={`M ${r.x - 6} ${r.y} h -6 M ${r.x} ${r.y - 6} v -6`} />
        <path d={`M ${r.x + r.w + 6} ${r.y + r.h} h 6 M ${r.x + r.w} ${r.y + r.h + 6} v 6`} />
      </g>
      <g opacity={seg(e, 0.6, 1)} fontFamily={MONO}>
        <rect x={r.x} y={r.y - 1} width={label.length * 6.6 + 14} height="14" fill="#E8F3FF" />
        <text x={r.x + 7} y={r.y + 9.5} fontSize="9" fontWeight="700" fill="#0B2A4D" letterSpacing="1">{label}</text>
        <text x={r.x + r.w} y={r.y + r.h + 13} textAnchor="end" fontSize="8" fill={SOFT} letterSpacing="0.8">{sub}</text>
      </g>
    </g>
  );
}

function Dim({ x1, y1, x2, y2, label, t, vertical }: { x1: number; y1: number; x2: number; y2: number; label: string; t: number; vertical?: boolean }) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return (
    <g opacity={clamp(t * 1.4)} stroke={SOFT} strokeWidth="0.9" fill={SOFT}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} {...draw(t)} />
      {vertical ? (
        <>
          <path d={`M ${x1} ${y1} l -3 7 h 6 z M ${x2} ${y2} l -3 -7 h 6 z`} stroke="none" />
          <text x={mx - 6} y={my} fontSize="8.5" textAnchor="middle" fontFamily={MONO} stroke="none" transform={`rotate(-90 ${mx - 6} ${my})`}>{label}</text>
        </>
      ) : (
        <>
          <path d={`M ${x1} ${y1} l 7 -3 v 6 z M ${x2} ${y2} l -7 -3 v 6 z`} stroke="none" />
          <text x={mx} y={my - 5} fontSize="8.5" textAnchor="middle" fontFamily={MONO} stroke="none">{label}</text>
        </>
      )}
    </g>
  );
}

function Captions({ s3, render }: { s3: number; render: number }) {
  const words = ["SMALL", "CHANGES", "ADD UP"];
  const cx = MON.x + MON.w / 2;
  const y = MON.y + MON.h * 0.8;
  const t = words.map((_, i) => easeOut(seg(s3, 0.1 + i * 0.24, 0.3 + i * 0.24)));
  const lit = t.filter((v) => v > 0.6).length - 1;
  // Lay the words out by their measured box widths so they never touch.
  const widths = words.map((w) => w.length * 19 + 18);
  const gap = 12;
  const total = widths.reduce((n, w) => n + w, 0) + gap * (words.length - 1);
  const xs = widths.map((w, i) => cx - total / 2 + widths.slice(0, i).reduce((n, v) => n + v + gap, 0) + w / 2);
  return (
    <g fontFamily={DISPLAY} fontWeight="800" fontSize="30" textAnchor="middle">
      {words.map((w, i) => {
        const on = i === lit;
        const bw = widths[i];
        return (
          <g key={w} opacity={t[i]} style={{ transform: `translateY(${(1 - t[i]) * 16}px)` }}>
            <rect x={xs[i] - bw / 2} y={y - 29} width={bw} height="38" rx="7" fill={on ? RED : "none"} stroke={on ? "none" : render > 0.3 ? "none" : SOFT} strokeDasharray="4 4" />
            <text x={xs[i]} y={y} fill={on ? "#12110F" : "#FFFFFF"} style={{ paintOrder: "stroke" }} stroke={on ? "none" : "rgba(0,0,0,0.35)"} strokeWidth="3">{w}</text>
          </g>
        );
      })}
      <g opacity={seg(s3, 0.15, 0.5) * (1 - render)} fontFamily={MONO} fontWeight="400" fontSize="8.5" fill={RED} textAnchor="start">
        <text x={MON.x + 18} y={y + 30}>CAP · HIGHLIGHT BOX · 64 PT · WORD-BY-WORD · KEY WORD #FF5A1F</text>
      </g>
    </g>
  );
}

function Motion({ s4, render }: { s4: number; render: number }) {
  const card = easeOut(seg(s4, 0, 0.4));
  const arrow = seg(s4, 0.25, 0.6);
  const lower = easeOut(seg(s4, 0.35, 0.7));
  // Top-left, in the empty part of the frame, pointing at the host.
  const x = MON.x + MON.w * 0.2;
  const y = MON.y + MON.h * 0.08;
  const solid = render > 0.3;
  return (
    <g>
      <g opacity={card} style={{ transform: `translate(${(1 - card) * 40}px, 0)` }}>
        <rect x={x} y={y} width="170" height="62" rx="12" fill={solid ? "#FFFFFF" : "rgba(11,42,77,0.55)"} stroke={VIOLET} strokeWidth="1.6" />
        <circle cx={x + 30} cy={y + 31} r="16" fill="#6A5CF5" />
        <path d={`M ${x + 22} ${y + 31} l 6 6 l 11 -12`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text x={x + 56} y={y + 28} fontSize="15" fontWeight="800" fill={solid ? "#12110F" : "#fff"} fontFamily={DISPLAY}>Tip #1</text>
        <text x={x + 56} y={y + 45} fontSize="10" fill={solid ? "#5E5A52" : SOFT} fontFamily={MONO}>start before you&apos;re ready</text>
      </g>
      <path d={`M ${x + 170} ${y + 34} C ${x + 220} ${y + 40}, ${x + 240} ${y + 70}, ${MON.x + MON.w * (FACE.x - 0.07)} ${MON.y + MON.h * (FACE.y + 0.04)}`} fill="none" stroke={VIOLET} strokeWidth="2.2" strokeLinecap="round" {...draw(arrow)} />
      <g opacity={lower} style={{ transform: `translateX(${(1 - lower) * -60}px)` }}>
        <rect x={MON.x + 34} y={MON.y + MON.h * 0.56} width="190" height="44" fill={solid ? "#12110F" : "rgba(11,42,77,0.55)"} stroke={solid ? "none" : VIOLET} />
        <rect x={MON.x + 34} y={MON.y + MON.h * 0.56} width="5" height="44" fill={RED} />
        <text x={MON.x + 50} y={MON.y + MON.h * 0.56 + 19} fontSize="13" fontWeight="700" fill="#fff" fontFamily={DISPLAY}>Your Name</text>
        <text x={MON.x + 50} y={MON.y + MON.h * 0.56 + 34} fontSize="9" fill={SOFT} fontFamily={MONO}>CREATOR · @YOURHANDLE</text>
      </g>
    </g>
  );
}

function ZoomBrackets({ zoom, t }: { zoom: number; t: number }) {
  const x0 = lerp(MON.x + 8, MON.x + MON.w * (FACE.x - 0.15), zoom);
  const x1 = lerp(MON.x + MON.w - 8, MON.x + MON.w * (FACE.x + 0.15), zoom);
  const y0 = lerp(MON.y + 8, MON.y + MON.h * 0.04, zoom);
  const y1 = lerp(MON.y + MON.h - 8, MON.y + MON.h * 0.62, zoom);
  const L = 18;
  return (
    <g stroke={RED} strokeWidth="2.2" fill="none" opacity={t}>
      <path d={`M ${x0} ${y0 + L} V ${y0} H ${x0 + L} M ${x1 - L} ${y0} H ${x1} V ${y0 + L} M ${x0} ${y1 - L} V ${y1} H ${x0 + L} M ${x1 - L} ${y1} H ${x1} V ${y1 - L}`} />
      <text x={x1 + 6} y={y0 + 10} fill={RED} stroke="none" fontSize="10" fontFamily={MONO}>PUNCH-IN {Math.round(100 + zoom * 18)}%</text>
    </g>
  );
}

function MiniCaption({ r, render }: { r: { x: number; y: number; w: number; h: number }; render: number }) {
  return (
    <g opacity={render} fontFamily={DISPLAY} fontWeight="800" textAnchor="middle">
      <rect x={r.x + r.w / 2 - r.w * 0.3} y={r.y + r.h * 0.74 - r.w * 0.08} width={r.w * 0.6} height={r.w * 0.11} rx="4" fill={RED} />
      <text x={r.x + r.w / 2} y={r.y + r.h * 0.74} fontSize={r.w * 0.07} fill="#12110F">ADD UP</text>
    </g>
  );
}

function Timeline({ p, s1, s2, s3, s4, s5, render }: { p: number; s1: number; s2: number; s3: number; s4: number; s5: number; render: number }) {
  const show = easeOut(seg(s1, 0.45, 0.9));
  const mark = seg(s2, 0, 0.45);
  const close = easeInOut(seg(s2, 0.45, 1));
  const xOf = (i: number) => lerp(RAW_X[i], KEPT_X[i], close);
  const cutEnd = lerp(TRACK_X + TRACK_W, TRACK_X + (KEEP_W / RAW_W) * TRACK_W, close);
  const secs = lerp(RAW_SECONDS, CUT_SECONDS, close);
  const pxPerSec = (cutEnd - TRACK_X) / secs;
  const playX = lerp(TRACK_X, cutEnd, seg(s5, 0.1, 1));
  const words = ["SMALL", "CHANGES", "ADD UP", "START", "BEFORE", "YOU'RE", "READY", "THEN", "KEEP", "GOING", "EVERY", "DAY"];

  return (
    <g opacity={show}>
      <rect x={TL.x} y={TL.y} width={TL.w} height={TRACKS.length * ROW + 40} fill="rgba(6,26,48,0.5)" stroke={SOFT} strokeWidth="1.2" />
      <g fontFamily={MONO}>
        <rect x={TL.x} y={TL.y - 1} width="92" height="14" fill="#E8F3FF" />
        <text x={TL.x + 7} y={TL.y + 9.5} fontSize="9" fontWeight="700" fill="#0B2A4D" letterSpacing="1">TIMELINE</text>
        <line x1={TRACK_X} y1={RULER_Y + 8} x2={TRACK_X + TRACK_W} y2={RULER_Y + 8} stroke={FAINT} />
        {Array.from({ length: Math.floor(secs) + 1 }, (_, i) => i).map((sec) => (
          <g key={sec}>
            <line x1={TRACK_X + sec * pxPerSec} y1={RULER_Y + (sec % 4 === 0 ? 0 : 4)} x2={TRACK_X + sec * pxPerSec} y2={RULER_Y + 8} stroke={sec % 4 === 0 ? SOFT : FAINT} />
            {sec % 4 === 0 && <text x={TRACK_X + sec * pxPerSec + 3} y={RULER_Y + 3} fontSize="7.5" fill={SOFT}>{`00:${String(sec).padStart(2, "0")}`}</text>}
          </g>
        ))}
        {TRACKS.map((tr, i) => (
          <g key={tr.id}>
            <line x1={TL.x} y1={trackY(i) - 3} x2={TL.x + TL.w} y2={trackY(i) - 3} stroke={FAINT} strokeWidth="0.6" />
            <text x={TL.x + 10} y={trackY(i) + 17} fontSize="10" fontWeight="700" fill={LINE}>{tr.id}</text>
            <text x={TL.x + 32} y={trackY(i) + 17} fontSize="7.5" fill={SOFT}>{tr.name}</text>
          </g>
        ))}
        <line x1={TRACK_X} y1={TL.y + 30} x2={TRACK_X} y2={TL.y + 30 + TRACKS.length * ROW} stroke={FAINT} />
      </g>

      {/* V1 footage: clips with thumbnails; dead air hatched, red-penciled, then rippled out */}
      {RAW.map((sg, i) => {
        const x = sg.keep ? xOf(i) : RAW_X[i];
        const w = sg.keep ? SEG_W[i] : SEG_W[i] * (1 - close);
        const y = trackY(2);
        if (!sg.keep && w < 0.5) return null;
        return sg.keep ? (
          <g key={i}>
            <rect x={x + 1} y={y} width={w - 2} height="36" fill="rgba(94,234,212,0.12)" stroke={TEAL} strokeWidth="1.2" />
            {Array.from({ length: Math.floor((w - 6) / 46) }, (_, k) => (
              <g key={k}>
                <image href={CLIP.poster} x={x + 4 + k * 46} y={y + 3} width="42" height="30" preserveAspectRatio="xMidYMid slice" filter="url(#bp-trace)" opacity={1 - render} />
                <image href={CLIP.poster} x={x + 4 + k * 46} y={y + 3} width="42" height="30" preserveAspectRatio="xMidYMid slice" opacity={render * 0.9} />
              </g>
            ))}
            <text x={x + 5} y={y - 3} fontSize="7" fill={TEAL} fontFamily={MONO}>{`A001_C004 [${i / 2 + 1}]`}</text>
          </g>
        ) : (
          <g key={i} opacity={1 - close}>
            <rect x={x + 1} y={y} width={Math.max(0, w - 2)} height="36" fill="url(#bp-hatch)" stroke={RED} strokeOpacity={0.4 + mark * 0.6} strokeDasharray="4 3" />
            <g stroke={RED} strokeWidth="1.8" opacity={mark}>
              <line x1={RAW_X[i]} y1={trackY(0) - 6} x2={RAW_X[i]} y2={trackY(4) + 40} strokeDasharray="5 4" />
              <line x1={RAW_X[i] + SEG_W[i]} y1={trackY(0) - 6} x2={RAW_X[i] + SEG_W[i]} y2={trackY(4) + 40} strokeDasharray="5 4" />
            </g>
            <text x={x + w / 2} y={y + 22} textAnchor="middle" fontSize="9" fontWeight="700" fill={RED} fontFamily={MONO} opacity={mark}>DEL</text>
          </g>
        );
      })}

      {/* A1 dialogue waveform (moves with the cut) */}
      {RAW.map((sg, i) => {
        if (!sg.keep && close > 0.98) return null;
        const startIdx = Math.floor(RAW.slice(0, i).reduce((n, q) => n + q.w, 0) / WAVE_STEP);
        const count = Math.floor(sg.w / WAVE_STEP);
        const x0 = sg.keep ? xOf(i) : RAW_X[i];
        const scaleX = SEG_W[i] / sg.w;
        const y = trackY(3) + 18;
        const d = WAVE.slice(startIdx, startIdx + count)
          .map((a, k) => {
            const x = x0 + k * WAVE_STEP * scaleX * (sg.keep ? 1 : 1 - close);
            return `M ${x.toFixed(1)} ${(y - a * 16).toFixed(1)} V ${(y + a * 16).toFixed(1)}`;
          })
          .join(" ");
        return <path key={i} d={d} stroke={sg.keep ? "rgba(232,243,255,0.75)" : RED} strokeWidth="1.6" opacity={sg.keep ? 1 : 1 - close} />;
      })}
      {RAW.map((sg, i) => (sg.keep ? null : <Cloud key={i} x={RAW_X[i] - 4} y={trackY(2) - 8} w={SEG_W[i] + 8} h={ROW * 2 + 6} t={mark} fade={1 - close} />))}

      {/* A2 music bed */}
      <path
        d={MUSIC.map((a, k) => {
          const x = TRACK_X + (k / MUSIC.length) * (cutEnd - TRACK_X);
          const y = trackY(4) + 18;
          return `M ${x.toFixed(1)} ${(y - a * 12).toFixed(1)} V ${(y + a * 12).toFixed(1)}`;
        }).join(" ")}
        stroke={VIOLET}
        strokeOpacity="0.6"
        strokeWidth="1.4"
        opacity={seg(s1, 0.6, 1)}
      />
      <path d={`M ${TRACK_X} ${trackY(4) + 4} H ${cutEnd}`} stroke={RED} strokeWidth="1" strokeDasharray="3 3" opacity={seg(s2, 0.6, 1) * (1 - render)} />
      <text x={cutEnd - 4} y={trackY(4) + 2} textAnchor="end" fontSize="7.5" fill={RED} fontFamily={MONO} opacity={seg(s2, 0.6, 1) * (1 - render)}>DUCK −12 dB UNDER DIALOGUE</text>

      {/* V2 captions */}
      {words.map((word, k) => {
        const w = (cutEnd - TRACK_X) / words.length;
        const t = seg(s3, k * 0.055, k * 0.055 + 0.25);
        return (
          <g key={k} opacity={t}>
            <rect x={TRACK_X + k * w + 2} y={trackY(1)} width={Math.max(0, (w - 4) * t)} height="30" fill="rgba(255,90,31,0.25)" stroke={RED} strokeWidth="1" />
            <text x={TRACK_X + k * w + 7} y={trackY(1) + 19} fontSize="8" fill="#FFD9BF" fontFamily={MONO}>{word}</text>
          </g>
        );
      })}

      {/* V3 graphics + keyframes */}
      {[
        { at: 0.06, w: 0.17, name: "LOWER THIRD" },
        { at: 0.36, w: 0.14, name: "CALLOUT · TIP #1" },
        { at: 0.64, w: 0.2, name: "PUNCH-IN 118%" },
      ].map((g, k) => {
        const span = cutEnd - TRACK_X;
        const t = seg(s4, k * 0.18, k * 0.18 + 0.35);
        return (
          <g key={k} opacity={t}>
            <rect x={TRACK_X + g.at * span} y={trackY(0)} width={g.w * span * t} height="30" fill="rgba(165,180,252,0.2)" stroke={VIOLET} strokeWidth="1" />
            <text x={TRACK_X + g.at * span + 6} y={trackY(0) + 19} fontSize="8" fill={VIOLET} fontFamily={MONO}>{g.name}</text>
            {[0, 1].map((e) => (
              <path key={e} d={`M ${TRACK_X + (g.at + e * g.w) * span} ${trackY(0) + 34} l 4 4 l -4 4 l -4 -4 z`} fill={RED} />
            ))}
          </g>
        );
      })}

      {/* Playhead */}
      <g opacity={seg(p, 0.04, 0.12)} style={{ transform: `translateX(${playX - TRACK_X}px)` }}>
        <path d={`M ${TRACK_X - 6} ${RULER_Y - 6} h 12 v 8 l -6 6 l -6 -6 z`} fill={RED} />
        <line x1={TRACK_X} y1={RULER_Y + 8} x2={TRACK_X} y2={trackY(4) + 40} stroke={RED} strokeWidth="1.6" filter="url(#bp-glow)" />
      </g>

      <g fontFamily={MONO} opacity={seg(s2, 0.5, 1)}>
        <text x={TL.x + TL.w - 10} y={TL.y + 11} textAnchor="end" fontSize="9" fill={RED}>{`${RAW_SECONDS}s → ${CUT_SECONDS}s · ${RAW_SECONDS - CUT_SECONDS}s OF DEAD AIR REMOVED`}</text>
      </g>
    </g>
  );
}

/** Architect's revision cloud: a chain of arcs around a changed area, drawn on. */
function Cloud({ x, y, w, h, t, fade }: { x: number; y: number; w: number; h: number; t: number; fade: number }) {
  const r = 9;
  const pts: string[] = [`M ${x} ${y}`];
  const nx = Math.max(2, Math.round(w / (r * 1.8)));
  const ny = Math.max(2, Math.round(h / (r * 1.8)));
  for (let i = 1; i <= nx; i++) pts.push(`A ${r} ${r} 0 0 1 ${x + (w * i) / nx} ${y}`);
  for (let i = 1; i <= ny; i++) pts.push(`A ${r} ${r} 0 0 1 ${x + w} ${y + (h * i) / ny}`);
  for (let i = 1; i <= nx; i++) pts.push(`A ${r} ${r} 0 0 1 ${x + w - (w * i) / nx} ${y + h}`);
  for (let i = 1; i <= ny; i++) pts.push(`A ${r} ${r} 0 0 1 ${x} ${y + h - (h * i) / ny}`);
  return <path d={pts.join(" ")} fill="none" stroke={RED} strokeWidth="1.6" opacity={fade} {...draw(t)} />;
}

/** Numbered balloon with a leader line. */
function Balloon({ n, x, y, toX, toY, t, fade, red }: { n: number; x: number; y: number; toX: number; toY: number; t: number; fade: number; red?: boolean }) {
  const c = red ? RED : LINE;
  return (
    <g opacity={Math.min(1, t * 1.8) * fade}>
      <path d={`M ${x} ${y} L ${toX} ${toY}`} stroke={c} strokeWidth="1" fill="none" {...draw(t)} />
      <circle cx={toX} cy={toY} r={2.6} fill={c} />
      <circle cx={x} cy={y} r="11" fill="#0B2A4D" stroke={c} strokeWidth="1.4" />
      <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill={c} fontFamily={MONO}>{n}</text>
    </g>
  );
}

function TitleBlock({ p, s5, t }: { p: number; s5: number; t: number }) {
  const x = TL.x;
  const y = 830;
  const w = TL.w;
  const h = 46;
  const approved = seg(s5, 0.6, 0.9);
  const rev = "ABCDE"[Math.max(0, SPANS.findLastIndex(([a]) => p >= a - 0.001))];
  const cells: [string, string][] = [
    ["PROJECT", "CREATOR SHORT — “SMALL CHANGES”"],
    ["DRAWN", "ERA AI · VIVI"],
    ["CHECKED", "ERA EDITOR"],
    ["DWG NO.", "ERA-ED-0001"],
    ["SCALE", "1 : 1"],
    ["REV", rev],
    ["STATUS", p > 0.9 ? "APPROVED" : "IN PROGRESS"],
  ];
  const widths = [0.3, 0.13, 0.13, 0.12, 0.08, 0.06, 0.18];
  const starts = widths.map((_, i) => x + widths.slice(0, i).reduce((n, v) => n + v, 0) * w);
  return (
    <g opacity={t} fontFamily={MONO}>
      <rect x={x} y={y} width={w} height={h} fill="rgba(6,26,48,0.6)" stroke={SOFT} strokeWidth="1.2" />
      {cells.map(([k, v], i) => (
        <g key={k}>
          {i > 0 && <line x1={starts[i]} y1={y} x2={starts[i]} y2={y + h} stroke={SOFT} strokeWidth="0.8" />}
          <text x={starts[i] + 10} y={y + 15} fontSize="7.5" fill={SOFT} letterSpacing="1">{k}</text>
          <text x={starts[i] + 10} y={y + 34} fontSize="11.5" fontWeight="700" fill={k === "STATUS" && p > 0.9 ? RED : LINE}>{v}</text>
        </g>
      ))}
      <g opacity={approved} style={{ transform: `rotate(-8deg) scale(${1.4 - approved * 0.4})`, transformOrigin: `${x + w - 130}px ${y - 30}px` }}>
        <rect x={x + w - 230} y={y - 58} width="200" height="52" rx="6" fill="none" stroke={RED} strokeWidth="3" />
        <text x={x + w - 130} y={y - 26} textAnchor="middle" fontSize="22" fontWeight="800" fill={RED} letterSpacing="4">APPROVED</text>
        <text x={x + w - 130} y={y - 12} textAnchor="middle" fontSize="8" fill={RED} letterSpacing="2">{`READY TO POST · ${CUT_SECONDS}s`}</text>
      </g>
    </g>
  );
}
