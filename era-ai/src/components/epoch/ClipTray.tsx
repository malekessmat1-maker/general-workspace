"use client";

import { useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, GripVertical, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { TakeUpload } from "@/lib/epoch/editing";

/**
 * The composer's main clips (the takes of one shoot, edited into one video), as attachment chips: a thumbnail (from
 * the file in this browser), the upload's progress, and a remove button. With several clips they can be put in order
 * by dragging, or with the arrow buttons, and the creator chooses between "Let Era choose the order" (the default: Era
 * puts the takes in story order) and "Keep my order". Moving a clip by hand switches to "Keep my order".
 */
export function ClipTray({
  clips,
  max,
  limitNote,
  ordered,
  onOrderedChange,
  onMove,
  onRemove,
  disabled,
}: {
  clips: readonly TakeUpload[];
  max: number;
  /** Another limit to show next to the count, e.g. "30 min in total". */
  limitNote?: string;
  /** Absent: a single clip, no order to set. */
  ordered?: boolean;
  onOrderedChange?: (ordered: boolean) => void;
  onMove?: (from: number, to: number) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  if (!clips.length) return null;
  const many = clips.length > 1 && Boolean(onMove);
  const move = (from: number, to: number) => {
    if (!onMove || to < 0 || to >= clips.length || from === to) return;
    onMove(from, to);
    onOrderedChange?.(true);
  };

  return (
    <div className="px-1 pb-1 pt-1">
      <ol aria-label={`Clips, ${clips.length} of ${max}`} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
        {clips.map((c, i) => {
          const state = c.error ? "error" : c.key ? "ready" : "uploading";
          return (
            <li
              key={c.id}
              draggable={many && !disabled}
              onDragStart={(e) => {
                setDragFrom(i);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(i));
              }}
              onDragOver={(e) => {
                if (dragFrom === null) return;
                e.preventDefault();
                e.stopPropagation();
                setOver(i);
              }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => {
                if (dragFrom === null) return;
                e.preventDefault();
                e.stopPropagation();
                move(dragFrom, i);
                setDragFrom(null);
                setOver(null);
              }}
              onDragEnd={() => {
                setDragFrom(null);
                setOver(null);
              }}
              className={cn(
                "group relative flex w-[8.5rem] shrink-0 flex-col self-start overflow-hidden rounded-xl border bg-surface transition-[border-color,opacity,transform] duration-150",
                state === "error" ? "border-danger/60" : "border-line",
                dragFrom === i && "opacity-50",
                over === i && dragFrom !== i && "border-accent",
                many && !disabled && "cursor-grab active:cursor-grabbing",
              )}
            >
              <div className="relative aspect-video overflow-hidden bg-screen">
                {c.localUrl ? (
                  <video src={`${c.localUrl}#t=0.5`} muted playsInline preload="metadata" aria-hidden tabIndex={-1} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <span aria-hidden className="absolute inset-0 flex items-center justify-center text-[10px] text-white/50">
                    {c.name.split(".").pop()?.toUpperCase()}
                  </span>
                )}
                <span className="absolute start-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-black/70 px-1 font-mono text-[10px] font-semibold text-white">{i + 1}</span>
                {many && <GripVertical aria-hidden className="absolute bottom-1.5 start-1.5 size-3.5 text-white/80 opacity-0 transition-opacity group-hover:opacity-100" />}
                <button
                  type="button"
                  onClick={() => onRemove(c.id)}
                  aria-label={`Remove ${c.name}`}
                  className="absolute end-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/70 text-white opacity-90 hover:bg-black"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
                {state === "uploading" && (
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-black/50" role="progressbar" aria-label={`Uploading ${c.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(c.progress * 100)}>
                    <div className="h-full bg-accent transition-[width] duration-200" style={{ width: `${Math.max(4, c.progress * 100)}%` }} />
                  </div>
                )}
                {state === "error" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-danger">
                    <AlertCircle className="size-5" aria-hidden />
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <span className={cn("min-w-0 flex-1 truncate text-[11px]", state === "error" ? "text-danger" : "text-ink-2")} title={c.error ?? c.name}>
                  {state === "error" ? "Upload failed" : state === "uploading" ? `${Math.round(c.progress * 100)}%` : c.name}
                </span>
                {many && (
                  <>
                    <button type="button" disabled={disabled || i === 0} onClick={() => move(i, i - 1)} aria-label={`Move ${c.name} earlier`} className="flex size-6 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-ink disabled:opacity-30">
                      <ChevronLeft className="size-3.5 rtl:-scale-x-100" aria-hidden />
                    </button>
                    <button type="button" disabled={disabled || i === clips.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move ${c.name} later`} className="flex size-6 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-ink disabled:opacity-30">
                      <ChevronRight className="size-3.5 rtl:-scale-x-100" aria-hidden />
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {many && onOrderedChange && (
        <fieldset className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs text-ink-2">
          <legend className="sr-only">Clip order</legend>
          <label className="inline-flex min-h-8 cursor-pointer items-center gap-1.5">
            <input type="radio" name="clip-order" checked={!ordered} onChange={() => onOrderedChange(false)} className="size-3.5 accent-[var(--accent)]" />
            Let Era choose the order
          </label>
          <label className="inline-flex min-h-8 cursor-pointer items-center gap-1.5">
            <input type="radio" name="clip-order" checked={Boolean(ordered)} onChange={() => onOrderedChange(true)} className="size-3.5 accent-[var(--accent)]" />
            Keep my order
          </label>
          <span className="text-muted">
            {clips.length}/{max} clips{limitNote ? ` · ${limitNote}` : ""} · drag to reorder
          </span>
        </fieldset>
      )}
    </div>
  );
}
