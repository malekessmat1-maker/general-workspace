import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { SPEC_LABEL, beforeAfterPairs } from "@/content/work";
import { BeforeAfter } from "./BeforeAfter";

/** Two more frame-locked before/afters: what changes between the recording and the finished edit. */
export function BeforeAfterSection() {
  const [wide, tall] = beforeAfterPairs;
  return (
    <section id="before-after" aria-labelledby="before-after-title" className="stage-dark defer-render section-y scroll-mt-16 border-t border-line bg-[#0b0b0c] text-ink">
      <div className="container-era">
        <Reveal>
          <SectionHeader
            id="before-after-title"
            eyebrow="Before / after"
            title="The same seconds, raw and finished."
            lead="Cuts, captions, graphics, B-roll and a grade. Drag the divider to see what a finished edit adds to a plain recording."
          />
        </Reveal>
        <div className="mt-12 grid items-start gap-8 md:mt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:gap-10">
          {[wide, tall].map((p) => (
            <figure key={p.edit} className={p.aspect === "9:16" ? "mx-auto w-full max-w-[20rem]" : ""}>
              <div className="overflow-hidden rounded-[var(--radius-lg)] ring-1 ring-white/12">
                <BeforeAfter raw={p.raw} edit={p.edit} aspect={p.aspect} sliderLabel={`Compare: ${p.title}`} />
              </div>
              <figcaption className="mt-3">
                <span className="block font-display text-lg font-semibold tracking-[-0.02em]">{p.title}</span>
                <span className="mt-1 block text-xs text-muted">
                  {SPEC_LABEL} · {p.credit} · edited by POWER studio
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
