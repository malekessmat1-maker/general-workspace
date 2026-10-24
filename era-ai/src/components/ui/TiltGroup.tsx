"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Pointer-driven 3D tilt with a moving glare for every card inside matching `selector`
 * (event delegation, so cards can come and go). The hovered card gets `data-tilt` plus CSS
 * variables; the transform itself lives in globals.css. Mouse/pen only, and off with reduced
 * motion, so touch scrolling and keyboard focus are untouched.
 */
export function TiltGroup({ children, selector = "[data-tilt]", max = 7, className }: { children: ReactNode; selector?: string; max?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current: HTMLElement | null = null;
    let pending: PointerEvent | null = null;
    let raf = 0;

    const rest = (el: HTMLElement) => {
      el.dataset.tilt = "rest";
      el.style.setProperty("--tilt-rx", "0deg");
      el.style.setProperty("--tilt-ry", "0deg");
    };
    const apply = () => {
      raf = 0;
      const e = pending;
      if (!e) return;
      const hit = (e.target as Element | null)?.closest<HTMLElement>(selector) ?? null;
      const target = hit && root.contains(hit) ? hit : null;
      if (current && current !== target) rest(current);
      current = target;
      if (!target) return;
      const r = target.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      target.dataset.tilt = "move";
      target.style.setProperty("--tilt-ry", `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
      target.style.setProperty("--tilt-rx", `${(-(py - 0.5) * 2 * max).toFixed(2)}deg`);
      target.style.setProperty("--tilt-gx", `${(px * 100).toFixed(1)}%`);
      target.style.setProperty("--tilt-gy", `${(py * 100).toFixed(1)}%`);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !fine.matches || reduced.matches) return;
      pending = e;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      pending = null;
      if (current) rest(current);
      current = null;
    };
    root.addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [selector, max]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
