import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeader } from "@/components/ui/SectionHeader";

const steps = [
  {
    n: "01",
    title: "Set your style",
    body: "A six-step test: caption look, caption animation, colour and size, motion type, look, palette. Every option plays a live example, so you choose by seeing — not by guessing what a word means.",
    href: "/style-lab",
    cta: "Take the style test",
  },
  {
    n: "02",
    title: "Drop in your footage",
    body: "Drag your clips into the uploader. Your saved style travels with them as the brief, together with any notes — timestamps, links, things to cut.",
    href: "/upload",
    cta: "Open the uploader",
  },
  {
    n: "03",
    title: "Pay in credits, get the edit",
    body: "Credits cover the work, priced by length and how much motion you chose. Buy a pack once and spend it across as many videos as it covers.",
    href: "/pricing",
    cta: "See credit packs",
  },
] as const;

export function Process() {
  return (
    <section id="process" aria-labelledby="process-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era">
        <SectionHeader
          id="process-title"
          code="00:01"
          eyebrow="How it works"
          title={<>Three moves from raw clip to finished edit.</>}
          lead="The slow part of hiring an editor is explaining what you want. We turned that into a test you can finish on a coffee break."
        />
        <ol className="mt-14 border-t border-line-strong md:mt-20">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.n} delay={i * 0.06} className="border-b border-line">
              <div className="grid gap-4 py-8 md:grid-cols-12 md:gap-8 md:py-10">
                <span className="font-display text-5xl font-semibold leading-none tracking-[-0.04em] text-accent-ink md:col-span-2 md:text-7xl">{s.n}</span>
                <h3 className="t-h3 md:col-span-3 md:pt-2">{s.title}</h3>
                <p className="max-w-xl text-[1.0625rem] leading-relaxed text-ink-2 md:col-span-5 md:pt-2">{s.body}</p>
                <div className="md:col-span-2 md:pt-2 md:text-right">
                  <Link href={s.href} className="group inline-flex items-center gap-2 py-2 text-[0.9375rem] font-medium text-ink underline decoration-line-strong underline-offset-[6px] transition-colors hover:decoration-accent">
                    {s.cta}
                    <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
