"use client";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Send } from "lucide-react";
import { gsap } from "@/lib/gsap";
import { PACKAGES, formatPrice, formatPriceNumber, type PackageCategory, type PowerPackage } from "@/lib/catalog";
import { SALE, saleActive, salePrice } from "@/lib/sale";
import { SaleBanner } from "@/components/SaleBanner";
import { ttTrack } from "@/lib/tiktok";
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
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-24 bg-white px-4 py-24 sm:px-6 md:py-36 lg:px-10">
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-12 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="eyebrow mb-5">Pricing · 04</p>
            <SplitReveal as="h2" text="Choose your level of POWER." className="display text-[clamp(2.4rem,6vw,5.2rem)]" bold={["POWER."]} />
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-stone">Clear packages, clear deliverables. All prices in US dollars (USD).</p>
            <SaleBanner className="mt-5" />
          </div>

          <div role="radiogroup" aria-label="Package category" className="relative flex w-full rounded-full bg-paper p-1.5 hairline sm:w-auto">
            <span
              aria-hidden="true"
              className="absolute bottom-1.5 top-1.5 w-[calc(50%-6px)] rounded-full bg-ink shadow-lg transition-[left] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)]"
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
                className={`relative z-10 flex-1 rounded-full px-6 py-3 text-[14px] font-medium transition-colors duration-300 sm:flex-none sm:px-8 ${cat === c ? "text-white" : "text-ink"}`}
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

        {/* The border sweep only animates while a card is hovered — an always-on conic gradient repainted every card every frame. */}
        <style>{`@property --angle { syntax: '<angle>'; initial-value: 0deg; inherits: false; } @keyframes price-sweep { to { --angle: 360deg; } } .price-card [data-sweep] { animation: price-sweep 4s linear infinite paused; } .price-card:hover [data-sweep] { animation-play-state: running; } @media (prefers-reduced-motion: reduce) { .price-card [data-sweep] { animation: none; } }`}</style>
        <ol aria-label="What happens after you pay" className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-full bg-paper px-5 py-3.5 text-[13.5px] text-char hairline">
          {["Pay securely", "Get your portal code", "Upload your footage", "First edit in 24 hours"].map((step, i, all) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-ink font-mono text-[10px] text-white">{i + 1}</span>
                <span className={i === all.length - 1 ? "font-medium text-ink" : ""}>{step}</span>
              </span>
              {i < all.length - 1 && <ArrowRight size={14} className="text-stone" aria-hidden="true" />}
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-3 text-[13px] leading-relaxed text-stone md:grid-cols-2">
          <p className="flex items-start gap-2">
            <Send size={14} className="mt-0.5 shrink-0 text-crimson" />
            <span>
              <span className="font-medium text-ink">Managed posting</span> — account setup, posting and scheduling — is included only in <span className="font-medium text-ink">Short-form Full Power</span>. Every other package delivers finished files for you to publish.
            </span>
          </p>
          <p className="md:text-right">All prices are in US dollars (USD). Payment is processed securely by Kashier; you get your private client portal code right after. By purchasing you agree to our <Link href="/refund-policy" className="font-medium text-ink underline underline-offset-2">Refund &amp; Cancellation Policy</Link>.</p>
        </div>
      </div>
    </section>
  );
}

function PriceCard({ p }: { p: PowerPackage }) {
  const [expanded, setExpanded] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const dark = !!p.featured;
  const popular = p.tier === "growth";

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
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
    gsap.to(el, { rotateY: (x - 0.5) * 6, rotateX: (0.5 - y) * 4, y: -6, duration: 0.5, ease: "power3.out", transformPerspective: 1200, overwrite: "auto" });
  };
  const reset = () => ref.current && gsap.to(ref.current, { rotateY: 0, rotateX: 0, y: 0, duration: 0.6, ease: "power3.out", overwrite: "auto" });

  return (
    <div
      ref={ref}
      data-price-card
      onPointerMove={tilt}
      onPointerLeave={reset}
      className={`price-card group relative flex flex-col overflow-hidden rounded-[30px] p-7 md:p-9 ${dark ? "bg-ink text-white" : popular ? "bg-white text-ink ring-2 ring-crimson shadow-[0_30px_60px_-30px_rgba(227,23,55,0.45)]" : "bg-paper text-ink hairline"}`}
      style={{ ["--mx" as string]: "50%", ["--my" as string]: "0%" }}
    >
      {/* light that follows the pointer + animated border sweep */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: `radial-gradient(420px circle at var(--mx) var(--my), ${dark ? "rgba(227,23,55,0.35)" : "rgba(227,23,55,0.10)"}, transparent 60%)` }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[30px] p-px opacity-60 transition-opacity duration-500 group-hover:opacity-100"
        style={{
          background: `conic-gradient(from var(--angle, 0deg), transparent 0deg, ${dark ? "#e31737" : "rgba(227,23,55,0.6)"} 60deg, transparent 120deg)`,
          WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
        data-sweep
      />
      {dark && <span aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full" style={{ background: "radial-gradient(closest-side, rgba(227,23,55,0.42), rgba(227,23,55,0))" }} />}

      <div className="relative flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] opacity-60">{p.category === "long" ? "Long-form" : "Short-form"}</span>
        {p.featured && <span className="rounded-full bg-crimson px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white">Flagship</span>}
        {popular && <span className="rounded-full bg-crimson px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white">Most popular</span>}
      </div>
      <h3 className="relative mt-6 text-[1.9rem] font-medium tracking-[-0.04em]">{p.name}</h3>
      <p className={`relative mt-1 text-[14px] ${dark ? "text-white/60" : "text-stone"}`}>{p.positioning}</p>

      {saleActive() && (
        <p className="relative mt-7 flex items-center gap-2">
          <span className={`text-[17px] line-through ${dark ? "text-white/45" : "text-stone"}`}>{formatPrice(p.price)}</span>
          <span className="rounded-full bg-crimson px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white">
            {SALE.label} −{SALE.percent}%
          </span>
        </p>
      )}
      <div className={`relative flex items-end gap-2 ${saleActive() ? "mt-2" : "mt-8"}`}>
        <span className="text-[clamp(3rem,5vw,4.2rem)] font-medium leading-none tracking-[-0.05em]">{formatPriceNumber(salePrice(p.price))}</span>
        <span className={`mb-1.5 text-[13px] ${dark ? "text-white/50" : "text-stone"}`}>USD</span>
      </div>
      <p className={`relative mt-3 inline-flex w-fit rounded-full px-3 py-1.5 text-[13px] font-medium ${dark ? "bg-white/10" : "bg-white hairline"}`}>{p.videoLabel}</p>

      <ul className="relative mt-8 space-y-3">
        {p.includes.map((inc) => (
          <li key={inc} className="flex gap-3 text-[14px] leading-snug">
            <Check size={16} className={`mt-0.5 shrink-0 ${dark ? "text-crimson-soft" : "text-crimson"}`} />
            <span className={dark ? "text-white/85" : ""}>{inc}</span>
          </li>
        ))}
        {p.managedPosting && (
          <li className="flex gap-3 text-[14px] font-medium">
            <Send size={16} className="mt-0.5 shrink-0 text-crimson-soft" /> Includes managed posting
          </li>
        )}
      </ul>

      <div ref={detailRef} className="relative h-0 overflow-hidden" id={`${p.id}-details`}>
        <div className={`mt-6 space-y-2 border-t pt-5 text-[13px] leading-relaxed ${dark ? "border-white/10 text-white/70" : "border-line text-stone"}`}>
          {p.details.map((d) => (
            <p key={d}>{d}</p>
          ))}
          <p>
            <span className={dark ? "text-white" : "text-ink"}>Best for:</span> {p.bestFor}
          </p>
          <p>
            <span className={dark ? "text-white" : "text-ink"}>Scripting:</span> {p.scripting ? "Included for clients who need to record new content." : "Not included — editing of your supplied footage."}
          </p>
        </div>
      </div>

      <div className="relative mt-auto pt-8">
        <button
          onClick={() => setExpanded((x) => !x)}
          aria-expanded={expanded}
          aria-controls={`${p.id}-details`}
          className={`mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium ${dark ? "text-white/70 hover:text-white" : "text-stone hover:text-ink"}`}
        >
          {expanded ? "Fewer details" : "More details"}
          <ChevronDown size={14} className={`transition-transform duration-300 ${expanded ? "rotate-180" : ""}`} />
        </button>
        <Link
          href={`/checkout/${p.id}`}
          prefetch={false}
          onClick={() => ttTrack("AddToCart", { value: salePrice(p.price), currency: "USD", content_type: "product", contents: [{ content_id: p.id, content_name: `${p.category === "long" ? "Long-form" : "Short-form"} ${p.name}`, quantity: 1, price: salePrice(p.price) }] })}
          className={`flex h-14 w-full items-center justify-between rounded-full pl-6 pr-2 text-[15px] font-medium transition-colors ${dark ? "bg-crimson text-white hover:bg-[#c8102e]" : "bg-ink text-white hover:bg-char"}`}
          aria-label={`Choose ${p.category === "long" ? "Long-form" : "Short-form"} ${p.name}, ${formatPrice(salePrice(p.price))}`}
        >
          Choose {p.name}
          <span className={`grid h-10 w-10 place-items-center rounded-full transition-transform duration-500 group-hover:rotate-45 ${dark ? "bg-white text-crimson" : "bg-white text-ink"}`}>
            <ArrowUpRight size={18} />
          </span>
        </Link>
      </div>
    </div>
  );
}
