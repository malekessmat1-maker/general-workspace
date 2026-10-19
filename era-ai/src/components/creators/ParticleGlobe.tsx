"use client";

import { useEffect, useRef } from "react";

/**
 * A slowly turning globe of light points (the early-access horizon). Fibonacci-sphere points,
 * projected each frame, brighter at the front. Pauses off-screen; still for reduced motion.
 */
export function ParticleGlobe({ size = 560, points = 900, className }: { size?: number; points?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const golden = Math.PI * (3 - Math.sqrt(5));
    const pts = Array.from({ length: points }, (_, i) => {
      const y = 1 - (i / (points - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * i;
      return { x: Math.cos(th) * r, y, z: Math.sin(th) * r, s: 0.6 + ((i * 7919) % 100) / 160 };
    });
    const R = size * 0.46;
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const a = t * 0.00012;
      const tilt = 0.38;
      const ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
      for (const p of pts) {
        const x = p.x * ca + p.z * sa;
        const z0 = -p.x * sa + p.z * ca;
        const y = p.y * ct - z0 * st;
        const z = p.y * st + z0 * ct;
        const depth = (z + 1) / 2; // 0 back → 1 front
        const alpha = 0.08 + depth * 0.75;
        const blue = Math.round(160 + depth * 95);
        ctx.fillStyle = `rgba(${Math.round(150 + depth * 105)},${Math.round(175 + depth * 80)},${blue},${alpha.toFixed(3)})`;
        const r = p.s * (0.5 + depth * 0.9);
        ctx.fillRect(size / 2 + x * R - r / 2, size / 2 + y * R - r / 2, r, r);
      }
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(4000);
      return;
    }
    let raf = 0;
    let visible = true;
    const loop = (now: number) => {
      draw(now);
      if (visible) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting;
      if (visible && !was) raf = requestAnimationFrame(loop);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [size, points]);

  return <canvas ref={ref} aria-hidden className={className} style={{ width: size, maxWidth: "100%", aspectRatio: "1 / 1" }} />;
}
