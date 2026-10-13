"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { helixBars, helixColor } from "@/lib/helix";

const ACCENT = "#60A5FA";

/**
 * The Era DNA mark in motion: a double helix of timeline clips turning around the Era playhead.
 * Canvas + requestAnimationFrame at the display's refresh rate (time-based, so it never stutters
 * on slow frames), drawn at device pixel ratio. The playhead draws in, then a scan of light runs
 * down it and lights each rung as it passes, like a playhead reading clips. Pauses off-screen;
 * reduced-motion users get a still frame.
 */
export function DnaHelix({
  rows = 16,
  pitch = 22,
  radius = 92,
  bar = 9,
  speed = 1.05,
  className,
  label = "Era DNA",
}: {
  rows?: number;
  pitch?: number;
  radius?: number;
  bar?: number;
  /** Radians per second. */
  speed?: number;
  className?: string;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const height = rows * pitch + 18;
  const width = radius * 2 + 40;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = 14; // room for the playhead head
    const cx = width / 2;
    const gap = 7;

    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const grow = reduce ? 1 : Math.min(1, t / 0.9);
      const eased = 1 - Math.pow(1 - grow, 3);
      // Scan of light down the playhead, every 2.6 s once it has drawn in.
      const scanY = reduce || t < 0.9 ? -999 : (((t - 0.9) % 2.6) / 2.6) * (rows * pitch + 60) - 30;

      for (const b of helixBars(reduce ? 0.7 : t * speed, { rows, pitch, radius, gap, bar })) {
        const y = top + b.y;
        // Rungs appear top to bottom as the playhead draws in.
        const reveal = Math.max(0, Math.min(1, (eased * (rows * pitch) - b.y) / (pitch * 2) + 0.5));
        if (reveal <= 0) continue;
        const lit = Math.max(0, 1 - Math.abs(y - top - scanY) / 26);
        ctx.fillStyle = helixColor(b.depth, reveal * (0.92 + 0.08 * lit));
        if (b.depth > 0.35) {
          ctx.shadowColor = lit > 0.2 ? "rgba(96,165,250,0.55)" : "rgba(96,165,250,0.45)";
          ctx.shadowBlur = 6 + 10 * lit;
        } else {
          ctx.shadowBlur = 0;
        }
        const x0 = cx + b.x0;
        const w = b.x1 - b.x0;
        ctx.beginPath();
        ctx.roundRect(x0, y - b.h / 2, w, b.h, b.h / 2);
        ctx.fill();
        if (lit > 0.05) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = `rgba(96,165,250,${(0.5 * lit * reveal).toFixed(3)})`;
          ctx.fill();
        }
      }
      ctx.shadowBlur = 0;

      // The playhead: a line with the Era mark's downward triangle on top.
      const lineH = (rows * pitch + 4) * eased;
      const grad = ctx.createLinearGradient(0, top, 0, top + lineH);
      grad.addColorStop(0, ACCENT);
      grad.addColorStop(1, "rgba(96,165,250,0.85)");
      ctx.fillStyle = grad;
      ctx.shadowColor = "rgba(37,99,235,0.6)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(cx - 1.25, top - 2, 2.5, lineH, 1.25);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 6.5, top - 12);
      ctx.lineTo(cx + 6.5, top - 12);
      ctx.lineTo(cx, top - 3);
      ctx.closePath();
      ctx.fill();
      if (scanY > -20 && scanY < rows * pitch + 20) {
        const g = ctx.createRadialGradient(cx, top + scanY, 0, cx, top + scanY, 18);
        g.addColorStop(0, "rgba(191,219,254,0.95)");
        g.addColorStop(1, "rgba(37,99,235,0)");
        ctx.shadowBlur = 0;
        ctx.fillStyle = g;
        ctx.fillRect(cx - 18, top + scanY - 18, 36, 36);
      }
      ctx.shadowBlur = 0;
    };

    if (reduce) {
      draw(10_000);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    let visible = true;
    const frame = (now: number) => {
      start ??= now;
      draw(now - start);
      if (visible) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) raf = requestAnimationFrame(frame);
    });
    io.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [rows, pitch, radius, bar, speed, width, height]);

  return <canvas ref={ref} role="img" aria-label={label} className={cn("block", className)} style={{ width, height }} />;
}
