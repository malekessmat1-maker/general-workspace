"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "@/lib/gsap";
import { LoopVideo } from "./media/LoopVideo";

const WORDS = ["Raw.", "Cut.", "Layered.", "Finished."];
const RAW_SRC = "/media/yt-raw.mp4";
const RAW_POSTER = "/media/yt-raw.jpg";
const CLIP_SRC = "/media/yt-clean.mp4";
const CLIP_POSTER = "/media/yt-clean.jpg";
const STRIP = "/media/strip-yt-edit.jpg";
// V2 graphics · V1 footage · A1 dialogue · A2 music
const TRACK_STYLE: Record<number, CSSProperties> = {
  0: { background: "rgba(227,23,55,0.85)" },
  1: { backgroundImage: `url(${STRIP})`, backgroundSize: "auto 100%", backgroundRepeat: "repeat-x", backgroundColor: "#2a2a31" },
  2: { background: "repeating-linear-gradient(90deg, #4f8f74 0 2px, #2c4d40 2px 4px)" },
  3: { background: "repeating-linear-gradient(90deg, #8584c9 0 2px, #3b3a63 2px 5px)" },
};
const CLIPS = [
  { row: 0, x: 10, w: 26 },
  { row: 0, x: 58, w: 22 },
  { row: 1, x: 2, w: 22 },
  { row: 1, x: 25, w: 14 },
  { row: 1, x: 40, w: 31 },
  { row: 1, x: 72, w: 24 },
  { row: 2, x: 2, w: 22 },
  { row: 2, x: 25, w: 14 },
  { row: 2, x: 40, w: 31 },
  { row: 2, x: 72, w: 24 },
  { row: 3, x: 2, w: 94 },
];
const LAYERS = [
  { label: "Graded footage", z: -180 },
  { label: "Light & colour", z: -60 },
  { label: "Motion graphics", z: 60 },
  { label: "Kinetic captions", z: 180 },
];

export function MotionShowcase() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // narrow screens get a gentler exploded view so the layers stay inside the frame
    const k = window.innerWidth < 768 ? 0.5 : 1;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(el);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        paused: reduced,
        scrollTrigger: reduced ? undefined : { trigger: el, start: "top top", end: "bottom bottom", scrub: 0.25 },
      });
      LAYERS.forEach((l, i) => gsap.set(q(`[data-layer-label="${i}"]`), { z: l.z * 1.4 * k }));

      // words travel through depth, one after another
      WORDS.forEach((_, i) => {
        const w = q(`[data-word="${i}"]`);
        // transform + opacity only (GPU-composited); animating blur on huge text repainted every frame
        if (i === 0) gsap.set(w, { z: 0, opacity: 1 }); // the section opens on "Raw." — never on an empty frame
        else tl.fromTo(w, { z: -900, opacity: 0 }, { z: 0, opacity: 1, duration: 0.45, ease: "power2.out" }, i * 1 + 0.02);
        // each word is fully gone before the next arrives (no overlapping words mid-scroll)
        if (i < WORDS.length - 1) tl.to(w, { z: 260, opacity: 0, duration: 0.32, ease: "power2.in" }, i * 1 + 0.62);
      });

      // stage: card rotates into position
      tl.fromTo(q("[data-stage]"), { rotateX: 34, rotateY: -20, rotateZ: 4, y: 60, scale: 0.9 }, { rotateX: 0, rotateY: 0, rotateZ: 0, y: 0, scale: 1, duration: 1, ease: "power3.out" }, 0);

      // raw timeline → clips converge into the polished frame
      tl.to(q("[data-clip]"), { x: (i: number) => (50 - (CLIPS[i].x + CLIPS[i].w / 2)) * 4, y: (i: number) => (1.5 - CLIPS[i].row) * 30, scaleX: 0.2, opacity: 0, duration: 0.45, stagger: 0.012, ease: "power2.in" }, 1.1);
      tl.to(q("[data-timeline-chrome]"), { opacity: 0, duration: 0.4 }, 1.3);
      tl.fromTo(q("[data-frame]"), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.6, ease: "power3.out" }, 1.62);

      // layered editing elements separate (exploded view) …
      tl.to(q("[data-stack]"), { rotateY: -38 * k, rotateX: 18, duration: 0.6, ease: "power2.inOut" }, 2.1);
      LAYERS.forEach((l, i) => {
        tl.to(q(`[data-layer="${i}"]`), { z: l.z * 1.4 * k, duration: 0.6, ease: "power2.inOut" }, 2.1);
        tl.fromTo(q(`[data-layer-label="${i}"]`), { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.3 }, 2.4 + i * 0.05);
      });
      // … and recombine into the finished frame
      tl.to(q("[data-layer-label]"), { opacity: 0, duration: 0.25 }, 3.1);
      tl.to(q("[data-layer]"), { z: 0, duration: 0.6, ease: "power3.inOut" }, 3.1);
      tl.to(q("[data-stack]"), { rotateY: 0, rotateX: 0, duration: 0.6, ease: "power3.inOut" }, 3.1);
      tl.fromTo(q("[data-final]"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4 }, 3.5);
      tl.to(q("[data-progress]"), { scaleX: 1, duration: tl.duration() }, 0);

      if (reduced) tl.progress(1);
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={root} id="motion" aria-labelledby="motion-title" className="relative h-[260vh] scroll-mt-0 bg-white md:h-[360vh]">
      <div className="sticky top-0 flex h-[100svh] flex-col overflow-hidden px-4 pt-24 pb-8 sm:px-6 md:pt-28 lg:px-10">
        <div className="mx-auto grid w-full max-w-[1360px] flex-1 grid-rows-[auto_1fr] gap-6 md:grid-cols-[0.9fr_1.1fr] md:grid-rows-1 md:items-center md:gap-10">
          <div className="relative">
            <p className="eyebrow mb-4">Motion · 02</p>
            <h2 id="motion-title" className="sr-only">
              From raw footage to a finished frame
            </h2>
            <div className="relative h-[clamp(4rem,11vw,10rem)] [perspective:900px] [perspective-origin:0%_50%]" aria-hidden="true">
              {WORDS.map((w, i) => (
                <span key={w} data-word={i} className="display absolute left-0 top-0 origin-left text-[clamp(3.4rem,10vw,9rem)] opacity-0 will-change-transform">
                  {i === WORDS.length - 1 ? (
                    <>
                      Finished<span className="text-crimson">.</span>
                    </>
                  ) : (
                    w
                  )}
                </span>
              ))}
            </div>
            <p className="mt-4 hidden max-w-sm text-[15px] leading-relaxed text-stone md:block">
              Scroll to watch an edit come together: the timeline collapses into a frame, the layers separate so you can see the craft, then lock into one finished shot.
            </p>
            <div className="mt-6 hidden h-px w-64 overflow-hidden bg-line md:block">
              <div data-progress className="h-full origin-left bg-crimson" style={{ transform: "scaleX(0)" }} />
            </div>
          </div>

          <div className="relative flex items-center justify-center [perspective:1400px]">
            <div data-stage className="relative aspect-[16/10] w-full max-w-[680px] [transform-style:preserve-3d] will-change-transform">
              {/* raw timeline */}
              <div className="absolute inset-0 rounded-[24px] bg-paper p-4 hairline sm:p-6" data-timeline-chrome>
                <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-stone">
                  <span>Timeline · Episode_04</span>
                  <span>00:12:41:08</span>
                </div>
                <div className="relative h-[50%] overflow-hidden rounded-xl bg-char">
                  <LoopVideo src={RAW_SRC} poster={RAW_POSTER} style={{ filter: "saturate(0.3) contrast(0.7) brightness(1.12)" }} />
                  <span className="absolute left-2 top-2 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-white/85">Raw · S-Log3</span>
                </div>
              </div>
              <div className="absolute inset-x-4 bottom-4 top-[60%] sm:inset-x-6 sm:bottom-6">
                {CLIPS.map((c, i) => (
                  <span key={i} data-clip className="absolute h-[19%] overflow-hidden rounded-[4px] ring-1 ring-black/10" style={{ left: `${c.x}%`, width: `${c.w}%`, top: `${c.row * 25}%`, backgroundPosition: `${-c.x * 3}px 0`, ...TRACK_STYLE[c.row] }} />
                ))}
              </div>

              <p data-final className="absolute inset-x-0 top-full mt-5 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-stone opacity-0">
                Edit · Grade · Motion graphics · Captions — one finished frame
              </p>

              {/* polished frame made of separable layers */}
              <div data-frame className="absolute inset-0 opacity-0">
                <div data-stack className="relative h-full w-full [transform-style:preserve-3d]">
                  <div data-layer={0} className="absolute inset-0 overflow-hidden rounded-[24px] bg-char card-shadow">
                    <LoopVideo src={CLIP_SRC} poster={CLIP_POSTER} />
                  </div>
                  {/* the grade as its own layer: warm key light, crimson edge light, vignette */}
                  <div
                    data-layer={1}
                    className="pointer-events-none absolute inset-0 rounded-[24px]"
                    style={{ background: "radial-gradient(55% 65% at 62% 34%, rgba(255,150,95,0.22), rgba(255,150,95,0) 70%), radial-gradient(40% 60% at 0% 60%, rgba(227,23,55,0.28), rgba(227,23,55,0) 70%), radial-gradient(120% 95% at 50% 42%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.5) 100%)" }}
                  />
                  <div data-layer={2} className="pointer-events-none absolute left-[6%] top-[10%]">
                    <div className="flex items-stretch gap-2">
                      <span className="w-1 rounded bg-crimson" />
                      <div className="rounded-md bg-black/55 px-3 py-1.5">
                        <p className="text-[12px] font-semibold leading-tight text-white sm:text-[14px]">Your Channel</p>
                        <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/65">New video every Friday</p>
                      </div>
                    </div>
                  </div>
                  <div data-layer={3} className="pointer-events-none absolute inset-x-0 bottom-[11%] text-center">
                    <span className="text-[clamp(1rem,2.6vw,1.8rem)] font-extrabold tracking-tight text-white [text-shadow:0_2px_0_rgba(0,0,0,0.45),0_0_20px_rgba(0,0,0,0.4)]">
                      Every frame, <span className="rounded-[0.15em] bg-crimson px-[0.15em]">on purpose.</span>
                    </span>
                  </div>
                  {LAYERS.map((l, i) => (
                    <span key={l.label} data-layer-label={i} className="pointer-events-none absolute -right-2 rounded-full bg-ink px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-white opacity-0 sm:-right-6" style={{ top: `${14 + i * 22}%` }}>
                      {l.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
