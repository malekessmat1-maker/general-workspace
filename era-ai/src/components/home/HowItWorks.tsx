import { FileVideo, MessageSquareText, Sparkles } from "lucide-react";
import { RevealGroup, RevealItem, Reveal } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ButtonLink } from "@/components/ui/Button";

const STEPS = [
  {
    icon: FileVideo,
    title: "Drop in your clips",
    text: "One take or a whole shoot — up to 20 clips. Era puts them in story order, or keeps the order you set.",
    track: ["bg-[var(--track-footage)] w-[34%]", "bg-[var(--track-footage)] w-[18%]", "bg-[var(--track-footage)] w-[26%]"],
  },
  {
    icon: MessageSquareText,
    title: "Say what you want",
    text: "One sentence is enough: “a 30-second hype trailer”, “podcast clip with captions”. Pick a style, or let Era choose.",
    track: ["bg-[var(--track-captions)] w-[22%]", "bg-[var(--track-captions)] w-[30%]", "bg-[var(--track-captions)] w-[16%]"],
  },
  {
    icon: Sparkles,
    title: "Get the finished edit",
    text: "Cuts, captions, graphics and music, ending on your logo. Ask for changes in the chat until it’s right.",
    track: ["bg-[var(--track-motion)] w-[40%]", "bg-[var(--track-motion)] w-[20%]", "bg-[var(--track-motion)] w-[28%]"],
  },
] as const;

/** Three steps, on one screen. Replaces the 560svh scroll-through (EditStack) on the homepage. */
export function HowItWorks() {
  return (
    <section id="process" aria-labelledby="process-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <Reveal>
          <SectionHeader id="process-title" eyebrow="How it works" title="Three steps. No timeline." lead="You describe the video; Era’s editor makes the hundreds of small decisions an edit needs." />
        </Reveal>
        <RevealGroup as="ol" className="mt-12 grid gap-4 md:mt-16 md:grid-cols-3" stagger={0.08}>
          {STEPS.map((s, i) => (
            <RevealItem as="li" key={s.title} className="flex flex-col rounded-[var(--radius-lg)] border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <span className="flex size-11 items-center justify-center rounded-full bg-raised text-accent-ink ring-1 ring-line">
                  <s.icon className="size-5" aria-hidden />
                </span>
                <span className="t-label text-muted">0{i + 1}</span>
              </div>
              <h3 className="t-h3 mt-6 font-display font-semibold tracking-[-0.02em]">{s.title}</h3>
              <p className="mt-2 text-ink-2">{s.text}</p>
              <div aria-hidden className="mt-auto flex gap-1.5 pt-8">
                {s.track.map((t, j) => (
                  <i key={j} className={`h-2 rounded-full ${t}`} />
                ))}
              </div>
            </RevealItem>
          ))}
        </RevealGroup>
        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink href="#create" arrow>
            Try it now
          </ButtonLink>
          <ButtonLink href="/style-lab" variant="outline">
            Not sure what style? Take the style test
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
