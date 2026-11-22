import Link from "next/link";
import { HeroComposer } from "./HeroComposer";
import { HeroShowcase } from "./HeroShowcase";

/**
 * Homepage opening: the showcase, then the real prompt box on its own band so marketing motion never sits behind the
 * text box.
 */
export function Hero({ studio = false }: { studio?: boolean }) {
  return (
    <>
      <HeroShowcase />
      <section id="create" aria-labelledby="create-title" className="stage-dark scroll-mt-16 border-t border-white/[0.06] bg-[#0b0b0c] text-ink">
        <div className="container-era py-14 md:py-20">
          <div className="mx-auto max-w-3xl">
            <h2 id="create-title" className="font-display text-2xl font-semibold tracking-[-0.03em] md:text-3xl">
              What are we making?
            </h2>
            <p className="mt-2 text-stage-muted">Describe the video. Attach footage if you have some.</p>
            <div className="mt-6">
              <HeroComposer studio={studio} />
            </div>
            <p className="mt-5 text-sm text-stage-muted">
              Not sure what look you want?{" "}
              <Link href="/style-lab" className="text-ink underline decoration-white/30 underline-offset-4 hover:decoration-white">
                Take the two-minute style test
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
