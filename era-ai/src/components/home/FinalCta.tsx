import { ButtonLink } from "@/components/ui/Button";

export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="relative overflow-hidden bg-screen text-screen-ink">
      <div aria-hidden className="plate-dusk absolute inset-0 opacity-70" />
      <div className="container-era relative section-y">
        <p className="t-label text-white/60">00:07 — Your turn</p>
        <h2 id="final-cta-title" className="t-display mt-6 max-w-5xl">
          Your next upload <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">moves.</span>
        </h2>
        <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/75">
          Two minutes to set your style. Then drag in your footage and we take it from there.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/style-lab" size="lg" arrow>
            Take the style test
          </ButtonLink>
          <ButtonLink href="/upload" size="lg" variant="outline" className="border-white/30 text-white hover:border-white hover:bg-white/10">
            Upload footage
          </ButtonLink>
          <ButtonLink href="/pricing" size="lg" variant="ghost" className="text-white hover:bg-white/10">
            See pricing
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
