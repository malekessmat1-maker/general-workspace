"use client";
import { useEffect, useRef, useState, type RefObject } from "react";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function useInView(ref: RefObject<Element | null>, rootMargin = "100px") {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return inView;
}

export function useMediaQuery(query: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    setM(mq.matches);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return m;
}

/** Animation loop that only runs while visible and motion is allowed. */
export function useCanvasLoop(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void,
  opts: { running?: boolean } = {},
) {
  const inView = useInView(canvasRef);
  const reduced = useReducedMotion();
  const running = opts.running ?? true;
  const clock = useRef(0);
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const frame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (w < 4 || h < 4) return; // not laid out yet / collapsed mid-animation
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      try {
        draw(ctx, w, h, clock.current);
      } catch (e) {
        // Decorative artwork must never take the page down.
        if (process.env.NODE_ENV !== "production") console.error(e);
      }
    };
    frame();
    const ro = new ResizeObserver(() => frame());
    ro.observe(c);
    if (!inView || reduced || !running) return () => ro.disconnect();
    // Decorative artwork: 30 fps is visually identical here and halves the main-thread cost.
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / 30 - 2) return;
      clock.current += Math.min(0.05, (now - last) / 1000);
      last = now;
      frame();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [canvasRef, draw, inView, reduced, running]);
}

export function SectionHeader({ eyebrow, children, aside }: { eyebrow: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-12 grid gap-6 md:mb-16 md:grid-cols-[1.3fr_1fr] md:items-end">
      <div>
        <p className="eyebrow mb-5">{eyebrow}</p>
        {children}
      </div>
      {aside && <div className="max-w-md text-[15px] leading-relaxed text-stone md:justify-self-end">{aside}</div>}
    </div>
  );
}
