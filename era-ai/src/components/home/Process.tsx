import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeader } from "@/components/ui/SectionHeader";

const steps = [
  {
    n: "1",
    title: "Set your style",
    body: "Pick caption type, animation, motion types and a template in the Style Test. Every option plays live, so you choose by watching.",
    href: "/style-lab",
    cta: "Take the Style Test",
  },
  {
    n: "2",
    title: "Add footage or an idea",
    body: "Upload your clips, or describe the video you want. Your style brief travels with the project, with any notes for the edit.",
    href: "/create",
    cta: "Open Create",
  },
  {
    n: "3",
    title: "Review and download",
    body: "Follow progress in My projects. When your video is ready, preview it, ask for changes, and download the file.",
    href: "/projects",
    cta: "See My projects",
  },
] as const;

export function Process() {
  return (
    <section id="how" aria-labelledby="how-title" className="section-y scroll-mt-16 border-t border-line bg-surface">
      <div className="container-era">
        <SectionHeader id="how-title" code="02" eyebrow="How it works" title="Three steps from raw clip to finished edit." />
        <ol className="mt-14 grid gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line md:grid-cols-3">
          {steps.map((s) => (
            <li key={s.n} className="flex flex-col bg-raised p-7 md:p-8">
              <span className="font-serif text-6xl leading-none text-highlight-ink" aria-hidden>
                {s.n}
              </span>
              <h3 className="t-h3 mt-8">
                <span className="sr-only">Step {s.n}: </span>
                {s.title}
              </h3>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-2">{s.body}</p>
              <Link href={s.href} className="group mt-auto inline-flex items-center gap-1.5 pt-8 text-sm font-medium">
                {s.cta}
                <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
