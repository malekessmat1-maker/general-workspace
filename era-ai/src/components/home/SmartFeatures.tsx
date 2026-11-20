import type { ReactNode } from "react";
import { Reveal, RevealGroup, RevealItem } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { cn } from "@/lib/cn";

/**
 * What Era's editor decides for you. Every card is a code-drawn illustration and says so.
 */
export function SmartFeatures() {
  return (
    <section id="smart" aria-labelledby="smart-title" className="stage-dark defer-render section-y scroll-mt-16 border-t border-line bg-[#08080a] text-ink">
      <div className="container-era">
        <Reveal>
          <SectionHeader
            id="smart-title"
            eyebrow="Smart editing"
            title={
              <>
                It listens, watches <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">and cuts.</span>
              </>
            }
            lead="Era’s editor reads what you say and how you say it, then places every caption and graphic for you."
          />
        </Reveal>

        <RevealGroup as="ul" className="mt-12 grid gap-4 md:mt-16 md:grid-cols-2 lg:grid-cols-6" stagger={0.06}>
          <Card className="lg:col-span-3 lg:row-span-2" title="Captions that never cover the face" text="Captions find the free space around the speaker — beside the head, above it or below the chin — instead of sitting on top of the face." note="Illustration">
            <div aria-hidden className="mx-auto grid max-w-sm grid-cols-2 gap-3">
              {([["beside", "so many questions"], ["above", "the first steps"]] as const).map(([where, words]) => (
                <div key={where} className="relative aspect-[9/16] overflow-hidden rounded-[var(--radius-md)] bg-gradient-to-b from-white/[0.07] to-white/[0.02] ring-1 ring-white/10">
                  <span className="absolute left-1/2 top-[34%] size-[34%] -translate-x-1/2 rounded-full bg-white/[0.14]" />
                  <span className="absolute bottom-0 left-1/2 h-[38%] w-[78%] -translate-x-1/2 rounded-t-[45%] bg-white/[0.10]" />
                  <span className="absolute left-1/2 top-[34%] size-[34%] -translate-x-1/2 rounded-full border border-dashed border-accent/60" />
                  <span className={where === "beside" ? "absolute right-[6%] top-[38%] max-w-[34%] text-right text-[0.7rem] font-bold leading-tight text-white" : "absolute left-1/2 top-[18%] -translate-x-1/2 whitespace-nowrap text-[0.7rem] font-bold text-white"}>
                    {words.split(" ").map((w, i, a) => (i === a.length - 1 ? <span key={i} className="text-accent">{w}</span> : <span key={i}>{w} </span>))}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="lg:col-span-3" title="Graphics from your words" text="A question becomes a chat bubble, a list becomes a checklist, a name gets a name tag and a place gets its flag." note="Illustration">
            <ul className="grid gap-2 text-sm">
              {[
                ["“Have you ever wondered why…?”", <Bubble key="b" />],
                ["“Three things you need…”", <Checklist key="c" />],
                ["“I’m Sara, I run a bakery…”", <NameTag key="n" />],
                ["“…when I moved to Cairo”", <Place key="p" />],
              ].map(([said, shown], i) => (
                <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-[var(--radius-sm)] bg-white/[0.04] px-3 py-2">
                  <span className="truncate text-ink-2">{said}</span>
                  <span aria-hidden className="text-muted">→</span>
                  {shown}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="lg:col-span-3" title="Reactions to your expressions" text="A smile or a look of surprise is a moment: the editor can answer it with a punch-in or an emoji burst." note="Illustration">
            <div aria-hidden className="flex items-center justify-center gap-6 py-2">
              <span className="flex size-16 items-center justify-center rounded-full bg-white/[0.06] text-4xl">😮</span>
              <span className="text-muted">→</span>
              <span className="relative flex size-20 items-center justify-center rounded-2xl bg-white/[0.06] ring-2 ring-accent">
                <span className="text-3xl">🙂</span>
                <span className="absolute -right-3 -top-3 rotate-12 text-3xl">🤯</span>
              </span>
            </div>
          </Card>

          <Card className="lg:col-span-2" title="On the beat" text="Music is picked for the mood, and graphics land on its beats." note="Illustration">
            <div aria-hidden className="flex h-16 items-end gap-[3px]">
              {Array.from({ length: 28 }, (_, i) => (
                <i key={i} className={cn("flex-1 rounded-sm", i % 7 === 0 ? "bg-accent" : "bg-white/20")} style={{ height: `${30 + ((i * 37) % 70)}%` }} />
              ))}
            </div>
            <div aria-hidden className="mt-2 grid grid-cols-4 gap-[3px]">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="h-2 rounded-full bg-[var(--track-motion)]" />
              ))}
            </div>
          </Card>

          <Card className="lg:col-span-2" title="Story order across takes" text="Upload up to 15 clips. Era puts them in the order that tells the story — or keeps yours." note="Illustration">
            <div aria-hidden className="grid gap-2">
              <div className="flex gap-1.5">
                {[3, 1, 4, 2].map((n) => (
                  <span key={n} className="flex h-8 flex-1 items-center justify-center rounded-md bg-white/[0.06] font-mono text-xs text-muted">{n}</span>
                ))}
              </div>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((n) => (
                  <span key={n} className="flex h-8 flex-1 items-center justify-center rounded-md bg-[var(--track-footage)]/80 font-mono text-xs text-black">{n}</span>
                ))}
              </div>
            </div>
          </Card>

          <Card className="lg:col-span-2" title="Your language, either direction" text="Speak Arabic, Turkish, French, Spanish, Portuguese, Indonesian or English. Arabic captions read right to left." note="Illustration">
            <p aria-hidden dir="rtl" lang="ar" className="rounded-[var(--radius-sm)] bg-white/[0.04] px-3 py-3 text-center font-display text-2xl font-bold">
              ابدأ <span className="text-accent">الآن</span>
            </p>
          </Card>
        </RevealGroup>
      </div>
    </section>
  );
}

function Card({ title, text, note, className, children }: { title: string; text: string; note: string; className?: string; children: ReactNode }) {
  return (
    <RevealItem as="li" className={cn("flex flex-col gap-5 rounded-[var(--radius-lg)] border border-line bg-surface p-5 sm:p-6", className)}>
      <div>
        <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">{title}</h3>
        <p className="mt-2 text-ink-2">{text}</p>
      </div>
      <div className="mt-auto">
        {children}
        <p className="t-label mt-3 text-[10px] text-muted">{note}</p>
      </div>
    </RevealItem>
  );
}

const Bubble = () => <span className="rounded-2xl rounded-bl-sm bg-white px-2.5 py-1 text-xs font-semibold text-black">Why…?</span>;
const Checklist = () => (
  <span className="grid gap-0.5 rounded-md bg-white/90 px-2 py-1 text-[10px] font-semibold text-black">
    <span>✓ One</span>
    <span>✓ Two</span>
  </span>
);
const NameTag = () => <span className="rounded bg-accent px-2 py-1 text-[11px] font-bold text-on-accent">SARA · Baker</span>;
const Place = () => <span className="rounded-full bg-white/90 px-2 py-1 text-xs font-semibold text-black">🇪🇬 Cairo</span>;
