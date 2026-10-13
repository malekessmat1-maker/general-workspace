import { ButtonLink } from "@/components/ui/Button";

export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="relative overflow-hidden bg-screen text-screen-ink">
      <div aria-hidden className="plate-dusk absolute inset-0 opacity-70" />
      <div className="container-era relative section-y">
        <h2 id="final-cta-title" className="t-display max-w-5xl">
          Your first video <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">starts here.</span>
        </h2>
        <p className="mt-8 max-w-xl text-lg leading-relaxed text-white/85">
          Start from an idea, your footage or a graphic. You’ll see the cost before anything is charged.
        </p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/create" size="lg" arrow>
            Create your first video
          </ButtonLink>
          <ButtonLink href="/style-lab" size="lg" variant="outline" className="border-white/30 text-white hover:border-white hover:bg-white/10">
            Take the Style Test
          </ButtonLink>
          <ButtonLink href="/pricing" size="lg" variant="ghost" className="text-white hover:bg-white/10">
            See pricing
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
