"use client";
import { useEffect, useRef, type ElementType, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";

/**
 * Word-by-word headline reveal on scroll. Text stays real DOM text for SEO and
 * screen readers; words are split into masked spans purely for presentation.
 */
export function SplitReveal({ text, as: Tag = "h2", className = "", delay = 0, bold }: { text: string; as?: ElementType; className?: string; delay?: number; bold?: string[] }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const words = el.querySelectorAll<HTMLElement>(".word");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { yPercent: 110, rotate: 4 },
        { yPercent: 0, rotate: 0, duration: 1.1, ease: "expo.out", stagger: 0.045, delay, scrollTrigger: { trigger: el, start: "top 85%", once: true } },
      );
    }, el);
    return () => ctx.revert();
  }, [delay]);
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {text.split(" ").map((w, i) => (
        <span key={i} className="inline-block overflow-hidden pb-[0.08em] -mb-[0.08em] align-top" aria-hidden="true">
          <span className={`word ${bold?.includes(w.replace(/[.,]/g, "")) ? "font-bold" : ""}`}>{w}&nbsp;</span>
        </span>
      ))}
    </Tag>
  );
}

/** Rises and un-blurs a block when it enters the viewport. */
export function Rise({ children, className = "", delay = 0, y = 40 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(el, { y, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2, ease: "expo.out", delay, scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    }, el);
    return () => ctx.revert();
  }, [delay, y]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
