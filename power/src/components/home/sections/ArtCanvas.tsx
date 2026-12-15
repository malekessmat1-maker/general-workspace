"use client";
import { useCallback, useRef } from "react";
import { paint, type ArtKind } from "./art";
import { useCanvasLoop } from "./hooks";

/** Procedural artwork canvas. Animates while visible (and `animate` is true); otherwise renders a still. */
export function ArtCanvas({ kind, seed = 1, animate = true, className = "", label }: { kind: ArtKind; seed?: number; animate?: boolean; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useCallback((ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => paint(kind, ctx, w, h, seed, t + seed), [kind, seed]);
  useCanvasLoop(ref, draw, { running: animate });
  return <canvas ref={ref} className={`block h-full w-full ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
