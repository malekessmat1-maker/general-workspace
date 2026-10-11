import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CaptionPreview } from "@/components/previews/CaptionPreview";
import { Monitor } from "@/components/previews/Monitor";
import { creditPacks, formatUsd } from "@/content/pricing";
import { cn } from "@/lib/cn";
import { HeroTimeline } from "./HeroTimeline";

const actions = [
  { n: "01", href: "/pricing", title: "Pricing", detail: `Credit packs from ${formatUsd(creditPacks[0].priceCents)}` },
  { n: "02", href: "/style-lab", title: "Take the style test", detail: "Five steps, about two minutes", primary: true },
  { n: "03", href: "/upload", title: "Upload footage", detail: "Drag and drop your clips" },
] as const;

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div className="container-era grid gap-12 pb-10 pt-10 md:pt-16 lg:grid-cols-12 lg:gap-8 lg:pb-14">
        <div className="flex flex-col lg:col-span-7 lg:pt-8">
          <p className="t-label flex items-center gap-3 text-muted">
            <span className="inline-flex items-center gap-2 whitespace-nowrap text-accent-ink">
              <span className="size-1.5 animate-[mo-blink_1.6s_steps(1)_infinite] rounded-full bg-accent" aria-hidden />
              Era AI
            </span>
            <span aria-hidden className="h-px w-6 bg-line-strong" />
            <span className="whitespace-nowrap">Motion &amp; editing studio</span>
          </p>

          <h1 id="hero-title" className="t-display mt-7">
            Footage in.
            <br />
            <span className="font-serif font-normal italic tracking-[-0.03em] text-accent-ink [font-variation-settings:normal]">Motion</span> out.
          </h1>

          <p className="t-lead mt-7 max-w-[34rem]">
            Tell us how your videos should look and move, upload your raw clips, and get back an edit with captions, graphics
            and colour built around your brand. No briefs to write, no calls to book.
          </p>

          <nav aria-label="Get started" className="mt-10 lg:mt-auto lg:pt-12">
            <ol className="grid overflow-hidden rounded-[var(--radius-md)] border border-line-strong sm:grid-cols-3">
              {actions.map((a, i) => (
                <li key={a.n} className={cn(i > 0 && "border-t border-line-strong sm:border-l sm:border-t-0")}>
                  <Link
                    href={a.href}
                    className={cn(
                      "group flex h-full min-h-24 flex-col justify-between gap-5 p-5 transition-colors duration-300",
                      "primary" in a ? "bg-accent text-on-accent hover:bg-[color-mix(in_oklab,var(--accent)_88%,white)]" : "hover:bg-surface",
                    )}
                  >
                    <span className="flex items-center justify-between font-mono text-xs">
                      <span className={"primary" in a ? "" : "text-accent-ink"}>{a.n}</span>
                      <ArrowUpRight aria-hidden className="size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </span>
                    <span>
                      <span className="block font-display text-xl font-semibold leading-tight tracking-[-0.02em]">{a.title}</span>
                      <span className={cn("mt-1 block text-sm", "primary" in a ? "text-on-accent" : "text-muted")}>{a.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative mx-auto w-full max-w-[400px] lg:ml-auto lg:mr-0">
            <Monitor plate="dusk" ratio="4/5" label="Preview · Punch / Pop" className="shadow-[0_40px_80px_-30px_rgba(0,0,0,0.55)]">
              <CaptionPreview
                look={{ style: "punch", animation: "pop", textColor: "#FFFFFF", highlightColor: "#FFC857", size: "l", position: "bottom", wordsPerLine: "few" }}
              />
            </Monitor>
            <div className="frame absolute -bottom-5 -left-4 hidden bg-raised px-4 py-3 shadow-lg sm:block lg:-left-10">
              <p className="t-label text-muted">Your style, saved</p>
              <p className="mt-2 flex items-center gap-2 text-sm font-medium">
                {["#FF5A1F", "#FFC857", "#12110F", "#F3F0E8"].map((c) => (
                  <span key={c} className="size-4 rounded-full border border-line" style={{ background: c }} aria-hidden />
                ))}
                <span className="ml-1">Ember palette</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <HeroTimeline />
    </section>
  );
}
