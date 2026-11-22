import { ButtonLink } from "@/components/ui/Button";

/** The last screen of the homepage: one sentence, one action. */
export function FinalCta() {
  return (
    <section aria-labelledby="final-cta-title" className="stage-dark relative isolate overflow-hidden border-t border-line bg-[#08080a] text-ink">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(45%_60%_at_50%_100%,rgba(255,90,31,0.14),transparent_70%)]" />
      <div className="container-era section-y flex flex-col items-center text-center">
        <h2 id="final-cta-title" className="t-display max-w-4xl">
          Your next upload <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">moves.</span>
        </h2>
        <p className="t-lead mt-6 max-w-xl text-ink-2">Drop in your footage, say what you want, and post the finished edit.</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/chat" size="lg" arrow>
            Start creating
          </ButtonLink>
          <ButtonLink href="/pricing" size="lg" variant="ghost">
            See pricing
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
