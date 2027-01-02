"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AlertTriangle, Eye, EyeOff, Lock, LockOpen, Plus, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/cn";
import { moveItem, moveSegment, snap, snapPoints, transitionAtPiece, trimSegment } from "@/lib/editor/ops";
import { categoryLabel } from "@/lib/editor/templates";
import { kitEntry } from "@/lib/engines/kit";
import type { QaRule, Violation } from "@/lib/engines/qa";
import { TRACK_SWITCHES, addZoom, indexAt, packRows, violationTarget, type Suggestion, type TrackKey, type TrackState } from "@/lib/editor/timeline-logic";
import type { ChangedItem } from "@/lib/editor/scopedFix";
import type { RenderScene, RenderSpec } from "../../../sandbox/render/src/types";
import type { LibrarySound } from "./LibraryPanel";
import { THUMB_H, WAVE_PER_SEC, thumbAt, useSourceMedia } from "./filmstrip";
import { clipSource } from "@/components/studio/PreviewComposition";
import { subscribeFrame, type EditorSelection, type EditorStore } from "@/lib/editor/store";

export type Selection = EditorSelection;

type Track = { key: TrackKey; label: string; height: number };
const TRACKS: Track[] = [
  { key: "scenes", label: "Overlays", height: 34 },
  { key: "captions", label: "Text", height: 34 },
  { key: "zooms", label: "Zoom", height: 26 },
  { key: "segments", label: "Video", height: 56 },
  { key: "sfx", label: "Sounds", height: 30 },
  { key: "audio", label: "Audio", height: 30 },
];
/** Touch screens: taller lanes, so the footage (the lane you trim most) is a 50 px target. */
const TOUCH_TRACKS: Track[] = [
  { key: "scenes", label: "Overlays", height: 40 },
  { key: "captions", label: "Text", height: 40 },
  { key: "zooms", label: "Zoom", height: 32 },
  { key: "segments", label: "Video", height: 60 },
  { key: "sfx", label: "Sounds", height: 36 },
  { key: "audio", label: "Audio", height: 34 },
];
/** One sub-lane of a track whose items overlap (overlays, text): its height. */
const SUB_ROW = 24;

/** What an overlay is, for its block: the template's name, else its kind. */
export function overlayLabel(s: RenderScene): string {
  const kit = s.template ? kitEntry(s.template.id) : null;
  const kind = kit
    ? kit.title
    : s.template
      ? s.template.id.replace(/[-_]/g, " ")
      : s.media
        ? s.media.kind === "logo" ? "Logo" : s.media.kind === "photo" ? "Photo" : "B-roll"
        : s.type === "text"
          ? "Text pop"
          : s.primitive && s.primitive !== "standard"
            ? s.primitive.replace(/_/g, " ")
            : s.type === "broll"
              ? "Cutaway"
              : s.fullFrame ? "Scene" : "Card";
  return `${kind}${s.keywords[0] ? ` · ${s.keywords[0]}` : s.want ? ` · ${s.want.query}` : ""}`;
}
const HEAD = 24; // the ruler
const EDGE = 7; // px of an item's edge that trims or resizes
const TOUCH_EDGE = 22; // with a finger: each edge's trim zone, so a handle is 44 px across with the gap beside it
const LONG_PRESS_MS = 450;
const TAP_SLOP = 8; // px a finger may wander and still count as a tap or a long press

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
  onZoom,
  onLongPress,
  onItemMenu,
  store,
  footage = null,
  trackState = {},
  onTrackState,
  checks = [],
  onFix,
  suggestions = [],
  onAcceptSuggestion,
  highlight = [],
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
  /** Pinch on the timeline (touch): the new zoom. */
  onZoom?: (pxPerSec: number) => void;
  /** Long press on an item (touch): its actions. */
  onLongPress?: (s: Exclude<Selection, null>) => void;
  /** Right-click on an item (mouse): its menu at the pointer. */
  onItemMenu?: (s: Exclude<Selection, null>, x: number, y: number) => void;
  /** The editor store: the playhead line follows its transient playhead (no re-render per frame). */
  store?: EditorStore;
  /** The footage URL: filmstrips and waveforms are drawn from it. */
  footage?: string | null;
  /** Lock / mute / hide per track. */
  trackState?: TrackState;
  onTrackState?: (next: TrackState) => void;
  /** The checks (qa.ts): a badge on the ruler at each, with its fix. */
  checks?: Violation[];
  onFix?: (rule: QaRule) => void;
  /** Suggested moments, drawn as ghost blocks; a click puts one on the timeline. */
  suggestions?: Suggestion[];
  onAcceptSuggestion?: (i: number) => void;
  /** Items a revision just changed (highlighted until kept or reverted). */
  highlight?: ChangedItem[];
}) {
  const head = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!store) return;
    return subscribeFrame(store, (f, s) => {
      if (head.current) head.current.style.transform = `translateX(${(f / (s.live ?? s.present).fps) * pxPerSec}px)`;
    });
  }, [store, pxPerSec]);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const on = () => setTouch(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const sceneRows = useMemo(() => packRows(spec.scenes), [spec.scenes]);
  const capRows = useMemo(() => packRows(spec.captions), [spec.captions]);
  const rowsOf = (key: TrackKey) => (key === "scenes" ? sceneRows : key === "captions" ? capRows : null);
  const TR = (touch ? TOUCH_TRACKS : TRACKS).map((t) => {
    const r = rowsOf(t.key);
    return r && r.count > 1 ? { ...t, height: Math.max(t.height, r.count * SUB_ROW + 6) } : t;
  });
  const flags = (key: TrackKey) => trackState[key] ?? {};
  const setFlag = (key: TrackKey, f: "locked" | "muted" | "hidden") => onTrackState?.({ ...trackState, [key]: { ...flags(key), [f]: !flags(key)[f] } });
  // Locked tracks don't take the pointer; hidden or muted ones are dimmed.
  const trackCls = (key: TrackKey) => cn(flags(key).locked && "pointer-events-none", (flags(key).hidden || flags(key).muted) && "opacity-40");
  const hi = (kind: string, i: number) => highlight.some((h) => h.kind === kind && h.i === i);
  const sourceUrls = useMemo(() => (footage && spec.hasFootage ? Array.from({ length: Math.max(1, spec.sources ?? 1) }, (_, i) => clipSource(footage, i)) : []), [footage, spec.hasFootage, spec.sources]);
  const media = useSourceMedia(sourceUrls, sources);
  const [openCheck, setOpenCheck] = useState<number | null>(null);
  useEffect(() => {
    if (openCheck === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenCheck(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openCheck]);

  // Pinch to zoom, keeping the point between the fingers under them. Native listeners: React's are passive.
  const pxRef = useRef(pxPerSec);
  const zoomRef = useRef(onZoom);
  useLayoutEffect(() => {
    pxRef.current = pxPerSec;
    zoomRef.current = onZoom;
  });
  const anchor = useRef<{ t: number; x: number } | null>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let start: { d: number; px: number } | null = null;
    const dist = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const onStart = (e: TouchEvent) => {
      if (e.touches.length === 2) start = { d: dist(e), px: pxRef.current };
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !start || !zoomRef.current) return;
      e.preventDefault();
      const mid = (e.touches[0].clientX + e.touches[1].clientX) / 2;
      const r = el.getBoundingClientRect();
      const x = mid - r.left;
      anchor.current = { t: (x + el.scrollLeft) / pxRef.current, x };
      const next = Math.max(6, Math.min(400, start.px * (dist(e) / Math.max(1, start.d))));
      if (Math.abs(next - pxRef.current) > 0.5) zoomRef.current(next);
    };
    const onEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) start = null;
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, []);
  // Ctrl/⌘ + wheel (and a trackpad pinch, which browsers send as one): zoom around the pointer.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey) || !zoomRef.current) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left;
      anchor.current = { t: (x + el.scrollLeft) / pxRef.current, x };
      const next = Math.max(6, Math.min(400, pxRef.current * Math.exp(-e.deltaY * 0.0025)));
      if (Math.abs(next - pxRef.current) > 0.1) zoomRef.current(next);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);
  useLayoutEffect(() => {
    const el = scroller.current;
    const a = anchor.current;
    if (!el || !a) return;
    el.scrollLeft = Math.max(0, a.t * pxPerSec - a.x);
    anchor.current = null;
  }, [pxPerSec]);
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
    if (e.pointerType === "touch" && !(e.target as HTMLElement).closest("[data-ruler]")) {
      const x0 = e.clientX;
      const y0 = e.clientY;
      const up = (ev: PointerEvent) => {
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", cancel);
        if (Math.abs(ev.clientX - x0) < TAP_SLOP && Math.abs(ev.clientY - y0) < TAP_SLOP) {
          onSeek(Math.min(spec.duration, timeAt(ev.clientX)));
          onSelect(null);
        }
      };
      const cancel = () => {
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", cancel);
      };
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", cancel);
      return;
    }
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

  /**
   * A finger: a tap selects, a long press opens the item's actions, and only a selected item drags
   * (so swiping across unselected items scrolls the timeline, as in mobile editors).
   */
  function touchItem(e: ReactPointerEvent<HTMLElement>, kind: Exclude<Selection, null>["kind"], i: number): boolean {
    if (e.pointerType !== "touch") return false;
    const target = e.currentTarget;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const selected = sel(kind, i);
    let done = false;
    const s = { kind, i } as Exclude<Selection, null>;
    const timer = window.setTimeout(() => {
      done = true;
      drag.current = null;
      onPreview(null);
      onSelect(s);
      navigator.vibrate?.(10);
      // The lifting finger fires a click on whatever the action sheet put under it: swallow that one click.
      const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 1000);
      onLongPress?.(s);
    }, LONG_PRESS_MS);
    const move = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - x0) > TAP_SLOP || Math.abs(ev.clientY - y0) > TAP_SLOP) clearTimeout(timer);
    };
    const end = (ev: PointerEvent) => {
      clearTimeout(timer);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", end);
      target.removeEventListener("pointercancel", end);
      if (!done && !selected && ev.type === "pointerup" && Math.abs(ev.clientX - x0) < TAP_SLOP && Math.abs(ev.clientY - y0) < TAP_SLOP) onSelect(s);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
    // Not selected yet: let the browser scroll; selection happens on the tap.
    return !selected;
  }

  function startDrag(e: ReactPointerEvent<HTMLElement>, kind: Drag["kind"], i: number) {
    e.stopPropagation();
    if (e.button !== 0) return;
    if (touchItem(e, kind, i)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const resizable = kind !== "sfx";
    const edge = e.pointerType === "touch" ? Math.min(TOUCH_EDGE, r.width / 3) : EDGE;
    const mode: Drag["mode"] = resizable && x <= edge ? "start" : resizable && x >= r.width - edge ? "end" : "move";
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
      if (!d.moved || ev.type === "pointercancel") {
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
  const top = (key: TrackKey) => HEAD + TR.slice(0, TR.findIndex((t) => t.key === key)).reduce((a, t) => a + t.height, 0);
  const trackH = (key: TrackKey) => TR.find((t) => t.key === key)!.height;
  const block = (start: number, end: number, key: TrackKey, row = 0) => {
    const multi = (rowsOf(key)?.count ?? 1) > 1;
    return {
      left: start * pxPerSec,
      width: Math.max(6, (end - start) * pxPerSec - 1),
      top: top(key) + 3 + (multi ? row * SUB_ROW : 0),
      height: multi ? SUB_ROW - 3 : trackH(key) - 6,
      ...(multi ? { lineHeight: `${SUB_ROW - 3}px` } : {}),
    };
  };
  const totalH = HEAD + TR.reduce((a, t) => a + t.height, 0);
  // Android opens a context menu on long press; the editor shows its own.
  const noMenu = (e: ReactMouseEvent) => {
    if (touch) e.preventDefault();
  };
  // Right-click (a mouse; touch keeps its long press): the item is selected and its menu opens at the pointer.
  const itemMenu = (e: ReactMouseEvent, kind: "scenes" | "captions" | "segments" | "sfx" | "zooms", i: number) => {
    if (touch || !onItemMenu) return noMenu(e);
    e.preventDefault();
    e.stopPropagation();
    onSelect({ kind, i });
    onItemMenu({ kind, i }, e.clientX, e.clientY);
  };
  // A selected item takes the finger (drag/trim); unselected ones let it scroll the timeline.
  const touchStyle = (kind: string, i: number) => (touch ? { touchAction: sel(kind, i) ? "none" : "pan-x pan-y" } : undefined);

  return (
    <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] bg-stage-raised text-[11px] sm:grid-cols-[7.25rem_minmax(0,1fr)]" onContextMenu={noMenu}>
      <div className="border-r border-stage-line">
        <div style={{ height: HEAD }} className="border-b border-stage-line" />
        {TR.map((t) => {
          const f = flags(t.key);
          const sw = TRACK_SWITCHES[t.key];
          const tbtn = "hidden size-5 items-center justify-center rounded text-stage-muted hover:bg-white/10 hover:text-white sm:flex";
          return (
            <div key={t.key} style={{ height: t.height }} className="flex items-center gap-0.5 border-b border-white/[0.05] px-1.5 text-[10px] font-medium text-stage-muted sm:px-2 sm:text-[11px]">
              <span className="min-w-0 flex-1 truncate">{t.label}</span>
              {onTrackState && (
                <>
                  {sw.hide && (
                    <button type="button" className={cn(tbtn, f.hidden && "text-stage-accent")} aria-pressed={Boolean(f.hidden)} aria-label={f.hidden ? `Show ${t.label} in the preview` : `Hide ${t.label} in the preview`} title={f.hidden ? "Hidden in the preview (the export keeps it)" : "Hide in the preview"} onClick={() => setFlag(t.key, "hidden")}>
                      {f.hidden ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                    </button>
                  )}
                  {sw.mute && (
                    <button type="button" className={cn(tbtn, f.muted && "text-stage-accent")} aria-pressed={Boolean(f.muted)} aria-label={f.muted ? `Unmute ${t.label}` : `Mute ${t.label}`} title={f.muted ? "Muted in the preview (the export keeps it)" : "Mute in the preview"} onClick={() => setFlag(t.key, "muted")}>
                      {f.muted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                    </button>
                  )}
                  <button type="button" className={cn(tbtn, f.locked && "text-stage-accent")} aria-pressed={Boolean(f.locked)} aria-label={f.locked ? `Unlock ${t.label}` : `Lock ${t.label}`} title={f.locked ? "Locked: its items can't be moved" : "Lock"} onClick={() => setFlag(t.key, "locked")}>
                    {f.locked ? <Lock className="size-3" /> : <LockOpen className="size-3" />}
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div ref={scroller} className="relative overflow-x-auto overscroll-x-contain select-none [-webkit-touch-callout:none] pointer-coarse:touch-pan-x pointer-coarse:touch-pan-y" onPointerDown={scrub} aria-label="Timeline" role="group">
        <div className="relative" style={{ width, height: totalH }}>
          {/* ruler */}
          <div data-ruler className="absolute inset-x-0 top-0 cursor-col-resize touch-none border-b border-stage-line" style={{ height: HEAD }}>
            {ticks.map((s) => (
              <span key={s} className="absolute top-0 h-full border-l border-stage-line-strong pl-1 font-mono text-[9px] leading-6 text-stage-muted" style={{ left: s * pxPerSec }}>
                {Math.floor(s / 60)}:{String(Math.floor(s % 60)).padStart(2, "0")}{s % 1 ? ".5" : ""}
              </span>
            ))}
          </div>
          {/* checks: a badge where each problem starts; click selects it, the popover fixes it */}
          {checks.map((c, k) => c.at == null ? null : (
            <div key={`q${k}`} className="absolute top-0 z-30" style={{ left: c.at * pxPerSec }}>
              <button
                type="button"
                data-item
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  const target = violationTarget(c);
                  if (target) onSelect(target);
                  onSeek(c.at ?? 0);
                  setOpenCheck(openCheck === k ? null : k);
                }}
                aria-label={`Check: ${c.message}`}
                title={c.message}
                className={cn("flex size-5 -translate-x-1/2 translate-y-0.5 items-center justify-center rounded-full ring-1 ring-black/50", c.severity === "error" ? "bg-red-500 text-white" : "bg-amber-400 text-black")}
              >
                <AlertTriangle className="size-3" aria-hidden />
              </button>
              {openCheck === k && (
                <div role="dialog" aria-label="Check" data-item onPointerDown={(e) => e.stopPropagation()} className="absolute left-0 top-6 w-60 -translate-x-1/2 rounded-lg border border-stage-line-strong bg-stage-raised p-2 text-[11px] text-stage-ink shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)]">
                  <p>{c.message}</p>
                  <div className="mt-2 flex gap-1.5">
                    {onFix && (
                      <button type="button" className="rounded-md bg-white px-2 py-1 font-medium text-black hover:bg-white/90" onClick={() => { onFix(c.ruleId); setOpenCheck(null); }}>Fix it</button>
                    )}
                    <button type="button" className="rounded-md border border-stage-line px-2 py-1 text-stage-muted hover:text-white" onClick={() => setOpenCheck(null)}>Close</button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {/* lanes */}
          {TR.map((t) => (
            <div key={t.key} className="absolute inset-x-0 border-b border-white/[0.05]" style={{ top: top(t.key), height: t.height }} />
          ))}

          {/* overlays */}
          {spec.scenes.map((s, i) => (
            <button
              key={`s${i}`}
              type="button"
              data-item
              onPointerDown={(e) => startDrag(e, "scenes", i)}
              onContextMenu={(e) => itemMenu(e, "scenes", i)}
              title={`${overlayLabel(s)} — drag to move, edges to resize`}
              className={cn(
                "absolute cursor-grab overflow-hidden truncate rounded-[5px] px-1.5 text-left font-medium leading-[28px] active:cursor-grabbing",
                s.template ? "bg-indigo-500 text-white" : s.media ? "bg-emerald-600 text-white" : s.type === "text" ? "bg-amber-400 text-black" : "bg-fuchsia-600 text-white",
                sel("scenes", i) ? "ring-2 ring-white" : hi("scenes", i) ? "ring-2 ring-amber-300 animate-pulse" : "ring-1 ring-black/40 hover:brightness-110",
                trackCls("scenes"),
              )}
              style={{ ...block(s.start, s.end, "scenes", sceneRows.rows[i]), ...touchStyle("scenes", i) }}
            >
              {overlayLabel(s)}
            </button>
          ))}

          {/* captions */}
          {spec.captions.map((c, i) => (
            <button
              key={`c${i}`}
              type="button"
              data-item
              onPointerDown={(e) => startDrag(e, "captions", i)}
              onContextMenu={(e) => itemMenu(e, "captions", i)}
              title={`“${c.text}” — drag to move, edges to resize`}
              className={cn(
                "absolute cursor-grab overflow-hidden truncate rounded-[5px] bg-zinc-200 px-1.5 text-left font-medium leading-[28px] text-zinc-900 active:cursor-grabbing",
                sel("captions", i) ? "ring-2 ring-stage-accent" : hi("captions", i) ? "ring-2 ring-amber-300 animate-pulse" : "ring-1 ring-black/40 hover:brightness-110",
                trackCls("captions"),
              )}
              style={{ ...block(c.start, c.end, "captions", capRows.rows[i]), ...touchStyle("captions", i) }}
            >
              {c.text}
            </button>
          ))}

          {/* punch-ins: a click on the empty lane adds one there */}
          <div
            data-item
            className={cn("absolute inset-x-0 cursor-copy", flags("zooms").locked && "pointer-events-none")}
            style={{ top: top("zooms"), height: trackH("zooms") }}
            title="Click to add a punch-in here"
            aria-label="Zoom lane: click to add a punch-in"
            onPointerDown={(e) => {
              if (e.button !== 0 || e.target !== e.currentTarget || e.pointerType === "touch") return;
              e.stopPropagation();
              const at = Math.min(spec.duration, timeAt(e.clientX));
              const next = addZoom(present, at);
              if (next === present) return;
              onCommit(next);
              onSelect({ kind: "zooms", i: Math.max(0, indexAt(next.zooms, Math.round(Math.max(0, Math.min(at, spec.duration - 0.1)) * 1e6) / 1e6)) });
              onSeek(at);
            }}
          />
          {(spec.zooms ?? []).map((z, i) => (
            <button
              key={`z${i}`}
              type="button"
              data-item
              onPointerDown={(e) => startDrag(e, "zooms", i)}
              onContextMenu={(e) => itemMenu(e, "zooms", i)}
              title={`Punch-in ${Math.round(z.scale * 100)}% · ${z.start.toFixed(2)}–${z.end.toFixed(2)} s — drag to move, edges to resize`}
              className={cn(
                "absolute z-[11] cursor-grab overflow-hidden truncate rounded-[4px] bg-orange-500 px-1 text-left text-[10px] font-medium text-black active:cursor-grabbing",
                sel("zooms", i) ? "ring-2 ring-white" : hi("zooms", i) ? "ring-2 ring-amber-300 animate-pulse" : "ring-1 ring-black/40 hover:brightness-110",
                trackCls("zooms"),
              )}
              style={{ ...block(z.start, z.end, "zooms"), lineHeight: `${trackH("zooms") - 6}px`, ...touchStyle("zooms", i) }}
            >
              {Math.round(z.scale * 100)}%
            </button>
          ))}

          {/* suggested moments: ghost blocks, one click puts them on the timeline */}
          {onAcceptSuggestion && suggestions.map((g, i) => (
            <button
              key={`g${i}`}
              type="button"
              data-item
              onPointerDown={(e) => { e.stopPropagation(); }}
              onClick={() => onAcceptSuggestion(i)}
              title={`${g.reason} — click to add`}
              aria-label={`Suggested: ${g.kind === "zoom" ? "punch in" : "graphic"} at ${g.start.toFixed(1)} s (${g.label}). Add it`}
              className="absolute z-[11] flex items-center gap-0.5 overflow-hidden truncate rounded-[5px] border border-dashed border-white/70 bg-white/10 px-1 text-left text-[10px] font-medium text-white hover:bg-white/25"
              style={g.kind === "zoom" ? { ...block(g.start, g.end, "zooms") } : { ...block(g.start, g.end, "scenes"), top: top("scenes") + 3, height: Math.min(trackH("scenes") - 6, 28), lineHeight: "normal" }}
            >
              <Plus className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{g.kind === "zoom" ? "Punch in" : "Graphic"} · {g.label}</span>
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
              onContextMenu={(e) => itemMenu(e, "segments", i)}
                    title={`Clip ${i + 1}: source ${s.srcIn.toFixed(2)}–${s.srcOut.toFixed(2)} s — drag to reorder, edges to trim`}
                    className={cn(
                      "absolute cursor-grab overflow-hidden rounded-[6px] bg-sky-700 px-1.5 text-left text-white active:cursor-grabbing",
                      sel("segments", i) ? "ring-2 ring-white" : hi("segments", i) ? "ring-2 ring-amber-300 animate-pulse" : "ring-1 ring-black/50 hover:brightness-110",
                      s.volume === 0 && "opacity-80",
                      trackCls("segments"),
                    )}
                    style={{ ...block(start, end, "segments"), ...touchStyle("segments", i) }}
                  >
                    <SegmentMedia
                      thumbs={media.thumbs[s.src ?? 0] ?? []}
                      wave={media.waves[s.src ?? 0] ?? null}
                      srcIn={s.srcIn}
                      srcOut={s.srcOut}
                      width={Math.max(6, (end - start) * pxPerSec - 1)}
                      height={trackH("segments") - 6}
                      ratio={spec.width / spec.height}
                    />
                    <span className="relative block truncate pt-1 font-medium leading-4 [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">Clip {i + 1}{s.speed && s.speed !== 1 ? ` · ${s.speed}×` : ""}</span>
                    <span className="relative block truncate font-mono text-[9px] leading-4 text-white/80 [text-shadow:0_1px_2px_rgba(0,0,0,0.9)]">
                      {(s.src ? `#${s.src + 1} ` : "") + `${s.srcIn.toFixed(1)}–${s.srcOut.toFixed(1)}s`}{s.look ? ` · ${s.look}` : ""}{s.volume === 0 ? " · muted" : ""}
                    </span>
                    <span className={cn("pointer-events-none absolute inset-y-1 left-0.5 w-1 rounded-full bg-white/40", touch && sel("segments", i) && "w-2 bg-white")} />
                    <span className={cn("pointer-events-none absolute inset-y-1 right-0.5 w-1 rounded-full bg-white/40", touch && sel("segments", i) && "w-2 bg-white")} />
                  </button>
                  {i > 0 && (
                    <button
                      type="button"
                      data-item
                      onPointerDown={(e) => { e.stopPropagation(); if (!touchItem(e, "transitions", i)) onSelect({ kind: "transitions", i }); }}
                      aria-label={tr ? `Transition into clip ${i + 1}: ${tr.kind.replace("_", " ")}` : `Add a transition into clip ${i + 1}`}
                      title={tr ? `Transition: ${tr.kind.replace("_", " ")}` : "Add a transition"}
                      className={cn(
                        "absolute z-10 flex size-3 -translate-x-1/2 rotate-45 items-center justify-center rounded-[2px] border before:absolute before:-inset-3 before:content-['']",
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
              onContextMenu={(e) => itemMenu(e, "sfx", i)}
                title={`${lib ? categoryLabel(lib.category) : c.sound} at ${c.at.toFixed(2)} s — drag to move`}
                className={cn(
                  "absolute cursor-grab overflow-hidden truncate rounded-[4px] bg-yellow-300 px-1 text-left font-medium leading-[24px] text-black active:cursor-grabbing",
                  sel("sfx", i) ? "ring-2 ring-white" : hi("sfx", i) ? "ring-2 ring-amber-300 animate-pulse" : "ring-1 ring-black/40",
                  trackCls("sfx"),
                )}
                style={{ ...block(c.at, c.at + Math.max(0.25, soundLen(c.id)), "sfx"), ...touchStyle("sfx", i) }}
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
              onPointerDown={(e) => { e.stopPropagation(); if (!touchItem(e, "voiceover", 0)) onSelect({ kind: "voiceover", i: 0 }); }}
              className={cn("absolute truncate rounded-[4px] bg-violet-600 px-1.5 text-left font-medium leading-[24px] text-white", sel("voiceover", 0) && "ring-2 ring-white", trackCls("audio"))}
              style={{ ...block(0, spec.duration, "audio"), height: (trackH("audio") - 6) / (spec.music ? 2 : 1), lineHeight: spec.music ? "12px" : "24px" }}
            >
              Voiceover
            </button>
          )}
          {spec.music && (
            <button
              type="button"
              data-item
              onPointerDown={(e) => { e.stopPropagation(); if (!touchItem(e, "music", 0)) onSelect({ kind: "music", i: 0 }); }}
              className={cn("absolute truncate rounded-[4px] bg-teal-700 px-1.5 text-left font-medium text-white", sel("music", 0) && "ring-2 ring-white", trackCls("audio"))}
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
          <div ref={head} className="pointer-events-none absolute inset-y-0 left-0 z-20 w-px bg-red-500 will-change-transform" style={{ transform: `translateX(${(store ? store.getState().frame / spec.fps : playhead) * pxPerSec}px)` }}>
            <span className="absolute -left-[5px] top-0 size-[11px] rounded-sm bg-red-500" />
          </div>
        </div>
      </div>
    </div>
  );
}


/** A footage piece's filmstrip (thumbnails at its source times) with the source's waveform along its foot. */
function SegmentMedia({ thumbs, wave, srcIn, srcOut, width, height, ratio }: { thumbs: { t: number; url: string }[]; wave: Float32Array | null; srcIn: number; srcOut: number; width: number; height: number; ratio: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tileW = Math.max(12, Math.round(Math.min(height, THUMB_H * 1.4) * Math.min(1.8, Math.max(0.5, ratio))));
  const tiles = thumbs.length ? Math.max(1, Math.min(200, Math.ceil(width / tileW))) : 0;
  const waveH = Math.round(height * 0.38);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !wave) return;
    const w = Math.max(1, Math.min(2000, Math.round(width)));
    c.width = w;
    c.height = waveH * 2;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "rgba(186, 230, 253, 0.9)";
    const a = srcIn * WAVE_PER_SEC;
    const per = ((srcOut - srcIn) * WAVE_PER_SEC) / w;
    for (let x = 0; x < w; x++) {
      let m = 0;
      const j0 = Math.floor(a + x * per);
      const j1 = Math.max(j0 + 1, Math.floor(a + (x + 1) * per));
      for (let j = j0; j < j1 && j < wave.length; j++) if (wave[j] > m) m = wave[j];
      const h = Math.max(1, m * c.height);
      ctx.fillRect(x, c.height - h, 1, h);
    }
  }, [wave, srcIn, srcOut, width, waveH]);
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {tiles > 0 && (
        <span className="absolute inset-0 flex opacity-70">
          {Array.from({ length: tiles }, (_, k) => {
            const at = srcIn + ((k + 0.5) / tiles) * (srcOut - srcIn);
            const th = thumbAt(thumbs, at);
            // eslint-disable-next-line @next/next/no-img-element
            return th ? <img key={k} src={th.url} alt="" draggable={false} className="h-full shrink-0 object-cover" style={{ width: tileW }} /> : null;
          })}
        </span>
      )}
      {wave && <canvas ref={canvas} className="absolute inset-x-0 bottom-0 w-full bg-black/35" style={{ height: waveH }} />}
    </span>
  );
}
