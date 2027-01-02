"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Eraser, Scissors, Trash2, VolumeX } from "lucide-react";
import { cn } from "@/lib/cn";
import { fillerRanges, isFiller, removeRanges, silenceRanges, transcriptWords, wordRanges, type Range } from "@/lib/editor/timeline-logic";
import { subscribeFrame, type EditorStore } from "@/lib/editor/store";
import type { RenderSpec } from "../../../sandbox/render/src/types";

/**
 * Edit by text: the words of the edit's captions, in order. Click a word to go there; Shift-click to select a run,
 * Ctrl/⌘-click to add or take one word; Delete cuts the selected words out of the video (the footage and everything
 * on it closes up). "Remove fillers" and "Remove silences" do the same for every filler word / long pause.
 */
export function TranscriptPanel({
  spec,
  store,
  onSeek,
  onCommit,
  onNotice,
  onSelectionRange,
}: {
  spec: RenderSpec;
  store: EditorStore;
  onSeek: (seconds: number) => void;
  onCommit: (s: RenderSpec) => void;
  onNotice: (text: string) => void;
  /** The time range the selected words cover (for "Ask Era to fix this"), or null. */
  onSelectionRange?: (r: Range | null) => void;
}) {
  const words = useMemo(() => transcriptWords(spec), [spec]);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [shownFor, setShownFor] = useState(words);
  if (shownFor !== words) {
    // A new edit (or an undo): the old selection no longer points at the same words.
    setShownFor(words);
    setSel(new Set());
    setAnchor(null);
  }
  const ranges = useMemo(() => wordRanges(words, sel), [words, sel]);
  useEffect(() => {
    onSelectionRange?.(ranges.length ? { start: ranges[0].start, end: ranges[ranges.length - 1].end } : null);
  }, [ranges, onSelectionRange]);

  // The word being said follows the playhead (a class change on two nodes, no re-render per frame).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let last = -1;
    return subscribeFrame(store, (f, st) => {
      const t = f / (st.live ?? st.present).fps;
      let k = -1;
      for (let j = 0; j < words.length; j++) {
        if (words[j].start <= t + 1e-3) k = j;
        else break;
      }
      if (k === last || !box.current) return;
      box.current.querySelector(`[data-w="${last}"]`)?.classList.remove("bg-white/15");
      box.current.querySelector(`[data-w="${k}"]`)?.classList.add("bg-white/15");
      last = k;
    });
  }, [store, words]);

  const fillers = useMemo(() => fillerRanges(words), [words]);
  const silences = useMemo(() => silenceRanges(spec, words), [spec, words]);
  const silenceSecs = silences.reduce((a, r) => a + (r.end - r.start), 0);

  const cut = (rs: Range[], what: string) => {
    if (!rs.length) return;
    const next = removeRanges(spec, rs);
    if (next === spec) return onNotice(spec.hasFootage ? "Nothing to cut there." : "This edit has no footage to cut.");
    const saved = spec.duration - next.duration;
    onCommit(next);
    setSel(new Set());
    onNotice(`${what} (${saved.toFixed(1)} s shorter). Undo brings it back.`);
  };

  function click(k: number, e: React.MouseEvent) {
    if (e.shiftKey && anchor !== null) {
      const [a, b] = anchor < k ? [anchor, k] : [k, anchor];
      setSel(new Set(Array.from({ length: b - a + 1 }, (_, j) => a + j)));
      return;
    }
    if (e.metaKey || e.ctrlKey) {
      setSel((s) => {
        const n = new Set(s);
        if (n.has(k)) n.delete(k);
        else n.add(k);
        return n;
      });
      setAnchor(k);
      return;
    }
    setSel(new Set([k]));
    setAnchor(k);
    onSeek(words[k].start);
  }

  function onKey(e: ReactKeyboardEvent) {
    if ((e.key === "Delete" || e.key === "Backspace") && sel.size) {
      e.preventDefault();
      e.stopPropagation(); // not the timeline's Delete
      cut(ranges, `Cut ${sel.size === 1 ? "a word" : `${sel.size} words`}`);
    } else if (e.key === "Escape" && sel.size) {
      e.stopPropagation();
      setSel(new Set());
    }
  }

  if (!words.length) {
    return <p className="px-3 py-2 text-xs text-stage-muted">No transcript: this edit has no captions with word timings.</p>;
  }
  const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-stage-line px-2.5 text-xs text-stage-ink hover:bg-white/10 disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex min-h-0 flex-col" aria-label="Transcript">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-stage-line px-3 py-1.5">
        <button type="button" className={btn} disabled={!sel.size || !spec.hasFootage} onClick={() => cut(ranges, `Cut ${sel.size === 1 ? "a word" : `${sel.size} words`}`)} title="Cut the selected words out of the video (Delete)">
          <Trash2 className="size-3.5" aria-hidden /> Delete words{sel.size ? ` (${sel.size})` : ""}
        </button>
        <button type="button" className={btn} disabled={!fillers.length || !spec.hasFootage} onClick={() => cut(fillers, `Removed ${fillers.length} filler word${fillers.length === 1 ? "" : "s"}`)} title="Cut every highlighted filler word">
          <Eraser className="size-3.5" aria-hidden /> Remove fillers ({fillers.length})
        </button>
        <button type="button" className={btn} disabled={!silences.length || !spec.hasFootage} onClick={() => cut(silences, `Removed ${silences.length} pause${silences.length === 1 ? "" : "s"}`)} title="Cut every pause longer than 0.6 s, leaving a short breath">
          <VolumeX className="size-3.5" aria-hidden /> Remove silences &gt;0.6s ({silences.length}{silences.length ? `, ${silenceSecs.toFixed(1)} s` : ""})
        </button>
        <span className="ms-auto hidden items-center gap-1 text-[11px] text-stage-muted md:inline-flex">
          <Scissors className="size-3" aria-hidden /> Click a word to go there · Shift-click selects · Delete cuts
        </span>
      </div>
      <div
        ref={box}
        tabIndex={0}
        onKeyDown={onKey}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2 text-sm leading-7 text-stage-ink outline-none focus-visible:ring-1 focus-visible:ring-stage-accent"
        role="listbox"
        aria-multiselectable="true"
        aria-label="Words: select and press Delete to cut them out"
      >
        {words.map((w, k) => {
          const filler = isFiller(w.text);
          const gap = k > 0 && w.start - words[k - 1].end > 0.6;
          return (
            <span key={k}>
              {gap && <span className="mx-0.5 inline-flex items-center rounded bg-white/5 px-1 align-middle text-[10px] text-stage-muted" title="A pause longer than 0.6 s">{(w.start - words[k - 1].end).toFixed(1)}s</span>}
              <span
                data-w={k}
                role="option"
                aria-selected={sel.has(k)}
                onClick={(e) => click(k, e)}
                className={cn(
                  "cursor-pointer rounded px-0.5 transition-colors hover:bg-white/10",
                  sel.has(k) && "bg-stage-accent/40 text-white",
                  filler && !sel.has(k) && "text-amber-300 underline decoration-dotted underline-offset-4",
                )}
                title={`${w.start.toFixed(2)} s${filler ? " · filler" : ""}`}
              >
                {w.text}
              </span>{" "}
            </span>
          );
        })}
      </div>
      <p className="sr-only">Filler words are underlined.</p>
    </div>
  );
}
