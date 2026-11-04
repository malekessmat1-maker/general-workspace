"use client";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { useInView } from "./hooks";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Send } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { PACKAGES, formatEgp, formatEgpNumber, type PackageCategory, type PowerPackage } from "@/lib/catalog";
import { SplitReveal } from "@/components/ui/Reveal";

export function Pricing() {
  const [cat, setCat] = useState<PackageCategory>("long");
  const [shown, setShown] = useState<PackageCategory>("long");
  const grid = useRef<HTMLDivElement>(null);
  const animating = useRef(false);
  const first = useRef(true);

  /*
   * Category switch: quick slide/fade out, swap, slide/fade in. Transform + opacity only, and the
   * grid's height is held while the cards swap so the page below never jumps.
   */
  const switchTo = (next: PackageCategory) => {
    if (next === cat || animating.current) return;
    setCat(next);
    const g = grid.current;
    const cards = g?.querySelectorAll("[data-price-card]");
    if (!g || !cards || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(next);
      return;
    }
    animating.current = true;
    g.style.minHeight = `${g.offsetHeight}px`;
    const dir = next === "short" ? -1 : 1;
    gsap.to(cards, {
      x: dir * 28,
      opacity: 0,
      duration: 0.2,
      ease: "power2.in",
      stagger: 0.03,
      onComplete: () => setShown(next),
    });
  };

  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const g = grid.current;
    const cards = g?.querySelectorAll("[data-price-card]");
    if (!g || !cards) return;
    const dir = shown === "short" ? 1 : -1;
    gsap.fromTo(
      cards,
      { x: dir * 28, opacity: 0 },
      {
        x: 0,
        opacity: 1,
        duration: 0.45,
        ease: "power3.out",
        stagger: 0.05,
        clearProps: "transform,opacity",
        onComplete: () => {
          // Glide to the new natural height instead of snapping (cards differ in length).
          const locked = g.offsetHeight;
          g.style.minHeight = "";
          const natural = g.offsetHeight;
          g.style.minHeight = `${locked}px`;
          gsap.to(g, {
            minHeight: natural,
            duration: Math.abs(locked - natural) > 2 ? 0.35 : 0,
            ease: "power2.out",
            onComplete: () => {
              g.style.minHeight = "";
              animating.current = false;
            },
          });
        },
      },
    );
  }, [shown]);

  const list = PACKAGES.filter((p) => p.category === shown);

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-24 bg-ink px-4 py-24 text-white sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-12 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="eyebrow mb-5">Pricing · 04</p>
            <SplitReveal as="h2" text="Choose your level of POWER." className="display text-[clamp(2.4rem,6vw,5.2rem)]" bold={["POWER."]} />
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/60">Clear packages, clear deliverables. All prices in Egyptian pounds (EGP).</p>
          </div>

          <div role="radiogroup" aria-label="Package category" className="relative flex w-full rounded-full bg-white/10 p-1.5 sm:w-auto">
            <span
              aria-hidden="true"
              className="absolute bottom-1.5 top-1.5 w-[calc(50%-6px)] rounded-full bg-white shadow-lg transition-[left] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
              style={{ left: cat === "long" ? 6 : "calc(50%)" }}
            />
            {(["long", "short"] as const).map((c) => (
              <button
                key={c}
                role="radio"
                aria-checked={cat === c}
                onClick={() => switchTo(c)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    switchTo(c === "long" ? "short" : "long");
                  }
                }}
                className={`relative z-10 flex-1 rounded-full px-6 py-3 text-[14px] font-medium transition-colors duration-300 sm:flex-none sm:px-8 ${cat === c ? "text-ink" : "text-white"}`}
              >
                {c === "long" ? "Long-form" : "Short-form"}
              </button>
            ))}
          </div>
        </div>

        <div ref={grid} className="grid gap-4 lg:grid-cols-3" aria-live="polite">
          {list.map((p) => (
            <PriceCard key={p.id} p={p} />
          ))}
        </div>

        <ol aria-label="What happens after you pay" className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-[28px] bg-white/[0.07] px-5 py-3.5 text-[13.5px] text-white/80 sm:rounded-full">
          {["Pay securely", "Get your portal code", "Upload your footage", "First edit in 24 hours — unlimited revisions guarantee"].map((step, i, all) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-crimson font-mono text-[10px] text-white">{i + 1}</span>
                <span className={i === all.length - 1 ? "font-medium text-ink" : ""}>{step}</span>
              </span>
              {i < all.length - 1 && <ArrowRight size={14} className="text-white/40" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-3 text-[13px] leading-relaxed text-white/55 md:grid-cols-2">
          <p className="flex items-start gap-2">
            <Send size={14} className="mt-0.5 shrink-0 text-crimson" />
            <span>
              <span className="font-medium text-white">Managed posting</span> — account setup, posting and scheduling — is included only in <span className="font-medium text-white">Short-form Full Power</span>. Every other package delivers finished files for you to publish.
            </span>
          </p>
          <p className="md:text-right">All prices are in Egyptian pounds (EGP). Payment is processed securely by Kashier; you get your private client portal code right after. By purchasing you agree to our <Link href="/refund-policy" className="font-medium text-white underline underline-offset-2">Refund &amp; Cancellation Policy</Link>.</p>
        </div>
      </div>
    </section>
  );
}

/** A channel meter on every card: the higher the package, the more of it lights up. */
function LevelMeter({ level, on, red }: { level: number; on: boolean; red: boolean }) {
  return (
    <div aria-hidden="true" className="relative mt-5 flex gap-[3px]">
      {Array.from({ length: 12 }).map((_, i) => {
        const lit = on && i < level * 4;
        return (
          <span
            key={i}
            className={`h-2 flex-1 rounded-[1px] transition-colors duration-300 ${lit ? (red ? "bg-white" : "bg-crimson") : "bg-white/15"}`}
            style={{ transitionDelay: on ? `${i * 55}ms` : "0ms" }}
          />
        );
      })}
    </div>
  );
}

function PriceCard({ p }: { p: PowerPackage }) {
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const featured = !!p.featured;
  const popular = p.tier === "growth";
  const level = featured ? 3 : popular ? 2 : 1;
  const on = useInView(ref, "-80px");
  const muted = featured ? "text-white/80" : "text-white/60";

  useEffect(() => {
    const el = detailRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.height = expanded ? "auto" : "0px";
      return;
    }
    gsap.to(el, { height: expanded ? "auto" : 0, duration: 0.55, ease: "expo.out" });
  }, [expanded]);

  const tilt = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    gsap.to(el, { rotateY: (x - 0.5) * 5, rotateX: (0.5 - y) * 3, duration: 0.5, ease: "power3.out", transformPerspective: 1200, overwrite: "auto" });
  };
  const reset = () => ref.current && gsap.to(ref.current, { rotateY: 0, rotateX: 0, duration: 0.6, ease: "power3.out", overwrite: "auto" });

  return (
    <div
      ref={ref}
      data-price-card
      onPointerMove={tilt}
      onPointerLeave={reset}
      className={`group relative flex flex-col overflow-hidden rounded-[30px] p-7 text-white md:p-9 ${featured ? "bg-crimson" : popular ? "bg-char ring-1 ring-crimson lg:mt-14" : "bg-char ring-1 ring-white/10 lg:mt-28"}`}
    >
      <div className="relative flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] opacity-70">{p.category === "long" ? "Long-form" : "Short-form"}</span>
        {featured && <span className="rounded-full bg-white px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-crimson">Flagship</span>}
        {popular && <span className="rounded-full bg-crimson px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white">Most popular</span>}
      </div>
      <LevelMeter level={level} on={on} red={featured} />
      <h3 className="display relative mt-6 text-[2.2rem]">{p.name}</h3>
      <p className={`relative mt-2 text-[14px] ${muted}`}>{p.positioning}</p>

      <div className="relative mt-8 flex items-end gap-2">
        <span className="font-display text-[clamp(3rem,5vw,4.4rem)] font-bold leading-none tracking-[-0.04em]">{formatEgpNumber(p.priceEgp)}</span>
        <span className={`mb-1.5 text-[13px] ${muted}`}>EGP</span>
      </div>
      <p className="relative mt-3 inline-flex w-fit rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-medium">{p.videoLabel}</p>

      <ul className="relative mt-8 space-y-3">
        {p.includes.map((inc) => (
          <li key={inc} className="flex gap-3 text-[14px] leading-snug">
            <Check size={16} className={`mt-0.5 shrink-0 ${featured ? "text-white" : "text-crimson-soft"}`} />
            <span className="text-white/90">{inc}</span>
          </li>
        ))}
        {p.managedPosting && (
          <li className="flex gap-3 text-[14px] font-medium">
            <Send size={16} className="mt-0.5 shrink-0" /> Includes managed posting
          </li>
        )}
      </ul>

      <div ref={detailRef} className="relative h-0 overflow-hidden" id={`${p.id}-details`}>
        <div className={`mt-6 space-y-2 border-t border-white/15 pt-5 text-[13px] leading-relaxed ${muted}`}>
          {p.details.map((d) => (
            <p key={d}>{d}</p>
          ))}
          <p>
            <span className="text-white">Best for:</span> {p.bestFor}
          </p>
          <p>
            <span className="text-white">Scripting:</span> {p.scripting ? "Included for clients who need to record new content." : "Not included — editing of your supplied footage."}
          </p>
        </div>
      </div>

      <div className="relative mt-auto pt-8">
        <button
          onClick={() => setExpanded((x) => !x)}
          aria-expanded={expanded}
          aria-controls={`${p.id}-details`}
          className={`mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium hover:text-white ${muted}`}
        >
          {expanded ? "Fewer details" : "More details"}
          <ChevronDown size={14} className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
        </button>
        <Link
          href={`/checkout/${p.id}`}
          prefetch={false}
          className={`flex h-14 w-full items-center justify-between rounded-full pl-6 pr-2 text-[15px] font-medium transition-colors ${featured ? "bg-ink text-white hover:bg-char" : "bg-white text-ink hover:bg-mist"}`}
          aria-label={`Choose ${p.category === "long" ? "Long-form" : "Short-form"} ${p.name}, ${formatEgp(p.priceEgp)}`}
        >
          Choose {p.name}
          <span className={`grid h-10 w-10 place-items-center rounded-full transition-transform duration-500 group-hover:rotate-45 ${featured ? "bg-crimson text-white" : "bg-ink text-white"}`}>
            <ArrowUpRight size={18} />
          </span>
        </Link>
        <p className={`mt-3 text-center text-[12.5px] ${muted}`}>
          That&apos;s <span className="font-medium text-white">{formatEgp(Math.round(p.priceEgp / p.videos))}</span> per video
        </p>
      </div>
    </div>
  );
}
