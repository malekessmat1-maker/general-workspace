"use client";
import { SplitReveal, Rise } from "@/components/ui/Reveal";
import { ArtCanvas } from "./ArtCanvas";

// Reference-1 inspired band: two rounded pills joined with concave fillets.
const BAND_PATH =
  "M135,0 H700 A100,100 0 0 1 800,100 V130 A70,70 0 0 0 870,200 H1070 A130,130 0 0 1 1070,460 H690 A130,130 0 0 1 560,330 A60,60 0 0 0 500,270 H135 A135,135 0 0 1 135,0 Z";
const MASK = `url("data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 460' preserveAspectRatio='none'><path d='${BAND_PATH}' fill='black'/></svg>`,
)}")`;

const PILLARS = [
  { k: "Creative execution", v: "Editors and motion designers who care about every cut." },
  { k: "Visual storytelling", v: "Structure, pacing and design that make ideas land." },
  { k: "Modern workflows", v: "A production pipeline coordinated by BOOST, reviewed by people." },
];

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-24 bg-white px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <p className="eyebrow mb-6">About POWER · 08</p>
        <SplitReveal
          as="h2"
          text="Great content shouldn't be held back by the editing process."
          className="display max-w-5xl text-[clamp(2.4rem,6.4vw,5.8rem)]"
          bold={["editing", "process."]}
        />

        <div className="relative mt-14 md:mt-20">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[28px] sm:aspect-[1200/460] sm:rounded-none" style={{ WebkitMaskImage: MASK, maskImage: MASK, WebkitMaskSize: "100% 100%", maskSize: "100% 100%" }}>
            <ArtCanvas kind="ribbons" seed={42} label="Abstract crimson and chrome motion artwork" />
          </div>
          {/* text that lives in the negative space of the band, like the reference */}
          <div className="pointer-events-none absolute right-[3%] top-[4%] hidden w-[28%] sm:block">
            <p className="text-[clamp(1.1rem,1.8vw,1.6rem)] font-medium leading-tight tracking-[-0.03em]">Made by a studio obsessed with visual quality.</p>
          </div>
          <div className="pointer-events-none absolute bottom-[6%] left-[3%] hidden w-[36%] sm:block">
            <p className="text-[14px] leading-relaxed text-stone">Artwork rendered live in your browser — a small demonstration of the craft.</p>
          </div>
        </div>

        <div className="mt-16 grid gap-10 md:mt-24 md:grid-cols-[1fr_1.2fr] md:gap-16">
          <Rise>
            <p className="text-[clamp(1.25rem,2vw,1.6rem)] font-medium leading-snug tracking-[-0.03em]">
              Most creators and brands have more ideas than time. Editing is where good content stalls — hours of footage, endless timelines, and a publishing schedule that slips. POWER exists to remove that bottleneck.
            </p>
          </Rise>
          <Rise delay={0.1}>
            <p className="text-[16px] leading-relaxed text-stone">
              We combine creative execution, strong visual storytelling and modern production workflows so you can publish quality content consistently. You bring the ideas or the footage. We bring the edit, the motion, the strategy and — where your package includes it — the publishing. Bold work, delivered with care, without you living inside an editing timeline.
            </p>
            <div className="mt-10 divide-y divide-line border-y border-line">
              {PILLARS.map((p) => (
                <div key={p.k} className="grid gap-1 py-5 sm:grid-cols-[200px_1fr] sm:gap-6">
                  <p className="text-[15px] font-medium">{p.k}</p>
                  <p className="text-[15px] text-stone">{p.v}</p>
                </div>
              ))}
            </div>
          </Rise>
        </div>

        {/* Slim, intentional slot for future team photography (no fake people). */}
        <div className="mt-16 flex flex-col items-start justify-between gap-3 rounded-[22px] bg-paper px-6 py-5 hairline sm:flex-row sm:items-center md:mt-20">
          <p className="text-[14px] text-char">
            <span className="font-medium text-ink">The studio behind POWER.</span> Team &amp; studio photography is coming soon.
          </p>
          <span className="eyebrow">Coming soon</span>
        </div>
      </div>
    </section>
  );
}
