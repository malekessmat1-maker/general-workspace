"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, MoveHorizontal } from "lucide-react";
import { useInView, useReducedMotion } from "./hooks";
import { timecode, VideoSources } from "./media/LoopVideo";
import { afterIntro } from "@/lib/introGate";

// Raw: the interview exactly as recorded. Edited: the same seconds from our finished edit
// (glitch-in open, grade, captions, overlay graphics), frame-locked, real footage on both sides.
const RAW_SRC = "/media/real/iman-raw.mp4";
const RAW_POSTER = "/media/real/iman-raw.jpg";
const EDIT_SRC = "/media/real/iman-edit.mp4";
const EDIT_POSTER = "/media/real/iman-edit.jpg";

// captions are burned into the real edit, so no simulated caption overlay
const CAPTIONS: { at: number; words: string[] }[] = [];
const WORD_GAP = 0.2;

export function BeforeAfter() {
  const wrap = useRef<HTMLDivElement>(null);
  const beforeV = useRef<HTMLVideoElement>(null);
  const afterV = useRef<HTMLVideoElement>(null);
  const rawTc = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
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
      const d = m.duration || 8.74;
      if (Math.abs(s.currentTime - t) > 0.12 && !s.seeking) s.currentTime = t;
      if (rawTc.current) rawTc.current.textContent = timecode(t);
      if (progress.current) progress.current.style.transform = `scaleX(${Math.min(1, t / d)})`;
      if (lower.current) {
        const on = t > 0.5 && t < 2.3;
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
          Drag the divider. Left: the interview exactly as it was recorded. Right: the same seconds from our finished edit — opening, grade, captions and graphics.</p>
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
        <div className="absolute inset-0 overflow-hidden" role="img" aria-label="Raw interview footage as recorded">
          <video
            ref={beforeV}
            poster={RAW_POSTER}
            muted
            playsInline
            loop
            preload={near ? "auto" : "none"}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
          >
            {near && <VideoSources src={RAW_SRC} />}
          </video>
          {/* viewfinder corners */}
          {["left-[4%] top-[7%] border-l border-t", "right-[4%] top-[7%] border-r border-t", "left-[4%] bottom-[7%] border-l border-b", "right-[4%] bottom-[7%] border-r border-b"].map((c) => (
            <span key={c} className={`pointer-events-none absolute h-6 w-6 border-white/70 ${c}`} />
          ))}
          <div className="pointer-events-none absolute left-[6%] top-[calc(7%+44px)] flex items-center gap-2 font-mono text-[11px] tracking-wider text-white/90 sm:text-[13px]">
            <span className="h-2 w-2 animate-[pulse-dot_1.2s_ease-in-out_infinite] rounded-full bg-[#ff3b30]" />
            REC <span ref={rawTc} className="tabular-nums">00:00:00:00</span>
          </div>
        </div>

        {/* EDITED — graded, punched-in on the beat, captioned, with a lower third */}
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} role="img" aria-label="The same seconds from the finished POWER edit: grade, captions and overlay graphics">
          <video
            ref={afterV}
            poster={EDIT_POSTER}
            muted
            playsInline
            loop
            preload={near ? "auto" : "none"}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
          >
            {near && <VideoSources src={EDIT_SRC} />}
          </video>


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
          Real footage · spec edit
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
      <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-stone sm:hidden">Real footage · spec edit</p>
    </div>
  );
}
