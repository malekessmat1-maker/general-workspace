import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Composer } from "@/components/create/Composer";
import { cn } from "@/lib/cn";
import { HomeHero } from "./HomeHero";

const actions = [
  { n: "01", href: "/style-lab", title: "Style test", detail: "Six quick choices, about two minutes" },
  { n: "02", href: "/create?mode=edit", title: "Upload footage", detail: "Drag in your clips" },
  { n: "03", href: "/pricing", title: "Pricing", detail: "Plans and what they include" },
] as const;

/**
 * Homepage opening: a raw-vs-finished before/after, then the real creation controls on their own
 * band so marketing motion never sits behind the text box.
 */
export function Hero({ studio = false }: { studio?: boolean }) {
  return (
    <>
      {/* Previous openers: <TunnelHero /> (3D reel corridor, 560svh of scroll) and <EngineHero /> (design-backups/README.md) */}
      <HomeHero />
      <section id="create" aria-labelledby="create-title" className="scroll-mt-16 border-t border-white/[0.06] bg-[#0b0b0c] text-white">
        <div className="container-era py-14 md:py-20">
          <div className="mx-auto max-w-3xl">
            <h2 id="create-title" className="font-display text-2xl font-semibold tracking-[-0.03em] md:text-3xl">
              Start creating
            </h2>
            <p className="mt-2 text-stage-muted">Type what you want to see, or choose what to make below. Add footage any time.</p>
            <div className="mt-6">
              <Composer variant="hero" studio={studio} />
            </div>
            <nav aria-label="Other ways to start" className="mt-8">
              <ol className="grid overflow-hidden rounded-[var(--radius-md)] border border-white/12 bg-white/[0.03] sm:grid-cols-3">
                {actions.map((a, i) => (
                  <li key={a.n} className={cn(i > 0 && "border-t border-white/12 sm:border-l sm:border-t-0")}>
                    <Link href={a.href} className="group flex h-full items-start justify-between gap-4 p-4 transition-colors hover:bg-white/[0.06] focus-visible:bg-white/[0.06]">
                      <span>
                        <span className="font-mono text-xs text-accent">{a.n}</span>
                        <span className="mt-1 block font-display text-lg font-semibold tracking-[-0.02em]">{a.title}</span>
                        <span className="block text-sm text-stage-muted">{a.detail}</span>
                      </span>
                      <ArrowUpRight aria-hidden className="size-4 shrink-0 text-stage-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </div>
      </section>
    </>
  );
}
