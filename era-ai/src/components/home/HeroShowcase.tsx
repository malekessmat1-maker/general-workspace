"use client";

import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { type ReelId, reelSrc } from "./cinema/reel";

/** Three finished edits from Era's sample library, shown the way people will watch them: on a phone. */
const PHONES: { id: ReelId; label: string }[] = [
  { id: "dubai", label: "Travel short with captions and pop-ups" },
  { id: "card-launch", label: "Product launch in full motion" },
  { id: "fitness", label: "Fitness creator edit" },
];

function Phone({ id, label, className }: { id: ReelId; label: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  // The still paints first. The video is fetched on the visitor's first interaction (scroll, touch, pointer, key), so
  // the first screen never waits on it and phones don't spend data on video nobody looked at.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const events = ["pointermove", "pointerdown", "touchstart", "scroll", "keydown", "wheel"] as const;
    const go = () => {
      setReady(true);
      events.forEach((e) => window.removeEventListener(e, go));
    };
    events.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, go));
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || !ready) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.controls = true;
      return;
    }
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? void el.play().catch(() => {}) : el.pause()), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [ready]);
  return (
    <figure className={cn("relative overflow-hidden rounded-[22px] bg-screen shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10", className)}>
      {/* The still paints with the first screen (high priority, a same-origin static file: /reel redirects to the media
          bucket); the video plays over it once the page is idle. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/home/phone-${id}.jpg`} alt="" aria-hidden fetchPriority="high" decoding="async" className="absolute inset-0 size-full object-cover" />
      <video
        ref={ref}
        src={ready ? reelSrc(id) : undefined}
        muted
        loop
        playsInline
        preload="none"
        aria-label={`${label}, made with Era`}
        className="relative block aspect-[9/16] w-full object-cover"
      />
    </figure>
  );
}

/**
 * Homepage opener. One sentence, two actions, and three real edits from Era's sample library playing on phones. Calm
 * type on the left, the work on the right. (The before/after slider of hand-made spec edits is no longer the opener:
 * HomeHero.tsx.)
 */
export function HeroShowcase() {
  return (
    <section aria-labelledby="hero-title" className="stage-dark relative -mt-[68px] overflow-hidden bg-[#08080a] pb-16 pt-[112px] text-ink md:pb-24 md:pt-[140px]">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_45%_at_78%_35%,rgba(255,90,31,0.12),transparent_70%)]" />
      <div className="container-era relative grid items-center gap-14 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <p className="t-label text-muted">AI video editor</p>
          <h1 id="hero-title" className="mt-5 font-display text-[clamp(2.75rem,6vw,5.5rem)] font-bold leading-[0.95] tracking-[-0.045em]">
            Footage in. <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">Motion</span> out.
          </h1>
          <p className="t-lead mt-6 max-w-xl text-ink-2">
            Upload your clips and say what you want. Era cuts, captions and animates them into a finished edit you can post, on
            your brand and in your language.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <ButtonLink href="#create" size="lg" arrow>
              Start creating
            </ButtonLink>
            <ButtonLink href="#samples" size="lg" variant="ghost">
              See examples
            </ButtonLink>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="mx-auto grid max-w-[560px] grid-cols-3 items-center gap-3 sm:gap-4">
            <Phone {...PHONES[0]} className="translate-y-6 opacity-90" />
            <Phone {...PHONES[1]} className="scale-[1.06]" />
            <Phone {...PHONES[2]} className="translate-y-6 opacity-90" />
          </div>
          <p className="mt-10 text-center text-sm text-muted">Sample edits made with Era</p>
        </div>
      </div>
    </section>
  );
}
