import { Plus } from "lucide-react";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { faqs } from "@/content/faq";
import { site } from "@/content/site";

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="defer-render section-y scroll-mt-16 border-t border-line">
      <div className="container-era grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeader id="faq-title" eyebrow="Questions" title="Before you upload." className="lg:grid-cols-1" />
          <p className="mt-6 text-ink-2">
            Something not covered here?{" "}
            <a href={`mailto:${site.contactEmail}`} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-accent">
              Email us
            </a>
            .
          </p>
        </div>
        <div className="border-t border-line-strong lg:col-span-8">
          {faqs.map((f) => (
            <div key={f.q}>
            <details className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-left font-display text-xl font-medium tracking-[-0.015em] [&::-webkit-details-marker]:hidden">
                {f.q}
                <Plus aria-hidden className="size-5 shrink-0 text-muted transition-transform duration-300 group-open:rotate-45" />
              </summary>
              <p className="max-w-2xl pb-7 leading-relaxed text-ink-2">{f.a}</p>
            </details>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
