"use client";

import { Thumbnail } from "@remotion/player";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, CornerDownLeft, HelpCircle, Lightbulb, Loader2, MessageSquareText, Palette, Rows3, Undo2, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { ARCHETYPE_LABELS, COLOR_LOOK_LABELS, type ArchetypeId } from "@/lib/engines/archetype-ids";
import type { QaRule, Violation } from "@/lib/engines/qa";
import { acceptSuggestion, loudPeaks, suggestMoments, type Range, type TrackState } from "@/lib/editor/timeline-logic";
import type { ChangedItem, ScopedTarget } from "@/lib/editor/scopedFix";
import type { EditorStore } from "@/lib/editor/store";
import type { ColorLook, RenderSpec } from "../../../sandbox/render/src/types";
import { PreviewComposition, clipSource, type PreviewProps } from "@/components/studio/PreviewComposition";
import { EditorTimeline, type Selection } from "./EditorTimeline";
import { TranscriptPanel } from "./TranscriptPanel";
import { WAVE_PER_SEC, useSourceMedia } from "./filmstrip";
import type { LibrarySound } from "./LibraryPanel";

const MIN_PX = 6;
const MAX_PX = 400;
/** The zoom slider runs on a log scale: 0–100 → 6–400 px a second. */
const toSlider = (px: number) => Math.round((Math.log(px / MIN_PX) / Math.log(MAX_PX / MIN_PX)) * 100);
const fromSlider = (v: number) => MIN_PX * Math.pow(MAX_PX / MIN_PX, v / 100);

/** Three looks for "Style variants": an edit style with a colour look that suits it. */
const VARIANTS: { id: ArchetypeId; look: ColorLook }[] = [
  { id: "hormozi", look: "clean_high_contrast" },
  { id: "cinematic", look: "teal_orange" },
  { id: "documentary", look: "moody_documentary" },
];

export const SHORTCUTS: [string, string][] = [
  ["Space", "Play / pause"],
  ["J · K · L", "Back · stop · forward (again: faster)"],
  ["← →", "One frame (Shift: one second)"],
  ["Home / End", "Start / end"],
  ["S", "Split at the playhead"],
  ["Del", "Delete (ripple when the ripple switch is on)"],
  ["Shift+Del", "Delete the other way round (ripple ↔ leave the gap)"],
  ["Ctrl/⌘+C · V · D", "Copy · paste at the playhead · duplicate"],
  ["Ctrl/⌘+Z", "Undo (Shift: redo)"],
  ["+ / −", "Zoom the timeline"],
  ["Ctrl/⌘ + wheel", "Zoom the timeline around the pointer"],
  ["Click the Zoom lane", "Add a punch-in there"],
  ["Transcript: Shift-click, Del", "Select words, cut them out of the video"],
  ["?", "This list"],
];

/**
 * The editor's timeline with its tool bar: zoom (slider, buttons, Ctrl/⌘+wheel), the ripple switch, the transcript,
 * suggested moments, style variants, "Ask Era to fix this" on the selection, the shortcuts sheet, and Keep / Revert
 * after a scoped fix.
 */
export function TimelinePanel(props: {
  spec: RenderSpec;
  present: RenderSpec;
  footage: string | null;
  store: EditorStore;
  pxPerSec: number;
  onZoom: (px: number) => void;
  selection: Selection;
  onSelect: (s: Selection) => void;
  sounds: LibrarySound[];
  sources: number[];
  onSeek: (seconds: number) => void;
  onPreview: (s: RenderSpec | null) => void;
  onCommit: (s: RenderSpec) => void;
  onLongPress: () => void;
  onItemMenu?: (s: Exclude<Selection, null>, x: number, y: number) => void;
  ripple: boolean;
  onRipple: (on: boolean) => void;
  trackState: TrackState;
  onTrackState: (t: TrackState) => void;
  checks: Violation[];
  onFix: (rule: QaRule) => void;
  onNotice: (text: string) => void;
  /** Sends a revision scoped to one item or a time range. */
  onAskScoped: (target: ScopedTarget, comment: string) => void;
  asking: boolean;
  /** After a scoped fix: what changed, to highlight and Keep / Revert. */
  review: { changed: ChangedItem[]; removed: number } | null;
  onKeep: () => void;
  onRevert: () => void;
  playheadFrame: number;
}) {
  const { spec, present, footage, store, pxPerSec, onZoom, selection, onCommit, onNotice } = props;
  const [transcript, setTranscript] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const [variants, setVariants] = useState(false);
  const [help, setHelp] = useState(false);
  const [wordRange, setWordRange] = useState<Range | null>(null);
  const [comment, setComment] = useState("");
  const [askOpen, setAskOpen] = useState(false);

  // "?" opens the shortcuts (not while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("input,textarea,select,[contenteditable=true]")) return;
      if (e.key === "?") {
        e.preventDefault();
        setHelp((h) => !h);
      } else if (e.key === "Escape") setHelp(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Suggestions: stressed words and figures from the transcript, and the voice's loudness peaks.
  const urls = useMemo(() => (footage && spec.hasFootage ? Array.from({ length: Math.max(1, spec.sources ?? 1) }, (_, i) => clipSource(footage, i)) : []), [footage, spec.hasFootage, spec.sources]);
  const { waves } = useSourceMedia(urls, props.sources);
  const suggestions = useMemo(() => (suggest ? suggestMoments(present, { peaks: loudPeaks(present, waves, WAVE_PER_SEC) }) : []), [suggest, present, waves]);
  const accept = useCallback((i: number) => {
    const s = suggestions[i];
    if (!s) return;
    onCommit(acceptSuggestion(present, s));
    onNotice(`${s.kind === "zoom" ? "Punch-in" : "Graphic"} added at ${s.start.toFixed(1)} s. Undo takes it back.`);
  }, [suggestions, present, onCommit, onNotice]);

  // What "Ask Era to fix this" is about: the selected block, else the selected words' stretch.
  const target: ScopedTarget | null = selection ? { kind: selection.kind, i: selection.i } : wordRange ? { range: wordRange } : null;
  const targetLabel = selection
    ? { segments: "this clip", captions: "this caption", scenes: "this overlay", zooms: "this punch-in", sfx: "this sound", transitions: "this transition", voiceover: "the voiceover", music: "the music" }[selection.kind]
    : wordRange ? `${wordRange.start.toFixed(1)}–${wordRange.end.toFixed(1)} s` : "";
  const send = () => {
    if (!target || !comment.trim() || props.asking) return;
    props.onAskScoped(target, comment);
    setComment("");
    setAskOpen(false);
  };

  const tb = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-xs text-stage-muted hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-40";
  return (
    <div className="flex flex-col">
      {/* tool bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-stage-line bg-stage-raised px-2 py-1" role="toolbar" aria-label="Timeline tools">
        <button type="button" className={tb} onClick={() => onZoom(Math.max(MIN_PX, pxPerSec / 1.4))} aria-label="Zoom the timeline out (−)" title="Zoom out (−)"><ZoomOut className="size-4" /></button>
        <input type="range" min={0} max={100} value={toSlider(pxPerSec)} onChange={(e) => onZoom(fromSlider(Number(e.target.value)))} aria-label="Timeline zoom" className="w-20 accent-[var(--stage-accent)] sm:w-28" />
        <button type="button" className={tb} onClick={() => onZoom(Math.min(MAX_PX, pxPerSec * 1.4))} aria-label="Zoom the timeline in (+)" title="Zoom in (+)"><ZoomIn className="size-4" /></button>
        <span className="mx-1 h-5 w-px bg-stage-line" aria-hidden />
        <button
          type="button"
          role="switch"
          aria-checked={props.ripple}
          onClick={() => props.onRipple(!props.ripple)}
          className={cn(tb, props.ripple && "bg-white/10 text-white")}
          title={props.ripple ? "Ripple on: Delete closes the gap (Shift+Del leaves it)" : "Ripple off: Delete leaves a gap (Shift+Del closes it)"}
        >
          <Rows3 className="size-4" aria-hidden />
          <span>Ripple {props.ripple ? "on" : "off"}</span>
        </button>
        <button type="button" aria-pressed={transcript} onClick={() => setTranscript((v) => !v)} className={cn(tb, transcript && "bg-white/10 text-white")} title="Edit by text: cut words, fillers and pauses">
          <MessageSquareText className="size-4" aria-hidden /> Transcript
        </button>
        <button type="button" aria-pressed={suggest} onClick={() => setSuggest((v) => !v)} className={cn(tb, suggest && "bg-white/10 text-white")} title="Suggested punch-ins and graphics, from what is said and how loud">
          <Lightbulb className="size-4" aria-hidden /> Suggest{suggest && suggestions.length ? ` (${suggestions.length})` : ""}
        </button>
        <button type="button" onClick={() => setVariants(true)} className={tb} title="Try three edit styles side by side">
          <Palette className="size-4" aria-hidden /> Style variants
        </button>
        <span className="mx-1 h-5 w-px bg-stage-line" aria-hidden />
        <button type="button" disabled={!target} onClick={() => setAskOpen((v) => !v)} aria-expanded={askOpen} className={cn(tb, "text-stage-ink", askOpen && "bg-white/10")} title={target ? `Tell Era what to fix in ${targetLabel}` : "Select a block on the timeline (or words in the transcript) first"}>
          <MessageSquareText className="size-4 text-stage-accent" aria-hidden /> Ask Era to fix this
        </button>
        <button type="button" onClick={() => setHelp(true)} className={cn(tb, "ms-auto")} aria-label="Keyboard shortcuts (?)" title="Keyboard shortcuts (?)"><HelpCircle className="size-4" /></button>
      </div>

      {askOpen && target && (
        <form className="flex items-center gap-2 border-b border-stage-line bg-stage-overlay px-3 py-1.5" onSubmit={(e) => { e.preventDefault(); send(); }}>
          <span className="shrink-0 text-xs text-stage-muted">Fix {targetLabel}:</span>
          <input
            autoFocus
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setAskOpen(false); }}
            maxLength={1000}
            placeholder="What's wrong with it? “too long”, “use a bolder title”, “cut the ums”…"
            aria-label={`What should Era fix in ${targetLabel}`}
            className="min-w-0 flex-1 rounded-lg border border-stage-line-strong bg-stage px-2 py-1.5 text-sm text-white placeholder:text-stage-muted"
          />
          <button type="submit" disabled={!comment.trim() || props.asking} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-medium text-black disabled:opacity-40">
            {props.asking ? <Loader2 className="size-3.5 animate-spin" /> : <CornerDownLeft className="size-3.5" />} Send
          </button>
        </form>
      )}

      {props.review && (
        <div role="status" className="flex items-center gap-2 border-b border-stage-line bg-amber-300/10 px-3 py-1.5 text-xs">
          <span className="flex-1 text-stage-ink">
            Era changed {props.review.changed.length} item{props.review.changed.length === 1 ? "" : "s"}{props.review.removed ? ` and removed ${props.review.removed}` : ""} — highlighted on the timeline.
          </span>
          <button type="button" onClick={props.onKeep} className="inline-flex h-7 items-center gap-1 rounded-md bg-white px-2.5 font-medium text-black hover:bg-white/90"><Check className="size-3.5" /> Keep</button>
          <button type="button" onClick={props.onRevert} className="inline-flex h-7 items-center gap-1 rounded-md border border-stage-line-strong px-2.5 text-stage-ink hover:bg-white/10"><Undo2 className="size-3.5" /> Revert</button>
        </div>
      )}

      {transcript && (
        <div className="max-h-44 min-h-0 border-b border-stage-line bg-stage">
          <TranscriptPanel spec={present} store={store} onSeek={props.onSeek} onCommit={onCommit} onNotice={onNotice} onSelectionRange={setWordRange} />
        </div>
      )}

      <EditorTimeline
        spec={spec}
        present={present}
        pxPerSec={pxPerSec}
        playhead={props.playheadFrame / spec.fps}
        store={store}
        onItemMenu={props.onItemMenu}
        selection={selection}
        sounds={props.sounds}
        sources={props.sources}
        onSelect={props.onSelect}
        onSeek={props.onSeek}
        onPreview={props.onPreview}
        onCommit={onCommit}
        onZoom={onZoom}
        onLongPress={props.onLongPress}
        footage={footage}
        trackState={props.trackState}
        onTrackState={props.onTrackState}
        checks={props.checks}
        onFix={props.onFix}
        suggestions={suggestions}
        onAcceptSuggestion={suggest ? accept : undefined}
        highlight={props.review?.changed ?? []}
      />

      {help && <ShortcutsSheet onClose={() => setHelp(false)} />}
      {variants && (
        <StyleVariants
          spec={present}
          footage={footage}
          frame={props.playheadFrame}
          onClose={() => setVariants(false)}
          onPick={(s, label) => {
            onCommit(s);
            setVariants(false);
            onNotice(`${label} applied. Undo brings back what you had.`);
          }}
        />
      )}
    </div>
  );
}

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className={cn("max-h-[90dvh] w-full overflow-y-auto rounded-2xl border border-stage-line-strong bg-stage-raised p-4 text-stage-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]", wide ? "max-w-4xl" : "max-w-md")}>
        <div className="mb-3 flex items-center gap-2">
          <h2 className="flex-1 text-sm font-medium">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="flex size-8 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white"><X className="size-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ShortcutsSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="Keyboard shortcuts" onClose={onClose}>
      <dl className="space-y-1.5 text-xs">
        {SHORTCUTS.map(([k, d]) => (
          <div key={k} className="flex gap-3">
            <dt className="w-40 shrink-0 font-mono text-stage-ink">{k}</dt>
            <dd className="text-stage-muted">{d}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

/** Three edit styles (an archetype with its colour look) applied to this edit, each previewed at the playhead; pick one. */
function StyleVariants({ spec, footage, frame, onClose, onPick }: { spec: RenderSpec; footage: string | null; frame: number; onClose: () => void; onPick: (s: RenderSpec, label: string) => void }) {
  const [made, setMade] = useState<{ spec: RenderSpec; label: string; blurb: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // The archetypes carry every Rushes style: loaded only when asked for.
    import("@/lib/engines/archetype")
      .then(({ applyArchetype }) => {
        if (!alive) return;
        setMade(VARIANTS.map((v) => {
          const s = applyArchetype(spec, v.id);
          return { spec: { ...s, grade: { look: v.look } }, label: `${ARCHETYPE_LABELS[v.id].label} · ${COLOR_LOOK_LABELS[v.look]}`, blurb: ARCHETYPE_LABELS[v.id].blurb };
        }));
      })
      .catch(() => alive && setError("The styles couldn't be loaded. Try again."));
    return () => {
      alive = false;
    };
  }, [spec]);
  const at = Math.max(0, Math.min(spec.durationInFrames - 1, frame));
  return (
    <Modal title="Style variants" onClose={onClose} wide>
      <p className="mb-3 text-xs text-stage-muted">Your edit in three styles, at the playhead. Pick one to apply it (one undo step); the cut stays yours.</p>
      {error && <p className="text-xs text-stage-danger">{error}</p>}
      {!made && !error && <p className="flex items-center gap-2 text-xs text-stage-muted"><Loader2 className="size-4 animate-spin" /> Making the variants…</p>}
      {made && (
        <div className="grid gap-3 sm:grid-cols-3">
          {made.map((v) => (
            <button key={v.label} type="button" onClick={() => onPick(v.spec, v.label)} className="group flex flex-col gap-2 rounded-xl border border-stage-line p-2 text-start hover:border-stage-accent">
              <div className="relative mx-auto w-full overflow-hidden rounded-md bg-black" style={{ aspectRatio: `${spec.width} / ${spec.height}`, maxHeight: "18rem", width: spec.height > spec.width ? "auto" : "100%" }}>
                <Thumbnail
                  component={PreviewComposition}
                  inputProps={{ spec: v.spec, footage } satisfies PreviewProps}
                  frameToDisplay={Math.min(at, Math.max(0, v.spec.durationInFrames - 1))}
                  durationInFrames={Math.max(1, v.spec.durationInFrames)}
                  compositionWidth={v.spec.width}
                  compositionHeight={v.spec.height}
                  fps={v.spec.fps}
                  style={{ width: "100%", height: "100%" }}
                />
              </div>
              <span className="text-xs font-medium text-white">{v.label}</span>
              <span className="text-[11px] text-stage-muted">{v.blurb}</span>
              <span className="mt-auto rounded-md bg-white/10 py-1 text-center text-xs text-white group-hover:bg-white group-hover:text-black">Use this</span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
