import Image from "next/image";
import { REEL_MIXED, reelPoster } from "@/components/home/cinema/reel";
import { ButtonLink } from "@/components/ui/Button";
import { Parallax } from "@/components/ui/Parallax";
import { RevealGroup, RevealItem } from "@/components/ui/Reveal";

export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="relative isolate overflow-hidden bg-screen text-screen-ink">
      <Parallax speed={90} className="absolute -inset-y-24 inset-x-0 -z-10">
        <div className="plate-dusk absolute inset-0 opacity-70" />
      </Parallax>
      {/* Real edits, tilted back into the dark behind the headline */}
      <div aria-hidden className="absolute inset-y-[-10%] right-[-12%] -z-10 grid w-[70%] rotate-[-6deg] grid-cols-4 gap-3 opacity-35 [mask-image:linear-gradient(90deg,transparent,#000_45%)]">
        {REEL_MIXED.slice(4, 16).map((id) => (
          <div key={id} className="relative aspect-[9/16] overflow-hidden rounded-[var(--radius-md)]">
            <Image src={reelPoster(id)} alt="" fill sizes="18vw" className="object-cover" />
          </div>
        ))}
      </div>
      {/* Drifting light behind the headline */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="glow-orb right-[-8%] top-[-20%] size-[36rem] bg-[radial-gradient(closest-side,rgba(255,90,31,0.35),transparent)]" />
        <div className="glow-orb glow-orb-b bottom-[-30%] left-[20%] size-[40rem] bg-[radial-gradient(closest-side,rgba(106,92,245,0.3),transparent)]" />
      </div>
      <RevealGroup as="div" className="container-era relative section-y" stagger={0.1}>
        <RevealItem as="div">
          <p className="t-label text-white/60">00:07 — Your turn</p>
        </RevealItem>
        <RevealItem as="div">
          <h2 id="final-cta-title" className="t-display mt-6 max-w-5xl">
            Your next upload <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">moves.</span>
          </h2>
        </RevealItem>
        <RevealItem as="div">
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/75">
            Two minutes to set your style. Then drag in your footage and we take it from there.
          </p>
        </RevealItem>
        <RevealItem as="div" className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/style-lab" size="lg" arrow>
            Take the style test
          </ButtonLink>
          <ButtonLink href="/upload" size="lg" variant="outline" className="border-white/30 text-white hover:border-white hover:bg-white/10">
            Upload footage
          </ButtonLink>
          <ButtonLink href="/pricing" size="lg" variant="ghost" className="text-white hover:bg-white/10">
            See pricing
          </ButtonLink>
        </RevealItem>
      </RevealGroup>
    </section>
  );
}
