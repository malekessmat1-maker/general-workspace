"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { MotionPreview } from "@/components/previews/MotionPreview";
import type { MotionElementId } from "@/content/motion";
import { type Brief, briefForSubmit, typeOfElement } from "@/lib/brief";
import { getMotionType } from "@/content/motion";

const STEP_MS = 3600; // one full loop of a motion element preview

/**
 * Live preview for the motion step. With several elements (possibly across all three types) it
 * plays them one after another — a readable sequence rather than every effect stacked on one
 * frame — and labels which type and element is on screen. Play/pause and replay included.
 */
export function MotionSequence({ brief, children }: { brief: Brief; children?: ReactNode }) {
  const elements = briefForSubmit(brief).motion.elements;
  const list: MotionElementId[] = elements.length ? elements : [getMotionType(brief.motion.types[0] ?? "type1").elements[0].id];
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [run, setRun] = useState(0); // remounts the preview to restart its animation
  const i = index % list.length;
  const key = list.join(",");

  useEffect(() => {
    if (!playing || list.length < 2) return;
    const t = window.setTimeout(() => setIndex((n) => (n + 1) % list.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, index, list.length, key]);

  const element = list[i];
  const type = getMotionType(typeOfElement(element));
  const name = type.elements.find((e) => e.id === element)!.name;

  return (
    <div>
      <div className={playing ? undefined : "[&_*]:[animation-play-state:paused]"}>
        <MotionPreview key={`${element}-${run}`} element={element} ratio="9/16" colors={brief.palette.colors}>
          {children}
        </MotionPreview>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm" aria-live="polite">
          <span className="t-label mr-1.5 text-accent-ink">{type.code}</span>
          <span className="font-medium">{name}</span>
          {list.length > 1 && <span className="ml-1.5 font-mono text-xs text-muted">{i + 1}/{list.length}</span>}
        </p>
        <div className="flex shrink-0 gap-1.5">
          <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause preview" : "Play preview"} className="flex size-9 items-center justify-center rounded-full border border-line-strong transition-colors hover:border-ink">
            {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setRun((r) => r + 1);
              setPlaying(true);
            }}
            aria-label="Replay preview from the start"
            className="flex size-9 items-center justify-center rounded-full border border-line-strong transition-colors hover:border-ink"
          >
            <RotateCcw className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
