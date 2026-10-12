"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { mediaClips } from "@/content/stock";
import { useInViewport, usePrefersReducedMotion } from "@/hooks/useMedia";

const headline = ["Your vision.", "Beautifully in motion."];

/**
 * Homepage hero: one licensed film loop (graded to the brand palette) under a
 * readable scrim, the headline set in serif with a single restrained line
 * reveal, and the two primary actions. The film pauses off-screen, never plays
 * under reduced motion, and has its own pause control.
 */
export function Hero() {
  const video = useRef<HTMLVideoElement>(null);
  const section = useRef<HTMLElement>(null);
  const inView = useInViewport(section, "0px");
  const reduced = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (inView && !reduced && !paused) v.play().catch(() => {});
    else v.pause();
  }, [inView, reduced, paused]);

  return (
    <section ref={section} id="hero" aria-labelledby="hero-title" className="relative isolate -mt-[68px] flex min-h-[min(100svh,980px)] flex-col overflow-hidden bg-charcoal text-ivory">
      <video
        ref={video}
        muted
        loop
        playsInline
        preload="metadata"
        poster={mediaClips.hero.poster}
        aria-hidden
        className="absolute inset-0 -z-20 size-full object-cover object-[70%_50%] md:object-center"
      >
        <source src="/media/hero-720.webm" type="video/webm" media="(max-width: 767px)" />
        <source src="/media/hero-720.mp4" type="video/mp4" media="(max-width: 767px)" />
        <source src="/media/hero-1080.webm" type="video/webm" />
        <source src={mediaClips.hero.src} type="video/mp4" />
      </video>
      {/* Scrim: charcoal from the left for the copy, and from the bottom for the controls. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(23,27,24,0.88)_0%,rgba(23,27,24,0.62)_42%,rgba(23,27,24,0.12)_75%),linear-gradient(0deg,rgba(23,27,24,0.75)_0%,transparent_38%)]" />

      <div className="container-era flex flex-1 flex-col justify-end pb-14 pt-36 md:justify-center md:pb-24 md:pt-40">
        <p className="hero-rise t-label text-champagne" style={{ animationDelay: "60ms" }}>
          Video editing · captions · motion graphics
        </p>
        <h1 id="hero-title" className="t-display mt-6 max-w-[12ch]">
          {headline.map((line, i) => (
            <span key={line} className="block overflow-hidden pb-[0.06em]">
              <span className="hero-line block" style={{ animationDelay: `${160 + i * 140}ms` }}>
                {i === 1 ? (
                  <>
                    Beautifully <em className="italic text-champagne">in motion.</em>
                  </>
                ) : (
                  line
                )}
              </span>
            </span>
          ))}
        </h1>
        <p className="hero-rise mt-7 max-w-[34rem] text-lg leading-relaxed text-ivory/85 md:text-xl" style={{ animationDelay: "520ms" }}>
          Turn your footage and ideas into polished videos with captions, editing, and motion designed around your brand.
        </p>
        <div className="hero-rise mt-10 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "640ms" }}>
          <ButtonLink href="/create" size="lg" arrow>
            Start creating
          </ButtonLink>
          <ButtonLink href="#examples" size="lg" variant="glass">
            <Play className="size-4" fill="currentColor" aria-hidden /> Watch examples
          </ButtonLink>
        </div>
      </div>

      <div className="container-era flex items-center justify-between gap-4 pb-6 text-xs text-ivory/60">
        <p>Film: licensed stock footage (Mixkit), graded by Era.</p>
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex size-10 items-center justify-center rounded-full border border-white/25 text-ivory/85 transition-colors hover:border-white/60 hover:text-ivory"
            aria-label={paused ? "Play background film" : "Pause background film"}
          >
            {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          </button>
        )}
      </div>
    </section>
  );
}
