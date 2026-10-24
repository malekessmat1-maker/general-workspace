"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX, MoveHorizontal } from "lucide-react";
import { useInView, useReducedMotion } from "./hooks";

const DURATION = 12; // seconds, demo loop

interface Props {
  /** Optional real footage. When both are given the canvases are replaced by synchronized videos. */
  beforeSrc?: string;
  afterSrc?: string;
}

const FONT = () => getComputedStyle(document.documentElement).getPropertyValue("--font-geist-sans").trim() || "ui-sans-serif, system-ui";
const MONO = () => getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "ui-monospace, monospace";

function subject(ctx: CanvasRenderingContext2D, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.42, h * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 1.02, h * 0.42, h * 0.42, 0, Math.PI, 0);
  ctx.fill();
}

function drawRaw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  // shaky handheld, flat log-like color, slack pacing, no graphics
  const sx = Math.sin(t * 7.3) * 3 + Math.sin(t * 13.1) * 2;
  const sy = Math.cos(t * 6.1) * 2.5 + Math.sin(t * 11.7) * 1.5;
  ctx.fillStyle = "#9b9a96";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = "#a9a8a4";
  ctx.fillRect(w * 0.08, h * 0.12, w * 0.2, h * 0.5); // window
  ctx.fillStyle = "#8a8985";
  ctx.fillRect(0, h * 0.78, w, h * 0.22); // desk
  subject(ctx, w, h, "#6d6c69");
  ctx.restore();
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.font = `500 ${Math.max(10, w * 0.016)}px ${MONO()}`;
  const tc = `00:00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.floor((t % 1) * 24)).padStart(2, "0")}`;
  ctx.fillText(`RAW · ${tc}`, w * 0.04, h * 0.08);
  const dead = (t > 2.2 && t < 4.6) || (t > 7.4 && t < 9.4);
  if (dead) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillText("· · · dead air · · ·", w * 0.04, h * 0.94);
  }
}

const CAPTIONS = [
  { at: 0, words: ["Most", "videos", "lose", "people"] },
  { at: 2.4, words: ["in", "the", "first", "seconds."] },
  { at: 4.8, words: ["So", "we", "cut", "to", "the"] },
  { at: 7, words: ["moment", "that", "matters."] },
  { at: 9.4, words: ["Every", "frame,", "on", "purpose."] },
];

function drawEdited(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  // graded, punch-ins on beats, kinetic captions, lower third
  const shot = t < 3 ? 0 : t < 5.5 ? 1 : t < 8.5 ? 2 : 3;
  const local = t - [0, 3, 5.5, 8.5][shot];
  const zoom = [1.0, 1.28, 1.08, 1.4][shot] + local * 0.012;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#19060b");
  g.addColorStop(0.55, "#7d1326");
  g.addColorStop(1, "#08090c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-w / 2, -h * 0.5);
  const win = ctx.createLinearGradient(w * 0.08, 0, w * 0.28, 0);
  win.addColorStop(0, "rgba(255,170,150,0.35)");
  win.addColorStop(1, "rgba(255,170,150,0.05)");
  ctx.fillStyle = win;
  ctx.fillRect(w * 0.08, h * 0.12, w * 0.2, h * 0.5);
  ctx.fillStyle = "#0a0405";
  ctx.fillRect(0, h * 0.78, w, h * 0.22);
  subject(ctx, w, h, "#040203");
  ctx.strokeStyle = "rgba(255,120,140,0.85)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.42, h * 0.15, -2.9, -1.3);
  ctx.stroke();
  ctx.restore();
  // vignette
  const v = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
  // cut flash
  if (local < 0.08 && shot > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.25 * (1 - local / 0.08)})`;
    ctx.fillRect(0, 0, w, h);
  }
  // kinetic captions
  let cap = CAPTIONS[0];
  for (const c of CAPTIONS) if (t >= c.at) cap = c;
  const ct = t - cap.at;
  const size = Math.max(18, w * 0.052);
  ctx.font = `800 ${size}px ${FONT()}`;
  ctx.textBaseline = "alphabetic";
  const shown = cap.words.filter((_, i) => ct > i * 0.22);
  const total = shown.reduce((s, wd) => s + ctx.measureText(wd + " ").width, 0);
  let x = w / 2 - total / 2;
  shown.forEach((wd, i) => {
    const k = Math.min(1, (ct - i * 0.22) / 0.18);
    const y = h * 0.76 + (1 - k) * size * 0.4;
    ctx.globalAlpha = k;
    ctx.fillStyle = i === shown.length - 1 && cap.words.length === shown.length ? "#ff2d4b" : "#ffffff";
    ctx.fillText(wd, x, y);
    x += ctx.measureText(wd + " ").width;
  });
  ctx.globalAlpha = 1;
  // lower third
  const lt = Math.min(1, Math.max(0, (t - 0.6) / 0.5)) * (t < 5 ? 1 : Math.max(0, 1 - (t - 5) / 0.4));
  if (lt > 0) {
    const lw = w * 0.3 * lt;
    ctx.fillStyle = "#e31737";
    ctx.fillRect(w * 0.05, h * 0.1, 4, h * 0.09);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.save();
    ctx.beginPath();
    ctx.rect(w * 0.05 + 8, h * 0.1, lw, h * 0.09);
    ctx.clip();
    ctx.font = `700 ${Math.max(12, w * 0.022)}px ${FONT()}`;
    ctx.fillText("Speaker name", w * 0.05 + 14, h * 0.1 + h * 0.04);
    ctx.font = `500 ${Math.max(9, w * 0.014)}px ${MONO()}`;
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillText("LOWER THIRD · MOTION GRAPHIC", w * 0.05 + 14, h * 0.1 + h * 0.078);
    ctx.restore();
  }
  // progress
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(0, h - 3, w, 3);
  ctx.fillStyle = "#e31737";
  ctx.fillRect(0, h - 3, (w * t) / DURATION, 3);
}

export function BeforeAfter({ beforeSrc, afterSrc }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const rawC = useRef<HTMLCanvasElement>(null);
  const editC = useRef<HTMLCanvasElement>(null);
  const beforeV = useRef<HTMLVideoElement>(null);
  const afterV = useRef<HTMLVideoElement>(null);
  const [pos, setPos] = useState(50);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  const [hint, setHint] = useState(false);
  const clock = useRef(0);
  const dragging = useRef(false);
  const inView = useInView(wrap);
  const reduced = useReducedMotion();
  const hasVideo = !!(beforeSrc && afterSrc);

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  // one shared clock drives both sides
  useEffect(() => {
    if (hasVideo) return;
    const a = rawC.current;
    const b = editC.current;
    if (!a || !b) return;
    const ca = a.getContext("2d");
    const cb = b.getContext("2d");
    if (!ca || !cb) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (playing && inView) clock.current = (clock.current + dt) % DURATION;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      for (const [c, ctx] of [
        [a, ca],
        [b, cb],
      ] as const) {
        const w = c.clientWidth;
        const h = c.clientHeight;
        if (w < 4 || h < 4) continue;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
          c.width = Math.round(w * dpr);
          c.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        try {
          if (c === a) drawRaw(ctx, w, h, clock.current);
          else drawEdited(ctx, w, h, clock.current);
        } catch {
          /* decorative demo — never break the page */
        }
      }
      if (playing && inView) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, inView, hasVideo]);

  // real-video sync: "after" is master, "before" follows
  useEffect(() => {
    if (!hasVideo) return;
    const m = afterV.current;
    const s = beforeV.current;
    if (!m || !s) return;
    if (playing && inView) {
      void m.play().catch(() => setPlaying(false));
      void s.play().catch(() => {});
    } else {
      m.pause();
      s.pause();
    }
    const sync = () => {
      if (Math.abs(s.currentTime - m.currentTime) > 0.08) s.currentTime = m.currentTime;
    };
    m.addEventListener("timeupdate", sync);
    return () => m.removeEventListener("timeupdate", sync);
  }, [playing, inView, hasVideo]);

  const setFromX = useCallback((clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(2, Math.min(98, ((clientX - r.left) / r.width) * 100)));
  }, []);

  const replay = () => {
    clock.current = 0;
    if (afterV.current && beforeV.current) {
      afterV.current.currentTime = 0;
      beforeV.current.currentTime = 0;
    }
    setPlaying(true);
  };

  return (
    <div className="mt-24 md:mt-32">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-4">Before / After</p>
          <h3 className="display max-w-2xl text-[clamp(2rem,4.4vw,3.6rem)]">
            Same moment. <span className="text-stone">Different</span> result.
          </h3>
        </div>
        <p className="max-w-sm text-[14px] leading-relaxed text-stone">
          Drag the divider. Left: raw footage — flat, shaky, slow. Right: the edit — graded, punched-in, captioned, paced.
        </p>
      </div>

      <div
        ref={wrap}
        className="relative aspect-[4/3] w-full touch-pan-y select-none overflow-hidden rounded-[28px] bg-char card-shadow sm:aspect-[16/9]"
        onPointerDown={(e) => {
          dragging.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setFromX(e.clientX);
        }}
        onPointerMove={(e) => dragging.current && setFromX(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {hasVideo ? (
          <>
            <video ref={beforeV} src={beforeSrc} muted playsInline loop preload="metadata" className="absolute inset-0 h-full w-full object-cover" />
            <video ref={afterV} src={afterSrc} muted={muted} playsInline loop preload="metadata" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} />
          </>
        ) : (
          <>
            <canvas ref={rawC} className="absolute inset-0 h-full w-full" role="img" aria-label="Raw footage demo: flat colour, camera shake, no captions" />
            <canvas ref={editC} className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} role="img" aria-label="Edited demo: graded, punch-in zooms, kinetic captions and lower third" />
          </>
        )}

        <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink backdrop-blur">Raw</span>
        <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-crimson px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white">Edited by POWER</span>
        {!hasVideo && (
          <span className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/45 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/85 backdrop-blur sm:bottom-4">
            Visual demo — not client footage
          </span>
        )}

        {/* divider */}
        <div className="pointer-events-none absolute inset-y-0 w-[2px] bg-white" style={{ left: `${pos}%`, transform: "translateX(-1px)" }} />
        <div
          role="slider"
          tabIndex={0}
          aria-label="Comparison divider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(pos)}% raw, ${100 - Math.round(pos)}% edited`}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 10 : 3;
            if (e.key === "ArrowLeft") setPos((p) => Math.max(2, p - step));
            else if (e.key === "ArrowRight") setPos((p) => Math.min(98, p + step));
            else if (e.key === "Home") setPos(2);
            else if (e.key === "End") setPos(98);
            else return;
            e.preventDefault();
          }}
          className="absolute top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize place-items-center rounded-full bg-white text-ink shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)] transition-transform hover:scale-105 active:scale-95"
          style={{ left: `${pos}%` }}
        >
          <MoveHorizontal size={20} />
        </div>

        {/* controls */}
        <div className="absolute bottom-4 left-4 flex items-center gap-2" onPointerDown={(e) => e.stopPropagation()}>
          <button onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause demo" : "Play demo"} className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink backdrop-blur transition hover:bg-white">
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button onClick={replay} aria-label="Replay demo from start" className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink backdrop-blur transition hover:bg-white">
            <RotateCcw size={16} />
          </button>
          <div className="relative">
            <button
              onClick={() => {
                setMuted((m) => !m);
                if (!hasVideo) {
                  setHint(true);
                  setTimeout(() => setHint(false), 2200);
                }
              }}
              aria-label={muted ? "Unmute" : "Mute"}
              aria-describedby={!hasVideo ? "ba-audio-note" : undefined}
              className="grid h-10 w-10 place-items-center rounded-full bg-white/90 text-ink backdrop-blur transition hover:bg-white"
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            {!hasVideo && (
              <span id="ba-audio-note" role="status" className={`absolute bottom-12 left-0 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-[12px] text-white transition-opacity ${hint ? "opacity-100" : "opacity-0"}`}>
                Demo has no audio
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
