"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AlertCircle,
  Check,
  Crosshair,
  Download,
  FolderCheck,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Scissors,
  SkipBack,
  SkipForward,
  Trash2,
  Type,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/storage/config";
import {
  type Edit,
  type TextPosition,
  MIN_CLIP,
  addText,
  clipLength,
  clipStarts,
  formatTime,
  initialEdit,
  isUntouched,
  locate,
  moveClip,
  moveText,
  removeClip,
  removeText,
  resizeText,
  splitAt,
  textsAt,
  toInstructions,
  totalDuration,
  trimClip,
  updateText,
} from "@/lib/timeline";
import { exportEdit, exportSupported } from "@/lib/timeline-export";
import type { Scope } from "@/lib/precision";
import type { PublicJob } from "@/lib/video/status";
import { PrecisionPanel, type PrecisionTarget } from "./PrecisionPanel";

type Selection = { kind: "clip" | "text"; id: string } | null;
type Thumb = { t: number; url: string };
type Drag =
  | { kind: "scrub" }
  | { kind: "clip-move"; id: string; startX: number; moved: boolean; clickTime: number }
  | { kind: "clip-trim"; id: string; edge: "in" | "out"; startX: number; base: { in: number; out: number } }
  | { kind: "text-move"; id: string; startX: number; base: number; moved: boolean }
  | { kind: "text-resize"; id: string; edge: "start" | "end"; startX: number; base: number };

const TRACK_PAD = 16; // px of breathing room at each end of the tracks
const THUMB_H = 44;
const FPS = 30;

/**
 * A non-destructive timeline for a finished edit: split, trim, reorder and delete clips, add text,
 * undo/redo, then export the cut as a video file (in the browser, free) or send the cut list to
 * VIVI as a new version.
 */
export function TimelineEditor({
  src,
  fileName,
  storageKey,
  onClose,
  revise,
  project,
}: {
  src: string;
  fileName: string;
  storageKey: string;
  onClose: () => void;
  revise?: { jobId: string; credits: number; nextVersion: number; disabled?: boolean; onCreated: (job: PublicJob) => void };
  /** The project this video belongs to: enables “Save in projects” and team precision requests. */
  project?: { ref: string; source: "delivery" | string; email?: string | null };
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [sourceDuration, setSourceDuration] = useState<number | null>(null);
  const [frame, setFrame] = useState<{ w: number; h: number }>({ w: 16, h: 9 });
  const [loadError, setLoadError] = useState(false);
  const [history, setHistory] = useState<{ past: Edit[]; present: Edit | null; future: Edit[] }>({ past: [], present: null, future: [] });
  const edit = history.present;
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selection, setSelection] = useState<Selection>(null);
  const [pps, setPps] = useState(60);
  const [thumbs, setThumbs] = useState<Thumb[]>([]);
  const [drop, setDropState] = useState<{ id: string; dx: number; index: number } | null>(null);
  const dropRef = useRef<{ id: string; dx: number; index: number } | null>(null);
  const setDrop = (d: { id: string; dx: number; index: number } | null) => {
    dropRef.current = d;
    setDropState(d);
  };

  const editRef = useRef<Edit | null>(null);
  useLayoutEffect(() => {
    editRef.current = edit;
  }, [edit]);
  const ciRef = useRef(0);
  /** Timeline time where playback should stop (precision “watch section”). */
  const stopAtRef = useRef<number | null>(null);
  const rafRef = useRef(0);
  const dragRef = useRef<Drag | null>(null);
  const gestureBase = useRef<Edit | null>(null);

  // ── History ────────────────────────────────────────────────────────────────
  /** Stop playback (any change to the cut does this). Safe to call from event handlers. */
  const halt = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    videoRef.current?.pause();
    setPlaying(false);
  }, []);
  const commit = useCallback((next: Edit) => {
    halt();
    setHistory((h) => (h.present === next || !h.present ? h : { past: [...h.past.slice(-99), h.present], present: next, future: [] }));
  }, [halt]);
  /** Live update during a drag: no history entry until the gesture ends. */
  const live = useCallback((next: Edit) => setHistory((h) => ({ ...h, present: next })), []);
  const beginGesture = () => (gestureBase.current = editRef.current);
  const endGesture = () => {
    const base = gestureBase.current;
    gestureBase.current = null;
    setHistory((h) => (base && h.present && base !== h.present ? { past: [...h.past.slice(-99), base], present: h.present, future: [] } : h));
  };
  const undo = () => {
    halt();
    setHistory((h) => (h.past.length && h.present ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h));
  };
  const redo = () => {
    halt();
    setHistory((h) => (h.future.length && h.present ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h));
  };

  // ── Saved in projects (account copy of the cut) ───────────────────────────
  const [saved, setSaved] = useState<{ status: "idle" | "saving" } | { status: "saved"; at: string; json: string } | { status: "error"; message: string }>({ status: "idle" });
  const accountEdit = useRef<Edit | null>(null);
  const durationRef = useRef<number | null>(null);
  const editPath = project ? `/api/projects/${project.ref}/edit?source=${encodeURIComponent(project.source)}` : null;
  /** A saved cut is only usable if it still fits this file. */
  const fits = (e: Edit | null | undefined, d: number): e is Edit =>
    Boolean(e?.clips?.length && e.clips.every((c) => c.in >= 0 && c.out <= d + 0.01 && c.out - c.in >= MIN_CLIP - 0.001));
  useEffect(() => {
    if (!editPath) return;
    let cancelled = false;
    fetch(editPath, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { saved: { edit: Edit; savedAt: string } | null } | null) => {
        if (cancelled || !d?.saved) return;
        accountEdit.current = d.saved.edit;
        const savedAt = d.saved.savedAt;
        // Arrived after the video loaded: use it unless the creator has already started cutting.
        setHistory((h) => {
          const dur = durationRef.current;
          if (!dur || h.past.length || !fits(d.saved!.edit, dur)) return h;
          return { past: [], present: d.saved!.edit, future: [] };
        });
        setSaved({ status: "saved", at: savedAt, json: JSON.stringify(d.saved.edit) });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editPath]);

  // ── Load: duration, frame size, saved edit ────────────────────────────────
  const onMeta = () => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return;
    const d = Math.round(v.duration * 1000) / 1000;
    setSourceDuration(d);
    durationRef.current = d;
    setFrame({ w: v.videoWidth || 16, h: v.videoHeight || 9 });
    let restored: Edit | null = null;
    try {
      const raw = localStorage.getItem(storageKey);
      const saved = raw ? (JSON.parse(raw) as Edit) : null;
      if (saved?.clips?.length && saved.clips.every((c) => c.in >= 0 && c.out <= d + 0.01 && c.out - c.in >= MIN_CLIP - 0.001)) restored = saved;
    } catch {}
    // The copy saved in projects wins over this browser's draft.
    if (fits(accountEdit.current, d)) restored = accountEdit.current;
    setHistory({ past: [], present: restored ?? initialEdit(d), future: [] });
    const width = scrollRef.current?.clientWidth ?? 800;
    setPps(Math.max(8, Math.min(400, (width - TRACK_PAD * 2) / d)));
  };

  // Metadata can arrive before React attaches onLoadedMetadata (cached or server-rendered video).
  const metaRef = useRef(onMeta);
  useLayoutEffect(() => {
    metaRef.current = onMeta;
  });
  useEffect(() => {
    if ((videoRef.current?.readyState ?? 0) >= 1) metaRef.current();
  }, []);

  // Keep the edit across reloads of this page.
  useEffect(() => {
    if (!edit || !sourceDuration) return;
    try {
      if (isUntouched(edit, sourceDuration)) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(edit));
    } catch {}
  }, [edit, sourceDuration, storageKey]);

  // Filmstrip thumbnails (needs a CORS-readable source; without one the clips just show colour).
  useEffect(() => {
    if (!sourceDuration) return;
    let cancelled = false;
    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.preload = "auto";
    v.src = src;
    const count = Math.max(10, Math.min(60, Math.round(sourceDuration * 1.5)));
    const run = async () => {
      await new Promise<void>((res, rej) => {
        v.onloadeddata = () => res();
        v.onerror = () => rej(new Error("thumbs"));
      });
      const ratio = (v.videoWidth || 16) / (v.videoHeight || 9);
      const c = document.createElement("canvas");
      c.height = THUMB_H * 2;
      c.width = Math.round(THUMB_H * 2 * ratio);
      const ctx = c.getContext("2d")!;
      const out: Thumb[] = [];
      for (let i = 0; i < count && !cancelled; i++) {
        const at = Math.min(sourceDuration - 0.05, ((i + 0.5) / count) * sourceDuration);
        v.currentTime = at;
        await new Promise<void>((res) => {
          const timer = setTimeout(res, 3000);
          v.onseeked = () => (clearTimeout(timer), res());
        });
        ctx.drawImage(v, 0, 0, c.width, c.height);
        out.push({ t: at, url: c.toDataURL("image/jpeg", 0.65) });
        if (i % 6 === 5 || i === count - 1) setThumbs([...out]);
      }
    };
    run().catch(() => {});
    return () => {
      cancelled = true;
      v.removeAttribute("src");
      v.load();
    };
  }, [src, sourceDuration]);

  const clips = useMemo(() => edit?.clips ?? [], [edit]);
  const starts = useMemo(() => clipStarts(clips), [clips]);
  const total = edit ? totalDuration(edit) : 0;
  /** The playhead, kept inside the cut (it can be past the end right after a ripple delete). */
  const now = Math.min(t, total);

  // ── Playback ──────────────────────────────────────────────────────────────
  const seek = useCallback((time: number) => {
    const e = editRef.current;
    const v = videoRef.current;
    if (!e || !v) return;
    const tt = Math.max(0, Math.min(time, totalDuration(e)));
    const hit = locate(e.clips, tt);
    if (!hit) return;
    ciRef.current = hit.index;
    v.currentTime = hit.source;
    setT(tt);
  }, []);

  const stop = halt;

  const play = useCallback((fromTime?: number) => {
    const e = editRef.current;
    const v = videoRef.current;
    if (!e || !v) return;
    const tot = totalDuration(e);
    const from = fromTime ?? (t >= tot - 0.05 ? 0 : t);
    seek(from);
    // Follow the video through the cut: at each clip's out point, jump to the next clip's in point.
    const loop = () => {
      const ed = editRef.current;
      if (!ed) return;
      const s = clipStarts(ed.clips);
      let ci = ciRef.current;
      const clip = ed.clips[ci];
      if (!clip) return halt();
      if (v.currentTime >= clip.out - 0.015 || v.ended) {
        if (ci + 1 < ed.clips.length) {
          ci = ciRef.current = ci + 1;
          v.currentTime = ed.clips[ci].in;
          if (v.paused) void v.play().catch(() => {});
        } else {
          setT(totalDuration(ed));
          return halt();
        }
      }
      const cur = ed.clips[ci];
      const at = s[ci] + Math.max(0, Math.min(clipLength(cur), v.currentTime - cur.in));
      setT(at);
      if (stopAtRef.current !== null && at >= stopAtRef.current) {
        stopAtRef.current = null;
        return halt();
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    void v.play().then(
      () => {
        setPlaying(true);
        cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(loop);
      },
      () => setPlaying(false),
    );
  }, [halt, seek, t]);

  const toggle = () => {
    stopAtRef.current = null;
    if (playing) stop();
    else play();
  };
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // When the cut changes (paused), show the frame now under the playhead.
  const tRef = useRef(0);
  useLayoutEffect(() => {
    tRef.current = t;
  }, [t]);
  useEffect(() => {
    const v = videoRef.current;
    if (!edit || !v || dragRef.current || !v.paused) return;
    const hit = locate(edit.clips, Math.min(tRef.current, totalDuration(edit)));
    if (!hit) return;
    ciRef.current = hit.index;
    v.currentTime = hit.source;
  }, [edit]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const selectedClip = selection?.kind === "clip" ? clips.find((c) => c.id === selection.id) : undefined;
  const selectedText = selection?.kind === "text" ? edit?.texts.find((x) => x.id === selection.id) : undefined;

  const split = () => edit && commit(splitAt(edit, now));
  const del = () => {
    if (!edit || !selection) return;
    if (selection.kind === "clip") commit(removeClip(edit, selection.id));
    else commit(removeText(edit, selection.id));
    setSelection(null);
  };
  const addTitle = () => {
    if (!edit) return;
    const r = addText(edit, now);
    commit(r.edit);
    setSelection({ kind: "text", id: r.id });
  };
  const reset = () => {
    if (edit && sourceDuration) commit(initialEdit(sourceDuration));
    setSelection(null);
  };
  const moveSelected = (dir: -1 | 1) => {
    if (!edit || selection?.kind !== "clip") return;
    const i = clips.findIndex((c) => c.id === selection.id);
    commit(moveClip(edit, selection.id, i + dir));
  };
  const zoom = (f: number) => setPps((p) => Math.max(8, Math.min(600, p * f)));
  const fit = () => {
    const width = scrollRef.current?.clientWidth ?? 800;
    if (total) setPps(Math.max(8, Math.min(600, (width - TRACK_PAD * 2) / total)));
  };

  // Keyboard shortcuts while the editor is open (ignored while typing).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (mod) return;
      else if (e.key === " ") {
        e.preventDefault();
        toggle();
      } else if (e.key.toLowerCase() === "s") split();
      else if (e.key.toLowerCase() === "t") addTitle();
      else if (e.key === "Delete" || e.key === "Backspace") {
        if (selection) {
          e.preventDefault();
          del();
        }
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const dir = e.key === "ArrowLeft" ? -1 : 1;
        if (e.altKey) moveSelected(dir);
        else {
          stop();
          seek(t + dir * (e.shiftKey ? 1 : 1 / FPS));
        }
      } else if (e.key === "Home") seek(0);
      else if (e.key === "End") seek(total);
      else if (e.key === "Escape") setSelection(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ── Pointer gestures on the tracks ─────────────────────────────────────────
  const timeAt = (clientX: number) => {
    const el = scrollRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return (clientX - r.left + el.scrollLeft - TRACK_PAD) / pps;
  };

  const startDrag = (e: ReactPointerEvent, d: Drag) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    dragRef.current = d;
    if (d.kind !== "scrub") beginGesture();
    if (d.kind === "scrub") seek(timeAt(e.clientX));
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    window.addEventListener("pointercancel", onUp, { once: true });
  };

  const onMove = (e: PointerEvent) => {
    const d = dragRef.current;
    const base = gestureBase.current;
    if (!d) return;
    if (d.kind === "scrub") return seek(timeAt(e.clientX));
    if (!base) return;
    const dx = e.clientX - d.startX;
    const ds = dx / pps;
    if (d.kind === "clip-move") {
      if (!d.moved && Math.abs(dx) < 4) return;
      d.moved = true;
      // Drop index: how many other clips have their centre left of the pointer.
      const pointer = timeAt(e.clientX);
      const s = clipStarts(base.clips);
      let index = 0;
      base.clips.forEach((c, i) => {
        if (c.id !== d.id && s[i] + clipLength(c) / 2 < pointer) index++;
      });
      setDrop({ id: d.id, dx, index });
    } else if (d.kind === "clip-trim") {
      const target = d.edge === "in" ? d.base.in + ds : d.base.out + ds;
      const next = trimClip(base, d.id, d.edge, target, sourceDuration ?? target);
      live(next);
      const c = next.clips.find((x) => x.id === d.id);
      if (c && videoRef.current) videoRef.current.currentTime = d.edge === "in" ? c.in : Math.max(c.in, c.out - 1 / FPS);
    } else if (d.kind === "text-move") {
      if (!d.moved && Math.abs(dx) < 4) return;
      d.moved = true;
      live(moveText(base, d.id, d.base + ds));
    } else if (d.kind === "text-resize") {
      live(resizeText(base, d.id, d.edge, d.base + ds));
    }
  };

  const onUp = () => {
    window.removeEventListener("pointermove", onMove);
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.kind === "scrub") return;
    if (d.kind === "clip-move") {
      const base = gestureBase.current;
      const cur = dropRef.current;
      if (d.moved && base && cur) live(moveClip(base, d.id, cur.index));
      else if (!d.moved) seek(d.clickTime);
      setDrop(null);
    }
    endGesture();
  };

  // ── Export & send ─────────────────────────────────────────────────────────
  const [exp, setExp] = useState<{ status: "idle" } | { status: "running"; progress: number } | { status: "done"; url: string; name: string; size: number } | { status: "error"; message: string }>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);
  useEffect(() => () => {
    if (exp.status === "done") URL.revokeObjectURL(exp.url);
  }, [exp]);

  async function runExport() {
    if (!edit) return;
    stop();
    const ac = new AbortController();
    abortRef.current = ac;
    setExp({ status: "running", progress: 0 });
    try {
      const { blob, extension } = await exportEdit(src, edit, { signal: ac.signal, onProgress: (p) => setExp({ status: "running", progress: p }) });
      const base = fileName.replace(/\.[a-z0-9]+$/i, "");
      setExp({ status: "done", url: URL.createObjectURL(blob), name: `${base}-edit.${extension}`, size: blob.size });
    } catch (err) {
      if ((err as Error).name === "AbortError") setExp({ status: "idle" });
      else setExp({ status: "error", message: (err as Error).message || "Export failed. Try again." });
    } finally {
      abortRef.current = null;
    }
  }

  const [send, setSend] = useState<{ status: "idle" | "sending" } | { status: "error"; message: string }>({ status: "idle" });
  const requestId = useRef<string | null>(null);
  const instructions = edit && sourceDuration ? toInstructions(edit, sourceDuration) : "";
  const untouched = !edit || !sourceDuration || isUntouched(edit, sourceDuration);

  async function sendToVivi() {
    if (!revise || untouched || send.status === "sending") return;
    requestId.current ??= crypto.randomUUID();
    setSend({ status: "sending" });
    try {
      const res = await fetch(`/api/video-jobs/${revise.jobId}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientRequestId: requestId.current, prompt: instructions }),
      });
      const data = (await res.json()) as { job?: PublicJob; error?: string };
      requestId.current = null;
      if (!res.ok || !data.job) return setSend({ status: "error", message: data.error ?? "Something went wrong." });
      setSend({ status: "idle" });
      revise.onCreated(data.job);
    } catch {
      setSend({ status: "error", message: "We couldn't reach the server. Try again." });
    }
  }

  async function saveToProjects() {
    if (!editPath || !edit || !project || saved.status === "saving") return;
    setSaved({ status: "saving" });
    try {
      const res = await fetch(editPath.split("?")[0], {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: project.source, edit }),
      });
      const data = (await res.json().catch(() => ({}))) as { savedAt?: string; error?: string };
      if (!res.ok || !data.savedAt) return setSaved({ status: "error", message: res.status === 401 ? "Log in again to save." : (data.error ?? "We couldn’t save it. Try again.") });
      setSaved({ status: "saved", at: data.savedAt, json: JSON.stringify(edit) });
    } catch {
      setSaved({ status: "error", message: "We couldn’t reach the server. Try again." });
    }
  }
  const unsaved = saved.status !== "saved" || saved.json !== JSON.stringify(edit);

  // ── Precision editing ─────────────────────────────────────────────────────
  const [precisionOpen, setPrecisionOpen] = useState(false);
  const [scope, setScope] = useState<Scope | null>(null);
  const precisionTarget: PrecisionTarget | null = revise
    ? { kind: "revise", ...revise }
    : project
      ? { kind: "team", projectRef: project.ref, email: project.email }
      : null;
  const toSource = useCallback((time: number) => {
    const e = editRef.current;
    return (e && locate(e.clips, time)?.source) ?? time;
  }, []);
  const previewScope = useCallback((sc: Scope) => {
    halt();
    seek(sc.start);
    stopAtRef.current = sc.end;
    play(sc.start);
  }, [halt, seek, play]);
  const seekTo = useCallback((time: number) => {
    halt();
    seek(time);
  }, [halt, seek]);

  // ── Render ────────────────────────────────────────────────────────────────
  const width = Math.max(0, total * pps);
  const ruler = useMemo(() => {
    const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120];
    const step = steps.find((s) => s * pps >= 64) ?? 120;
    const marks: number[] = [];
    for (let x = 0; x <= total + 1e-6; x += step) marks.push(Math.round(x * 1000) / 1000);
    return { step, marks };
  }, [pps, total]);
  const thumbW = Math.round(THUMB_H * (frame.w / frame.h));
  const visibleTexts = edit ? textsAt(edit.texts, now) : [];

  if (loadError) {
    return (
      <section className="frame mt-8 flex items-start gap-3 bg-surface p-5 text-sm">
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
        <div className="flex-1">
          <p className="font-medium">This file can’t be opened in the timeline.</p>
          <p className="mt-1 text-ink-2">Download it and edit it in your own editor, or ask us for changes.</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-raised" aria-label="Close timeline"><X className="size-4" aria-hidden /></button>
      </section>
    );
  }

  return (
    <section aria-label="Timeline editor" className="mt-10 overflow-hidden rounded-[22px] border border-white/10 bg-[#0E0E10] text-white shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <Scissors className="size-4 text-accent" aria-hidden />
          <h2 className="font-medium">Timeline</h2>
          <span className="hidden font-mono text-[11px] text-white/45 md:inline">Space play · S split · T text · Delete remove · ⌘Z undo · Alt+←/→ move clip</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPrecisionOpen((v) => !v)}
            aria-expanded={precisionOpen}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
              precisionOpen ? "border-[#3B6CFF] bg-[#3B6CFF] text-white" : "border-[#3B6CFF]/50 text-[#9DB8FF] hover:border-[#3B6CFF] hover:text-white",
            )}
          >
            <Crosshair className="size-4" aria-hidden /> Precision editing
          </button>
          <button type="button" onClick={onClose} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm text-white/70 hover:bg-white/10 hover:text-white">
            <X className="size-4" aria-hidden /> Close
          </button>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_18rem]">
        {/* Preview */}
        <div className="flex items-center justify-center bg-black p-3 sm:p-5">
          <div className="relative w-full overflow-hidden rounded-lg bg-black [container-type:size]" style={{ aspectRatio: `${frame.w} / ${frame.h}`, maxHeight: "56vh", maxWidth: `calc(56vh * ${frame.w / frame.h})` }}>
            <video
              ref={videoRef}
              src={src}
              playsInline
              preload="auto"
              onLoadedMetadata={onMeta}
              onError={() => setLoadError(true)}
              onClick={toggle}
              className="absolute inset-0 size-full cursor-pointer object-contain"
            />
            {visibleTexts.map((x) => (
              <p
                key={x.id}
                className={cn(
                  "pointer-events-none absolute inset-x-[7%] -translate-y-1/2 text-center font-display font-extrabold leading-[1.12] text-white [text-shadow:0_0.06em_0.35em_rgba(0,0,0,0.55)]",
                  x.position === "top" && "top-[14%]",
                  x.position === "middle" && "top-1/2",
                  x.position === "bottom" && "top-[84%]",
                )}
                style={{ fontSize: "6.5cqh" }}
              >
                {x.text}
              </p>
            ))}
            {!sourceDuration && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="size-6 animate-spin text-white/70" aria-hidden />
              </div>
            )}
          </div>
        </div>

        {/* Inspector */}
        <aside className="border-t border-white/10 p-4 lg:border-l lg:border-t-0">
          {selectedText ? (
            <div className="grid gap-3">
              <p className="t-label text-white/50">Text</p>
              <label className="grid gap-1.5 text-sm">
                <span className="sr-only">Text</span>
                <input
                  value={selectedText.text}
                  maxLength={120}
                  onFocus={beginGesture}
                  onBlur={endGesture}
                  onChange={(e) => edit && live(updateText(edit, selectedText.id, { text: e.target.value }))}
                  className="h-10 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-white outline-none focus:border-accent"
                />
              </label>
              <div role="radiogroup" aria-label="Text position" className="grid grid-cols-3 gap-1.5">
                {(["top", "middle", "bottom"] as TextPosition[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={selectedText.position === p}
                    onClick={() => edit && commit(updateText(edit, selectedText.id, { position: p }))}
                    className={cn("h-8 rounded-lg border text-xs capitalize", selectedText.position === p ? "border-white bg-white text-black" : "border-white/15 text-white/75 hover:border-white/40")}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <p className="font-mono text-xs text-white/50">{formatTime(selectedText.start)} – {formatTime(selectedText.end)}</p>
              <button type="button" onClick={del} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/15 text-sm text-white/80 hover:border-danger hover:text-danger">
                <Trash2 className="size-4" aria-hidden /> Delete text
              </button>
            </div>
          ) : selectedClip ? (
            <div className="grid gap-3">
              <p className="t-label text-white/50">Clip {clips.indexOf(selectedClip) + 1} of {clips.length}</p>
              <dl className="grid grid-cols-2 gap-2 font-mono text-xs">
                <div className="rounded-lg bg-white/[0.05] p-2"><dt className="text-white/45">In</dt><dd className="mt-0.5">{formatTime(selectedClip.in)}</dd></div>
                <div className="rounded-lg bg-white/[0.05] p-2"><dt className="text-white/45">Out</dt><dd className="mt-0.5">{formatTime(selectedClip.out)}</dd></div>
                <div className="col-span-2 rounded-lg bg-white/[0.05] p-2"><dt className="text-white/45">Length</dt><dd className="mt-0.5">{clipLength(selectedClip).toFixed(2)} s</dd></div>
              </dl>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => moveSelected(-1)} disabled={clips[0]?.id === selectedClip.id} className="h-9 rounded-lg border border-white/15 text-xs text-white/80 hover:border-white/40 disabled:opacity-30">Move earlier</button>
                <button type="button" onClick={() => moveSelected(1)} disabled={clips.at(-1)?.id === selectedClip.id} className="h-9 rounded-lg border border-white/15 text-xs text-white/80 hover:border-white/40 disabled:opacity-30">Move later</button>
              </div>
              <button type="button" onClick={del} disabled={clips.length <= 1} className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/15 text-sm text-white/80 hover:border-danger hover:text-danger disabled:opacity-30">
                <Trash2 className="size-4" aria-hidden /> Delete clip
              </button>
            </div>
          ) : (
            <div className="grid gap-2 text-sm text-white/65">
              <p className="t-label text-white/50">How it works</p>
              <p>Drag the playhead to find a moment, press <Kbd>S</Kbd> to split, select a clip and press <Kbd>Delete</Kbd> to cut it out.</p>
              <p>Drag a clip to reorder it, drag its edges to trim, and press <Kbd>T</Kbd> to add text you can drag along the text track.</p>
              <p className="text-white/45">Nothing changes your original — export the new cut whenever you like.</p>
            </div>
          )}
        </aside>
      </div>

      {/* Transport */}
      <div className="flex flex-wrap items-center gap-1.5 border-y border-white/10 px-3 py-2.5 sm:px-4">
        <IconBtn label="Go to start" onClick={() => { stop(); seek(0); }}><SkipBack className="size-4" aria-hidden /></IconBtn>
        <button type="button" onClick={toggle} disabled={!edit} aria-label={playing ? "Pause" : "Play"} className="flex size-10 items-center justify-center rounded-full bg-white text-black transition-transform active:scale-95 disabled:opacity-40">
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4 translate-x-px" aria-hidden />}
        </button>
        <IconBtn label="Go to end" onClick={() => { stop(); seek(total); }}><SkipForward className="size-4" aria-hidden /></IconBtn>
        <span className="mx-2 font-mono text-xs tabular-nums text-white/80" aria-live="off">
          {formatTime(now)} <span className="text-white/40">/ {formatTime(total)}</span>
        </span>
        <span className="mx-1 h-6 w-px bg-white/10" aria-hidden />
        <ToolBtn onClick={split} disabled={!edit}><Scissors className="size-4" aria-hidden /> Split</ToolBtn>
        <ToolBtn onClick={del} disabled={!selection || (selection.kind === "clip" && clips.length <= 1)}><Trash2 className="size-4" aria-hidden /> Delete</ToolBtn>
        <ToolBtn onClick={addTitle} disabled={!edit}><Type className="size-4" aria-hidden /> Text</ToolBtn>
        <span className="mx-1 h-6 w-px bg-white/10" aria-hidden />
        <IconBtn label="Undo" onClick={undo} disabled={!history.past.length}><Undo2 className="size-4" aria-hidden /></IconBtn>
        <IconBtn label="Redo" onClick={redo} disabled={!history.future.length}><Redo2 className="size-4" aria-hidden /></IconBtn>
        <div className="ml-auto flex items-center gap-1">
          <IconBtn label="Zoom out" onClick={() => zoom(1 / 1.5)}><ZoomOut className="size-4" aria-hidden /></IconBtn>
          <IconBtn label="Fit timeline" onClick={fit}><Maximize2 className="size-4" aria-hidden /></IconBtn>
          <IconBtn label="Zoom in" onClick={() => zoom(1.5)}><ZoomIn className="size-4" aria-hidden /></IconBtn>
        </div>
      </div>

      {/* Tracks */}
      <div className="flex">
        <div className="w-14 shrink-0 border-r border-white/10 bg-[#0B0B0C] font-mono text-[10px] text-white/50" aria-hidden>
          <div className="flex h-7 items-center justify-center border-b border-white/10" />
          <div className="flex items-center justify-center border-b border-white/5" style={{ height: THUMB_H + 16 }}>V1</div>
          <div className="flex h-10 items-center justify-center">T1</div>
        </div>
        <div ref={scrollRef} className="relative min-w-0 flex-1 select-none overflow-x-auto overscroll-x-contain">
          <div className="relative" style={{ width: width + TRACK_PAD * 2 }}>
            {/* Ruler */}
            <div className="relative h-7 cursor-text touch-none border-b border-white/10" onPointerDown={(e) => startDrag(e, { kind: "scrub" })}>
              {ruler.marks.map((m) => (
                <span key={m} className="absolute top-0 h-full border-l border-white/15 pl-1 font-mono text-[10px] leading-7 text-white/45" style={{ left: TRACK_PAD + m * pps }}>
                  {formatTime(m).replace(/\.0$/, "")}
                </span>
              ))}
            </div>

            {/* Video track */}
            <div className="relative border-b border-white/5" style={{ height: THUMB_H + 16 }} onPointerDown={(e) => startDrag(e, { kind: "scrub" })}>
              {clips.map((c, i) => {
                const left = TRACK_PAD + starts[i] * pps;
                const w = Math.max(2, clipLength(c) * pps);
                const selected = selection?.kind === "clip" && selection.id === c.id;
                const dragging = drop?.id === c.id;
                const tiles = Math.max(1, Math.ceil(w / thumbW));
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Clip ${i + 1}, ${formatTime(c.in)} to ${formatTime(c.out)}`}
                    aria-pressed={selected}
                    onFocus={() => setSelection({ kind: "clip", id: c.id })}
                    onPointerDown={(e) => {
                      setSelection({ kind: "clip", id: c.id });
                      startDrag(e, { kind: "clip-move", id: c.id, startX: e.clientX, moved: false, clickTime: timeAt(e.clientX) });
                    }}
                    className={cn(
                      "group absolute top-2 cursor-grab touch-none overflow-hidden rounded-md bg-[#2A2A30] outline-none ring-1 transition-shadow active:cursor-grabbing",
                      selected ? "z-10 ring-2 ring-accent" : "ring-white/15 hover:ring-white/40 focus-visible:ring-white",
                      dragging && "z-20 opacity-85 shadow-[0_10px_30px_rgba(0,0,0,0.6)]",
                    )}
                    style={{ left, width: w, height: THUMB_H, transform: dragging ? `translateX(${drop.dx}px)` : undefined }}
                  >
                    <div className="pointer-events-none flex h-full">
                      {thumbs.length > 0 &&
                        Array.from({ length: tiles }, (_, k) => {
                          const at = c.in + ((k + 0.5) * thumbW) / pps;
                          const best = thumbs.reduce((a, b) => (Math.abs(b.t - at) < Math.abs(a.t - at) ? b : a));
                          // eslint-disable-next-line @next/next/no-img-element -- generated data URL
                          return <img key={k} src={best.url} alt="" className="h-full shrink-0 object-cover opacity-90" style={{ width: thumbW }} />;
                        })}
                    </div>
                    <span className="pointer-events-none absolute left-1.5 top-1 rounded bg-black/60 px-1 font-mono text-[9px] text-white/85">{i + 1} · {clipLength(c).toFixed(1)}s</span>
                    <span
                      role="separator"
                      aria-label={`Trim start of clip ${i + 1}`}
                      onPointerDown={(e) => {
                        setSelection({ kind: "clip", id: c.id });
                        startDrag(e, { kind: "clip-trim", id: c.id, edge: "in", startX: e.clientX, base: { in: c.in, out: c.out } });
                      }}
                      className="absolute inset-y-0 left-0 w-2.5 cursor-ew-resize touch-none bg-accent/0 transition-colors group-hover:bg-accent/80"
                    />
                    <span
                      role="separator"
                      aria-label={`Trim end of clip ${i + 1}`}
                      onPointerDown={(e) => {
                        setSelection({ kind: "clip", id: c.id });
                        startDrag(e, { kind: "clip-trim", id: c.id, edge: "out", startX: e.clientX, base: { in: c.in, out: c.out } });
                      }}
                      className="absolute inset-y-0 right-0 w-2.5 cursor-ew-resize touch-none bg-accent/0 transition-colors group-hover:bg-accent/80"
                    />
                  </div>
                );
              })}
              {drop && (() => {
                const others = clips.filter((c) => c.id !== drop.id);
                const at = others.slice(0, drop.index).reduce((n, c) => n + clipLength(c), 0);
                return <span aria-hidden className="pointer-events-none absolute top-1 z-30 w-0.5 rounded bg-accent" style={{ left: TRACK_PAD + at * pps - 1, height: THUMB_H + 8 }} />;
              })()}
            </div>

            {/* Text track */}
            <div className="relative h-10" onPointerDown={(e) => startDrag(e, { kind: "scrub" })}>
              {edit?.texts.map((x) => {
                const selected = selection?.kind === "text" && selection.id === x.id;
                return (
                  <div
                    key={x.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Text “${x.text}”, ${formatTime(x.start)} to ${formatTime(x.end)}`}
                    aria-pressed={selected}
                    onFocus={() => setSelection({ kind: "text", id: x.id })}
                    onPointerDown={(e) => {
                      setSelection({ kind: "text", id: x.id });
                      startDrag(e, { kind: "text-move", id: x.id, startX: e.clientX, base: x.start, moved: false });
                    }}
                    className={cn(
                      "group absolute top-1.5 flex h-7 cursor-grab touch-none items-center overflow-hidden rounded-md bg-[#5B8CFF]/25 px-2 text-[11px] text-white outline-none ring-1 active:cursor-grabbing",
                      selected ? "z-10 ring-2 ring-[#9CC4FF]" : "ring-[#5B8CFF]/50 hover:ring-[#9CC4FF] focus-visible:ring-white",
                    )}
                    style={{ left: TRACK_PAD + x.start * pps, width: Math.max(6, (x.end - x.start) * pps) }}
                  >
                    <Type className="mr-1 size-3 shrink-0 opacity-70" aria-hidden />
                    <span className="pointer-events-none truncate">{x.text}</span>
                    <span
                      role="separator"
                      aria-label="Change text start"
                      onPointerDown={(e) => {
                        setSelection({ kind: "text", id: x.id });
                        startDrag(e, { kind: "text-resize", id: x.id, edge: "start", startX: e.clientX, base: x.start });
                      }}
                      className="absolute inset-y-0 left-0 w-2 cursor-ew-resize touch-none group-hover:bg-[#9CC4FF]/70"
                    />
                    <span
                      role="separator"
                      aria-label="Change text end"
                      onPointerDown={(e) => {
                        setSelection({ kind: "text", id: x.id });
                        startDrag(e, { kind: "text-resize", id: x.id, edge: "end", startX: e.clientX, base: x.end });
                      }}
                      className="absolute inset-y-0 right-0 w-2 cursor-ew-resize touch-none group-hover:bg-[#9CC4FF]/70"
                    />
                  </div>
                );
              })}
            </div>

            {/* Precision scope: the one section that will change */}
            {scope && (
              <div
                aria-hidden
                className="pointer-events-none absolute inset-y-0 z-30 border-x-2 border-[#3B6CFF] bg-[#3B6CFF]/20"
                style={{ left: TRACK_PAD + scope.start * pps, width: Math.max(2, (scope.end - scope.start) * pps) }}
              >
                <span className="absolute left-1 top-1 rounded bg-[#3B6CFF] px-1.5 py-0.5 font-mono text-[9px] font-medium text-white">CHANGE</span>
              </div>
            )}

            {/* Playhead */}
            <div aria-hidden className="pointer-events-none absolute inset-y-0 z-40 w-px bg-accent" style={{ left: TRACK_PAD + now * pps }}>
              <span className="absolute -left-[5px] top-0 size-[11px] rotate-45 rounded-[2px] bg-accent" />
            </div>
          </div>
        </div>
      </div>

      {/* Output */}
      <div className="flex flex-col gap-4 border-t border-white/10 px-4 py-4 sm:px-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {project && (
            <button
              type="button"
              onClick={() => void saveToProjects()}
              disabled={!edit || saved.status === "saving" || !unsaved}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors disabled:cursor-default",
                unsaved ? "bg-[#3B6CFF] text-white hover:bg-[#2F5BE0] disabled:opacity-60" : "border border-[#3B6CFF]/50 text-[#9DB8FF]",
              )}
            >
              {saved.status === "saving" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : unsaved ? <FolderCheck className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
              {unsaved ? "Save in projects" : "Saved in projects"}
            </button>
          )}
          <button type="button" onClick={reset} disabled={untouched} className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-sm text-white/80 hover:border-white/40 disabled:opacity-30">
            <RotateCcw className="size-4" aria-hidden /> Reset to original
          </button>
          <span className="font-mono text-xs text-white/45">{clips.length} clip{clips.length === 1 ? "" : "s"} · {edit?.texts.length ?? 0} text · {formatTime(total)}</span>
          {project && saved.status === "saved" && !unsaved && (
            <Link href="/projects" className="w-full text-xs text-white/50 underline-offset-4 hover:text-white hover:underline">Saved to your account — it opens like this from My projects on any device.</Link>
          )}
          {project && saved.status === "saved" && unsaved && <span className="w-full text-xs text-white/50">Unsaved changes since your last save.</span>}
          {saved.status === "error" && <p role="alert" className="w-full text-sm text-danger">{saved.message}</p>}
        </div>

        <div className="grid gap-3 lg:max-w-md lg:justify-items-end">
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {exp.status === "running" ? (
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-40 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.round(exp.progress * 100)}%` }} /></div>
                <span className="font-mono text-xs text-white/70">{Math.round(exp.progress * 100)}%</span>
                <button type="button" onClick={() => abortRef.current?.abort()} className="text-sm text-white/70 underline underline-offset-4 hover:text-white">Cancel</button>
              </div>
            ) : exp.status === "done" ? (
              <a href={exp.url} download={exp.name} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black">
                <Download className="size-4" aria-hidden /> Save {exp.name.split(".").pop()?.toUpperCase()} · {formatBytes(exp.size)}
              </a>
            ) : (
              <button type="button" onClick={() => void runExport()} disabled={!edit || !exportSupported()} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40">
                <Download className="size-4" aria-hidden /> Export video
              </button>
            )}
            {exp.status === "done" && (
              <button type="button" onClick={() => void runExport()} className="text-sm text-white/70 underline underline-offset-4 hover:text-white">Export again</button>
            )}
            {revise && (
              <button
                type="button"
                onClick={() => void sendToVivi()}
                disabled={untouched || send.status === "sending" || revise.disabled}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-40"
              >
                {send.status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Wand2 className="size-4" aria-hidden />}
                Send to VIVI as v{revise.nextVersion} · {revise.credits} credits
              </button>
            )}
          </div>
          <p className="text-xs text-white/50 lg:text-right">
            Export plays the cut in real time and saves it from your browser — free and exact.
            {revise ? " Sending to VIVI makes a new version from your cut list; VIVI follows the list and keeps the original look." : ""}
          </p>
          {exp.status === "error" && <p role="alert" className="text-sm text-danger">{exp.message}</p>}
          {send.status === "error" && <p role="alert" className="text-sm text-danger">{send.message}</p>}
          {revise?.disabled && <p className="text-xs text-white/50 lg:text-right">Wait for the current version to finish before sending a new cut.</p>}
          {revise && !untouched && (
            <details className="w-full text-xs text-white/60 lg:text-right">
              <summary className="cursor-pointer">Cut list sent to VIVI</summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-white/[0.05] p-3 text-left font-mono text-[11px] text-white/75">{instructions}</pre>
            </details>
          )}
        </div>
      </div>
      {precisionOpen && edit && (
        <PrecisionPanel
          total={total}
          now={now}
          selection={selectedClip ? { start: starts[clips.indexOf(selectedClip)], end: starts[clips.indexOf(selectedClip)] + clipLength(selectedClip) } : null}
          toSource={toSource}
          onScope={setScope}
          onSeek={seekTo}
          onPreview={previewScope}
          target={precisionTarget}
          onClose={() => setPrecisionOpen(false)}
        />
      )}
    </section>
  );
}

function IconBtn({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className="flex size-9 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-30">
      {children}
    </button>
  );
}

function ToolBtn({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-white/85 transition-colors hover:bg-white/10 disabled:opacity-30">
      {children}
    </button>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-white/20 bg-white/[0.06] px-1 font-mono text-[11px] text-white/85">{children}</kbd>;
}
