"use client";

import { useMemo, useRef, useState } from "react";
import { Play, Plus, Search, Square } from "lucide-react";
import { cn } from "@/lib/cn";
import { editorEnginesOn } from "@/lib/engines/client-flags";
import { setAspect, setCaptionStyle, setTransition, updateSegment } from "@/lib/editor/ops";
import { ASPECT_OPTIONS, captionStyleOptions, kitScene, LOOK_OPTIONS, SCENE_TEMPLATES, TRANSITION_OPTIONS, categoryLabel } from "@/lib/editor/templates";
import { KIT_CATALOG } from "@/lib/engines/kit-catalog";
import { newSeed } from "@/lib/engines/seed";
import { KitPoster } from "./KitPoster";
import type { CaptionStyle, RenderScene, RenderSpec, SegmentLook } from "../../../sandbox/render/src/types";
import type { Selection } from "./EditorTimeline";

export type LibrarySound = { id: string; category: string; energy: "low" | "mid" | "high"; durationMs: number; anchorMs: number; url: string | null };

type Tab = "text" | "effects" | "sounds" | "transitions" | "looks" | "format";
const TABS: { id: Tab; label: string }[] = [
  { id: "text", label: "Text" },
  { id: "effects", label: "Effects" },
  { id: "sounds", label: "Sounds" },
  { id: "transitions", label: "Transitions" },
  { id: "looks", label: "Looks" },
  { id: "format", label: "Format" },
];

/** The editor's "add" panel: text, motion templates, the sound library, transitions, colour looks and the format. */
export function LibraryPanel({
  spec,
  sounds,
  selection,
  playhead,
  segmentAtPlayhead,
  onAddCaption,
  onAddScene,
  onAddSound,
  onCommit,
}: {
  spec: RenderSpec;
  sounds: LibrarySound[];
  selection: Selection;
  playhead: number;
  segmentAtPlayhead: number;
  onAddCaption: (text: string, style?: CaptionStyle) => void;
  onAddScene: (scene: RenderScene) => void;
  onAddSound: (s: LibrarySound) => void;
  onCommit: (s: RenderSpec) => void;
}) {
  const [tab, setTab] = useState<Tab>("text");
  const [text, setText] = useState("Your text");
  const [query, setQuery] = useState("");
  const [kitQuery, setKitQuery] = useState("");
  const kits = useMemo(() => {
    const q = kitQuery.trim().toLowerCase();
    return KIT_CATALOG.filter((e) => !q || e.title.toLowerCase().includes(q) || e.id.includes(q));
  }, [kitQuery]);
  const [category, setCategory] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const palette = spec.scenes[0]?.palette ?? { bg: "#0b0b0f", fg: "#ffffff", accent: "#7c5cff" };
  const styleNow = spec.captions[0]?.style;

  const categories = useMemo(() => [...new Set(sounds.map((s) => s.category))].sort((a, b) => categoryLabel(a).localeCompare(categoryLabel(b))), [sounds]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sounds
      .filter((s) => (!category || s.category === category) && (!q || categoryLabel(s.category).toLowerCase().includes(q) || s.id.toLowerCase().includes(q)))
      .slice(0, 120);
  }, [sounds, query, category]);

  function preview(s: LibrarySound) {
    if (!s.url) return;
    if (playingId === s.id) {
      audio.current?.pause();
      setPlayingId(null);
      return;
    }
    audio.current?.pause();
    const a = new Audio(s.url);
    a.volume = 0.7;
    a.onended = () => setPlayingId(null);
    a.onerror = () => setPlayingId(null);
    void a.play().catch(() => setPlayingId(null));
    audio.current = a;
    setPlayingId(s.id);
  }

  // The clip a look or transition goes on: the selected clip, else the one under the playhead.
  const clip = selection?.kind === "segments" ? selection.i : selection?.kind === "transitions" ? selection.i : segmentAtPlayhead;

  return (
    <div className="flex min-h-full flex-col">
      <div role="tablist" aria-label="Add" className="sticky top-0 z-10 flex flex-wrap gap-1 border-b border-stage-line bg-stage p-2">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={cn("h-8 rounded-lg px-2.5 text-xs", tab === t.id ? "bg-white/10 text-white" : "text-stage-muted hover:text-white")}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 space-y-3 p-3 text-sm">
        {tab === "text" && (
          <>
            <label className="block text-xs text-stage-muted" htmlFor="lib-text">Text</label>
            <input id="lib-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={120}
              className="h-9 w-full rounded-lg border border-stage-line-strong bg-stage-overlay px-2.5 text-sm text-white" />
            <button type="button" onClick={() => onAddCaption(text)} className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-white/10 text-sm hover:bg-white/15">
              <Plus className="size-4" /> Add caption at {playhead.toFixed(1)} s
            </button>
            <p className="pt-2 text-xs text-stage-muted">Caption style (every caption)</p>
            <div className="grid grid-cols-2 gap-1.5">
              {captionStyleOptions(editorEnginesOn()).map((o) => (
                <button key={o.id} type="button" disabled={!spec.captions.length} onClick={() => onCommit(setCaptionStyle(spec, null, o.id))}
                  className={cn("h-9 rounded-lg border px-2 text-xs disabled:opacity-40", styleNow === o.id ? "border-stage-accent text-white" : "border-stage-line text-stage-muted hover:text-white")}>
                  {o.label}
                </button>
              ))}
            </div>
            <p className="pt-2 text-xs text-stage-muted">Text templates</p>
            {SCENE_TEMPLATES.filter((x) => x.id === "text_pop" || x.id === "kinetic_slam" || x.id === "title").map((x) => (
              <TemplateButton key={x.id} label={x.label} hint={x.hint} onClick={() => onAddScene(x.make(playhead, text, palette))} />
            ))}
          </>
        )}

        {tab === "effects" && (
          <>
            <p className="text-xs text-stage-muted">Added at the playhead with the text from the Text tab (“{text}”).</p>
            {SCENE_TEMPLATES.map((x) => (
              <TemplateButton key={x.id} label={x.label} hint={x.hint} onClick={() => onAddScene(x.make(playhead, text, palette))} />
            ))}
            {editorEnginesOn() && (
              <>
                <p className="pt-2 text-xs text-stage-muted">Motion templates (edit their words in the Inspector)</p>
                <input value={kitQuery} onChange={(e) => setKitQuery(e.target.value)} placeholder="Search templates" aria-label="Search templates"
                  className="h-9 w-full rounded-lg border border-stage-line-strong bg-stage-overlay px-2.5 text-sm text-white" />
                <div className="grid grid-cols-2 gap-1.5">
                  {kits.map((e) => (
                    <button key={e.id} type="button" onClick={() => onAddScene(kitScene(playhead, e, palette, newSeed()))} title={`Add ${e.title} at ${playhead.toFixed(1)} s`}
                      className="flex flex-col items-center gap-1 rounded-lg border border-stage-line p-1.5 text-center text-xs text-stage-muted hover:border-stage-line-strong hover:text-white">
                      <KitPoster id={e.id} />
                      <span className="line-clamp-2">{e.title}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {tab === "sounds" && (
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-stage-muted" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search sounds" aria-label="Search sounds"
                className="h-9 w-full rounded-lg border border-stage-line-strong bg-stage-overlay pl-8 pr-2.5 text-sm text-white" />
            </div>
            <div className="flex flex-wrap gap-1">
              <Chip on={!category} onClick={() => setCategory(null)}>All</Chip>
              {categories.map((c) => (
                <Chip key={c} on={category === c} onClick={() => setCategory(category === c ? null : c)}>{categoryLabel(c)}</Chip>
              ))}
            </div>
            {!sounds.length && <p className="text-xs text-stage-muted">The sound library is loading…</p>}
            <ul className="divide-y divide-stage-line rounded-lg border border-stage-line">
              {shown.map((s, i) => (
                <li key={s.id} className="flex items-center gap-2 px-2 py-1.5">
                  <button type="button" onClick={() => preview(s)} disabled={!s.url} aria-label={playingId === s.id ? "Stop" : "Listen"}
                    className="flex size-7 shrink-0 items-center justify-center rounded-md text-stage-muted hover:bg-white/10 hover:text-white disabled:opacity-30">
                    {playingId === s.id ? <Square className="size-3" fill="currentColor" /> : <Play className="size-3" fill="currentColor" />}
                  </button>
                  <span className="min-w-0 flex-1 truncate text-xs">
                    {categoryLabel(s.category)} {i + 1}
                    <span className="text-stage-muted"> · {(s.durationMs / 1000).toFixed(1)} s · {s.energy}</span>
                  </span>
                  <button type="button" onClick={() => onAddSound(s)} aria-label={`Add ${categoryLabel(s.category)} at the playhead`}
                    className="flex size-7 shrink-0 items-center justify-center rounded-md bg-white/10 hover:bg-white/20">
                    <Plus className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-stage-muted">A sound’s hit lands on the playhead. Music ducks under speech by itself.</p>
          </>
        )}

        {tab === "transitions" && (
          <>
            <p className="text-xs text-stage-muted">
              {spec.hasFootage && clip >= 1 ? `Into clip ${clip + 1} (select a cut’s ◆ on the timeline to choose another).` : "Select a cut (◆) between two clips on the timeline."}
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {TRANSITION_OPTIONS.map((o) => (
                <button key={o.id} type="button" disabled={!spec.hasFootage || clip < 1} onClick={() => onCommit(setTransition(spec, clip, o.id))}
                  className="h-9 rounded-lg border border-stage-line px-2 text-xs text-stage-muted hover:text-white disabled:opacity-40">
                  {o.label}
                </button>
              ))}
            </div>
            <button type="button" disabled={!spec.hasFootage || clip < 1} onClick={() => onCommit(setTransition(spec, clip, null))}
              className="h-9 w-full rounded-lg border border-stage-line text-xs text-stage-muted hover:text-white disabled:opacity-40">
              Straight cut (no transition)
            </button>
          </>
        )}

        {tab === "looks" && (
          <>
            <p className="text-xs text-stage-muted">{spec.hasFootage && clip >= 0 ? `Colour look for clip ${clip + 1}.` : "Looks colour your footage."}</p>
            <div className="grid grid-cols-2 gap-1.5">
              {LOOK_OPTIONS.map((o) => (
                <button key={o.id} type="button" disabled={!spec.hasFootage || clip < 0}
                  onClick={() => onCommit(updateSegment(spec, clip, { look: o.id === "default" ? undefined : (o.id as SegmentLook) }))}
                  className={cn("h-9 rounded-lg border px-2 text-xs disabled:opacity-40", (spec.segments[clip]?.look ?? "default") === o.id ? "border-stage-accent text-white" : "border-stage-line text-stage-muted hover:text-white")}>
                  {o.label}
                </button>
              ))}
            </div>
            <button type="button" disabled={!spec.hasFootage || clip < 0}
              onClick={() => { let s = spec; const look = spec.segments[clip]?.look; for (let i = 0; i < s.segments.length; i++) s = updateSegment(s, i, { look }); onCommit(s); }}
              className="h-9 w-full rounded-lg border border-stage-line text-xs text-stage-muted hover:text-white disabled:opacity-40">
              Use this look on every clip
            </button>
          </>
        )}

        {tab === "format" && (
          <>
            <p className="text-xs text-stage-muted">The video’s shape. Footage is reframed to fill it; zoom a clip to adjust its framing.</p>
            <div className="space-y-1.5">
              {ASPECT_OPTIONS.map((o) => (
                <button key={o.id} type="button" onClick={() => onCommit(setAspect(spec, o.id))}
                  className={cn("flex h-9 w-full items-center rounded-lg border px-3 text-xs", spec.aspect === o.id ? "border-stage-accent text-white" : "border-stage-line text-stage-muted hover:text-white")}>
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function TemplateButton({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-lg border border-stage-line px-3 py-2 text-left hover:border-stage-line-strong hover:bg-white/5">
      <Plus className="size-4 shrink-0 text-stage-accent" />
      <span className="min-w-0">
        <span className="block text-sm">{label}</span>
        <span className="block truncate text-xs text-stage-muted">{hint}</span>
      </span>
    </button>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn("h-7 rounded-full border px-2.5 text-[11px]", on ? "border-stage-accent bg-white/10 text-white" : "border-stage-line text-stage-muted hover:text-white")}>
      {children}
    </button>
  );
}
