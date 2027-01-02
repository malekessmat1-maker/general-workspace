import Image from "next/image";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { CINEMATIC_STYLES } from "@/lib/epoch/editing";

export const CINEMATIC_NOTE = "Rendered by Era’s editor · spec clip of a public interview · footage © its creator · not affiliated";

/**
 * The three cinematic levels (Epoch style packs cinematic_light / _medium / _complex). Each card shows a real frame
 * Era's editor rendered in that style on the same 12-second spec clip (public/work/cinematic). Used on the homepage
 * and on /styles.
 */
export function CinematicStyles() {
  return (
    <section id="cinematic" aria-labelledby="cinematic-title" className="stage-dark defer-render section-y scroll-mt-16 border-t border-line bg-[#08080a] text-ink">
      <div className="container-era">
        <Reveal>
          <SectionHeader
            id="cinematic-title"
            eyebrow="Cinematic styles"
            title={
              <>
                Three levels of <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">cinematic.</span>
              </>
            }
            lead="The look of a premium interview edit, made by Era’s editor. Pick Light, Medium or Complex in the style library, or write “a cinematic complex edit” in your message. Headlines and cards are placed from your words and never cover your face."
          />
        </Reveal>

        <RevealGroup as="ul" className="mt-12 grid gap-4 md:mt-16 lg:grid-cols-3" stagger={0.06}>
          {CINEMATIC_STYLES.map((c, i) => (
            <RevealItem as="li" key={c.id} className="flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
              <div className="relative aspect-video">
                <Image src={c.image} alt={`A frame of a talking-head interview edited in the ${c.name} style`} fill sizes="(min-width: 1024px) 400px, 100vw" className="object-cover" />
              </div>
              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <p className="t-label text-[10px] text-accent">
                  Level {i + 1} · {c.level}
                </p>
                <h3 className="mt-2 font-display text-xl font-semibold tracking-[-0.02em]">{c.name}</h3>
                <p className="mt-2 text-ink-2">{c.line}</p>
                <ul aria-label={`What ${c.name} adds`} className="mt-4 flex flex-wrap gap-1.5">
                  {c.adds.map((a) => (
                    <li key={a} className="rounded-md border border-line bg-white/[0.04] px-2 py-0.5 text-xs text-muted">
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            </RevealItem>
          ))}
        </RevealGroup>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <p className="t-label text-[10px] text-muted">{CINEMATIC_NOTE}</p>
          <ButtonLink href="/chat" arrow>
            Try a cinematic edit
          </ButtonLink>
        </div>
        <p className="mt-4 max-w-3xl text-sm text-muted">
          Cutaways only ever use b-roll you upload. Without b-roll, Era uses focus moments and cards instead. Cards show what you actually say — Era doesn’t invent facts for your video.
        </p>
      </div>
    </section>
  );
}
