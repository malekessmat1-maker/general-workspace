"use client";
import { SplitReveal, Rise } from "@/components/ui/Reveal";

const PILLARS = [
  { k: "Creative execution", v: "Editors and motion designers who care about every cut." },
  { k: "Visual storytelling", v: "Structure, pacing and design that make ideas land." },
  { k: "Modern workflows", v: "A production pipeline coordinated by BOOST, reviewed by people." },
];

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-24 bg-crimson px-4 py-24 text-white sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <p className="eyebrow mb-6 !text-white/75">About POWER · 08</p>
        <SplitReveal
          as="h2"
          text="Great content shouldn't be held back by the editing process."
          className="display max-w-6xl text-[clamp(2.6rem,7.4vw,7rem)]"
          bold={["editing", "process."]}
        />

        <div className="mt-10 flex flex-wrap justify-between gap-x-10 gap-y-2 border-t border-white/30 pt-5 text-[clamp(1.05rem,1.6vw,1.4rem)] font-medium tracking-[-0.02em]">
          <p>Made by a studio obsessed with visual quality.</p>
          <p>POWER — Create better. Grow faster.</p>
        </div>

        <div className="mt-16 grid gap-10 md:mt-24 md:grid-cols-[1fr_1.2fr] md:gap-16">
          <Rise>
            <p className="text-[clamp(1.25rem,2vw,1.6rem)] font-medium leading-snug tracking-[-0.03em]">
              Most creators and brands have more ideas than time. Editing is where good content stalls — hours of footage, endless timelines, and a publishing schedule that slips. POWER exists to remove that bottleneck.
            </p>
          </Rise>
          <Rise delay={0.1}>
            <p className="text-[16px] leading-relaxed text-white/85">
              We combine creative execution, strong visual storytelling and modern production workflows so you can publish quality content consistently. You bring the ideas or the footage. We bring the edit, the motion, the strategy and — where your package includes it — the publishing. Bold work, delivered with care, without you living inside an editing timeline.
            </p>
            <div className="mt-10 divide-y divide-white/25 border-y border-white/25">
              {PILLARS.map((p) => (
                <div key={p.k} className="grid gap-1 py-5 sm:grid-cols-[200px_1fr] sm:gap-6">
                  <p className="text-[15px] font-medium">{p.k}</p>
                  <p className="text-[15px] text-white/85">{p.v}</p>
                </div>
              ))}
            </div>
          </Rise>
        </div>

        {/* Slim, intentional slot for future team photography (no fake people). */}
        <div className="mt-16 flex flex-col items-start justify-between gap-3 rounded-[22px] bg-black/15 px-6 py-5 sm:flex-row sm:items-center md:mt-20">
          <p className="text-[14px] text-white/85">
            <span className="font-medium text-white">The studio behind POWER.</span> Team &amp; studio photography is coming soon.
          </p>
          <span className="eyebrow !text-white/75">Coming soon</span>
        </div>
      </div>
    </section>
  );
}
