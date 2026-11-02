"use client";

import { type MotionValue, m, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { cn } from "@/lib/cn";

const STEPS = [
  { name: "The raw clip", text: "You upload your footage as it is, pauses and retakes and all. Your style answers become the brief." },
  { name: "The cut", text: "Dead air, breaths and retakes come out. The strongest moment moves to the front as the hook." },
  { name: "The grade", text: "Colour is balanced and graded, so every shot feels like it belongs to the same film." },
  { name: "Captions", text: "Word-by-word captions in the look you picked, timed to the speed you set, with the key word highlighted." },
  { name: "Motion", text: "Pop-ups, callouts and punch-in zooms land on the beat, in your palette, never covering what matters." },
  { name: "Delivered", text: "All of it flattens into one finished edit in 16:9, 9:16 and 1:1, ready to post." },
];

const LAYERS = STEPS.length - 1;
/** Scroll points where each layer is in the spotlight. */
const at = (i: number) => 0.2 + (i / (LAYERS - 1)) * 0.52;

function Layer({ i, p, label, children, className }: { i: number; p: MotionValue<number>; label: string; children: React.ReactNode; className?: string }) {
  const c = at(i);
  // Layers spread apart in 3D, the active one lifts, then all of them flatten together.
  const z = useTransform(p, [0, 0.1, c - 0.07, c, c + 0.07, 0.8, 0.93], [0, (i - 2) * 70, (i - 2) * 70, (i - 2) * 70 + 46, (i - 2) * 70, (i - 2) * 70, 0]);
  const opacity = useTransform(p, [0, 0.1, c - 0.1, c, 0.8, 0.93], [i === 0 ? 1 : 0, i === 0 ? 1 : 0.2, i === 0 ? 1 : 0.2, 1, 1, 1]);
  const tag = useTransform(p, [c - 0.07, c, c + 0.07], [0, 1, 0]);
  return (
    <m.div style={{ z, opacity }} className={cn("absolute inset-0 rounded-[var(--radius-md)]", className)}>
      {children}
      <m.span style={{ opacity: tag }} className="absolute -left-2 top-3 -translate-x-full whitespace-nowrap rounded-full bg-accent px-3 py-1 font-mono text-xs text-on-accent">
        {label}
      </m.span>
    </m.div>
  );
}

/**
 * How an edit is built, taken apart. A real frame explodes into the layers of an Era edit as you scroll;
 * each one lifts and explains itself, then they flatten and the finished clip starts playing.
 */
export function EditStack() {
  const root = useRef<HTMLElement>(null);
  const finished = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const [active, setActive] = useState(0);
  const { scrollYProgress: p } = useScroll({ target: root, offset: ["start start", "end end"] });

  const rotateX = useTransform(p, [0, 0.1, 0.8, 0.93], [0, 56, 56, 0]);
  const rotateZ = useTransform(p, [0, 0.1, 0.8, 0.93], [0, -32, -32, 0]);
  const scale = useTransform(p, [0, 0.1, 0.8, 0.93], [1, 0.74, 0.74, 1]);
  const finalOpacity = useTransform(p, [0.9, 0.95], [0, 1]);

  useMotionValueEvent(p, "change", (v) => {
    const next = v > 0.84 ? LAYERS : Math.max(0, Math.min(LAYERS - 1, Math.round(((v - 0.2) / 0.52) * (LAYERS - 1))));
    setActive(next);
  });

  useEffect(() => {
    const el = finished.current;
    if (!el || reduced) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? el.play().catch(() => {}) : el.pause()), { threshold: 0.1 });
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  if (reduced) {
    return (
      <section id="process" aria-labelledby="process-title" className="stage-dark section-y scroll-mt-16 bg-[#08080a] text-white">
        <div className="container-era">
          <Eyebrow>How it works</Eyebrow>
          <h2 id="process-title" className="t-h2 mt-3">The anatomy of an Era edit.</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.name}><p className="font-semibold">{s.name}</p><p className="mt-1 text-white/70">{s.text}</p></li>
            ))}
          </ol>
        </div>
      </section>
    );
  }

  return (
    <section ref={root} id="process" aria-labelledby="process-title" className="stage-dark relative h-[560svh] scroll-mt-16 bg-[#08080a] text-white">
      <div className="sticky top-0 grid h-svh grid-rows-[auto_minmax(0,1fr)] overflow-hidden pt-[84px] lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:grid-rows-1 lg:pt-[68px]">
        <div className="relative z-10 flex flex-col justify-center gap-5 px-4 lg:pl-[max(2.5rem,calc((100vw-1360px)/2+2.5rem))] lg:pr-4">
          <div>
            <Eyebrow>How it works</Eyebrow>
            <h2 id="process-title" className="mt-3 font-display text-[clamp(1.75rem,3.4vw,3.25rem)] font-semibold leading-[1.02] tracking-[-0.035em]">
              The anatomy of an <span className="font-serif font-normal italic text-accent [font-variation-settings:normal]">Era edit.</span>
            </h2>
          </div>
          <div aria-live="polite" className="min-h-[6.5rem] lg:min-h-[9rem]">
            <p className="t-label text-accent">0{active + 1} / 0{STEPS.length}</p>
            <p className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em]">{STEPS[active].name}</p>
            <p className="mt-2 text-white/75">{STEPS[active].text}</p>
          </div>
          <ol aria-hidden className="hidden gap-1.5 lg:flex">
            {STEPS.map((s, i) => (
              <li key={s.name} className={cn("h-1 flex-1 rounded-full transition-colors duration-300", i <= active ? "bg-accent" : "bg-white/15")} />
            ))}
          </ol>
        </div>

        <div className="relative flex min-h-0 items-center justify-center overflow-hidden px-4 [perspective:1600px]">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_46%_at_50%_50%,rgba(255,90,31,0.2),transparent_72%)]" />
          <m.div style={{ rotateX, rotateZ, scale }} className="relative aspect-video w-full max-w-[min(980px,142svh)] [transform-style:preserve-3d]">
            <Layer i={0} p={p} label="Footage" className="overflow-visible">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/samples/captions/shot.webp" alt="" className="size-full rounded-[var(--radius-md)] object-cover [filter:saturate(0.55)_contrast(0.86)_brightness(1.05)]" />
            </Layer>
            <Layer i={1} p={p} label="The cut" className="flex items-end p-[3%]">
              <div className="flex h-[17%] w-full gap-1 rounded-md bg-black/70 p-1.5 ring-1 ring-white/20 backdrop-blur-sm">
                {[22, 6, 26, 5, 18, 4, 19].map((w, i) => (
                  <i key={i} style={{ flex: w }} className={cn("rounded-[3px]", i % 2 ? "bg-[repeating-linear-gradient(135deg,rgba(255,59,48,0.55)_0_5px,transparent_5px_10px)] ring-1 ring-red-400/50" : "bg-[#33a79a]")} />
                ))}
              </div>
            </Layer>
            <Layer i={2} p={p} label="The grade" className="bg-[linear-gradient(120deg,rgba(0,120,160,0.42),rgba(255,120,40,0.28))] mix-blend-soft-light ring-1 ring-white/30">
              <span />
            </Layer>
            <Layer i={3} p={p} label="Captions" className="flex items-end justify-center pb-[8%]">
              <p className="rounded-lg bg-black/70 px-[3%] py-[1.2%] font-display text-[clamp(1rem,3.4vw,2.75rem)] font-bold tracking-[-0.02em]">
                what your <span className="text-[#ffd400]">captions</span>
              </p>
            </Layer>
            <Layer i={4} p={p} label="Motion">
              <span className="absolute left-[5%] top-[8%] rotate-[-4deg] rounded-md bg-accent px-[2%] py-[0.8%] font-display text-[clamp(0.8rem,2.2vw,1.75rem)] font-bold text-on-accent shadow-xl">3 QUICK TIPS</span>
              <span className="absolute right-[6%] top-[34%] rounded-full bg-white px-[2%] py-[0.8%] text-[clamp(0.65rem,1.4vw,1.1rem)] font-semibold text-black shadow-xl">Key point</span>
            </Layer>
            <m.div style={{ opacity: finalOpacity, z: 1 }} className="absolute inset-0 overflow-hidden rounded-[var(--radius-md)] shadow-[0_50px_120px_-40px_rgba(255,90,31,0.5)] ring-1 ring-white/15">
              <video ref={finished} src="/samples/captions/blue-shine.mp4" poster="/samples/captions/blue-shine.webp" muted loop playsInline preload="none" aria-label="The finished edit, with captions" className="size-full object-cover" />
            </m.div>
          </m.div>
        </div>
      </div>
    </section>
  );
}
