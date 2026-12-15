"use client";

import { useEffect, useRef } from "react";
import { drawKitFrame, kitMeta, type KitLayer } from "../../../sandbox/render/src/kit/rushes-kit.js";
import { loadKitFonts } from "../../../sandbox/render/src/kit/KitScene";

/** A motion template's poster frame (the moment it is meant to be judged by), drawn once when it scrolls into view. */
export function KitPoster({ id, width = 72 }: { id: string; width?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const meta = kitMeta(id);
  const height = meta ? Math.round((width * meta.height) / meta.width) : width;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !meta) return;
    let live = true;
    const draw = () => void loadKitFonts().then(() => {
      if (!live) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const layers: KitLayer[] = [];
      const layer = (i: number): KitLayer => {
        if (!layers[i]) { const c = document.createElement("canvas"); c.width = canvas.width; c.height = canvas.height; layers[i] = { canvas: c, ctx: c.getContext("2d")! }; }
        return layers[i];
      };
      try {
        drawKitFrame(ctx, id, undefined, meta.poster, { width: meta.width, height: meta.height, fps: meta.fps, durationInFrames: meta.durationInFrames }, canvas.width / meta.width, layer);
      } catch {
        // a poster that fails stays blank; the template still renders in the video
      }
    });
    const io = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) { io.disconnect(); draw(); } });
    io.observe(canvas);
    return () => { live = false; io.disconnect(); };
  }, [id, meta, width, height]);
  return <canvas ref={ref} aria-hidden style={{ width, height }} className="shrink-0 rounded-md bg-black/40" />;
}
