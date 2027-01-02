"use client";

import { useEffect } from "react";

/**
 * Publishes how much of the layout viewport the on-screen keyboard covers as `--kb-inset` on <html>
 * (0px when no keyboard is open). Fixed bottom sheets use `bottom: var(--kb-inset)` so the keyboard never
 * hides the field being typed in. Android Chrome resizes the page itself (interactive-widget), which keeps
 * this at 0 there; iOS Safari only shrinks the visual viewport, which this measures.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const inset = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
        // Small differences are browser chrome, not a keyboard.
        root.style.setProperty("--kb-inset", `${inset > 80 ? inset : 0}px`);
      });
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(raf);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      root.style.removeProperty("--kb-inset");
    };
  }, []);
}

/** Whether the main pointer is a finger (phones, tablets). False on the server and with a mouse. */
export function isCoarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}
