"use client";

import { useState } from "react";
import { Copy, Scissors, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import {
  SPEEDS,
  moveItem,
  retimeWord,
  setCaptionStyle,
  setCaptionText,
  setMusicVolume,
  setSpeed,
  setTransition,
  transitionAtPiece,
  updateScene,
  updateSegment,
  updateSfx,
} from "@/lib/editor/ops";
import { captionStyleOptions, LOOK_OPTIONS, TRANSITION_OPTIONS, categoryLabel } from "@/lib/editor/templates";
import { editorEnginesOn } from "@/lib/engines/client-flags";
import { kitEntry, type KitEntry } from "@/lib/engines/kit";
import { COLOR_LOOKS, type CaptionStyle, type ColorLook, type CutTransitionKind, type MotionPrimitive, type RenderSpec, type SegmentLook } from "../../../sandbox/render/src/types";
import { ARCHETYPE_IDS, ARCHETYPE_LABELS, COLOR_LOOK_LABELS, isArchetypeId, type ArchetypeId } from "@/lib/engines/archetype-ids";
import type { Violation } from "@/lib/engines/qa";
import type { Selection } from "./EditorTimeline";
import { setZoomScale } from "@/lib/editor/timeline-logic";
import { SHORTCUTS } from "./TimelinePanel";
import type { LibrarySound } from "./LibraryPanel";

const PRIMITIVE_OPTIONS: { id: string; label: string }[] = [
  { id: "text", label: "Text pop" },
  { id: "card", label: "Pop-up card" },
  { id: "kinetic_slam", label: "Word slam" },
  { id: "chart", label: "Chart" },
  { id: "timeline", label: "Timeline" },
  { id: "ui_card", label: "App card" },
  { id: "terminal", label: "Terminal" },
  { id: "standard", label: "Motion scene" },
];

/** The editor's right panel: everything about what's selected (or the project's settings when nothing is). */
export function Inspector({
  spec,
  original,
  selection,
  playhead,
  sources,
  sounds,
  onCommit,
  onSelect,
  onSplit,
  onDelete,
  onSeek,
  engines,
}: {
  spec: RenderSpec;
  original: RenderSpec;
  selection: Selection;
  playhead: number;
  sources: number[];
  sounds: LibrarySound[];
  onCommit: (s: RenderSpec) => void;
  onSelect: (s: Selection) => void;
  onSplit: () => void;
  onDelete: (ripple: boolean) => void;
  onSeek: (seconds: number) => void;
  /** The engine controls on the project (only when the editor engines are on). */
  engines?: ProjectEngines;
}) {
  const s = selection;

  if (!s) {
    return (
      <Panel title="Project">
        <Row label="Length">{spec.duration.toFixed(2)} s · {spec.aspect} · {spec.fps} fps</Row>
        <Row label="Clips">{spec.hasFootage ? spec.segments.length : "Animated"}</Row>
        <Row label="Captions">{spec.captions.length}</Row>
        <Row label="Overlays">{spec.scenes.length}</Row>
        <Row label="Sounds">{spec.sfx?.length ?? 0}</Row>
        {original.voiceover && !spec.voiceover && (
          <button type="button" className={btn} onClick={() => onCommit({ ...spec, voiceover: original.voiceover })}>Bring back the voiceover</button>
        )}
        {original.music && !spec.music && (
          <button type="button" className={btn} onClick={() => onCommit({ ...spec, music: original.music })}>Bring back the music</button>
        )}
        {engines && <EngineControls spec={spec} engines={engines} onSeek={onSeek} />}
        <Shortcuts />
      </Panel>
    );
  }

  if (s.kind === "segments") {
    const seg = spec.segments[s.i];
    if (!seg) return null;
    const tr = transitionAtPiece(spec, s.i);
    const srcLen = sources[seg.src ?? 0];
    return (
      <Panel title={`Clip ${s.i + 1}`} onDelete={() => onDelete(true)} deleteLabel="Delete clip (closes the gap)">
        <Row label="On the timeline">{(seg.startFrame / spec.fps).toFixed(2)}–{((seg.startFrame + seg.frames) / spec.fps).toFixed(2)} s</Row>
        <Row label="From the source">{seg.src ? `clip ${seg.src + 1}, ` : ""}{seg.srcIn.toFixed(2)}–{seg.srcOut.toFixed(2)} s{srcLen ? ` of ${srcLen.toFixed(1)}` : ""}</Row>
        <Field label="Speed">
          <select className={input} value={String(seg.speed ?? 1)} onChange={(e) => onCommit(setSpeed(spec, s.i, Number(e.target.value)))}>
            {SPEEDS.map((x) => <option key={x} value={x}>{x}×</option>)}
          </select>
        </Field>
        <Field label={`Zoom · ${Math.round(seg.zoom * 100)}%`}>
          <input type="range" min={100} max={250} step={5} value={Math.round(seg.zoom * 100)} onChange={(e) => onCommit(updateSegment(spec, s.i, { zoom: Number(e.target.value) / 100 }))} className="w-full accent-[var(--stage-accent)]" />
        </Field>
        <Field label={`Volume · ${Math.round((seg.volume ?? 1) * 100)}%`}>
          <input type="range" min={0} max={200} step={5} value={Math.round((seg.volume ?? 1) * 100)} onChange={(e) => onCommit(updateSegment(spec, s.i, { volume: Number(e.target.value) / 100 }))} className="w-full accent-[var(--stage-accent)]" />
        </Field>
        <Field label="Colour look">
          <select className={input} value={seg.look ?? "default"} onChange={(e) => onCommit(updateSegment(spec, s.i, { look: e.target.value === "default" ? undefined : (e.target.value as SegmentLook) }))}>
            {LOOK_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        {s.i > 0 && (
          <Field label="Transition into this clip">
            <select className={input} value={tr?.kind ?? "none"} onChange={(e) => onCommit(setTransition(spec, s.i, e.target.value === "none" ? null : (e.target.value as CutTransitionKind)))}>
              <option value="none">Straight cut</option>
              {TRANSITION_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" className={btn} onClick={onSplit}><Scissors className="size-3.5" /> Split (S)</button>
          <button type="button" className={btn} onClick={() => onDelete(false)} title="Remove the clip but leave captions and overlays where they are">Delete only clip</button>
        </div>
      </Panel>
    );
  }

  if (s.kind === "transitions") {
    const tr = transitionAtPiece(spec, s.i);
    return (
      <Panel title={`Cut into clip ${s.i + 1}`} onDelete={tr ? () => onCommit(setTransition(spec, s.i, null)) : undefined} deleteLabel="Remove transition">
        <div className="grid grid-cols-2 gap-1.5">
          {TRANSITION_OPTIONS.map((o) => (
            <button key={o.id} type="button" onClick={() => onCommit(setTransition(spec, s.i, o.id))}
              className={cn("h-9 rounded-lg border px-2 text-xs", tr?.kind === o.id ? "border-stage-accent text-white" : "border-stage-line text-stage-muted hover:text-white")}>
              {o.label}
            </button>
          ))}
        </div>
      </Panel>
    );
  }

  if (s.kind === "captions") {
    const c = spec.captions[s.i];
    if (!c) return null;
    return (
      <Panel title="Caption" onDelete={() => onDelete(false)}>
        <CaptionText key={`${s.i}-${c.text}`} text={c.text} onCommit={(t) => onCommit(setCaptionText(spec, s.i, t))} />
        <Field label="Style">
          <select className={input} value={c.style} onChange={(e) => onCommit(setCaptionStyle(spec, s.i, e.target.value as CaptionStyle))}>
            {captionStyleOptions(editorEnginesOn()).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        <button type="button" className={btn} onClick={() => onCommit(setCaptionStyle(spec, null, c.style))}><Copy className="size-3.5" /> Use this style on every caption</button>
        <Times start={c.start} end={c.end} max={spec.duration} onChange={(a, b) => onCommit(moveItem(spec, "captions", s.i, a, b))} />
        <p className="pt-1 text-xs text-stage-muted">Word timing</p>
        <ul className="space-y-1">
          {c.words.map((w, j) => (
            <li key={j} className="grid grid-cols-[1fr_4.2rem_4.2rem] items-center gap-1">
              <button type="button" onClick={() => onSeek(w.start)} className="truncate text-left text-xs hover:text-stage-accent" title="Jump to this word">{w.text}</button>
              <Num value={w.start} onChange={(v) => onCommit(retimeWord(spec, s.i, j, v, w.end))} label={`${w.text} starts`} />
              <Num value={w.end} onChange={(v) => onCommit(retimeWord(spec, s.i, j, w.start, v))} label={`${w.text} ends`} />
            </li>
          ))}
        </ul>
        <button type="button" className={btn} disabled={!(playhead > c.start && playhead < c.end)} title="Put the word under the playhead's start there"
          onClick={() => {
            const j = c.words.findIndex((w) => playhead >= w.start && playhead < w.end);
            if (j >= 0) onCommit(retimeWord(spec, s.i, j, playhead, c.words[j].end));
          }}>
          Start the current word at the playhead
        </button>
      </Panel>
    );
  }

  if (s.kind === "scenes") {
    const sc = spec.scenes[s.i];
    if (!sc) return null;
    const kit = sc.template ? kitEntry(sc.template.id) : null;
    if (sc.template && kit) {
      const tpl = sc.template;
      return (
        <Panel title={kit.title} onDelete={() => onDelete(false)}>
          <TemplateProps key={`${s.i}-${tpl.id}`} entry={kit} props={tpl.props ?? {}}
            onCommit={(props) => onCommit(updateScene(spec, s.i, { template: { id: tpl.id, props } }))} />
          <Times start={sc.start} end={sc.end} max={spec.duration} onChange={(a, b) => onCommit(moveItem(spec, "scenes", s.i, a, b))} />
        </Panel>
      );
    }
    const kindNow = sc.type === "text" ? "text" : sc.primitive && sc.primitive !== "standard" ? sc.primitive : !sc.fullFrame ? "card" : "standard";
    return (
      <Panel title={sc.media ? "Media cutaway" : "Overlay"} onDelete={() => onDelete(false)}>
        <SceneWords key={`${s.i}-${sc.keywords.join("|")}`} words={sc.keywords.join(" ")} onCommit={(t) => onCommit(updateScene(spec, s.i, { keywords: t.trim() ? [t.trim().slice(0, 60)] : [] }))} />
        {!sc.media && (
          <Field label="Template">
            <select className={input} value={kindNow} onChange={(e) => {
              const v = e.target.value;
              if (v === "text") onCommit(updateScene(spec, s.i, { type: "text", fullFrame: false, primitive: undefined }));
              else if (v === "card") onCommit(updateScene(spec, s.i, { type: "graphic", fullFrame: false, primitive: undefined, icons: sc.icons.length ? sc.icons : ["star"] }));
              else onCommit(updateScene(spec, s.i, { type: "graphic", fullFrame: true, primitive: v as MotionPrimitive }));
            }}>
              {PRIMITIVE_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </Field>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {(["bg", "fg", "accent"] as const).map((k) => (
            <label key={k} className="text-[11px] text-stage-muted">
              {k === "bg" ? "Background" : k === "fg" ? "Text" : "Accent"}
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(sc.palette[k]) ? sc.palette[k] : "#ffffff"} onChange={(e) => onCommit(updateScene(spec, s.i, { palette: { ...sc.palette, [k]: e.target.value } }))}
                className="mt-1 block h-8 w-full cursor-pointer rounded border border-stage-line bg-transparent" />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-stage-muted">
          <input type="checkbox" checked={sc.transition} onChange={(e) => onCommit(updateScene(spec, s.i, { transition: e.target.checked }))} /> Enter with a big transition
        </label>
        <Times start={sc.start} end={sc.end} max={spec.duration} onChange={(a, b) => onCommit(moveItem(spec, "scenes", s.i, a, b))} />
        {sc.media?.credit && <p className="text-[11px] text-stage-muted">{sc.media.credit}</p>}
      </Panel>
    );
  }

  if (s.kind === "zooms") {
    const z = spec.zooms[s.i];
    if (!z) return null;
    return (
      <Panel title="Punch-in" onDelete={() => onDelete(false)} deleteLabel="Delete punch-in">
        <Field label={`Scale · ${Math.round(z.scale * 100)}%`}>
          <input type="range" min={100} max={250} step={5} value={Math.round(z.scale * 100)} aria-label="Punch-in scale" onChange={(e) => onCommit(setZoomScale(spec, s.i, Number(e.target.value) / 100))} className="w-full accent-[var(--stage-accent)]" />
        </Field>
        <div className="grid grid-cols-4 gap-1.5">
          {[1.1, 1.2, 1.35, 1.5].map((x) => (
            <button key={x} type="button" className={cn(btn, Math.abs(z.scale - x) < 0.001 && "border-stage-accent text-white")} onClick={() => onCommit(setZoomScale(spec, s.i, x))}>{Math.round(x * 100)}%</button>
          ))}
        </div>
        <Times start={z.start} end={z.end} max={spec.duration} onChange={(a, b) => onCommit(moveItem(spec, "zooms", s.i, a, b))} />
        <button type="button" className={btn} onClick={() => onSeek(z.start)}>Go to it</button>
      </Panel>
    );
  }

  if (s.kind === "sfx") {
    const c = spec.sfx?.[s.i];
    if (!c) return null;
    const lib = sounds.find((x) => x.id === c.id);
    return (
      <Panel title={lib ? categoryLabel(lib.category) : `Sound · ${c.sound}`} onDelete={() => onDelete(false)}>
        <Field label="Starts at (s)"><Num value={c.at} onChange={(v) => onCommit(moveItem(spec, "sfx", s.i, v))} label="Sound starts" /></Field>
        <Field label={`Level · ${(c.gain ?? 0) > 0 ? "+" : ""}${c.gain ?? 0} dB`}>
          <input type="range" min={-24} max={12} step={1} value={c.gain ?? 0} onChange={(e) => onCommit(updateSfx(spec, s.i, { gain: Number(e.target.value) }))} className="w-full accent-[var(--stage-accent)]" />
        </Field>
        <button type="button" className={btn} onClick={() => onCommit(moveItem(spec, "sfx", s.i, Math.max(0, playhead - (lib?.anchorMs ?? 0) / 1000)))}>Hit on the playhead</button>
      </Panel>
    );
  }

  if (s.kind === "music") {
    const m = spec.music;
    if (!m) return null;
    return (
      <Panel title="Music" onDelete={() => onDelete(false)} deleteLabel="Remove music">
        <Row label="Track">{m.query}</Row>
        <Field label={`Level · ${Math.round((m.volume ?? 1) * 100)}%`}>
          <input type="range" min={0} max={200} step={5} value={Math.round((m.volume ?? 1) * 100)} onChange={(e) => onCommit(setMusicVolume(spec, Number(e.target.value) / 100))} className="w-full accent-[var(--stage-accent)]" />
        </Field>
        <p className="text-[11px] text-stage-muted">The music ducks under speech automatically.{m.credit ? ` ${m.credit}` : ""}</p>
      </Panel>
    );
  }

  if (s.kind === "voiceover") {
    return (
      <Panel title="Voiceover" onDelete={() => onDelete(false)} deleteLabel="Remove voiceover">
        <p className="text-xs text-stage-muted">{spec.voiceover?.text.slice(0, 400)}</p>
        <p className="text-[11px] text-stage-muted">To change the words, ask Era below.</p>
      </Panel>
    );
  }

  return <Panel title="Selection"><button type="button" className={btn} onClick={() => onSelect(null)}>Clear</button></Panel>;
}

const input = "h-9 w-full rounded-lg border border-stage-line-strong bg-stage-overlay px-2 text-sm text-white";
const btn = "flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-stage-line px-2 text-xs text-stage-ink hover:bg-white/10 disabled:opacity-40";

function Panel({ title, children, onDelete, deleteLabel }: { title: string; children: React.ReactNode; onDelete?: () => void; deleteLabel?: string }) {
  return (
    <div className="space-y-3 p-3 text-sm">
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate font-medium">{title}</h2>
        {onDelete && (
          <button type="button" onClick={onDelete} aria-label={deleteLabel ?? "Delete"} title={`${deleteLabel ?? "Delete"} (Del)`} className="flex size-8 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-stage-danger">
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-xs">
      <span className="text-stage-muted">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-stage-muted">{label}</p>
      {children}
    </div>
  );
}

function Num({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  const [v, setV] = useState(value.toFixed(2));
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setV(value.toFixed(2));
  }
  const done = () => {
    const n = Number(v);
    if (Number.isFinite(n) && Math.abs(n - value) > 1e-4) onChange(n);
    else setV(value.toFixed(2));
  };
  return (
    <input aria-label={label} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") done(); }}
      className="h-8 w-full rounded-md border border-stage-line-strong bg-stage-overlay px-1.5 font-mono text-[11px] text-white" />
  );
}

function Times({ start, end, max, onChange }: { start: number; end: number; max: number; onChange: (a: number, b: number) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <Field label="Starts (s)"><Num value={start} label="Starts" onChange={(v) => onChange(Math.max(0, Math.min(v, end - 0.1)), end)} /></Field>
      <Field label="Ends (s)"><Num value={end} label="Ends" onChange={(v) => onChange(start, Math.min(max, Math.max(v, start + 0.1)))} /></Field>
    </div>
  );
}

function CaptionText({ text, onCommit }: { text: string; onCommit: (t: string) => void }) {
  const [v, setV] = useState(text);
  return (
    <Field label="Text">
      <textarea value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== text && onCommit(v)} rows={2} maxLength={200}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.target as HTMLTextAreaElement).blur(); } }}
        className="w-full resize-none rounded-lg border border-stage-line-strong bg-stage-overlay px-2 py-1.5 text-sm text-white" />
    </Field>
  );
}

const HEX6 = /^#[0-9a-f]{6}$/i;
const nice = (k: string) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());

/**
 * A motion template's own words, numbers and colours, each shown as the kind of field its default is (a list as one
 * item per line). Only what differs from the template's default is kept on the scene.
 */
function TemplateProps({ entry, props, onCommit }: { entry: KitEntry; props: Record<string, unknown>; onCommit: (p: Record<string, unknown>) => void }) {
  const set = (k: string, v: unknown) => {
    const next = { ...props };
    if (JSON.stringify(v) === JSON.stringify(entry.props[k])) delete next[k];
    else next[k] = v;
    onCommit(next);
  };
  const shown = Object.entries(entry.props).filter(([, d]) => typeof d === "string" || typeof d === "number" || (Array.isArray(d) && d.every((x) => typeof x === "string" || typeof x === "number")));
  const words = shown.filter(([, d]) => !(typeof d === "string" && HEX6.test(d)));
  const colours = shown.filter(([, d]) => typeof d === "string" && HEX6.test(d));
  return (
    <>
      {words.map(([k, d]) => {
        const v = k in props ? props[k] : d;
        if (Array.isArray(d)) {
          const nums = d.every((x) => typeof x === "number");
          return (
            <Field key={`${k}:${JSON.stringify(v)}`} label={nice(k)}>
              <LazyText multiline value={(v as unknown[]).join("\n")} onCommit={(t) => {
                const items = t.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 24);
                set(k, nums ? items.map(Number).filter(Number.isFinite) : items.map((x) => x.slice(0, 400)));
              }} />
            </Field>
          );
        }
        if (typeof d === "number") {
          return (
            <Field key={`${k}:${String(v)}`} label={nice(k)}>
              <LazyText value={String(v)} onCommit={(t) => { const n = Number(t); if (Number.isFinite(n)) set(k, n); }} />
            </Field>
          );
        }
        return <Field key={`${k}:${String(v)}`} label={nice(k)}><LazyText value={String(v)} onCommit={(t) => set(k, t.slice(0, 400))} /></Field>;
      })}
      {colours.length > 0 && (
        <div className="grid grid-cols-3 gap-1.5">
          {colours.map(([k, d]) => (
            <label key={k} className="text-[11px] text-stage-muted">
              {nice(k)}
              <input type="color" value={String(k in props ? props[k] : d)} onChange={(e) => set(k, e.target.value)}
                className="mt-1 block h-8 w-full cursor-pointer rounded border border-stage-line bg-transparent" />
            </label>
          ))}
        </div>
      )}
    </>
  );
}

function LazyText({ value, multiline, onCommit }: { value: string; multiline?: boolean; onCommit: (t: string) => void }) {
  const [v, setV] = useState(value);
  const done = () => v !== value && onCommit(v);
  return multiline
    ? <textarea value={v} rows={Math.min(6, Math.max(2, v.split("\n").length))} onChange={(e) => setV(e.target.value)} onBlur={done} className={cn(input, "h-auto py-1.5")} />
    : <input value={v} onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className={input} />;
}

function SceneWords({ words, onCommit }: { words: string; onCommit: (t: string) => void }) {
  const [v, setV] = useState(words);
  return (
    <Field label="Text">
      <input value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== words && onCommit(v)} maxLength={60}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} className={input} />
    </Field>
  );
}

function Shortcuts() {
  const rows = SHORTCUTS;
  return (
    <div className="pt-2">
      <p className="pb-1 text-xs text-stage-muted">Shortcuts</p>
      <dl className="space-y-1 text-[11px]">
        {rows.map(([k, d]) => (
          <div key={k} className="flex gap-2">
            <dt className="w-20 shrink-0 font-mono text-stage-ink">{k}</dt>
            <dd className="text-stage-muted">{d}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export type ProjectEngines = {
  checks: Violation[];
  onFixAll: () => void;
  onArchetype: (id: ArchetypeId | null) => void;
  onLook: (look: ColorLook | null) => void;
};

/** The whole video's style, colour look and checks: shown with the project, when nothing is selected. */
function EngineControls({ spec, engines, onSeek }: { spec: RenderSpec; engines: ProjectEngines; onSeek: (seconds: number) => void }) {
  const arch = isArchetypeId(spec.archetype) ? spec.archetype : null;
  return (
    <div className="space-y-2 border-t border-stage-line pt-2">
      <Field label="Edit style">
        <select className={input} value={arch ?? "none"} onChange={(e) => engines.onArchetype(e.target.value === "none" ? null : (e.target.value as ArchetypeId))}>
          <option value="none">As edited</option>
          {ARCHETYPE_IDS.map((id) => <option key={id} value={id}>{ARCHETYPE_LABELS[id].label}</option>)}
        </select>
      </Field>
      {arch && <p className="text-[11px] text-stage-muted">{ARCHETYPE_LABELS[arch].blurb}</p>}
      <Field label="Colour look (whole video)">
        <select className={input} value={spec.grade?.look ?? "none"} onChange={(e) => engines.onLook(e.target.value === "none" ? null : (e.target.value as ColorLook))}>
          <option value="none">Natural</option>
          {COLOR_LOOKS.map((l) => <option key={l} value={l}>{COLOR_LOOK_LABELS[l]}</option>)}
        </select>
      </Field>
      <div>
        <p className="pb-1 text-xs text-stage-muted">Checks</p>
        {engines.checks.length === 0 ? (
          <p className="text-[11px] text-stage-ink">Nothing to fix.</p>
        ) : (
          <>
            <ul className="space-y-1 text-[11px]">
              {engines.checks.slice(0, 5).map((c, k) => (
                <li key={k}>
                  <button type="button" className="text-start text-stage-ink hover:underline" onClick={() => c.at != null && onSeek(c.at)}>{c.message}</button>
                </li>
              ))}
            </ul>
            <button type="button" className={btn} onClick={engines.onFixAll}>Fix all</button>
          </>
        )}
      </div>
    </div>
  );
}
