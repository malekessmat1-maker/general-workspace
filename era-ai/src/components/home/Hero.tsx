import Link from "next/link";
import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { Composer } from "@/components/create/Composer";
import { LookPill } from "@/components/looks/LookPill";
import { LookScene } from "@/components/looks/LookScene";
import { looks, type LookId } from "@/content/looks";
import { creditPacks, formatUsd } from "@/content/pricing";
import { cn } from "@/lib/cn";
import { HeroTimeline } from "./HeroTimeline";

const actions = [
  { n: "01", href: "/pricing", title: "Pricing", detail: `Credit packs from ${formatUsd(creditPacks[0].priceCents)}` },
  { n: "02", href: "/style-lab", title: "Style test", detail: "Six quick choices, about two minutes" },
  { n: "03", href: "/create?mode=edit", title: "Upload footage", detail: "Drag in your clips" },
] as const;

/** Five columns of looks for the background wall, each list doubled for a seamless loop. */
const columns: LookId[][] = Array.from({ length: 5 }, (_, c) => {
  const ids = looks.map((l) => l.id);
  const rotated = [...ids.slice(c * 3), ...ids.slice(0, c * 3)].slice(0, 6);
  return [...rotated, ...rotated];
});

const fan: { id: LookId; style: CSSProperties; className: string }[] = [
  { id: "prompt-card", className: "right-[30%] top-[14%] w-[17rem] xl:w-[19rem]", style: { "--r": "-7deg", "--dx": "-10px", "--dy": "-16px", animationDelay: "0s" } as CSSProperties },
  { id: "route-map", className: "right-[3%] top-[6%] w-[15rem] xl:w-[17rem]", style: { "--r": "6deg", "--dx": "8px", "--dy": "-12px", animationDelay: "-3s" } as CSSProperties },
  { id: "floating-deck", className: "right-[10%] top-[48%] w-[18rem] xl:w-[21rem]", style: { "--r": "-3deg", "--dx": "12px", "--dy": "-18px", animationDelay: "-6s" } as CSSProperties },
];

/**
 * Cinematic dark stage (dark in both themes): a tilted wall of looks scrolls
 * behind the headline while live cards drift across it.
 */
export function Hero() {
  return (
    <>
      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-[#0a0a0b] text-white">
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-[10%] -top-[30%] flex w-[130%] gap-4 opacity-55 [transform:perspective(1400px)_rotateX(22deg)_rotateZ(-9deg)] lg:-left-[5%] lg:gap-5">
            {columns.map((col, i) => (
              <div key={i} className="flex flex-1 flex-col gap-4 lg:gap-5" style={{ animation: `${i % 2 ? "wall-down" : "wall-up"} ${70 + i * 9}s linear infinite` }}>
                {col.map((id, j) => (
                  <LookScene key={j} id={id} still className="rounded-[12px] ring-1 ring-white/10" />
                ))}
              </div>
            ))}
          </div>
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(10,10,11,0.94)_0%,rgba(10,10,11,0.82)_38%,rgba(10,10,11,0.35)_72%,rgba(10,10,11,0.55)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0a0a0b] to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#0a0a0b]" />
          <div className="absolute -left-40 top-1/3 size-[36rem] rounded-full bg-accent/20 blur-[120px]" />
        </div>

        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-[44%] xl:block">
          {fan.map((f) => (
            <figure key={f.id} className={cn("absolute rounded-[14px] bg-[#161618] p-1.5 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10", f.className)} style={{ ...f.style, animation: "fan-drift 9s ease-in-out infinite", animationDelay: f.style.animationDelay }}>
              <LookScene id={f.id} className="rounded-[10px]" />
              <figcaption className="px-1 pb-0.5 pt-2">
                <LookPill look={looks.find((l) => l.id === f.id)!} />
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="container-era relative pb-16 pt-14 md:pb-24 md:pt-20">
          <div className="max-w-[44rem]">
            <p className="t-label flex items-center gap-3 text-white/60">
              <span className="inline-flex items-center gap-2 whitespace-nowrap text-accent">
                <span className="size-1.5 animate-[mo-blink_1.6s_steps(1)_infinite] rounded-full bg-accent" aria-hidden />
                Era AI
              </span>
              <span aria-hidden className="h-px w-6 bg-white/25" />
              <span className="whitespace-nowrap">Motion &amp; AI video studio</span>
            </p>
            <h1 id="hero-title" className="t-display mt-7">
              Footage in.
              <br />
              <span className="font-serif font-normal italic tracking-[-0.03em] text-accent [font-variation-settings:normal]">Motion</span> out.
            </h1>
            <p className="mt-7 max-w-[36rem] text-lg leading-relaxed text-white/75 md:text-xl">
              Describe a video and we generate it in the look you pick — or upload raw clips and get back an edit with captions,
              graphics and colour built around your brand.
            </p>
            <div className="mt-9">
              <Composer variant="hero" />
            </div>
          </div>

          <nav aria-label="Get started" className="mt-12 max-w-[44rem]">
            <ol className="grid overflow-hidden rounded-[var(--radius-md)] border border-white/15 bg-white/[0.03] backdrop-blur-sm sm:grid-cols-3">
              {actions.map((a, i) => (
                <li key={a.n} className={cn(i > 0 && "border-t border-white/15 sm:border-l sm:border-t-0")}>
                  <Link href={a.href} className="group flex h-full items-start justify-between gap-4 p-4 transition-colors hover:bg-white/[0.06]">
                    <span>
                      <span className="font-mono text-xs text-accent">{a.n}</span>
                      <span className="mt-1 block font-display text-lg font-semibold tracking-[-0.02em]">{a.title}</span>
                      <span className="block text-sm text-white/60">{a.detail}</span>
                    </span>
                    <ArrowUpRight aria-hidden className="size-4 shrink-0 text-white/60 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </section>
      <div className="pt-14 md:pt-20">
        <HeroTimeline />
      </div>
    </>
  );
}
