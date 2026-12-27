"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Chapter = { label: string; start: number };

const timecode = (p: number) => {
  const total = Math.max(0, p) * 60;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
  return `00:${pad(total)}:${pad((total % 1) * 30)}`;
};

/**
 * The page as an editor's timeline. Any page with data-chapter sections gets a rail along the bottom
 * of the screen: the playhead follows the scroll, and each marker jumps to its chapter. Hidden under 768px, where
 * the fixed bar covered the content.
 */
export function ChapterRail() {
  const pathname = usePathname();
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [active, setActive] = useState(0);
  const head = useRef<HTMLDivElement>(null);
  const code = useRef<HTMLSpanElement>(null);
  const nodes = useRef<HTMLElement[]>([]);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      nodes.current = [...document.querySelectorAll<HTMLElement>("[data-chapter]")];
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setChapters(nodes.current.map((n) => ({ label: n.dataset.chapter ?? "", start: Math.min(1, (n.getBoundingClientRect().top + window.scrollY) / max) })));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const p = Math.min(1, window.scrollY / max);
        if (head.current) head.current.style.left = `${p * 100}%`;
        if (code.current) code.current.textContent = timecode(p);
        const y = window.scrollY + window.innerHeight * 0.4;
        let current = 0;
        nodes.current.forEach((n, i) => {
          if (n.getBoundingClientRect().top + window.scrollY <= y) current = i;
        });
        setActive(current);
      });
    };
    const first = window.setTimeout(() => {
      measure();
      onScroll();
    }, 300);
    const ro = new ResizeObserver(measure);
    ro.observe(document.documentElement);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(first);
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  if (chapters.length < 3) return null;

  return (
    <nav aria-label="Page chapters" className="stage-dark group/rail pointer-events-none fixed inset-x-0 bottom-0 z-[200] hidden pb-[env(safe-area-inset-bottom,0px)] md:block">
      <div className="pointer-events-auto mx-auto flex max-w-[1500px] items-center gap-3 bg-[linear-gradient(0deg,rgba(8,8,10,0.85),transparent)] px-4 pb-2 pt-5 md:gap-4 md:px-8">
        <span ref={code} className="t-label hidden text-white/70 tabular-nums sm:block">00:00:00</span>
        <div className="relative h-11 flex-1">
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/20" />
          {chapters.map((c, i) => (
            <button
              key={c.label}
              type="button"
              aria-label={`Go to ${c.label}`}
              aria-current={i === active ? "true" : undefined}
              onClick={() => nodes.current[i]?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
              style={{ left: `${c.start * 100}%` }}
              className="group absolute top-0 flex h-11 w-5 -translate-x-1/2 cursor-pointer items-center justify-center"
            >
              <i className={`block h-2.5 w-px transition-colors ${i <= active ? "bg-accent" : "bg-white/50 group-hover:bg-white"}`} />
              <span className="pointer-events-none absolute bottom-full mb-0.5 hidden whitespace-nowrap rounded-full bg-[#0b0b0d]/90 px-2.5 py-1 text-xs text-white opacity-0 ring-1 ring-white/15 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 md:block">
                {c.label}
              </span>
            </button>
          ))}
          <div ref={head} aria-hidden className="pointer-events-none absolute top-1/2 h-5 w-0.5 -translate-y-1/2 bg-accent shadow-[0_0_12px_#ff5a1f]" style={{ left: 0 }} />
        </div>
        <span className="t-label hidden min-w-24 text-right text-white/70 md:block">{chapters[active]?.label}</span>
      </div>
    </nav>
  );
}
