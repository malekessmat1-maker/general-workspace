import { Composer } from "@/components/create/Composer";
import { ButtonLink } from "@/components/ui/Button";

/** Closing call to action with the real composer, so the homepage ends in the product. */
export function FinalCta({ studio = false }: { studio?: boolean }) {
  return (
    <section aria-labelledby="final-cta-title" className="stage-dark relative isolate overflow-hidden bg-bg text-ink">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(70%_60%_at_80%_0%,rgba(47,81,65,0.55),transparent_70%)]" />
      <div className="container-era section-y grid gap-12 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <p className="t-label text-champagne">06 — Your turn</p>
          <h2 id="final-cta-title" className="t-headline mt-6">
            Bring the footage. <em className="italic text-champagne">We’ll bring the motion.</em>
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-2">Describe a video or attach your clips. Your saved style comes with you.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/style-lab" variant="outline">
              Take the Style Test first
            </ButtonLink>
          </div>
        </div>
        <div className="lg:col-span-7">
          <Composer variant="hero" studio={studio} />
        </div>
      </div>
    </section>
  );
}
