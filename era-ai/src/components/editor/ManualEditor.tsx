"use client";

import Link from "next/link";
import { Player, type PlayerRef } from "@remotion/player";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Download,
  Loader2,
  Copy,
  ClipboardPaste,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  Scissors,
  Sparkles,
  Trash2,
  Undo2,
  X,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/cn";
import type { PublicClaudeJob } from "@/lib/claude/public";
import {
  addCaption,
  addScene,
  addSfx,
  deleteSegment,
  insertSegmentCopy,
  linkedItems,
  pasteItem,
  removeItem,
  rippleDeleteRange,
  segSpan,
  segmentAt,
  setTransition,
  splitAt,
  type ItemKind,
} from "@/lib/editor/ops";
import { timelineSummary } from "@/lib/editor/templates";
import { PromptComposer } from "@/components/ui/PromptComposer";
import { RenderPanel } from "@/components/chat/RenderPanel";
import { PreviewComposition, clipSource, type PreviewProps } from "@/components/studio/PreviewComposition";
import type { RenderSegment, RenderSpec } from "../../../sandbox/render/src/types";
import { useEditorHistory } from "./useEditorHistory";
import { useStore } from "zustand";
import { subscribeFrame, type EditorStore } from "@/lib/editor/store";
import { type Selection } from "./EditorTimeline";
import { TimelinePanel } from "./TimelinePanel";
import { previewSpec, type TrackState } from "@/lib/editor/timeline-logic";
import { diffSpecs, scopedInstruction, type ChangedItem, type ScopedTarget } from "@/lib/editor/scopedFix";
import { Inspector, type ProjectEngines } from "./Inspector";
import { CommandPalette, type PaletteAction } from "./CommandPalette";
import { editorEnginesOn } from "@/lib/engines/client-flags";
import { ARCHETYPE_IDS, ARCHETYPE_LABELS, COLOR_LOOK_LABELS, type ArchetypeId } from "@/lib/engines/archetype-ids";
import { autoFixAll, stageA, type QaRule } from "@/lib/engines/qa";
import { COLOR_LOOKS, type ColorLook } from "../../../sandbox/render/src/types";
import { LibraryPanel, type LibrarySound } from "./LibraryPanel";
import { useKeyboardInset } from "@/lib/ui/use-keyboard-inset";
import { humanError } from "@/lib/ui/human-error";
import { PER_SHEET, criticPrompt, criticTimes } from "@/lib/engines/critic";
import { contactSheets } from "./contactSheets";
import { PreviewMixer } from "./previewMixer";
import { classify } from "@/lib/assistant";

type Loaded = { spec: RenderSpec; footage: string | null; jobId: string; projectId: string; title: string };
type Clip = { kind: "segments"; seg: RenderSegment; items: ReturnType<typeof linkedItems> } | { kind: Exclude<ItemKind, "zooms">; item: unknown };

function tc(seconds: number, fps = 30): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const fr = Math.floor((s - Math.floor(s)) * fps);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;
}

/** A timeline item in words, for asking Era about it alone (right-click). */
function describeItem(spec: RenderSpec, sel: Exclude<Selection, null>): string | null {
  const t = (x: number) => `${x.toFixed(1)} s`;
  if (sel.kind === "segments") {
    const s = spec.segments[sel.i];
    return s ? `clip ${sel.i + 1} (${t(s.startFrame / spec.fps)} to ${t((s.startFrame + s.frames) / spec.fps)} on the timeline)` : null;
  }
  if (sel.kind === "captions") {
    const c = spec.captions[sel.i];
    return c ? `the caption at ${t(c.start)} to ${t(c.end)} ("${c.text.slice(0, 80)}")` : null;
  }
  if (sel.kind === "scenes") {
    const s = spec.scenes[sel.i];
    return s ? `the ${s.primitive ?? s.type} overlay at ${t(s.start)} to ${t(s.end)}${s.keywords.length ? ` ("${s.keywords.join(" ").slice(0, 60)}")` : ""}` : null;
  }
  if (sel.kind === "sfx") {
    const c = spec.sfx?.[sel.i];
    return c ? `the sound effect at ${t(c.at)}` : null;
  }
  return null;
}

/** The playhead's timecode, written straight to its node as the store's playhead moves (no React render per frame). */
function LiveTimecode({ store, fps, total }: { store: EditorStore; fps: number; total: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => subscribeFrame(store, (f) => {
    if (ref.current) ref.current.textContent = tc(Math.min(f, Math.max(0, total - 1)) / fps, fps);
  }), [store, fps, total]);
  return <span ref={ref}>{tc(0, fps)}</span>;
}

/** The latest finished plan of a project (its export or newest successful revision). */
async function latestPlan(projectId: string): Promise<string | null> {
  const r = await fetch(`/api/claude/jobs/${projectId}?thread=1`, { cache: "no-store" });
  if (!r.ok) return null;
  const { thread } = (await r.json()) as { thread?: PublicClaudeJob[] };
  const done = (thread ?? []).filter((j) => j.status === "succeeded" && j.plan && typeof j.plan === "object" && !("error" in (j.plan as object)));
  return done.at(-1)?.id ?? null;
}

async function loadPlan(jobId: string): Promise<{ spec: RenderSpec; footage: string | null } | { error: string }> {
  const r = await fetch(`/api/claude/preview?jobId=${jobId}`, { cache: "no-store" });
  const body = (await r.json().catch(() => ({}))) as { spec?: RenderSpec; footage?: string | null; error?: string };
  if (!r.ok || !body.spec) return { error: body.error ?? "This edit couldn't be opened." };
  return { spec: body.spec, footage: body.footage ?? null };
}

/** Opens an edit (a plan, or a project's latest plan) in the manual editor. */
export function ManualEditor({ jobId, projectId }: { jobId: string | null; projectId: string | null }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState<{ spec: RenderSpec; savedAt: string } | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const id = jobId ?? (projectId ? await latestPlan(projectId) : null);
        if (!id) throw new Error("This project has no finished edit to open yet.");
        const job = await fetch(`/api/claude/jobs/${id}`, { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<{ job: PublicClaudeJob }>) : null));
        if (!job) throw new Error("That edit was not found.");
        const plan = await loadPlan(id);
        if ("error" in plan) throw new Error(plan.error);
        const root = job.job.rootId;
        const title = (job.job.prompt || "Untitled edit").replace(/\s+/g, " ").slice(0, 80);
        // An unsaved edit of this same version is restored (from the project's autosave, else this browser's copy).
        const draft = await fetch(`/api/editor/draft?project=${root}`, { cache: "no-store" })
          .then((r) => (r.ok ? (r.json() as Promise<{ draft: { baseJobId: string; spec: RenderSpec; savedAt: string } | null }>) : { draft: null }))
          .catch(() => ({ draft: null }));
        let d = draft.draft;
        try {
          const local = JSON.parse(localStorage.getItem(`era-editor-draft-${root}`) ?? "null") as typeof d;
          if (local && (!d || local.savedAt > d.savedAt)) d = local;
        } catch {}
        if (!alive) return;
        if (d && d.baseJobId === id && d.spec && Array.isArray(d.spec.segments)) setRestored({ spec: d.spec, savedAt: d.savedAt });
        setLoaded({ spec: plan.spec, footage: plan.footage, jobId: id, projectId: root, title });
      } catch (err) {
        if (alive) setError(humanError(err));
      }
    })();
    return () => {
      alive = false;
    };
  }, [jobId, projectId]);

  if (error) {
    return (
      <div className="stage-dark flex min-h-[calc(100dvh-69px)] flex-col items-center justify-center gap-4 bg-stage p-8 text-center text-stage-ink">
        <p className="max-w-md text-stage-muted">{error}</p>
        <Link href="/editor" className="inline-flex h-10 items-center rounded-full border border-stage-line-strong px-4 text-sm hover:bg-white/10">
          Back to the editor
        </Link>
      </div>
    );
  }
  if (!loaded) {
    return (
      <div role="status" aria-busy="true" className="stage-dark flex min-h-[calc(100dvh-69px)] items-center justify-center gap-3 bg-stage text-stage-muted">
        <Loader2 className="size-5 animate-spin" aria-hidden /> Opening the editor…
      </div>
    );
  }
  return <Workspace key={loaded.jobId} loaded={loaded} restored={restored} />;
}

/** DEVELOPMENT ONLY (/editor/dev): the editor on a sample edit, without an account, a job or a server. */
export function ManualEditorFixture({ spec, footage }: { spec: RenderSpec; footage: string | null }) {
  const [loaded] = useState<Loaded>(() => ({ spec, footage, jobId: "dev-fixture", projectId: "dev-fixture", title: "Sample edit (development)" }));
  return <Workspace loaded={loaded} restored={null} />;
}

function Workspace({ loaded, restored }: { loaded: Loaded; restored: { spec: RenderSpec; savedAt: string } | null }) {
  const h = useEditorHistory(restored?.spec ?? loaded.spec);
  const { spec } = h;
  const [baseJobId, setBaseJobId] = useState(loaded.jobId);
  const [footage] = useState(loaded.footage);
  const [original] = useState(loaded.spec);
  const [notice, setNotice] = useState<string | null>(restored ? "Your unsaved changes were restored." : null);
  const engines = editorEnginesOn();
  const [palette, setPalette] = useState(false);
  // The selection lives in the editor store, so the inspector, the canvas and the palette read the same one.
  const selection = useStore(h.store, (st) => st.selection);
  const setSelection = h.store.getState().select;
  const [clipboard, setClipboard] = useState<Clip | null>(null);
  const [rawFrame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [pxPerSec, setPxPerSec] = useState(60);
  // Timeline: Delete closes the gap when ripple is on (Shift+Del does the other); per-track lock / mute / hide.
  const [ripple, setRipple] = useState(false);
  const [trackState, setTrackState] = useState<TrackState>({});
  // Phones and tablets: the library, inspector, Ask and an item's actions open as bottom sheets.
  const [sheet, setSheet] = useState<null | "library" | "inspector" | "ask" | "actions">(null);
  useKeyboardInset();
  const [sources, setSources] = useState<number[]>([]);
  const [sounds, setSounds] = useState<LibrarySound[]>([]);
  const player = useRef<PlayerRef>(null);
  const root = useRef<HTMLDivElement>(null);
  const fps = spec.fps;
  const total = spec.durationInFrames;
  // The playhead stays inside the video when edits make it shorter.
  const frame = Math.min(rawFrame, Math.max(0, total - 1));
  const t = frame / fps;
  // The playhead as it is right now (playback moves it in the store, not in React state: see lib/editor/store.ts).
  const liveT = useCallback(() => Math.min(h.store.getState().frame, Math.max(0, total - 1)) / fps, [h.store, total, fps]);

  // How long each source clip is (caps trims), read from the files' metadata.
  useEffect(() => {
    if (!footage || !spec.hasFootage) return;
    const n = Math.max(1, spec.sources ?? 1);
    const vids: HTMLVideoElement[] = [];
    for (let i = 0; i < n; i++) {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.muted = true;
      v.onloadedmetadata = () => {
        if (Number.isFinite(v.duration) && v.duration > 0) setSources((d) => { const x = [...d]; x[i] = v.duration; return x; });
      };
      v.src = clipSource(footage, i);
      vids.push(v);
    }
    return () => vids.forEach((v) => v.removeAttribute("src"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [footage]);

  useEffect(() => {
    fetch("/api/editor/library", { cache: "force-cache" })
      .then((r) => (r.ok ? (r.json() as Promise<{ sfx: LibrarySound[] }>) : { sfx: [] }))
      .then((d) => setSounds(d.sfx))
      .catch(() => undefined);
  }, []);

  // ── autosave (the project's draft; this browser keeps a copy too) ───────
  const [saved, setSaved] = useState<{ version: number; at: string | null; state: "idle" | "saving" | "error" }>({ version: restored ? -1 : 0, at: null, state: "idle" });
  const dirty = h.version !== saved.version;
  useEffect(() => {
    if (!dirty) return;
    const savedAt = new Date().toISOString();
    const draft = { project: loaded.projectId, baseJobId, spec: h.present, savedAt };
    try {
      localStorage.setItem(`era-editor-draft-${loaded.projectId}`, JSON.stringify(draft));
    } catch {}
    const v = h.version;
    const timer = setTimeout(() => {
      setSaved((s) => ({ ...s, state: "saving" }));
      fetch("/api/editor/draft", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) })
        .then((r) => setSaved({ version: r.ok ? v : -2, at: r.ok ? savedAt : null, state: r.ok ? "idle" : "error" }))
        .catch(() => setSaved((s) => ({ ...s, state: "error" })));
    }, 1_500);
    return () => clearTimeout(timer);
  }, [dirty, h.version, h.present, baseJobId, loaded.projectId]);

  // ── player ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const st = h.store.getState();
    // During playback only the store moves (60 fps without re-rendering the editor); React catches up when it stops.
    const onFrame = (e: { detail: { frame: number } }) => {
      st.setFrame(e.detail.frame);
      if (!h.store.getState().playing) setFrame(e.detail.frame);
    };
    const onSeeked = (e: { detail: { frame: number } }) => {
      st.setFrame(e.detail.frame);
      setFrame(e.detail.frame);
    };
    const onPlay = () => {
      st.setPlaying(true);
      setPlaying(true);
    };
    const onPause = () => {
      st.setPlaying(false);
      setPlaying(false);
      setFrame(h.store.getState().frame);
    };
    p.addEventListener("frameupdate", onFrame);
    p.addEventListener("seeked", onSeeked);
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onPause);
    p.addEventListener("ended", onPause);
    return () => {
      p.removeEventListener("frameupdate", onFrame);
      p.removeEventListener("seeked", onSeeked);
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onPause);
      p.removeEventListener("ended", onPause);
    };
  }, [h.store]);
  const seek = useCallback((f: number) => {
    const clamped = Math.max(0, Math.min(total - 1, Math.round(f)));
    player.current?.seekTo(clamped);
    h.store.getState().setFrame(clamped);
    setFrame(clamped);
  }, [total, h.store]);


  // ── preview sound (engines): music bed, cues and voiceover, heard with the footage while the preview plays ──
  const mixer = useRef<PreviewMixer | null>(null);
  useEffect(() => {
    if (!engines) return;
    const m = new PreviewMixer();
    mixer.current = m;
    return () => { m.dispose(); mixer.current = null; };
  }, [engines]);
  // What the preview plays: hidden tracks left out, muted ones silent (the export is the spec itself).
  const shown = useMemo(() => previewSpec(spec, trackState), [spec, trackState]);
  useEffect(() => { mixer.current?.setSpec(shown); }, [shown]);
  useEffect(() => {
    const p = player.current;
    const m = mixer.current;
    if (!p || !m) return;
    const at = () => h.store.getState().frame / fps;
    const onPlay = () => { m.setVolume(p.isMuted() ? 0 : p.getVolume()); m.play(at()); };
    const onStop = () => m.stop();
    const onSeeked = () => { if (p.isPlaying()) m.play(at()); };
    const onFrame = () => m.tick();
    const onVolume = () => m.setVolume(p.isMuted() ? 0 : p.getVolume());
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onStop);
    p.addEventListener("ended", onStop);
    p.addEventListener("seeked", onSeeked);
    p.addEventListener("frameupdate", onFrame);
    p.addEventListener("volumechange", onVolume);
    p.addEventListener("mutechange", onVolume);
    return () => {
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onStop);
      p.removeEventListener("ended", onStop);
      p.removeEventListener("seeked", onSeeked);
      p.removeEventListener("frameupdate", onFrame);
      p.removeEventListener("volumechange", onVolume);
      p.removeEventListener("mutechange", onVolume);
    };
  }, [engines, h.store, fps]);

  const inputProps = useMemo<PreviewProps>(() => ({ spec: shown, footage }), [shown, footage]);

  // ── editing actions ─────────────────────────────────────────────────────
  const select = useCallback((s: Selection) => {
    setSelection(s);
  }, [setSelection]);

  const split = useCallback(() => {
    const next = splitAt(h.present, liveT());
    if (next !== h.present) h.commit(next);
  }, [h, liveT]);

  const remove = useCallback((ripple: boolean) => {
    const s = selection;
    if (!s) return;
    const cur = h.present;
    if (s.kind === "segments") {
      if (cur.segments.length <= 1) return setNotice("A video needs at least one clip.");
      h.commit(deleteSegment(cur, s.i, ripple));
    } else if (s.kind === "transitions") {
      h.commit(setTransition(cur, s.i, null));
    } else if (s.kind === "voiceover") {
      h.commit({ ...cur, voiceover: undefined });
    } else if (s.kind === "music") {
      h.commit({ ...cur, music: undefined });
    } else if (ripple && (s.kind === "captions" || s.kind === "scenes")) {
      const it = cur[s.kind][s.i];
      if (!it) return;
      h.commit(rippleDeleteRange(removeItem(cur, s.kind, s.i), it.start, it.end));
    } else {
      h.commit(removeItem(cur, s.kind, s.i));
    }
    setSelection(null);
  }, [selection, h, setSelection]);

  const copy = useCallback(() => {
    const s = selection;
    if (!s) return;
    const cur = h.present;
    if (s.kind === "segments" && cur.segments[s.i]) setClipboard({ kind: "segments", seg: cur.segments[s.i], items: linkedItems(cur, s.i) });
    else if (s.kind === "captions" || s.kind === "scenes" || s.kind === "sfx") {
      const item = (cur[s.kind] ?? [])[s.i];
      if (item) setClipboard({ kind: s.kind, item: structuredClone(item) });
    }
  }, [selection, h]);

  const paste = useCallback(() => {
    if (!clipboard) return;
    const cur = h.present;
    if (clipboard.kind === "segments") {
      if (!cur.hasFootage) return;
      h.commit(insertSegmentCopy(cur, clipboard.seg, segmentAt(cur, liveT()), clipboard.items));
    } else {
      h.commit(pasteItem(cur, clipboard.kind, clipboard.item, liveT()));
    }
  }, [clipboard, h, liveT]);

  const togglePlay = useCallback(() => {
    const p = player.current;
    if (!p) return;
    if (p.isPlaying()) p.pause();
    else {
      setRate(1);
      p.play();
    }
  }, []);

  // Keyboard: the editor's shortcuts (not while typing in a field; Escape still closes a sheet).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "Escape" && sheet) { setSheet(null); return; }
      if (el?.closest("input,textarea,select,[contenteditable=true]")) return;
      if (!root.current?.contains(el) && el !== document.body) return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && k === "k" && engines) { e.preventDefault(); setPalette((o) => !o); return; }
      if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) h.redo(); else h.undo(); return; }
      if (mod && k === "y") { e.preventDefault(); h.redo(); return; }
      if (mod && k === "c") { e.preventDefault(); copy(); return; }
      if (mod && k === "v") { e.preventDefault(); paste(); return; }
      if (mod && k === "d") { e.preventDefault(); copy(); paste(); return; }
      if (mod) return;
      if (e.key === " ") { e.preventDefault(); togglePlay(); }
      else if (k === "k") { e.preventDefault(); player.current?.pause(); setRate(1); }
      else if (k === "l") { e.preventDefault(); const r = rate > 0 ? Math.min(4, player.current?.isPlaying() ? rate * 2 : 1) : 1; setRate(r); player.current?.play(); }
      else if (k === "j") { e.preventDefault(); const r = rate < 0 ? Math.max(-4, player.current?.isPlaying() ? rate * 2 : -1) : -1; setRate(r); player.current?.play(); }
      else if (k === "s") { e.preventDefault(); split(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); seek(h.store.getState().frame - (e.shiftKey ? fps : 1)); }
      else if (e.key === "ArrowRight") { e.preventDefault(); seek(h.store.getState().frame + (e.shiftKey ? fps : 1)); }
      else if (e.key === "Home") { e.preventDefault(); seek(0); }
      else if (e.key === "End") { e.preventDefault(); seek(total - 1); }
      else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(ripple !== e.shiftKey); }
      else if (e.key === "Escape") setSelection(null);
      else if (k === "=" || k === "+") setPxPerSec((p) => Math.min(400, p * 1.4));
      else if (k === "-") setPxPerSec((p) => Math.max(6, p / 1.4));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [h, copy, paste, togglePlay, split, seek, remove, fps, total, rate, sheet, setSelection, engines, ripple]);

  // Fit the whole video in the timeline on open.
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const w = lane.current?.clientWidth;
    if (w && spec.duration > 0) setPxPerSec(Math.max(6, Math.min(300, (w - 40) / spec.duration)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── library actions ─────────────────────────────────────────────────────
  const addSound = (s: LibrarySound) => {
    const at = Math.max(0, liveT() - s.anchorMs / 1000);
    h.commit(addSfx(h.present, { at, sound: s.category.includes("whoosh") || s.category === "riser" || s.category === "transition" ? "whoosh" : s.category === "pop" || s.category === "click" ? "pop" : "hit", id: s.id, ...(s.url ? { url: s.url } : {}) }));
    select({ kind: "sfx", i: (h.present.sfx ?? []).filter((c) => c.at <= at).length });
  };

  // ── export ──────────────────────────────────────────────────────────────
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  async function exportVideo() {
    setExporting(true);
    setExportError(null);
    try {
      const res = await fetch("/api/editor/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: baseJobId, spec: h.present, clientRequestId: `editor-${loaded.projectId}-${h.version}-${baseJobId}`.slice(0, 100) }),
      });
      const data = (await res.json().catch(() => ({}))) as { job?: PublicClaudeJob; error?: string };
      if (!res.ok || !data.job) throw new Error(data.error ?? "The video couldn't be exported.");
      setExported(data.job.id);
      setBaseJobId(data.job.id);
      setSaved({ version: h.version, at: new Date().toISOString(), state: "idle" });
      fetch(`/api/editor/draft?project=${loaded.projectId}`, { method: "DELETE" }).catch(() => undefined);
      try {
        localStorage.removeItem(`era-editor-draft-${loaded.projectId}`);
      } catch {}
    } catch (err) {
      setExportError(humanError(err));
    } finally {
      setExporting(false);
    }
  }

  // ── Ask AI ──────────────────────────────────────────────────────────────
  const [ask, setAsk] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const stopAsk = useRef(false);
  /** An answer's "Apply this as a change" button: the message the customer may choose to send as a change. */
  const [applyAsk, setApplyAsk] = useState<{ label: string; text: string; wrap?: (t: string) => string } | null>(null);
  /**
   * Ask Era. Every typed message (the box, the command palette, the right-click menu) goes to VIVI's assistant first:
   * a question is answered for free in the notice bar, and only a clear change order becomes a revision. `direct` is
   * a button the customer pressed to make a change (Apply, the render check), so it goes straight to the revision.
   * `wrap` turns the customer's words into the revision prompt (the right-click menu scopes it to one item).
   */
  async function askAi(override?: string, frames?: () => Promise<string[]>, opts: { direct?: boolean; wrap?: (t: string) => string } = {}) {
    const said = (override ?? ask).trim();
    if (!said || asking) return;
    stopAsk.current = false;
    setApplyAsk(null);
    if (!opts.direct) {
      setAsking("Thinking…");
      let reply: { intent: string; text: string; action?: { label: string; message: string } } | null = null;
      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: said, jobId: loaded.projectId, page: "editor", hasProject: true }),
        });
        if (res.ok) reply = await res.json();
      } catch {
        reply = null;
      }
      if (stopAsk.current) return setAsking(null);
      const intent = reply?.intent ?? classify(said, true);
      if (intent !== "revise") {
        setAsking(null);
        if (override === undefined) setAsk("");
        setNotice(reply?.text ?? "I couldn't look that up just now — nothing was charged. Please ask again in a moment.");
        if (reply?.action) setApplyAsk({ label: reply.action.label, text: said, wrap: opts.wrap });
        return;
      }
    }
    const text = opts.wrap ? opts.wrap(said) : said;
    setAsking(frames ? "Looking at the video…" : "Sending…");
    try {
      const changed = h.version !== 0 || Boolean(restored);
      const prompt = changed ? `${text}\n\n${timelineSummary(h.present)}` : text;
      const pictures = frames ? await frames() : undefined;
      if (frames) setAsking("Sending…");
      const res = await fetch("/api/claude/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "revision", kind: "other", parentJobId: loaded.projectId, prompt: prompt.slice(0, 19_000), ...(pictures?.length ? { frames: pictures } : {}) }),
      });
      const data = (await res.json().catch(() => ({}))) as { job?: PublicClaudeJob; error?: string };
      if (!res.ok || !data.job) throw new Error(data.error ?? "The AI couldn't take that change.");
      setAsk("");
      const id = data.job.id;
      for (let i = 0; i < 300 && !stopAsk.current; i++) {
        setAsking("Era is changing the edit…");
        await new Promise((r) => setTimeout(r, 2_000));
        const r = await fetch(`/api/claude/jobs/${id}`, { cache: "no-store" });
        if (!r.ok) continue;
        const { job } = (await r.json()) as { job: PublicClaudeJob };
        if (job.status === "failed" || job.status === "cancelled") throw new Error("That change didn't go through. You weren't charged for it.");
        if (job.status === "succeeded") {
          const plan = job.plan as { error?: string } | null;
          if (plan && typeof plan === "object" && plan.error) throw new Error(plan.error);
          const next = await loadPlan(id);
          if ("error" in next) throw new Error(next.error);
          h.reset(next.spec);
          setBaseJobId(id);
          setSelection(null);
          setNotice("Era's change is on the timeline. Undo brings back what you had.");
          return;
        }
      }
    } catch (err) {
      setNotice(humanError(err));
    } finally {
      setAsking(null);
    }
  }

  // ── engines (NEXT_PUBLIC_ERA_ENGINES "editor"): checks, edit style, colour look, palette, right-click ──
  const checks = useMemo(() => (engines ? stageA(h.present) : []), [engines, h.present]);
  const fixAll = useCallback(() => {
    const r = autoFixAll(h.present);
    if (!r.fixed.length) return setNotice("Nothing to fix.");
    h.commit(r.spec); // one undo step for every fix
    setNotice(`${r.did.join(" ")} Undo brings back what you had.`);
  }, [h]);
  const setArchetype = useCallback(async (id: ArchetypeId | null) => {
    if (!id) {
      h.commit((cur) => { const next = { ...cur }; delete next.archetype; return next; });
      return;
    }
    // The archetypes carry every Rushes style: loaded only when one is picked.
    const { applyArchetype } = await import("@/lib/engines/archetype");
    h.commit((cur) => applyArchetype(cur, id));
    setNotice(`${ARCHETYPE_LABELS[id].label}: ${ARCHETYPE_LABELS[id].blurb}`);
  }, [h]);
  const setLook = useCallback((look: ColorLook | null) => {
    h.commit((cur) => { const next = { ...cur }; if (look) next.grade = { look }; else delete next.grade; return next; });
  }, [h]);
  const projectEngines: ProjectEngines | undefined = engines ? { checks, onFixAll: fixAll, onArchetype: (id) => void setArchetype(id), onLook: setLook } : undefined;

  const paletteActions: PaletteAction[] = engines ? [
    { id: "play", group: "Playback", label: playing ? "Pause" : "Play", hint: "Space", run: togglePlay },
    { id: "start", group: "Playback", label: "Go to the start", hint: "Home", run: () => seek(0) },
    { id: "end", group: "Playback", label: "Go to the end", hint: "End", run: () => seek(total - 1) },
    { id: "undo", group: "Edit", label: "Undo", hint: "Ctrl+Z", disabled: !h.canUndo, run: h.undo },
    { id: "redo", group: "Edit", label: "Redo", hint: "Ctrl+Y", disabled: !h.canRedo, run: h.redo },
    { id: "split", group: "Edit", label: "Split at the playhead", hint: "S", disabled: !spec.hasFootage, run: split },
    { id: "copy", group: "Edit", label: "Copy the selection", hint: "Ctrl+C", disabled: !selection, run: copy },
    { id: "paste", group: "Edit", label: "Paste at the playhead", hint: "Ctrl+V", disabled: !clipboard, run: paste },
    { id: "delete", group: "Edit", label: "Delete the selection", hint: "Del", disabled: !selection, run: () => remove(false) },
    { id: "ripple", group: "Edit", label: "Delete the selection and close the gap", hint: "Shift+Del", disabled: !selection, run: () => remove(true) },
    { id: "fix", group: "Checks", label: checks.length ? `Fix all (${checks.length} to fix)` : "Fix all (nothing to fix)", keywords: ["qa", "auto", "fix"], disabled: !checks.length, run: fixAll },
    ...ARCHETYPE_IDS.map((id) => ({ id: `arch-${id}`, group: "Edit style", label: ARCHETYPE_LABELS[id].label, keywords: ["style", "archetype"], run: () => void setArchetype(id) })),
    { id: "arch-none", group: "Edit style", label: "As edited (no edit style)", keywords: ["style"], disabled: !spec.archetype, run: () => void setArchetype(null) },
    ...COLOR_LOOKS.map((l) => ({ id: `look-${l}`, group: "Colour look", label: COLOR_LOOK_LABELS[l], keywords: ["grade", "lut", "colour", "color"], run: () => setLook(l) })),
    { id: "look-none", group: "Colour look", label: "Natural", keywords: ["grade", "colour", "color"], disabled: !spec.grade, run: () => setLook(null) },
    { id: "zoom-in", group: "View", label: "Zoom the timeline in", hint: "+", run: () => setPxPerSec((p) => Math.min(400, p * 1.4)) },
    { id: "zoom-out", group: "View", label: "Zoom the timeline out", hint: "−", run: () => setPxPerSec((p) => Math.max(6, p / 1.4)) },
  ] : [];

  // ── checks on the timeline, and "Ask Era to fix this" (a revision scoped to one item or stretch) ──
  const qa = useMemo(() => stageA(h.present), [h.present]);
  const fixOne = useCallback((rule: QaRule) => {
    const r = autoFixAll(h.present, { only: [rule] });
    if (!r.fixed.length) return setNotice("Nothing to fix there.");
    h.commit(r.spec);
    setNotice(`${r.did.join(" ")} Undo brings back what you had.`);
  }, [h]);
  const [scoped, setScoped] = useState<{ before: RenderSpec; jobId: string } | null>(null);
  const [review, setReview] = useState<{ before: RenderSpec; changed: ChangedItem[]; removed: number } | null>(null);
  const askScoped = (target: ScopedTarget, comment: string) => {
    setScoped({ before: h.present, jobId: baseJobId });
    setReview(null);
    void askAi(scopedInstruction(h.present, target, comment));
  };
  // The scoped revision came back (the edit's version moved on): show what it changed, to keep or revert.
  // (Adjusted while rendering, as React recommends for state that follows other state.)
  if (scoped && baseJobId !== scoped.jobId) {
    const d = diffSpecs(scoped.before, h.present);
    setReview(d.any ? { before: scoped.before, changed: d.changed, removed: d.removed } : null);
    if (!d.any) setNotice("Era looked but didn't change anything there.");
    setScoped(null);
  } else if (scoped && !asking) setScoped(null);

  // Right-click on a timeline item (mouse): its actions, and Ask Era about that item alone.
  const [menu, setMenu] = useState<{ sel: Exclude<Selection, null>; x: number; y: number } | null>(null);
  const [menuAsk, setMenuAsk] = useState("");
  const askAbout = (sel: Exclude<Selection, null>, text: string) => {
    const what = describeItem(h.present, sel);
    if (what && text.trim()) void askAi(text.trim(), undefined, { wrap: (t) => `Change only ${what}, and leave the rest of the edit as it is: ${t}` });
  };

  const saveLabel = saved.state === "saving" ? "Saving…" : saved.state === "error" ? "Not saved — retrying" : dirty ? "Unsaved" : saved.at ? "Saved" : "No changes";
  const segIndex = segmentAt(spec, t);

  return (
    <div ref={root} className="stage-dark flex h-[calc(100dvh-69px)] flex-col bg-stage text-stage-ink lg:min-h-[36rem] short:grid short:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] short:grid-rows-[auto_auto_minmax(0,1fr)_auto]" aria-label="Video editor">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-1 border-b border-stage-line px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2 short:col-span-2 short:row-start-1 short:py-1">
        <Link href={`/chat/${loaded.projectId}`} className="flex size-9 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white" aria-label="Back to the chat" title="Back to the chat">
          <ArrowLeft className="size-4" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{loaded.title}</h1>
        <span className="hidden items-center gap-1.5 text-xs text-stage-muted sm:flex" aria-live="polite">
          {saved.state === "saving" ? <Loader2 className="size-3.5 animate-spin" /> : dirty ? <Cloud className="size-3.5" /> : <Check className="size-3.5" />}
          {saveLabel}
        </span>
        <IconBtn label="Undo (Ctrl+Z)" onClick={h.undo} disabled={!h.canUndo}><Undo2 className="size-4" /></IconBtn>
        <IconBtn label="Redo (Ctrl+Shift+Z)" onClick={h.redo} disabled={!h.canRedo}><Redo2 className="size-4" /></IconBtn>
        <button
          type="button"
          onClick={() => void exportVideo()}
          disabled={exporting}
          className="ms-1 inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black pointer-coarse:h-11 transition-colors duration-[var(--dur-fast)] hover:bg-white/90 disabled:opacity-60"
        >
          {exporting ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          Export
        </button>
      </div>

      {(notice || exportError) && (
        <div role="status" className="flex shrink-0 items-center gap-3 border-b border-stage-line bg-stage-overlay px-4 py-2 text-xs short:col-span-2 short:row-start-2">
          <span dir="auto" className={cn("flex-1 whitespace-pre-wrap", exportError ? "text-stage-danger" : "text-stage-ink")}>{exportError ?? notice}</span>
          {restored && notice?.startsWith("Your unsaved") && (
            <button type="button" className="underline underline-offset-2" onClick={() => { h.reset(original, false); setNotice(null); }}>
              Discard them
            </button>
          )}
          {applyAsk && !exportError && (
            <button
              type="button"
              disabled={Boolean(asking)}
              className="shrink-0 rounded-full border border-stage-line-strong px-2.5 py-1 font-medium text-white hover:bg-white/10 disabled:opacity-50"
              onClick={() => { const a = applyAsk; setApplyAsk(null); setNotice(null); void askAi(a.text, undefined, { direct: true, wrap: a.wrap }); }}
            >
              {applyAsk.label}
            </button>
          )}
          <button type="button" className="text-stage-muted hover:text-white" onClick={() => { setNotice(null); setExportError(null); setApplyAsk(null); }} aria-label="Dismiss">✕</button>
        </div>
      )}

      {/* Library · preview · inspector */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[17rem_minmax(0,1fr)_18rem] short:col-start-1 short:row-span-2 short:row-start-3 short:border-r short:border-stage-line">
        <aside className={cn("min-h-0 overflow-y-auto border-stage-line lg:block lg:border-r", "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[var(--kb-inset,0px)] max-lg:z-[310] max-lg:max-h-[min(70dvh,34rem)] max-lg:overscroll-contain max-lg:rounded-t-2xl max-lg:border-t max-lg:bg-stage-raised max-lg:pb-[env(safe-area-inset-bottom,0px)] max-lg:shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.8)]", sheet === "library" ? "block" : "hidden")} aria-label="Library">
          <SheetHead title="Add" onClose={() => setSheet(null)} />
          <LibraryPanel
            spec={spec}
            sounds={sounds}
            selection={selection}
            playhead={t}
            onAddCaption={(text, style) => { const at = liveT(); h.commit(addCaption(h.present, at, text, style)); select({ kind: "captions", i: h.present.captions.filter((c) => c.start <= at).length }); }}
            onAddScene={(scene) => { h.commit(addScene(h.present, scene)); select({ kind: "scenes", i: h.present.scenes.filter((s) => s.start <= scene.start).length }); }}
            onAddSound={addSound}
            onCommit={h.commit}
            segmentAtPlayhead={segIndex}
          />
        </aside>

        <section className="flex min-h-0 flex-col gap-1.5 p-1.5 sm:gap-2 sm:p-2" aria-label="Preview">
          <div className="relative flex min-h-0 flex-1 lg:min-h-[200px] items-center justify-center rounded-xl bg-black/40 p-2 [container-type:size]">
            <div className="relative overflow-hidden rounded-md shadow-[0_0_0_1px_rgba(255,255,255,0.08)]" style={{ aspectRatio: `${spec.width} / ${spec.height}`, width: `min(100cqw, calc(100cqh * ${spec.width} / ${spec.height}))` }}>
              <Player
                ref={player}
                component={PreviewComposition}
                inputProps={inputProps}
                durationInFrames={Math.max(1, total)}
                fps={fps}
                compositionWidth={spec.width}
                compositionHeight={spec.height}
                style={{ width: "100%", height: "100%" }}
                playbackRate={rate}
                clickToPlay
                spaceKeyToPlayOrPause={false}
                acknowledgeRemotionLicense
                initiallyMuted={muted}
                renderLoading={() => <div className="flex size-full items-center justify-center bg-black"><Loader2 className="size-5 animate-spin text-stage-muted" aria-hidden /></div>}
              />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-stage-line bg-stage-raised px-1.5 py-1 sm:gap-1 sm:px-2 sm:py-1.5">
            <IconBtn label="Previous frame (←)" onClick={() => seek(frame - 1)}><ChevronLeft className="size-4" /></IconBtn>
            <button type="button" onClick={togglePlay} aria-label={playing ? "Pause (space)" : "Play (space)"} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-black hover:bg-white/90 pointer-coarse:size-11">
              {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4 translate-x-px" fill="currentColor" />}
            </button>
            <IconBtn label="Next frame (→)" onClick={() => seek(frame + 1)}><ChevronRight className="size-4" /></IconBtn>
            <span className="ms-2 whitespace-nowrap font-mono text-[11px] tabular-nums sm:text-xs">
              <LiveTimecode store={h.store} fps={fps} total={total} /><span className="text-stage-muted"> / {tc(spec.duration, fps)}</span>
            </span>
            {rate !== 1 && playing && <span className="ms-2 rounded border border-stage-line px-1.5 text-[11px] text-stage-accent">{rate}×</span>}
            <div className="ml-auto flex items-center gap-1">
              <IconBtn label="Split at playhead (S)" onClick={split} disabled={!spec.hasFootage} className="max-lg:hidden"><Scissors className="size-4" /></IconBtn>
              <IconBtn label={muted ? "Unmute" : "Mute"} onClick={() => { const m = !muted; setMuted(m); if (m) player.current?.mute(); else player.current?.unmute(); }}>
                {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </IconBtn>
              <IconBtn label="Zoom timeline out (−)" onClick={() => setPxPerSec((p) => Math.max(6, p / 1.4))} className="max-sm:hidden"><ZoomOut className="size-4" /></IconBtn>
              <IconBtn label="Zoom timeline in (+)" onClick={() => setPxPerSec((p) => Math.min(400, p * 1.4))} className="max-sm:hidden"><ZoomIn className="size-4" /></IconBtn>
            </div>
          </div>
          {exported && (
            <div className="shrink-0">
              <RenderPanel jobId={exported} onCheck={engines ? (url) => {
                const now = h.present;
                const times = criticTimes(now);
                const sheets = Math.ceil(times.length / PER_SHEET);
                void askAi(criticPrompt(now, times, sheets), () => contactSheets(url, times), { direct: true });
              } : undefined} />
            </div>
          )}
        </section>

        <aside className={cn("min-h-0 overflow-y-auto border-stage-line lg:block lg:border-l", "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[var(--kb-inset,0px)] max-lg:z-[310] max-lg:max-h-[min(70dvh,34rem)] max-lg:overscroll-contain max-lg:rounded-t-2xl max-lg:border-t max-lg:bg-stage-raised max-lg:pb-[env(safe-area-inset-bottom,0px)] max-lg:shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.8)]", sheet === "inspector" ? "block" : "hidden")} aria-label="Inspector">
          <SheetHead title="Edit" onClose={() => setSheet(null)} />
          <Inspector
            spec={spec}
            original={original}
            selection={selection}
            playhead={t}
            sources={sources}
            sounds={sounds}
            onCommit={h.commit}
            onSelect={select}
            onSplit={split}
            onDelete={remove}
            onSeek={(s) => seek(s * fps)}
            engines={projectEngines}
          />
        </aside>
      </div>

      {engines && <CommandPalette open={palette} onOpenChange={setPalette} actions={paletteActions} onAsk={(text) => void askAi(text)} />}

      {/* Right-click menu on a timeline item: its actions, and Ask Era about that item alone (a revision credit). */}
      {menu && (
        <>
          <button type="button" aria-label="Close the menu" className="fixed inset-0 z-[390] cursor-default" onClick={() => setMenu(null)} onContextMenu={(e) => { e.preventDefault(); setMenu(null); }} />
          <div role="menu" aria-label="Item actions" className="fixed z-[395] w-72 rounded-xl border border-stage-line-strong bg-stage-raised p-1 text-sm shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]"
            style={{ left: Math.min(menu.x, (typeof window === "undefined" ? 9999 : window.innerWidth) - 296), top: Math.min(menu.y, (typeof window === "undefined" ? 9999 : window.innerHeight) - 220) }}>
            <form className="flex gap-1 p-1" onSubmit={(e) => { e.preventDefault(); askAbout(menu.sel, menuAsk); setMenu(null); }}>
              <input autoFocus value={menuAsk} onChange={(e) => setMenuAsk(e.target.value)} maxLength={500} placeholder="Ask Era to change this…" aria-label="Ask Era to change this item"
                onKeyDown={(e) => { if (e.key === "Escape") setMenu(null); }}
                className="min-w-0 flex-1 rounded-lg border border-stage-line-strong bg-stage-overlay px-2 py-1.5 text-sm text-white placeholder:text-stage-muted" />
              <button type="submit" disabled={!menuAsk.trim() || Boolean(asking)} className="rounded-lg bg-white/10 px-2 text-xs text-white disabled:opacity-40">Ask</button>
            </form>
            {[
              { label: "Split at the playhead", show: menu.sel.kind === "segments", run: split },
              { label: "Copy", show: true, run: copy },
              { label: "Delete", show: true, run: () => remove(false) },
              { label: "Delete and close the gap", show: menu.sel.kind !== "sfx", run: () => remove(true) },
            ].filter((x) => x.show).map((x) => (
              <button key={x.label} type="button" role="menuitem" className="block w-full rounded-lg px-2 py-1.5 text-start text-stage-ink hover:bg-stage-overlay" onClick={() => { setMenu(null); x.run(); }}>{x.label}</button>
            ))}
          </div>
        </>
      )}

      {/* Phones and tablets: tapping outside an open sheet closes it. */}
      {sheet && <button type="button" aria-label="Close" className="fixed inset-0 z-[300] bg-black/50 lg:hidden" onClick={() => setSheet(null)} />}

      {/* Timeline */}
      <div ref={lane} className="max-h-[36dvh] shrink-0 overflow-y-auto border-t border-stage-line lg:max-h-none lg:overflow-visible short:col-start-2 short:row-start-3 short:max-h-none short:min-h-0 short:border-t-0">
        <TimelinePanel
          spec={spec}
          present={h.present}
          footage={footage}
          store={h.store}
          pxPerSec={pxPerSec}
          onZoom={setPxPerSec}
          playheadFrame={frame}
          onItemMenu={engines ? (sel, x, y) => { setMenuAsk(""); setMenu({ sel, x, y }); } : undefined}
          selection={selection}
          sounds={sounds}
          sources={sources}
          onSelect={select}
          onSeek={(s) => { player.current?.pause(); seek(s * fps); }}
          onPreview={h.preview}
          onCommit={h.commit}
          onLongPress={() => setSheet("actions")}
          ripple={ripple}
          onRipple={setRipple}
          trackState={trackState}
          onTrackState={setTrackState}
          checks={qa}
          onFix={fixOne}
          onNotice={setNotice}
          onAskScoped={askScoped}
          asking={Boolean(asking)}
          review={review}
          onKeep={() => setReview(null)}
          onRevert={() => { if (review) h.commit(review.before); setReview(null); setNotice("Reverted Era's change."); }}
        />
      </div>

      {/* Phones and tablets: the tool bar (CapCut-style), above the home indicator. */}
      <nav aria-label="Editing tools" className="flex shrink-0 items-stretch justify-around border-t border-stage-line bg-stage-raised pb-[env(safe-area-inset-bottom,0px)] lg:hidden short:col-start-2 short:row-start-4">
        <ToolBtn label="Add" onClick={() => setSheet("library")}><Plus className="size-5" /></ToolBtn>
        <ToolBtn label="Edit" onClick={() => setSheet("inspector")}><Pencil className="size-5" /></ToolBtn>
        <ToolBtn label="Split" onClick={split} disabled={!spec.hasFootage}><Scissors className="size-5" /></ToolBtn>
        <ToolBtn label="Delete" onClick={() => remove(false)} disabled={!selection}><Trash2 className="size-5" /></ToolBtn>
        <ToolBtn label="Ask Era" onClick={() => setSheet("ask")}><Sparkles className="size-5" /></ToolBtn>
      </nav>

      {/* Long press on an item (touch): its actions. */}
      {sheet === "actions" && selection && (
        <div role="dialog" aria-label="Item actions" className="fixed inset-x-0 bottom-0 z-[310] rounded-t-2xl border-t border-stage-line-strong bg-stage-raised pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.8)] lg:hidden">
          <SheetHead title="Actions" onClose={() => setSheet(null)} />
          <div className="grid grid-cols-3 gap-1 p-2">
            <ToolBtn label="Edit" onClick={() => setSheet("inspector")}><Pencil className="size-5" /></ToolBtn>
            <ToolBtn label="Split" onClick={() => { split(); setSheet(null); }} disabled={!spec.hasFootage}><Scissors className="size-5" /></ToolBtn>
            <ToolBtn label="Duplicate" onClick={() => { copy(); paste(); setSheet(null); }} disabled={selection.kind === "transitions" || selection.kind === "voiceover" || selection.kind === "music" || selection.kind === "zooms"}><Copy className="size-5" /></ToolBtn>
            <ToolBtn label="Copy" onClick={() => { copy(); setSheet(null); }} disabled={selection.kind === "transitions" || selection.kind === "voiceover" || selection.kind === "music" || selection.kind === "zooms"}><Copy className="size-5" /></ToolBtn>
            <ToolBtn label="Paste" onClick={() => { paste(); setSheet(null); }} disabled={!clipboard}><ClipboardPaste className="size-5" /></ToolBtn>
            <ToolBtn label="Delete" onClick={() => { remove(false); setSheet(null); }}><Trash2 className="size-5" /></ToolBtn>
            {(selection.kind === "segments" || selection.kind === "captions" || selection.kind === "scenes") && (
              <ToolBtn label="Delete + close gap" onClick={() => { remove(true); setSheet(null); }}><Trash2 className="size-5" /></ToolBtn>
            )}
          </div>
        </div>
      )}

      {/* Ask AI */}
      <div className={cn("shrink-0 border-t border-stage-line px-3 py-2", "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[var(--kb-inset,0px)] max-lg:z-[310] max-lg:rounded-t-2xl max-lg:bg-stage-raised max-lg:pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)] max-lg:shadow-[0_-24px_60px_-20px_rgba(0,0,0,0.8)]", sheet === "ask" ? "block" : "hidden lg:block")}>
        <SheetHead title="Ask Era" onClose={() => setSheet(null)} className="-mx-3 -mt-2" />
        <PromptComposer
          id="editor-ask"
          tone="stage"
          value={ask}
          onChange={setAsk}
          onSubmit={() => void askAi()}
          canSend={Boolean(ask.trim()) && !asking}
          running={Boolean(asking)}
          onStop={() => { stopAsk.current = true; }}
          placeholder={asking ?? "Ask Era to change something — “tighten the intro”, “add a title at the start”…"}
          label="Ask Era to change the edit"
          minRows={1}
          maxHeight={120}
          sendLabel="Ask"
          autoFocus={sheet === "ask"}
        />
      </div>
    </div>
  );
}

export function IconBtn({ label, onClick, children, active, disabled, className }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-[var(--dur-fast)] hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-40 pointer-coarse:size-11",
        active ? "bg-white/10 text-white" : "text-stage-muted",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** A tool bar / action sheet button: icon over a label, at least 56×48 px. */
function ToolBtn({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-14 min-w-14 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] text-stage-muted transition-colors active:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-35"
    >
      {children}
      <span className="leading-none">{label}</span>
    </button>
  );
}

/** The grab bar and title of a bottom sheet (phones and tablets only). */
function SheetHead({ title, onClose, className }: { title: string; onClose: () => void; className?: string }) {
  return (
    <div className={cn("sticky top-0 z-10 flex items-center gap-2 border-b border-stage-line bg-stage-raised px-3 py-1.5 lg:hidden", className)}>
      <span aria-hidden className="absolute left-1/2 top-1 h-1 w-9 -translate-x-1/2 rounded-full bg-white/20" />
      <span className="flex-1 pt-1.5 text-sm font-medium">{title}</span>
      <button type="button" onClick={onClose} aria-label="Close" className="flex size-11 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white">
        <X className="size-4" />
      </button>
    </div>
  );
}

export { segSpan };
