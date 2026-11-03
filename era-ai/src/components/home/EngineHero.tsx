"use client";

import Link from "next/link";
import { CreatorsLink } from "@/components/creators/CreatorsLink";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { ArrowDown, Clapperboard, Film, MessageSquareText, Palette, Sparkles, Type } from "lucide-react";
import { m, useScroll } from "motion/react";
import { useScrollLinked } from "@/components/ui/Parallax";
import { INTRO_DONE_EVENT, introPlaying } from "./IntroOpening";
import { HeroScene } from "./hero3d/HeroScene";

/**
 * Homepage hero ("engine"): plays after the opening sequence. A dark stage with an Era-blue light beam,
 * a 3D edit suite (floating frames and a timeline ribbon, see hero3d/) around a headline that
 * resolves word by word, and a circuit diagram — prompt, footage and brand flow into the Era chip; captions, motion and
 * the finished video flow out — with light pulses running along the traces.
 */

type Node = { label: string; icon: ComponentType<{ className?: string; strokeWidth?: number }>; x: number; y: number; path: string; dur: number; delay: number };

// Diagram in a 1000 × 380 box; the chip sits at 430–570 × 160–240. Inbound paths start at their tile
// and end at the chip, outbound ones the reverse, so every pulse runs from start to end.
const nodes: Node[] = [
  { label: "Prompt", icon: MessageSquareText, x: 120, y: 90, dur: 2.6, delay: 0, path: "M152 90 H288 Q300 90 300 102 V168 Q300 180 312 180 H430" },
  { label: "Footage", icon: Film, x: 70, y: 210, dur: 2.2, delay: 0.9, path: "M102 210 H430" },
  { label: "Brand", icon: Palette, x: 260, y: 320, dur: 2.4, delay: 1.6, path: "M292 320 H458 Q470 320 470 308 V240" },
  { label: "Captions", icon: Type, x: 880, y: 90, dur: 2.6, delay: 0.5, path: "M570 180 H688 Q700 180 700 168 V102 Q700 90 712 90 H848" },
  { label: "Motion", icon: Sparkles, x: 930, y: 210, dur: 2.2, delay: 1.3, path: "M570 210 H898" },
  { label: "Your video", icon: Clapperboard, x: 740, y: 320, dur: 2.4, delay: 2, path: "M530 240 V308 Q530 320 542 320 H708" },
];

const HEADLINE = ["Your", "idea", "in.", "A", "finished", "video", "out."];

/** True once the opening has finished (or never played) and the element is on screen. */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (introPlaying()) {
      const go = () => setSeen(true);
      window.addEventListener(INTRO_DONE_EVENT, go, { once: true });
      return () => window.removeEventListener(INTRO_DONE_EVENT, go);
    }
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen] as const;
}

const reducedQuery = "(prefers-reduced-motion: reduce)";
function useReducedMotion() {
  return useSyncExternalStore(
    (on) => {
      const mq = window.matchMedia(reducedQuery);
      mq.addEventListener("change", on);
      return () => mq.removeEventListener("change", on);
    },
    () => window.matchMedia(reducedQuery).matches,
    () => false,
  );
}

export function EngineHero() {
  const [ref, seen] = useInView<HTMLElement>();
  const reduce = useReducedMotion();
  const live = seen || reduce;
  // Parallax: background layers drift at different speeds as the hero scrolls away.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const gridY = useScrollLinked(scrollYProgress, (p) => Math.round(p * 220));
  const beamY = useScrollLinked(scrollYProgress, (p) => Math.round(p * -260));
  const copyY = useScrollLinked(scrollYProgress, (p) => Math.round(Math.min(p, 0.5) * -140));
  const copyOpacity = useScrollLinked(scrollYProgress, (p) => 1 - Math.min(p / 0.4, 1) * 0.6, 1);

  return (
    <section ref={ref} id="engine" aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-stage text-white">
      {/* Faint grid, fading out at the edges */}
      <m.div aria-hidden style={{ y: gridY }} className="pointer-events-none absolute inset-0 -z-20 [background-image:linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(70%_60%_at_50%_45%,black,transparent)]" />
      {/* Slow colour glows behind the stage */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 overflow-hidden">
        <div className="glow-orb left-[8%] top-[12%] size-[34rem] bg-[radial-gradient(closest-side,rgba(106,92,245,0.32),transparent)]" />
        <div className="glow-orb glow-orb-b right-[6%] top-[38%] size-[30rem] bg-[radial-gradient(closest-side,rgba(47,143,137,0.22),transparent)]" />
        <div className="glow-orb glow-orb-c left-[30%] top-[58%] size-[38rem] bg-[radial-gradient(closest-side,rgba(53,99,240,0.24),transparent)]" />
      </div>
      {/* Era-blue light beam from the top corner */}
      <m.div aria-hidden style={{ y: beamY }} className="pointer-events-none absolute -right-[10%] -top-[18%] -z-10 h-[70%] w-[55%] origin-top-right">
        <div className="absolute right-0 top-0 h-[22px] w-[120%] origin-right -rotate-[32deg] rounded-full bg-[linear-gradient(270deg,#e3ecff_0%,#8fb0ff_18%,rgba(53,99,240,0.4)_55%,transparent_100%)] blur-[10px] motion-safe:animate-[beam_7s_ease-in-out_infinite]" />
        <div className="absolute right-0 top-0 h-[160px] w-[110%] origin-right -rotate-[32deg] bg-[linear-gradient(270deg,rgba(53,99,240,0.45),transparent_70%)] blur-[60px]" />
      </m.div>

      <div className="container-era pb-6 pt-14 text-center md:pt-20">
        {/* Soft dark pool behind the copy so it always reads over the 3D scene */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-[5] hidden h-[720px] w-[900px] -translate-x-1/2 bg-[radial-gradient(50%_46%_at_50%_48%,rgba(7,8,11,0.82),rgba(7,8,11,0.4)_60%,transparent)] md:block" />
        <m.div style={{ y: copyY, opacity: copyOpacity }}>
        <p className={`mx-auto inline-flex items-center gap-2 rounded-full border border-stage-line bg-white/[0.04] px-3 py-1 text-xs text-stage-muted transition-all duration-700 ${live ? "opacity-100" : "translate-y-2 opacity-0"}`}>
          <span className="size-1.5 rounded-full bg-accent" aria-hidden /> Motion &amp; AI video studio <span className="hidden text-stage-muted sm:inline">· powered by VIVI 2.0</span>
        </p>
        <h1 id="hero-title" className="mx-auto mt-6 max-w-4xl font-display text-[clamp(2.6rem,7vw,5.5rem)] font-semibold leading-[1.02] tracking-[-0.04em]">
          {HEADLINE.map((w, i) => [
            i === 3 ? <br key="br" /> : null,
            <span
              key={i}
              className="inline-block bg-[linear-gradient(180deg,#ffffff,#b9c3d9)] bg-clip-text pr-[0.22em] text-transparent transition-[opacity,filter,transform] duration-[900ms] ease-[var(--ease-out-expo)]"
              style={live ? { transitionDelay: `${120 + i * 90}ms` } : { opacity: 0, filter: "blur(10px)", transform: "translateY(14px)" }}
            >
              {w}
            </span>,
          ])}
        </h1>
        <p className={`mx-auto mt-6 max-w-xl text-lg leading-relaxed text-stage-muted transition-all delay-700 duration-700 ${live ? "opacity-100" : "translate-y-2 opacity-0"}`}>
          Describe a video and Era generates it in the look you pick — or upload raw clips and get back an edit with captions, motion graphics and colour built around your brand.
        </p>
        <div className={`mt-8 flex flex-wrap justify-center gap-3 transition-all delay-[900ms] duration-700 ${live ? "opacity-100" : "translate-y-2 opacity-0"}`}>
          <Link href="#create" className="group inline-flex h-12 items-center gap-2 rounded-full bg-accent px-7 text-[0.9375rem] font-medium text-on-accent shadow-[0_10px_40px_-12px_var(--accent)] transition-transform hover:-translate-y-0.5">
            Start creating <ArrowDown aria-hidden className="size-4 transition-transform group-hover:translate-y-0.5" />
          </Link>
          <Link href="#looks" className="inline-flex h-12 items-center rounded-full border border-stage-line-strong bg-white/[0.04] px-7 text-[0.9375rem] font-medium text-white/85 transition-colors hover:border-white/40 hover:text-white">
            See the looks
          </Link>
          <CreatorsLink className="group relative inline-flex h-12 items-center gap-2.5 overflow-hidden rounded-full border border-accent/60 bg-accent/[0.12] px-6 text-[0.9375rem] font-medium text-white shadow-[0_10px_40px_-14px_var(--accent)] transition-[transform,border-color,background-color] hover:-translate-y-0.5 hover:border-stage-accent hover:bg-accent/20">
            <span aria-hidden className="absolute inset-y-0 -left-full w-full bg-[linear-gradient(90deg,transparent,rgba(143,176,255,0.35),transparent)] transition-transform duration-700 group-hover:translate-x-[200%]" />
            <span aria-hidden className="relative size-2 rounded-full bg-stage-accent shadow-[0_0_10px_var(--accent)]" />
            <span className="relative">Era for Creators</span>
          </CreatorsLink>
        </div>
        </m.div>

        <HeroScene
          className={`relative -z-10 mx-auto mt-6 h-[250px] max-w-md transition-opacity duration-1000 md:absolute md:inset-x-0 md:top-0 md:mt-0 md:h-[920px] md:max-w-none md:[mask-image:linear-gradient(to_bottom,black_82%,transparent)] ${live ? "opacity-100" : "opacity-0"}`}
        />

        <Circuit live={live} animate={live && !reduce} />
      </div>
    </section>
  );
}

function Circuit({ live, animate }: { live: boolean; animate: boolean }) {
  return (
    <div className={`relative mx-auto mt-6 max-w-5xl transition-opacity delay-500 duration-1000 md:mt-[19rem] ${live ? "opacity-100" : "opacity-0"}`}>
      <svg viewBox="0 0 1000 380" className="h-auto w-full overflow-visible" role="img" aria-label="Prompt, footage and brand flow into Era, which produces captions, motion graphics and your finished video.">
        <defs>
          <linearGradient id="chip-edge" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#c9d8ff" />
            <stop offset="0.5" stopColor="#3563f0" />
            <stop offset="1" stopColor="#14245e" />
          </linearGradient>
          <radialGradient id="chip-glow">
            <stop offset="0" stopColor="#3563f0" stopOpacity="0.55" />
            <stop offset="1" stopColor="#3563f0" stopOpacity="0" />
          </radialGradient>
          <filter id="pulse-blur" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>

        {/* Traces */}
        {nodes.map((n, i) => (
          <path key={n.label} id={`era-trace-${i}`} d={n.path} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" strokeLinecap="round" />
        ))}

        {/* Pulses: inbound ones run toward the chip, outbound ones away from it */}
        {animate &&
          nodes.map((n, i) => (
            <g key={`p-${n.label}`}>
              {[0, 1].map((k) => (
                <g key={k}>
                  <circle r="7" fill="#3563f0" opacity="0.75" filter="url(#pulse-blur)">
                    <animateMotion dur={`${n.dur}s`} begin={`${n.delay + k * n.dur * 0.5}s`} repeatCount="indefinite" calcMode="linear">
                      <mpath href={`#era-trace-${i}`} />
                    </animateMotion>
                  </circle>
                  <circle r="2.4" fill="#e3ecff">
                    <animateMotion dur={`${n.dur}s`} begin={`${n.delay + k * n.dur * 0.5}s`} repeatCount="indefinite" calcMode="linear">
                      <mpath href={`#era-trace-${i}`} />
                    </animateMotion>
                  </circle>
                </g>
              ))}
            </g>
          ))}

        {/* Chip */}
        <circle cx="500" cy="200" r="150" fill="url(#chip-glow)" className="motion-safe:animate-[chip-glow_3.2s_ease-in-out_infinite]" />
        {Array.from({ length: 5 }, (_, i) => (
          <g key={i} stroke="rgba(143,176,255,0.5)" strokeWidth="2" strokeLinecap="round">
            <line x1={448 + i * 26} y1="152" x2={448 + i * 26} y2="160" />
            <line x1={448 + i * 26} y1="240" x2={448 + i * 26} y2="248" />
          </g>
        ))}
        <rect x="430" y="160" width="140" height="80" rx="18" fill="#12141b" stroke="url(#chip-edge)" strokeWidth="1.5" />
        <rect x="438" y="168" width="124" height="64" rx="12" fill="none" stroke="rgba(255,255,255,0.06)" />
        <text x="500" y="209" textAnchor="middle" fontSize="30" fontWeight="600" letterSpacing="-1" fill="#fff" className="font-display">
          era
        </text>
        <text x="535" y="190" fontSize="9" fontWeight="600" fill="#ff5a1f">
          AI
        </text>

        {/* Tiles */}
        {nodes.map((n) => {
          const Icon = n.icon;
          return (
            <g key={`t-${n.label}`}>
              <rect x={n.x - 32} y={n.y - 32} width="64" height="64" rx="16" fill="#12141b" stroke="rgba(255,255,255,0.12)" />
              <rect x={n.x - 31} y={n.y - 31} width="62" height="30" rx="15" fill="rgba(255,255,255,0.03)" />
              <svg x={n.x - 12} y={n.y - 12} width="24" height="24" overflow="visible">
                <Icon className="text-white/85" strokeWidth={1.75} />
              </svg>
              <text x={n.x} y={n.y + 56} textAnchor="middle" fill="#a3abbd" className="text-[13px] max-sm:text-[24px]">
                {n.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
