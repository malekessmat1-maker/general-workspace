"use client";
import { useEffect } from "react";
import { ScrollTrigger } from "@/lib/gsap";

declare global {
  interface Window {
    /** Kept for compatibility with components that pause scrolling (modals). Native scrolling is used now. */
    __lenis?: { stop: () => void; start: () => void; scrollTo: (t: HTMLElement | number, o?: object) => void };
  }
}

/**
 * Native scrolling (no wheel smoothing — it made the page feel late), plus one job:
 * whenever the page's height changes (filters, accordions, pricing toggle, fonts, images),
 * re-measure every ScrollTrigger so scroll animations fire exactly where they should.
 */
export function SmoothScroll() {
  useEffect(() => {
    ScrollTrigger.config({ ignoreMobileResize: true });
    let t = 0;
    let lastH = document.documentElement.scrollHeight;
    const refresh = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        const h = document.documentElement.scrollHeight;
        if (h !== lastH) {
          lastH = h;
          ScrollTrigger.refresh();
        }
      }, 120);
    };
    const ro = new ResizeObserver(refresh);
    ro.observe(document.body);

    // Pause every looping CSS animation inside sections that are off-screen (they otherwise keep
    // the browser recalculating styles and compositing even when nobody can see them).
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.toggleAttribute("data-offscreen", !e.isIntersecting)),
      { rootMargin: "200px 0px" },
    );
    const watch = () => document.querySelectorAll("main > section, main > footer, main section[id]").forEach((el) => io.observe(el));
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.querySelector("main") ?? document.body, { childList: true });
    document.fonts?.ready.then(() => ScrollTrigger.refresh()).catch(() => {});
    window.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
    return () => {
      window.clearTimeout(t);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
    };
  }, []);
  return null;
}

export function scrollToHash(hash: string) {
  const el = document.querySelector(hash);
  if (!el) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", hash);
}
