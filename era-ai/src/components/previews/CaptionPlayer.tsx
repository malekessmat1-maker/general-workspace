"use client";

import { useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { comparisonScene } from "@/content/stock";
import { CaptionPreview, type CaptionLook } from "./CaptionPreview";
import { SceneMonitor } from "./SceneMonitor";

/**
 * Plays only while hovered or focused (or when `active`), so a gallery never autoplays all at once.
 * Use `as="span"` inside buttons, where a div isn't allowed.
 */
export function HoverPlay({ active, children, as: Tag = "div", className }: { active: boolean; children: (playing: boolean) => ReactNode; as?: "div" | "span"; className?: string }) {
  const [hover, setHover] = useState(false);
  return (
    <Tag className={className} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
      {children(active || hover)}
    </Tag>
  );
}

/** A larger caption preview with play/pause and replay, on the shared comparison footage. */
export function CaptionPlayer({ look, label, ratio = "9/16", className }: { look: CaptionLook; label?: string; ratio?: "9/16" | "4/5" | "1/1"; className?: string }) {
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState(0);
  return (
    <div className={className}>
      <SceneMonitor scene={comparisonScene} ratio={ratio} label={label} paused={!playing}>
        <CaptionPreview key={run} look={look} paused={!playing} />
      </SceneMonitor>
      <div className="mt-3 flex justify-end gap-1.5">
        <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause caption preview" : "Play caption preview"} className="flex size-9 items-center justify-center rounded-full border border-line-strong transition-colors hover:border-ink">
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => {
            setRun((r) => r + 1);
            setPlaying(true);
          }}
          aria-label="Replay caption preview"
          className="flex size-9 items-center justify-center rounded-full border border-line-strong transition-colors hover:border-ink"
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
