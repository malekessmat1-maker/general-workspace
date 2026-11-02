"use client";

import { m, useScroll, useSpring, useTransform, useVelocity } from "motion/react";
import { useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/useMedia";
import { ReelClip } from "./ReelClip";
import { REEL_MIXED, type ReelId } from "./reel";

const ROW_A = REEL_MIXED.filter((_, i) => i % 2 === 0);
const ROW_B = REEL_MIXED.filter((_, i) => i % 2 === 1);

function Row({ ids, from, to, skew, reduced }: { ids: ReelId[]; from: string; to: string; skew: ReturnType<typeof useTransform<number, number>>; reduced: boolean; }) {
  const root = useRef<HTMLUListElement>(null);
  const { scrollYProgress } = useScroll({ target: root, offset: ["start end", "end start"] });
  const x = useTransform(scrollYProgress, [0, 1], [from, to]);
  return (
    <m.ul ref={root} style={reduced ? undefined : { x, skewX: skew }} className="flex w-max gap-3 md:gap-5">
      {ids.map((id) => (
        <li key={id} className="w-[34vw] max-w-[260px] shrink-0 overflow-hidden rounded-[var(--radius-md)] ring-1 ring-white/10 md:w-[17vw]">
          <ReelClip id={id} label="Sample edit made with Era" />
        </li>
      ))}
    </m.ul>
  );
}

/** Two rows of real edits that slide against each other and lean into the speed of your scroll. */
export function MadeWithWall() {
  const reduced = usePrefersReducedMotion();
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 300 });
  const skew = useTransform(velocity, [-2500, 2500], [-5, 5], { clamp: true });

  return (
    <section aria-labelledby="made-title" className="relative overflow-hidden bg-[#08080a] py-20 text-white md:py-32">
      <div className="container-era flex flex-wrap items-end justify-between gap-4">
        <h2 id="made-title" className="t-h1">Made with <span className="font-serif font-normal italic text-accent [font-variation-settings:normal]">Era.</span></h2>
        <p className="max-w-sm text-white/70">Sample edits from our library: creator shorts, launches, explainers and local businesses.</p>
      </div>
      <div className="mt-12 grid gap-3 [perspective:1600px] md:mt-16 md:gap-5">
        <div className="grid gap-3 md:gap-5 md:[transform:rotateX(7deg)]">
          <Row ids={ROW_A} from="-6%" to="-34%" skew={skew} reduced={reduced} />
          <Row ids={ROW_B} from="-36%" to="-8%" skew={skew} reduced={reduced} />
        </div>
      </div>
    </section>
  );
}
