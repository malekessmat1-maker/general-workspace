"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/lib/cn";
import { moveItem, moveSegment, snap, snapPoints, transitionAtPiece, trimSegment } from "@/lib/editor/ops";
import { categoryLabel } from "@/lib/editor/templates";
import type { RenderSpec } from "../../../sandbox/render/src/types";
import type { LibrarySound } from "./LibraryPanel";

export type Selection =
  | { kind: "segments" | "captions" | "scenes" | "sfx" | "transitions" | "zooms"; i: number }
  | { kind: "voiceover" | "music"; i: 0 }
  | null;

type Track = { key: string; label: string; height: number };
const TRACKS: Track[] = [
  { key: "scenes", label: "Overlays", height: 34 },
  { key: "captions", label: "Text", height: 34 },
  { key: "segments", label: "Video", height: 46 },
  { key: "sfx", label: "Sounds", height: 30 },
  { key: "audio", label: "Audio", height: 30 },
];
const HEAD = 24; // the ruler
const EDGE = 7; // px of an item's edge that trims or resizes

type Drag = {
  kind: "segments" | "captions" | "scenes" | "sfx" | "zooms";
  i: number;
  mode: "move" | "start" | "end";
  x0: number;
  base: RenderSpec;
  moved: boolean;
};

/**
 * The editor's multi-track timeline: overlays, text, the footage (magnetic, reorder by dragging, trim by its edges),
 * sounds and the audio beds, a ruler to scrub, a playhead, and snapping to every edge and the playhead.
 */
export function EditorTimeline({
  spec,
  present,
  pxPerSec,
  playhead,
  selection,
  sounds,
  sources,
  onSelect,
  onSeek,
  onPreview,
  onCommit,
}: {
  spec: RenderSpec;
  present: RenderSpec;
  pxPerSec: number;
  playhead: number;
  selection: Selection;
  sounds: LibrarySound[];
  sources: number[];
  onSelect: (s: Selection) => void;
  onSeek: (seconds: number) => void;
  onPreview: (s: RenderSpec | null) => void;
  onCommit: (s: RenderSpec) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const width = Math.max(spec.duration * pxPerSec + 120, 300);
  const fps = spec.fps;
  const soundLen = (id?: string) => (sounds.find((s) => s.id === id)?.durationMs ?? 400) / 1000;

  const timeAt = (clientX: number) => {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return Math.max(0, (clientX - r.left + el.scrollLeft) / pxPerSec);
  };

  function scrub(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-item]")) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    onSeek(Math.min(spec.duration, timeAt(e.clientX)));
    if (!(e.target as HTMLElement).closest("[data-ruler]")) onSelect(null);
    const move = (ev: PointerEvent) => onSeek(Math.min(spec.duration, timeAt(ev.clientX)));
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  function startDrag(e: ReactPointerEvent<HTMLElement>, kind: Drag["kind"], i: number) {
    e.stopPropagation();
    if (e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const resizable = kind !== "sfx";
    const mode: Drag["mode"] = resizable && x <= EDGE ? "start" : resizable && x >= r.width - EDGE ? "end" : "move";
    drag.current = { kind, i, mode, x0: e.clientX, base: present, moved: false };
    onSelect({ kind, i });
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const dxPx = ev.clientX - d.x0;
      if (!d.moved && Math.abs(dxPx) < 3) return;
      d.moved = true;
      onPreview(apply(d, dxPx / pxPerSec, ev.clientX));
    };
    const up = (ev: PointerEvent) => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (!d.moved) {
        onPreview(null);
        return;
      }
      const next = apply(d, (ev.clientX - d.x0) / pxPerSec, ev.clientX);
      onPreview(null);
      if (next !== d.base) onCommit(next);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  }

  /** The timeline as it would be with this drag dropped here. */
  function apply(d: Drag, dx: number, clientX: number): RenderSpec {
    const b = d.base;
    const tol = 8 / pxPerSec;
    const pts = snapPoints(b, playhead);
    if (d.kind === "segments") {
      const seg = b.segments[d.i];
      if (!seg) return b;
      if (d.mode === "move") {
        const t = timeAt(clientX);
        const others = b.segments.map((s, j) => ({ j, mid: (s.startFrame + s.frames / 2) / fps })).filter((x) => x.j !== d.i);
        const to = others.filter((x) => x.mid < t).length;
        return to === d.i ? b : moveSegment(b, d.i, to);
      }
      const start = seg.startFrame / fps;
      const end = (seg.startFrame + seg.frames) / fps;
      if (d.mode === "start") return trimSegment(b, d.i, "in", snap(start + dx, pts.filter((p) => p !== start), tol) - start);
      return trimSegment(b, d.i, "out", snap(end + dx, pts.filter((p) => p !== end), tol) - end, sources[seg.src ?? 0]);
    }
    if (d.kind === "sfx") {
      const c = b.sfx?.[d.i];
      if (!c) return b;
      return moveItem(b, "sfx", d.i, Math.max(0, snap(c.at + dx, pts.filter((p) => p !== c.at), tol)));
    }
    const list = d.kind === "captions" ? b.captions : d.kind === "scenes" ? b.scenes : b.zooms;
    const it = list[d.i];
    if (!it) return b;
    const own = (p: number) => p !== it.start && p !== it.end;
    if (d.mode === "move") {
      let s = it.start + dx;
      const sStart = snap(s, pts.filter(own), tol);
      const sEnd = snap(s + (it.end - it.start), pts.filter(own), tol);
      s = sStart !== s ? sStart : sEnd !== s + (it.end - it.start) ? sEnd - (it.end - it.start) : s;
      return moveItem(b, d.kind, d.i, s);
    }
    if (d.mode === "start") return moveItem(b, d.kind, d.i, Math.min(snap(it.start + dx, pts.filter(own), tol), it.end - 0.1), it.end);
    return moveItem(b, d.kind, d.i, it.start, Math.max(snap(it.end + dx, pts.filter(own), tol), it.start + 0.1));
  }

  const sel = (kind: string, i: number) => selection?.kind === kind && selection.i === i;
  const step = pxPerSec >= 120 ? 0.5 : pxPerSec >= 60 ? 1 : pxPerSec >= 25 ? 2 : pxPerSec >= 12 ? 5 : 10;
  const ticks = Array.from({ length: Math.floor(spec.duration / step) + 1 }, (_, i) => i * step);
  const top = (key: string) => HEAD + TRACKS.slice(0, TRACKS.findIndex((t) => t.key === key)).reduce((a, t) => a + t.height, 0);
  const trackH = (key: string) => TRACKS.find((t) => t.key === key)!.height;
  const block = (start: number, end: number, key: string) => ({ left: start * pxPerSec, width: Math.max(6, (end - start) * pxPerSec - 1), top: top(key) + 3, height: trackH(key) - 6 });
  const totalH = HEAD + TRACKS.reduce((a, t) => a + t.height, 0);

  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] bg-stage-raised text-[11px]">
      <div className="border-r border-stage-line">
        <div style={{ height: HEAD }} className="border-b border-stage-line" />
        {TRACKS.map((t) => (
          <div key={t.key} style={{ height: t.height }} className="flex items-center border-b border-white/[0.05] px-2 font-medium text-stage-muted">
            {t.label}
          </div>
        ))}
      </div>
      <div ref={scroller} className="relative overflow-x-auto overscroll-x-contain" onPointerDown={scrub} aria-label="Timeline" role="group">
        <div className="relative" style={{ width, height: totalH }}>
          {/* ruler */}
          <div data-ruler className="absolute inset-x-0 top-0 cursor-col-resize border-b border-stage-line" style={{ height: HEAD }}>
            {ticks.map((s) => (
              <span key={s} className="absolute top-0 h-full border-l border-stage-line-strong pl-1 font-mono text-[9px] leading-6 text-stage-muted" style={{ left: s * pxPerSec }}>
                {Math.floor(s / 60)}:{String(Math.floor(s % 60)).padStart(2, "0")}{s % 1 ? ".5" : ""}
              </span>
            ))}
          </div>
          {/* lanes */}
          {TRACKS.map((t) => (
            <div key={t.key} className="absolute inset-x-0 border-b border-white/[0.05]" style={{ top: top(t.key), height: t.height }} />
          ))}

          {/* overlays */}
          {spec.scenes.map((s, i) => (
            <button
              key={`s${i}`}
              type="button"
              data-item
              onPointerDown={(e) => startDrag(e, "scenes", i)}
              title={`${s.keywords.join(" ") || s.type} — drag to move, edges to resize`}
              className={cn(
                "absolute cursor-grab overflow-hidden truncate rounded-[5px] px-1.5 text-left font-medium leading-[28px] active:cursor-grabbing",
                s.media ? "bg-emerald-600 text-white" : s.type === "text" ? "bg-amber-400 text-black" : "bg-fuchsia-600 text-white",
                sel("scenes", i) ? "ring-2 ring-white" : "ring-1 ring-black/40 hover:brightness-110",
              )}
              style={block(s.start, s.end, "scenes")}
            >
              {s.media ? "Media" : s.primitive && s.primitive !== "standard" ? s.primitive.replace("_", " ") : s.type === "text" ? "Text" : "Motion"}
              {s.keywords[0] ? ` · ${s.keywords[0]}` : ""}
            </button>
          ))}

          {/* captions */}
          {spec.captions.map((c, i) => (
            <button
              key={`c${i}`}
              type="button"
              data-item
              onPointerDown={(e) => startDrag(e, "captions", i)}
              title={`“${c.text}” — drag to move, edges to resize`}
              className={cn(
                "absolute cursor-grab overflow-hidden truncate rounded-[5px] bg-zinc-200 px-1.5 text-left font-medium leading-[28px] text-zinc-900 active:cursor-grabbing",
                sel("captions", i) ? "ring-2 ring-stage-accent" : "ring-1 ring-black/40 hover:brightness-110",
              )}
              style={block(c.start, c.end, "captions")}
            >
              {c.text}
            </button>
          ))}

          {/* footage */}
          {spec.hasFootage ? (
            spec.segments.map((s, i) => {
              const start = s.startFrame / fps;
              const end = (s.startFrame + s.frames) / fps;
              const tr = transitionAtPiece(spec, i);
              return (
                <div key={`v${i}`}>
                  <button
                    type="button"
                    data-item
                    onPointerDown={(e) => startDrag(e, "segments", i)}
                    title={`Clip ${i + 1}: source ${s.srcIn.toFixed(2)}–${s.srcOut.toFixed(2)} s — drag to reorder, edges to trim`}
                    className={cn(
                      "absolute cursor-grab overflow-hidden rounded-[6px] bg-sky-700 px-1.5 text-left text-white active:cursor-grabbing",
                      sel("segments", i) ? "ring-2 ring-white" : "ring-1 ring-black/50 hover:brightness-110",
                      s.volume === 0 && "opacity-80",
                    )}
                    style={block(start, end, "segments")}
                  >
                    <span className="block truncate pt-1 font-medium leading-4">Clip {i + 1}{s.speed && s.speed !== 1 ? ` · ${s.speed}×` : ""}</span>
                    <span className="block truncate font-mono text-[9px] leading-4 text-white/70">
                      {(s.src ? `#${s.src + 1} ` : "") + `${s.srcIn.toFixed(1)}–${s.srcOut.toFixed(1)}s`}{s.look ? ` · ${s.look}` : ""}{s.volume === 0 ? " · muted" : ""}
                    </span>
                    <span className="pointer-events-none absolute inset-y-1 left-0.5 w-1 rounded-full bg-white/40" />
                    <span className="pointer-events-none absolute inset-y-1 right-0.5 w-1 rounded-full bg-white/40" />
                  </button>
                  {i > 0 && (
                    <button
                      type="button"
                      data-item
                      onPointerDown={(e) => { e.stopPropagation(); onSelect({ kind: "transitions", i }); }}
                      aria-label={tr ? `Transition into clip ${i + 1}: ${tr.kind.replace("_", " ")}` : `Add a transition into clip ${i + 1}`}
                      title={tr ? `Transition: ${tr.kind.replace("_", " ")}` : "Add a transition"}
                      className={cn(
                        "absolute z-10 flex size-3 -translate-x-1/2 rotate-45 items-center justify-center rounded-[2px] border",
                        tr ? "border-white bg-stage-accent" : "border-white/50 bg-stage-raised hover:bg-white/20",
                        sel("transitions", i) && "ring-2 ring-white",
                      )}
                      // On the lane's top edge, clear of the clips' trim handles below it.
                      style={{ left: start * pxPerSec, top: top("segments") - 6 }}
                    />
                  )}
                </div>
              );
            })
          ) : (
            <div className="absolute rounded-[6px] bg-sky-900/80 px-1.5 leading-[40px] text-white" style={block(0, spec.duration, "segments")}>
              Animated video
            </div>
          )}

          {/* sounds */}
          {(spec.sfx ?? []).map((c, i) => {
            const lib = sounds.find((s) => s.id === c.id);
            return (
              <button
                key={`x${i}`}
                type="button"
                data-item
                onPointerDown={(e) => startDrag(e, "sfx", i)}
                title={`${lib ? categoryLabel(lib.category) : c.sound} at ${c.at.toFixed(2)} s — drag to move`}
                className={cn(
                  "absolute cursor-grab overflow-hidden truncate rounded-[4px] bg-yellow-300 px-1 text-left font-medium leading-[24px] text-black active:cursor-grabbing",
                  sel("sfx", i) ? "ring-2 ring-white" : "ring-1 ring-black/40",
                )}
                style={block(c.at, c.at + Math.max(0.25, soundLen(c.id)), "sfx")}
              >
                {lib ? categoryLabel(lib.category) : c.sound}
              </button>
            );
          })}

          {/* voiceover / music */}
          {spec.voiceover && (
            <button
              type="button"
              data-item
              onPointerDown={(e) => { e.stopPropagation(); onSelect({ kind: "voiceover", i: 0 }); }}
              className={cn("absolute truncate rounded-[4px] bg-violet-600 px-1.5 text-left font-medium leading-[24px] text-white", sel("voiceover", 0) && "ring-2 ring-white")}
              style={{ ...block(0, spec.duration, "audio"), height: (trackH("audio") - 6) / (spec.music ? 2 : 1), lineHeight: spec.music ? "12px" : "24px" }}
            >
              Voiceover
            </button>
          )}
          {spec.music && (
            <button
              type="button"
              data-item
              onPointerDown={(e) => { e.stopPropagation(); onSelect({ kind: "music", i: 0 }); }}
              className={cn("absolute truncate rounded-[4px] bg-teal-700 px-1.5 text-left font-medium text-white", sel("music", 0) && "ring-2 ring-white")}
              style={{
                ...block(0, spec.duration, "audio"),
                top: top("audio") + 3 + (spec.voiceover ? (trackH("audio") - 6) / 2 : 0),
                height: (trackH("audio") - 6) / (spec.voiceover ? 2 : 1),
                lineHeight: spec.voiceover ? "12px" : "24px",
                opacity: 0.4 + 0.6 * Math.min(1, spec.music.volume ?? 1),
              }}
            >
              Music{spec.music.query ? ` · ${spec.music.query}` : ""}
            </button>
          )}

          {/* playhead */}
          <div className="pointer-events-none absolute inset-y-0 z-20 w-px bg-red-500" style={{ left: playhead * pxPerSec }}>
            <span className="absolute -left-[5px] top-0 size-[11px] rounded-sm bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}
