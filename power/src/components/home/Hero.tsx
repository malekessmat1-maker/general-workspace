"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { scrollToHash } from "@/components/SmoothScroll";
import { LoopVideo } from "./sections/media/LoopVideo";

/**
 * The opening: POWER's own Blender film seen through a full-width wordmark. Scrolling flies the
 * camera into the left side of the O until the film fills the screen. The wordmark is real text on
 * a black sheet multiplied over the footage, so white letters are windows and the rest stays black.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLParagraphElement>(null);
  const letterO = useRef<HTMLSpanElement>(null);
  // The film fades in once it is really playing; until then the letters are solid red. Its poster
  // frame would otherwise dull them.
  const [filmStarted, setFilmStarted] = useState(false);
  const onFilmPlaying = useCallback((playing: boolean) => {
    if (playing) setFilmStarted(true);
  }, []);

  useEffect(() => {
    const section = root.current;
    const s = sheet.current;
    const w = word.current;
    const o = letterO.current;
    if (!section || !s || !w || !o) return;

    // Size the wordmark to the screen from its real width, and aim the zoom at the thick left stroke
    // of the O: the letter itself has to fill the screen, its hole would just be black.
    let zoom = 40;
    const fit = () => {
      const gutter = window.innerWidth < 640 ? 16 : 28;
      w.style.fontSize = "100px";
      w.style.fontSize = `${(100 * (window.innerWidth - gutter * 2)) / w.offsetWidth}px`;
      gsap.set(s, { transformOrigin: `${w.offsetLeft + o.offsetLeft + o.offsetWidth * 0.15}px ${w.offsetTop + w.offsetHeight / 2}px` });
      zoom = (1.35 * Math.hypot(window.innerWidth, window.innerHeight)) / (o.offsetWidth * 0.26);
    };
    fit();

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = gsap.context(() => {
      if (reduced) return;
      const enter = gsap.timeline({ defaults: { ease: "expo.out" } });
      enter.from(w, { yPercent: 18, opacity: 0, duration: 1.5 }, 0);
      enter.from(".hero-fade", { y: 26, opacity: 0, duration: 1.2, stagger: 0.07 }, 0.25);
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true },
      });
      tl.to(".hero-copy", { y: -60, opacity: 0, duration: 0.12 }, 0);
      tl.to(s, { scale: () => zoom, duration: 0.68, ease: "power3.in" }, 0.02);
      tl.to(s, { autoAlpha: 0, duration: 0.05 }, 0.65);
      tl.to(".hero-tint", { opacity: 0, duration: 0.14 }, 0.6);
      tl.fromTo(".hero-line", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.1 }, 0.74);
      tl.to(".hero-line", { y: -40, opacity: 0, duration: 0.08 }, 0.92);
    }, section);

    const onResize = () => {
      if (window.scrollY < section.offsetHeight) fit();
    };
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(fit).catch(() => {});
    return () => {
      window.removeEventListener("resize", onResize);
      ctx.revert();
    };
  }, []);

  return (
    <section id="top" ref={root} className="relative h-[340svh] bg-ink motion-reduce:h-auto">
      <div className="sticky top-0 isolate h-[100svh] overflow-hidden bg-black text-white motion-reduce:static">
        {/* Red shows through the black of the film, inside the letters only. */}
        <div className="hero-tint absolute inset-0 bg-crimson" aria-hidden="true" />
        <div className={`absolute inset-0 mix-blend-screen transition-opacity duration-700 ${filmStarted ? "opacity-100" : "opacity-0"}`} aria-hidden="true">
          <LoopVideo src="/media/real/chess-3d.mp4" poster="/media/real/chess-3d.jpg" className="contrast-125" onPlayingChange={onFilmPlaying} />
        </div>

        <div ref={sheet} className="absolute inset-0 flex items-center justify-center bg-black pb-[44svh] mix-blend-multiply sm:pb-[20svh]" aria-hidden="true">
          <p ref={word} className="hero-wordmark select-none text-white">
            P<span ref={letterO} className="inline-block">O</span>WER
          </p>
        </div>

        {/* The bottom padding keeps the buttons clear of the floating "Try us out" button. */}
        <div className="hero-copy absolute inset-x-0 bottom-0 px-4 pb-[84px] sm:px-7 sm:pb-[106px]">
          <div className="grid items-end gap-6 lg:grid-cols-12">
            <h1 className="hero-fade display text-[clamp(2.4rem,5.4vw,5.4rem)] lg:col-span-7">
              Content that <span className="block">commands attention<span className="text-crimson">.</span></span>
            </h1>
            <div className="flex flex-col gap-5 lg:col-span-5 lg:items-end lg:text-right">
              <p className="hero-fade max-w-[400px] text-[15px] leading-relaxed text-white/70 sm:text-[16px]">
                From the first frame to the final post, POWER turns your ideas and footage into content worth watching.
              </p>
              <div className="hero-fade flex flex-wrap gap-2.5">
                <MagneticButton variant="crimson" onClick={() => scrollToHash("#work")}>
                  See What We Create
                  <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1" />
                </MagneticButton>
                <MagneticButton variant="light" onClick={() => scrollToHash("#pricing")}>
                  Find Your Plan
                </MagneticButton>
              </div>
            </div>
          </div>
          <p className="hero-fade absolute bottom-10 left-7 hidden items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-white/50 sm:flex">
            <ArrowDown className="h-3.5 w-3.5" /> Scroll to enter the film
          </p>
        </div>

        <div className="hero-line pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 px-6 text-center opacity-0" aria-hidden="true">
          <p className="display max-w-4xl text-[clamp(2.2rem,6vw,5.8rem)]">Puppeteer. A short Blender film, modelled, lit and animated in 3D.</p>
        </div>
      </div>
    </section>
  );
}
