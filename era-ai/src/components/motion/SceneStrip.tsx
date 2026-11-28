"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { fitZoom, tickLabel, tickStep, zoomAt } from "@/lib/motion-strip";

export type StripBlock = { key: string; index: number; label: string; start: number; seconds: number; kind?: string; hint?: string };

/**
 * The zoomable strip under the motion editor's preview: one block per scene (or clip), sized by its length. Click a
 * block to select it; −/+ or ctrl+wheel zooms around the pointer, Fit shows the whole video. A React port of Era's
 * engine's preview strip, drawn with Era's stage tokens.
 */
export function SceneStrip({ blocks, seconds, selected, onSelect, label }: { blocks: readonly StripBlock[]; seconds: number; selected: number | null; onSelect: (index: number) => void; label: string }) {
  const view = useRef<HTMLDivElement>(null);
  const [pps, setPps] = useState(40);
  const fitted = useRef(false);

  const fit = () => {
    const w = view.current?.clientWidth ?? 600;
    setPps(fitZoom(seconds, Math.max(100, w - 8)));
    if (view.current) view.current.scrollLeft = 0;
  };
  useEffect(() => {
    if (!fitted.current && seconds > 0) {
      fitted.current = true;
      fit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  const zoom = (factor: number, anchor?: number) => {
    const el = view.current;
    if (!el) return;
    const z = zoomAt(pps, el.scrollLeft, factor, anchor ?? el.clientWidth / 2);
    setPps(z.pps);
    requestAnimationFrame(() => (el.scrollLeft = z.scroll));
  };

  useEffect(() => {
    const el = view.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const step = tickStep(pps);
  const ticks: number[] = [];
  for (let t = 0; t <= seconds + 1e-6 && ticks.length < 400; t += step) ticks.push(t);

  return (
    <div className="flex flex-col gap-1.5" aria-label={label} role="group">
      <div className="flex items-center gap-1">
        <span className="me-auto text-xs text-stage-muted">{label}</span>
        <button type="button" onClick={() => zoom(1 / 1.5)} aria-label="Zoom out" title="Zoom out" className="flex size-9 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white"><ZoomOut className="size-4" /></button>
        <button type="button" onClick={() => zoom(1.5)} aria-label="Zoom in" title="Zoom in" className="flex size-9 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white"><ZoomIn className="size-4" /></button>
        <button type="button" onClick={fit} aria-label="Fit to width" title="Fit to width" className="flex size-9 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white"><Maximize2 className="size-4" /></button>
      </div>
      <div ref={view} className="overflow-x-auto rounded-lg border border-stage-line bg-stage-raised" dir="ltr">
        <div className="relative h-[4.75rem]" style={{ width: `${Math.max(1, Math.ceil(seconds * pps))}px` }}>
          {ticks.map((t) => (
            <span key={t} className="absolute top-1 border-s border-stage-line ps-1 font-mono text-[10px] leading-none text-stage-muted" style={{ left: `${t * pps}px` }}>
              {tickLabel(t)}
            </span>
          ))}
          {blocks.map((b) => {
            const wide = pps * b.seconds > 64;
            const on = selected === b.index;
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => onSelect(b.index)}
                aria-pressed={on}
                title={`${b.index}. ${b.label} (${b.seconds.toFixed(1)} s)${b.hint ? `\n${b.hint}` : ""}`}
                className={cn(
                  "absolute bottom-1.5 top-5 overflow-hidden rounded-md border px-2 text-start text-xs transition-colors duration-[var(--dur-fast)]",
                  on ? "border-stage-accent bg-[color-mix(in_oklab,var(--stage-accent)_22%,transparent)] text-white" : "border-stage-line-strong bg-stage-overlay text-stage-ink hover:border-stage-accent",
                )}
                style={{ left: `${b.start * pps}px`, width: `${Math.max(2, b.seconds * pps - 2)}px` }}
              >
                <span className="block truncate font-medium" dir="auto">{wide ? `${b.index}. ${b.label}` : b.index}</span>
                {wide && <span className="block truncate text-[10px] text-stage-muted">{b.seconds.toFixed(1)} s{b.kind ? ` · ${b.kind}` : ""}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
