"use client";

import { useEffect, useRef } from "react";
import { ArrowDown, ArrowRight, RotateCcw, Gift } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { scrollToHash } from "@/components/SmoothScroll";
import { HeroCards } from "./HeroCards";

interface Props {
  revealed: boolean;
  cardsVisible: boolean;
  /** true when the page appears without the 3D intro (reduced motion, deep link, repeat visit). */
  direct: boolean;
  onReplay: () => void;
}

export function Hero({ revealed, cardsVisible, direct, onReplay }: Props) {
  const root = useRef<HTMLElement>(null);
  const played = useRef(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const words = el.querySelectorAll(".hero-word");
    const fades = el.querySelectorAll(".hero-fade");
    const band = el.querySelector(".hero-band");
    const cards = el.querySelectorAll(".hero-card-slot > button");
    if (!revealed) {
      played.current = false;
      gsap.set(words, { yPercent: 115 });
      gsap.set(fades, { y: 24, opacity: 0 });
      gsap.set(band, { scaleX: 0.55, opacity: 0 });
      return;
    }
    if (played.current) return;
    played.current = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      gsap.set(words, { yPercent: 0 });
      gsap.set(fades, { y: 0, opacity: 1 });
      gsap.set(band, { scaleX: 1, opacity: 1 });
      return;
    }
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.to(band, { scaleX: 1, opacity: 1, duration: 1.6 }, 0);
    tl.to(words, { yPercent: 0, duration: 1.3, stagger: 0.05 }, 0.1);
    tl.to(fades, { y: 0, opacity: 1, duration: 1.2, stagger: 0.08 }, 0.35);
    if (direct) tl.fromTo(cards, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 1.4, stagger: 0.1, clearProps: "opacity" }, 0.2);
  }, [revealed, direct]);

  const headline = [
    ["Content", "that"],
    ["commands", "attention."],
  ];

  return (
    <section id="top" ref={root} className="relative flex min-h-[100svh] flex-col overflow-hidden pt-[88px] sm:pt-[104px]">
      <div className="mx-auto flex w-full max-w-[1320px] flex-1 flex-col px-5 sm:px-8">
        <div className="grid grid-cols-1 gap-6 pt-4 sm:pt-8 lg:grid-cols-12 lg:gap-10">
          <p className="hero-fade eyebrow -mb-2 lg:col-span-12">POWER Studios · Video editing &amp; content production</p>
          <h1 className="display text-[clamp(44px,7.4vw,112px)] text-ink lg:col-span-8" aria-label="Content that commands attention.">
            {headline.map((line, li) => (
              <span key={li} className="line-mask" aria-hidden="true">
                {line.map((w, wi) => (
                  <span key={wi} className={`hero-word word ${li === 1 ? "font-semibold" : ""}`}>
                    {w === "attention." ? (
                      <>
                        attention<span className="text-crimson">.</span>
                      </>
                    ) : (
                      w
                    )}
                    {wi < line.length - 1 ? " " : ""}
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <div className="flex flex-col justify-end gap-6 lg:col-span-4 lg:pb-3">
            <p className="hero-fade max-w-[380px] text-[15px] leading-relaxed text-ink/65 sm:text-[16px]">
              From the first frame to the final post, POWER turns your ideas and footage into content worth watching.
            </p>
            <div className="hero-fade flex flex-wrap gap-2.5">
              <MagneticButton
                variant="dark"
                onClick={() => scrollToHash("#work")}
              >
                See What We Create
                <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" />
              </MagneticButton>
              <MagneticButton variant="light" onClick={() => scrollToHash("#pricing")}>
                Find Your Plan
              </MagneticButton>
              <a
                href="/free-video"
                data-track="cta:free-video:hero"
                className="inline-flex h-12 items-center gap-2 rounded-full border border-crimson/40 bg-white px-5 text-[14px] font-medium text-crimson transition hover:bg-crimson hover:text-white sm:h-14 sm:px-6"
              >
                <Gift className="h-4 w-4" /> Apply for a free video
              </a>
            </div>
          </div>
        </div>

        {/* The stage — the intro's cards land exactly here */}
        <div className="relative mt-6 flex flex-1 items-center sm:mt-8">
          <div className="hero-band absolute inset-x-0 top-1/2 h-[58%] origin-center -translate-y-1/2 rounded-[999px] bg-[linear-gradient(100deg,#eeeef0_0%,#e9e7e6_55%,#f1e3e5_100%)] hairline" aria-hidden="true">
            <div className="grain absolute inset-0 overflow-hidden rounded-[999px]" />
          </div>
          <div className="hero-stage relative w-full">
            <HeroCards visible={cardsVisible} />
          </div>
          <div className="hero-fade pointer-events-none absolute left-6 top-1/2 hidden -translate-y-1/2 flex-col gap-2 xl:flex">
            <span className="eyebrow">Three disciplines</span>
            <ol className="flex flex-col gap-1 text-[13px] font-medium text-ink/70">
              <li>01 — Editing</li>
              <li>02 — Motion</li>
              <li>03 — Growth</li>
            </ol>
          </div>
          <div className="hero-fade absolute right-6 top-1/2 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex">
            <span className="eyebrow text-right">Drag a card · Click to explore</span>
            <button
              type="button"
              onClick={onReplay}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-2 text-[12px] font-medium text-ink/70 hairline transition hover:bg-white hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Replay intro
            </button>
          </div>
        </div>

        <div className="hero-fade flex items-center justify-between pb-6 pt-4 sm:pb-8">
          <button type="button" onClick={() => scrollToHash("#work")} className="group inline-flex items-center gap-2 text-[12px] font-medium text-ink/60 transition hover:text-ink">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white hairline">
              <span className="block transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0.5">
                <ArrowDown className="h-3.5 w-3.5" />
              </span>
            </span>
            Scroll to explore
          </button>
          <button type="button" onClick={onReplay} className="inline-flex items-center gap-2 text-[12px] font-medium text-ink/60 transition hover:text-ink xl:hidden">
            <RotateCcw className="h-3.5 w-3.5" /> Replay intro
          </button>
          <span className="eyebrow hidden xl:block">Editing · Motion · Strategy · Distribution</span>
        </div>
      </div>
    </section>
  );
}
