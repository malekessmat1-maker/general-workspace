"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, MoveHorizontal, Volume2 } from "lucide-react";
import { useInView, useReducedMotion } from "./hooks";
import { timecode, VideoSources } from "./media/LoopVideo";
import { Dialog } from "./Dialog";
import { afterIntro } from "@/lib/introGate";
import { EDIT_LEVELS } from "@/lib/styleOptions";
import { mediaUrl } from "@/lib/media";

// Raw: the interview exactly as recorded. Right side: the same seconds cut at three editing
// levels (light, medium, complex). All four clips start on the same frame, so the raw video is the
// master clock and the visible edit follows it; switching level fades in an edit already seeked to now.
const RAW_SRC = "/media/real/iman-raw.mp4";
const RAW_POSTER = "/media/real/iman-raw.jpg";
const FADE_MS = 450;

export function BeforeAfter() {
  const wrap = useRef<HTMLDivElement>(null);
  const rawV = useRef<HTMLVideoElement>(null);
  const editV = useRef<(HTMLVideoElement | null)[]>([]);
  const rawTc = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState(50);
  const [playing, setPlaying] = useState(true);
  const [near, setNear] = useState(false);
  const [level, setLevel] = useState(0); // the level the user picked
  const [shown, setShown] = useState(0); // the edit currently visible (switches once it's in sync)
  const [watch, setWatch] = useState(false);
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
    rawV.current?.load();
    editV.current.forEach((v) => v?.load());
  }, [near]);

  // Raw is the master clock; the visible edit follows it, and the HUD reads from it.
  useEffect(() => {
    const m = rawV.current;
    const s = editV.current[shown];
    if (!m || !s || !near) return;
    let raf = 0;
    const paint = () => {
      const t = m.currentTime || 0;
      const d = m.duration || 12;
      if (Math.abs(s.currentTime - t) > 0.12 && !s.seeking) s.currentTime = t;
      if (rawTc.current) rawTc.current.textContent = timecode(t);
      if (progress.current) progress.current.style.transform = `scaleX(${Math.min(1, t / d)})`;
    };
    const loop = () => {
      paint();
      raf = requestAnimationFrame(loop);
    };
    if (playing && inView) {
      void m.play().then(
        () => void s.play().catch(() => {}),
        // Only a real autoplay block switches playback off; an interrupted play() (AbortError) is retried by the next run.
        (e: DOMException) => e?.name === "NotAllowedError" && setPlaying(false),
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
  }, [playing, inView, near, shown]);

  // Once the new edit has faded in, the others stop decoding.
  useEffect(() => {
    const t = window.setTimeout(() => editV.current.forEach((v, i) => i !== shown && v?.pause()), FADE_MS + 50);
    return () => window.clearTimeout(t);
  }, [shown]);

  const choose = (i: number) => {
    if (i === level) return;
    setLevel(i);
    const v = editV.current[i];
    const m = rawV.current;
    if (!v || !m || !near) return setShown(i);
    let done = false;
    const reveal = () => {
      if (done) return;
      done = true;
      if (playing && inView) void v.play().catch(() => {});
      setShown(i);
    };
    v.addEventListener("seeked", reveal, { once: true });
    window.setTimeout(reveal, 400); // never leave the switch hanging on a slow network
    v.currentTime = m.currentTime || 0;
  };

  const setFromX = useCallback((clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(2, Math.min(98, ((clientX - r.left) / r.width) * 100)));
  }, []);

  const replay = () => {
    if (rawV.current) rawV.current.currentTime = 0;
    editV.current.forEach((v) => v && (v.currentTime = 0));
    setPlaying(true);
  };

  const active = EDIT_LEVELS[level];

  return (
    <div className="mt-24 md:mt-32">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-4">Before / After</p>
          <h3 className="display max-w-2xl text-[clamp(2rem,4.4vw,3.6rem)]">
            Same moment. <span className="text-stone">Three levels.</span>
          </h3>
        </div>
        <p className="max-w-sm text-[14px] leading-relaxed text-stone">
          Pick an editing level, then drag the divider. Left: the interview exactly as it was recorded. Right: the same seconds, edited Light, Medium or Complex.
        </p>
      </div>

      {/* level picker */}
      <div role="radiogroup" aria-label="Editing level" className="relative mb-4 grid grid-cols-3 rounded-full bg-white p-1.5 hairline">
        <span
          aria-hidden="true"
          className="absolute bottom-1.5 top-1.5 rounded-full bg-ink shadow-[0_10px_24px_-12px_rgba(0,0,0,0.6)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ left: "6px", width: "calc((100% - 12px) / 3)", transform: `translateX(${level * 100}%)` }}
        />
        {EDIT_LEVELS.map((l, i) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={level === i}
            onClick={() => choose(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const n = (i + (e.key === "ArrowRight" ? 1 : 2)) % 3;
                choose(n);
                (e.currentTarget.parentElement?.children[n + 1] as HTMLElement | undefined)?.focus();
              }
            }}
            className={`relative z-10 flex flex-col items-center justify-center rounded-full px-2 py-2.5 text-center transition-colors duration-300 sm:py-3 ${level === i ? "text-white" : "text-ink hover:text-ink/70"}`}
          >
            <span className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em] sm:text-[15px]">
              <span className={`font-mono text-[10px] ${level === i ? "text-crimson-soft" : "text-stone"}`}>0{i + 1}</span>
              {l.name}
            </span>
            <span className={`hidden text-[11.5px] sm:block ${level === i ? "text-white/60" : "text-stone"}`}>{l.tagline}</span>
          </button>
        ))}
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
        {/* RAW — camera original with a camera HUD */}
        <div className="absolute inset-0 overflow-hidden" role="img" aria-label="Raw interview footage as recorded">
          <video ref={rawV} poster={RAW_POSTER} muted playsInline loop preload={near ? "auto" : "none"} aria-hidden="true" className="absolute inset-0 h-full w-full object-cover">
            {near && <VideoSources src={RAW_SRC} />}
          </video>
          {["left-[4%] top-[7%] border-l border-t", "right-[4%] top-[7%] border-r border-t", "left-[4%] bottom-[7%] border-l border-b", "right-[4%] bottom-[7%] border-r border-b"].map((c) => (
            <span key={c} className={`pointer-events-none absolute h-6 w-6 border-white/70 ${c}`} />
          ))}
          <div className="pointer-events-none absolute left-[6%] top-[calc(7%+44px)] flex items-center gap-2 font-mono text-[11px] tracking-wider text-white/90 sm:text-[13px]">
            <span className="h-2 w-2 animate-[pulse-dot_1.2s_ease-in-out_infinite] rounded-full bg-[#ff3b30]" />
            REC <span ref={rawTc} className="tabular-nums">00:00:00:00</span>
          </div>
        </div>

        {/* EDITED — three levels stacked; the visible one cross-fades in already in sync */}
        <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} role="img" aria-label={`The same seconds from the finished POWER edit, ${active.name} level`}>
          {EDIT_LEVELS.map((l, i) => (
            <video
              key={l.id}
              ref={(el) => {
                editV.current[i] = el;
              }}
              poster={l.poster}
              muted
              playsInline
              loop
              preload={near ? "auto" : "none"}
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover transition-opacity ease-out"
              style={{ opacity: shown === i ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
            >
              {near && <VideoSources src={l.loop} />}
            </video>
          ))}
          <span className="absolute inset-x-0 bottom-0 h-[3px] bg-white/15">
            <span ref={progress} className="absolute inset-0 origin-left bg-crimson" style={{ transform: "scaleX(0)" }} />
          </span>
        </div>

        <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-white/85 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-ink backdrop-blur">Raw</span>
        <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-crimson px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-white">
          {active.name} · Edited by POWER
        </span>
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

      {/* level description + full edit */}
      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div key={active.id} className="max-w-2xl animate-[levelIn_0.5s_cubic-bezier(0.16,1,0.3,1)]">
          <p className="text-[15px] font-semibold tracking-[-0.01em]">
            {active.name} <span className="font-normal text-stone">· {active.tagline}</span>
          </p>
          <p className="mt-1 text-[14px] leading-relaxed text-stone">{active.note}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setWatch(true);
          }}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[14px] font-medium text-white transition hover:bg-char"
        >
          <Volume2 size={16} /> Watch the full {active.name.toLowerCase()} edit
        </button>
      </div>
      <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.16em] text-stone sm:hidden">Real footage · spec edit</p>

      <Dialog open={watch} onClose={() => setWatch(false)} labelledBy="level-watch-title" className="max-w-5xl">
        <div className="p-4 pt-16 sm:p-6 sm:pt-6">
          <p className="eyebrow">Spec edit · {active.tagline}</p>
          <h4 id="level-watch-title" className="mb-4 mt-1 pr-14 text-[22px] font-semibold tracking-[-0.03em]">
            {active.name} edit
          </h4>
          {watch && <video key={active.full} src={mediaUrl(active.full)} poster={active.poster} controls autoPlay playsInline className="aspect-video w-full rounded-2xl bg-black" />}
        </div>
      </Dialog>
      <style>{`@keyframes levelIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }`}</style>
    </div>
  );
}
