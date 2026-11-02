"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";
import { FILMS, VERTEX } from "./films";

const SECONDS_PER_FILM = 14;

/**
 * A small cinema of AI-made pieces, played in turn on one screen: real AI video clips with a sound
 * toggle, and shaders that render live on the viewer's own GPU. Everything pauses when scrolled away.
 */
export function AiCinema() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sound, setSound] = useState(false);
  const clip = useRef<HTMLVideoElement>(null);
  const running = playing && !reduced;
  const state = useRef({ active: 0, running: true, draw: () => {} });

  useEffect(() => {
    state.current.active = active;
    state.current.running = running;
    state.current.draw();
  }, [active, running]);

  useEffect(() => {
    const el = canvas.current;
    const section = root.current;
    if (!el || !section) return;
    const gl = el.getContext("webgl2", { antialias: false, powerPreference: "high-performance" });
    if (!gl) {
      const t = window.setTimeout(() => setFailed(true), 0);
      return () => window.clearTimeout(t);
    }
    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, VERTEX);
    gl.compileShader(vs);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    // Compiled on first play, so the page never pays for films nobody reaches
    const programs = new Map<number, { p: WebGLProgram; R: WebGLUniformLocation | null; T: WebGLUniformLocation | null } | null>();
    const programFor = (i: number) => {
      if (programs.has(i)) return programs.get(i)!;
      const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
      gl.shaderSource(fs, FILMS[i].source ?? "");
      gl.compileShader(fs);
      const p = gl.createProgram()!;
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.bindAttribLocation(p, 0, "a");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        console.error(FILMS[i].id, gl.getShaderInfoLog(fs));
        programs.set(i, null);
        return null;
      }
      const entry = { p, R: gl.getUniformLocation(p, "R"), T: gl.getUniformLocation(p, "T") };
      programs.set(i, entry);
      return entry;
    };

    // Resolution adapts to the viewer's GPU: slow frames lower it, fast frames raise it again
    let scale = window.innerWidth < 760 ? 0.45 : 0.7;
    const resize = () => {
      const w = Math.max(2, Math.round(el.clientWidth * scale));
      const h = Math.max(2, Math.round(el.clientHeight * scale));
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
    };
    let clock = 3;
    const paint = () => {
      if (!FILMS[state.current.active].source) return;
      const entry = programFor(state.current.active);
      if (!entry) return;
      resize();
      gl.viewport(0, 0, el.width, el.height);
      gl.useProgram(entry.p);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(entry.R, el.width, el.height);
      gl.uniform1f(entry.T, clock);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    state.current.draw = paint;

    let raf = 0;
    let visible = false;
    let last = performance.now();
    let slow = 0;
    let fast = 0;
    let filmTime = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!visible || !state.current.running || document.hidden) return;
      clock += dt;
      filmTime += dt;
      paint();
      if (dt > 0.034) slow++;
      else if (dt < 0.019) fast++;
      if (slow > 20 && scale > 0.3) {
        scale = Math.max(0.3, scale * 0.82);
        slow = 0;
        fast = 0;
      } else if (fast > 240 && scale < 1) {
        scale = Math.min(1, scale * 1.12);
        slow = 0;
        fast = 0;
      }
      setProgress(filmTime / (FILMS[state.current.active].seconds ?? SECONDS_PER_FILM));
      if (filmTime >= (FILMS[state.current.active].seconds ?? SECONDS_PER_FILM)) {
        filmTime = 0;
        setActive((a) => (a + 1) % FILMS.length);
      }
    };
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) paint();
      else clip.current?.pause();
      if (visible && state.current.running) clip.current?.play().catch(() => {});
    }, { threshold: 0.1 });
    io.observe(el);
    const reset = () => {
      filmTime = 0;
      setProgress(0);
    };
    el.addEventListener("era-reset", reset);
    paint();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener("era-reset", reset);
      state.current.draw = () => {};
    };
  }, []);

  useEffect(() => {
    const v = clip.current;
    if (!v) return;
    if (running) v.play().catch(() => {});
    else v.pause();
  }, [active, running]);

  const film = FILMS[active];
  const choose = (i: number) => {
    setActive(i);
    canvas.current?.dispatchEvent(new Event("era-reset"));
  };

  return (
    <section ref={root} id="ai-films" aria-labelledby="ai-films-title" className="relative overflow-hidden bg-[#050506] py-20 text-white md:py-32">
      <div className="container-era">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="t-label text-accent">No camera. No crew. No stock.</p>
            <h2 id="ai-films-title" className="t-h1 mt-5 max-w-[14ch]">
              Worlds that <span className="font-serif font-normal italic text-accent [font-variation-settings:normal]">never existed.</span>
            </h2>
          </div>
          <p className="max-w-sm text-white/70">Short films, videos and ads with nothing filmed at all. People, cities and worlds, all generated by AI.</p>
        </div>

        <figure className="mt-10 md:mt-14">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-md)] bg-black shadow-[0_60px_140px_-50px_rgba(255,90,31,0.5)] ring-1 ring-white/15 sm:aspect-video lg:aspect-[2.2/1]">
            {failed ? (
              <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-white/70">This screen needs WebGL 2, which your browser has turned off.</p>
            ) : (
              <>
                <canvas ref={canvas} role="img" aria-hidden={Boolean(film.video)} aria-label={`${film.title}: ${film.line}`} className={cn("absolute inset-0 size-full", film.video && "invisible")} />
                {film.video && (
                  <video
                    key={film.id}
                    ref={clip}
                    src={`${film.video}.mp4`}
                    poster={`${film.video}.jpg`}
                    muted={!sound}
                    loop
                    playsInline
                    preload="metadata"
                    controls={reduced}
                    aria-label={`${film.title}: ${film.line}`}
                    className="absolute inset-0 size-full object-cover"
                  />
                )}
              </>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(0,0,0,0.78),transparent)] p-5 pt-24 md:p-8 md:pt-32">
              <p className="t-label text-white/80">{film.kind}</p>
              <p className="mt-2 font-display text-4xl font-bold leading-none tracking-[-0.04em] md:text-6xl">{film.title}</p>
              <p className="mt-2 max-w-xl text-white/85 md:text-lg">{film.line}</p>
            </div>
            {film.video && !reduced && (
              <button type="button" onClick={() => setSound((v) => !v)} aria-label={sound ? "Mute" : "Turn sound on"} aria-pressed={sound} className="absolute right-[4.25rem] top-4 flex size-11 items-center justify-center rounded-full bg-black/60 ring-1 ring-white/25 backdrop-blur">
                {sound ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
              </button>
            )}
            {!failed && !reduced && (
              <button type="button" onClick={() => setPlaying((v) => !v)} aria-label={playing ? "Pause" : "Play"} className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-black/60 ring-1 ring-white/25 backdrop-blur">
                {playing ? <Pause className="size-4" fill="currentColor" aria-hidden /> : <Play className="ml-0.5 size-4" fill="currentColor" aria-hidden />}
              </button>
            )}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {FILMS.map((f, i) => (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => choose(i)}
                  aria-pressed={i === active}
                  className={cn("relative block min-h-14 w-full overflow-hidden rounded-[var(--radius-sm)] px-3 py-2.5 text-left ring-1 transition-colors", i === active ? "bg-white/10 ring-white/40" : "ring-white/12 hover:bg-white/5")}
                >
                  <span className="block font-medium leading-tight">{f.title}</span>
                  <span className="t-label mt-1 block text-[0.625rem] text-white/60">{f.kind}</span>
                  {i === active && running && <i className="absolute inset-x-0 bottom-0 block h-0.5 origin-left bg-accent" style={{ transform: `scaleX(${Math.min(1, progress)})` }} />}
                </button>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
