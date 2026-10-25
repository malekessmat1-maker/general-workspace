"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, MoveHorizontal } from "lucide-react";
import { useInView, useReducedMotion } from "./hooks";
import { timecode, VideoSources } from "./media/LoopVideo";
import { afterIntro } from "@/lib/introGate";

const SRC = "/media/ba-host.mp4";
const POSTER = "/media/ba-host.jpg";

/** Punch-ins on the beat: [start, scale]. */
const SHOTS: [number, number][] = [
  [0, 1],
  [2.6, 1.16],
  [5.4, 1.06],
];

const CAPTIONS = [
  { at: 0.2, words: ["Most", "videos", "lose", "people"] },
  { at: 1.8, words: ["in", "the", "first", "three", "seconds."] },
  { at: 3.5, words: ["So", "we", "cut", "straight"] },
  { at: 4.9, words: ["to", "the", "moment", "that", "matters."] },
  { at: 6.5, words: ["Every", "frame,", "on", "purpose."] },
];
const WORD_GAP = 0.2;

export function BeforeAfter() {
  const wrap = useRef<HTMLDivElement>(null);
  const beforeV = useRef<HTMLVideoElement>(null);
  const afterV = useRef<HTMLVideoElement>(null);
  const rawTc = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const lower = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);
  const [playing, setPlaying] = useState(true);
  const [near, setNear] = useState(false);
  const [cap, setCap] = useState<{ line: number; shown: number }>({ line: -1, shown: 0 });
  const capKey = useRef("");
  const dragging = useRef(false);
  const inView = useInView(wrap, "0px");
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "800px 0px" });
    const stop = afterIntro(() => io.observe(el));
    return () => {
      stop();
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!near) return;
    beforeV.current?.load();
    afterV.current?.load();
  }, [near]);

  // "after" is the master clock; "before" follows it; overlays are driven from the same clock.
  useEffect(() => {
    const m = afterV.current;
    const s = beforeV.current;
    if (!m || !s || !near) return;
    let raf = 0;
    const paint = () => {
      const t = m.currentTime || 0;
      const d = m.duration || 8.33;
      if (Math.abs(s.currentTime - t) > 0.12 && !s.seeking) s.currentTime = t;
      if (rawTc.current) rawTc.current.textContent = timecode(t);
      if (progress.current) progress.current.style.transform = `scaleX(${Math.min(1, t / d)})`;
      let shot = 0;
      SHOTS.forEach(([at], i) => t >= at && (shot = i));
      m.style.transform = `scale(${SHOTS[shot][1] + (t - SHOTS[shot][0]) * 0.006})`;
      if (flash.current) {
        const since = t - SHOTS[shot][0];
        flash.current.style.opacity = shot > 0 && since < 0.12 ? String(0.22 * (1 - since / 0.12)) : "0";
      }
      if (lower.current) {
        const on = t > 0.6 && t < 4.8;
        lower.current.style.opacity = on ? "1" : "0";
        lower.current.style.transform = on ? "none" : "translateX(10px)";
      }
      let line = -1;
      CAPTIONS.forEach((c, i) => t >= c.at && (line = i));
      const shown = line < 0 ? 0 : Math.min(CAPTIONS[line].words.length, Math.floor((t - CAPTIONS[line].at) / WORD_GAP) + 1);
      const key = `${line}:${shown}`;
      if (key !== capKey.current) {
        capKey.current = key;
        setCap({ line, shown });
      }
    };
    const loop = () => {
      paint();
      raf = requestAnimationFrame(loop);
    };
    if (playing && inView) {
      void m.play().then(
        () => void s.play().catch(() => {}),
        () => setPlaying(false),
      );
      raf = requestAnimationFrame(loop);
    } else {
      m.pause();
      s.pause();
      paint();
    }
    m.addEventListener("seeked", paint);
    return () => {
      cancelAnimationFrame(raf);
      m.removeEventListener("seeked", paint);
    };
  }, [playing, inView, near]);

  const setFromX = useCallback((clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(2, Math.min(98, ((clientX - r.left) / r.width) * 100)));
  }, []);

  const replay = () => {
    if (afterV.current && beforeV.current) {
      afterV.current.currentTime = 0;
      beforeV.current.currentTime = 0;
    }
    setPlaying(true);
  };

  const line = cap.line >= 0 ? CAPTIONS[cap.line] : null;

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
        className="relative aspect-[4/5] w-full touch-pan-y select-none overflow-hidden rounded-[28px] bg-char card-shadow sm:aspect-[16/9]"
        style={{ containerType: "size" }}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setFromX(e.clientX);
        }}
        onPointerMove={(e) => dragging.current && setFromX(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        {/* RAW — camera original: flat log colour, handheld wobble, camera HUD */}
        <div className="absolute inset-0 overflow-hidden" role="img" aria-label="Raw camera footage: flat colour, handheld shake, no captions">
          <video
            ref={beforeV}
            poster={POSTER}
            muted
            playsInline
            loop
            preload={near ? "auto" : "none"}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ filter: "saturate(0.32) contrast(0.7) brightness(1.12)", animation: "handheld 2.8s ease-in-out infinite", animationPlayState: playing ? "running" : "paused" }}
          >
            {near && <VideoSources src={SRC} />}
          </video>
          <div className="absolute inset-0 bg-[rgba(140,140,134,0.12)]" />
          {/* viewfinder corners */}
          {["left-[4%] top-[7%] border-l border-t", "right-[4%] top-[7%] border-r border-t", "left-[4%] bottom-[7%] border-l border-b", "right-[4%] bottom-[7%] border-r border-b"].map((c) => (
            <span key={c} className={`pointer-events-none absolute h-6 w-6 border-white/70 ${c}`} />
          ))}
          <div className="pointer-events-none absolute left-[6%] top-[calc(7%+44px)] flex items-center gap-2 font-mono text-[11px] tracking-wider text-white/90 sm:text-[13px]">
            <span className="h-2 w-2 animate-[pulse-dot_1.2s_ease-in-out_infinite] rounded-full bg-[#ff3b30]" />
            REC <span ref={rawTc} className="tabular-nums">00:00:00:00</span>
          </div>
          <div className="pointer-events-none absolute bottom-[calc(7%+10px)] left-[6%] hidden font-mono text-[11px] uppercase tracking-[0.14em] text-white/75 sm:block">
            S-Log3 · ISO 800 · 1/50 · 23.976
          </div>
        </div>

        {/* EDITED — graded, punched-in on the beat, captioned, with a lower third */}
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} role="img" aria-label="Edited: colour graded, punch-in zooms, kinetic captions and a lower third">
          <video
            ref={afterV}
            poster={POSTER}
            muted
            playsInline
            loop
            preload={near ? "auto" : "none"}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full origin-[54%_96%] object-cover"
            style={{ filter: "contrast(1.14) saturate(1.2) brightness(0.97)" }}
          >
            {near && <VideoSources src={SRC} />}
          </video>
          <div className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: "radial-gradient(60% 70% at 58% 32%, rgba(255,165,110,0.6), rgba(255,165,110,0) 70%)" }} />
          <div className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: "linear-gradient(to top, rgba(0,72,92,0.42), rgba(0,72,92,0) 55%)" }} />
          <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(120% 95% at 50% 42%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)" }} />
          <div ref={flash} className="pointer-events-none absolute inset-0 bg-white" style={{ opacity: 0 }} />

          <div ref={lower} className="pointer-events-none absolute right-[5%] top-[13%] flex flex-row-reverse items-stretch gap-3 text-right transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:top-[14%]" style={{ opacity: 0 }}>
            <span className="w-1 rounded-full bg-crimson" />
            <span>
              <span className="block text-[15px] font-semibold tracking-tight text-white sm:text-[20px]">The host</span>
              <span className="block font-mono text-[9px] uppercase tracking-[0.18em] text-white/70 sm:text-[11px]">Episode 24 · Lower third</span>
            </span>
          </div>

          {line && (
            <p className="pointer-events-none absolute right-[4%] top-[80%] text-center font-extrabold leading-none tracking-[-0.02em] text-white [text-shadow:0_3px_0_rgba(0,0,0,0.45),0_0_24px_rgba(0,0,0,0.4)]" style={{ fontSize: "max(18px, 4.6cqw)", left: `calc(${Math.min(pos, 60)}% + 4%)` }}>
              {line.words.slice(0, cap.shown).map((w, i, arr) => (
                <span key={`${cap.line}-${i}`} className={`mx-[0.12em] inline-block animate-[cap-pop_0.2s_cubic-bezier(0.34,1.56,0.64,1)] ${i === arr.length - 1 && arr.length === line.words.length ? "text-crimson-soft" : ""}`}>
                  {w}
                </span>
              ))}
            </p>
          )}

          <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15">
            <span ref={progress} className="absolute inset-0 origin-left bg-crimson" style={{ transform: "scaleX(0)" }} />
          </span>
        </div>

        <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink backdrop-blur">Raw</span>
        <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-crimson px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white">Edited by POWER</span>
        <span className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-black/45 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/85 backdrop-blur sm:block">
          Licensed stock footage · demo edit
        </span>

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
        </div>
      </div>
      <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-stone sm:hidden">Licensed stock footage · demo edit</p>
    </div>
  );
}
