"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { REEL_MIXED, reelPoster } from "./reel";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Opacity of a copy beat: fades in between a and b, out between c and d. */
const beat = (p: number, [a, b, c, d]: readonly number[]) => (a === b ? 1 : clamp((p - a) / (b - a))) * (c === d ? 1 : 1 - clamp((p - c) / (d - c)));

/** Share of the section spent diving through the wordmark. */
const DIVE_END = 0.16;

const BEATS = [
  { id: "drafts", at: [0.24, 0.31, 0.43, 0.5] },
  { id: "done", at: [0.53, 0.6, 0.71, 0.78] },
  { id: "end", at: [0.87, 0.94, 2, 2] },
] as const;

/**
 * Homepage opener. A giant wordmark is a window onto a corridor of real sample edits; scrolling dives
 * through the letters, then flies the camera down the corridor. Falls back to a still poster wall
 * when WebGL is missing or the visitor prefers reduced motion.
 */
export function TunnelHero() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  const [failed, setFailed] = useState(false);
  const still = reduced || failed;

  useEffect(() => {
    const section = root.current;
    const el = canvas.current;
    if (still || !section || !el) return;
    let raf = 0;
    let disposed = false;
    let inView = true;
    let cleanup = () => {};

    import("./tunnel")
      .then(({ createTunnel }) => {
        if (disposed) return;
        let tunnel;
        try {
          tunnel = createTunnel(el, REEL_MIXED, { mobile: window.innerWidth < 760 });
        } catch {
          setFailed(true);
          return;
        }
        const t = tunnel;
        const size = () => t.resize(el.clientWidth, el.clientHeight);
        size();
        const ro = new ResizeObserver(size);
        ro.observe(el);

        const beatNodes = new Map([...section.querySelectorAll<HTMLElement>("[data-beat]")].map((n) => [n.dataset.beat, n] as const));
        const word = section.querySelector<HTMLElement>("[data-word]");
        const copy = section.querySelector<HTMLElement>("[data-copy]");
        // Dive into the stem of the "r", so the letter's own stroke fills the screen
        const aimAtStem = () => {
          const stem = section.querySelector<HTMLElement>("[data-stem]");
          if (!word || !stem) return;
          const a = word.getBoundingClientRect();
          const b = stem.getBoundingClientRect();
          if (a.width > window.innerWidth * 1.5) return;
          word.style.transformOrigin = `${b.left - a.left + b.width * 0.2}px ${b.top - a.top + b.height * 0.62}px`;
        };
        aimAtStem();
        document.fonts?.ready.then(aimAtStem);
        window.addEventListener("resize", aimAtStem);
        let p = 0;
        let mx = 0;
        let my = 0;
        let tx = 0;
        let ty = 0;
        let last = performance.now();
        const onMove = (e: PointerEvent) => {
          tx = (e.clientX / window.innerWidth) * 2 - 1;
          ty = (e.clientY / window.innerHeight) * 2 - 1;
        };
        window.addEventListener("pointermove", onMove, { passive: true });

        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          if (!inView || document.hidden) {
            last = now;
            return;
          }
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          const rect = section.getBoundingClientRect();
          const target = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight));
          p += (target - p) * (1 - Math.exp(-dt * 6));
          mx += (tx - mx) * (1 - Math.exp(-dt * 3));
          my += (ty - my) * (1 - Math.exp(-dt * 3));
          const dive = clamp(p / DIVE_END);
          const q = clamp((p - DIVE_END) / (1 - DIVE_END));
          t.render(q, mx, my, now);

          if (word) {
            const w = dive * dive * dive;
            word.style.transform = `scale(${1 + w * 90})`;
            word.style.visibility = dive >= 1 ? "hidden" : "visible";
            word.style.opacity = String(1 - clamp((dive - 0.9) / 0.1));
          }
          if (copy) {
            const o = 1 - clamp(p / 0.05);
            copy.style.opacity = String(o);
            copy.style.visibility = o < 0.02 ? "hidden" : "visible";
            copy.style.transform = `translateY(${p * 500}px)`;
          }

          for (const b of BEATS) {
            const node = beatNodes.get(b.id);
            if (!node) continue;
            const o = beat(q, b.at);
            node.style.opacity = String(o);
            node.style.visibility = o < 0.02 ? "hidden" : "visible";
            const mid = (b.at[1] + b.at[2]) / 2;
            node.style.transform = `translateY(${(mid - q) * 90}px)`;
          }
        };
        raf = requestAnimationFrame(frame);

        const io = new IntersectionObserver(([e]) => {
          inView = e.isIntersecting;
          if (!inView) t.pauseVideos();
        });
        io.observe(section);

        cleanup = () => {
          cancelAnimationFrame(raf);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("resize", aimAtStem);
          ro.disconnect();
          io.disconnect();
          t.dispose();
        };
      })
      .catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup();
    };
  }, [still]);

  return (
    <section
      ref={root}
      aria-labelledby="hero-title"
      className={`relative -mt-[68px] bg-[#08080a] text-white ${still ? "" : "h-[560svh]"}`}
    >
      <div className={`${still ? "relative min-h-[80svh]" : "sticky top-0 h-svh"} overflow-hidden bg-[#08080a]`}>
        {/* Projector light behind the corridor */}
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_38%,rgba(255,90,31,0.62),rgba(120,40,20,0.3)_55%,transparent_85%),radial-gradient(40%_40%_at_85%_8%,rgba(106,92,245,0.22),transparent_70%)]" />

        {still ? (
          <div aria-hidden className="absolute inset-0 grid grid-cols-3 gap-3 p-3 opacity-30 sm:grid-cols-5 lg:grid-cols-7">
            {REEL_MIXED.slice(0, 14).map((id) => (
              <div key={id} className="relative aspect-[9/16] overflow-hidden rounded-[var(--radius-md)]">
                <Image src={reelPoster(id)} alt="" fill sizes="20vw" className="object-cover" />
              </div>
            ))}
          </div>
        ) : (
          <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        )}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_85%_at_50%_50%,transparent_62%,rgba(8,8,10,0.7)_100%)]" />

        {!still && (
          /* Black everywhere, white letters; multiply makes the letters a window onto the canvas */
          <div data-word aria-hidden className="absolute inset-0 flex items-start justify-center bg-[#08080a] pt-[9svh] text-white mix-blend-multiply md:pt-[5svh]">
            <p className="select-none font-display text-[min(52vw,64svh)] font-extrabold leading-[0.86] tracking-[-0.075em] [font-variation-settings:'opsz'_96,'wdth'_100]">
              e<span data-stem>r</span>a
            </p>
          </div>
        )}

        <div data-copy className={`absolute inset-x-0 bottom-0 flex flex-col items-center px-4 pb-20 text-center ${still ? "top-0 justify-center" : ""}`}>
          <p className="t-label text-white/70">For the videos you haven’t posted</p>
          <h1 id="hero-title" className="mt-3 font-display text-[clamp(2.25rem,5.4vw,5rem)] font-bold leading-none tracking-[-0.04em]">
            Footage in. <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">Motion</span> out.
          </h1>
          <p className="mt-4 max-w-xl text-white/80 md:text-lg">Describe a video, or upload raw clips, and get back a finished edit with captions and motion graphics built around your brand.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <ButtonLink href="#create" size="lg" arrow>Start creating</ButtonLink>
            <ButtonLink href="#motion" size="lg" variant="outline" className="border-white/30 text-white hover:border-white hover:bg-white/10">See the edits</ButtonLink>
          </div>
        </div>

        {!still && (
          <>
            <div data-beat="drafts" style={{ opacity: 0, visibility: "hidden" }} className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_38%_at_50%_50%,rgba(8,8,10,0.62),transparent_100%)] flex items-center justify-center px-4 text-center">
              <p className="t-h1 max-w-[15ch] font-semibold [text-shadow:0_6px_50px_rgba(0,0,0,0.85)]">Every clip you’ve been sitting on.</p>
            </div>
            <div data-beat="done" style={{ opacity: 0, visibility: "hidden" }} className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_38%_at_50%_50%,rgba(8,8,10,0.62),transparent_100%)] flex items-center justify-center px-4 text-center">
              <p className="t-h1 max-w-[14ch] font-semibold [text-shadow:0_6px_50px_rgba(0,0,0,0.85)]">Cut. Captioned. <span className="font-serif font-normal italic text-accent [font-variation-settings:normal]">Moving.</span></p>
            </div>
            <div data-beat="end" style={{ opacity: 0, visibility: "hidden" }} className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 bg-[linear-gradient(0deg,rgba(8,8,10,0.92)_30%,transparent)] px-4 pb-20 pt-32 text-center">
              <p className="t-h2 [text-shadow:0_4px_40px_rgba(0,0,0,0.95)]">Your turn.</p>
              <ButtonLink href="#create" size="lg" arrow>Start creating</ButtonLink>
            </div>
          </>
        )}
      </div>
      <Link href="#create" className="sr-only focus:not-sr-only">Skip to the prompt box</Link>
    </section>
  );
}
