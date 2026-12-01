"use client";

import { Player, type PlayerRef } from "@remotion/player";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Expand, Loader2, MessageSquarePlus, Pause, Pencil, Play, Repeat, Scissors, Volume2, VolumeX, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { aspectFromPrompt, buildRenderSpec, RenderSpecError } from "@/lib/render/spec";
import type { RenderKind, RenderSpec } from "../../../sandbox/render/src/types";
import { PreviewComposition, type PreviewProps } from "./PreviewComposition";
import { isRowIdLoose } from "@/lib/ids";

/**
 * The chat's editor: the latest plan (or any earlier version) playing exactly as it will render — footage cuts,
 * punch-ins, captions, motion graphics, hybrid cards, B-roll, AI images, voiceover and music — over a
 * multi-track timeline. Every message to VIVI makes a new version; the newest one opens here automatically.
 */

export type StudioVersion = {
  id: string;
  label: string;
  plan: unknown;
  kind: string;
  prompt: string;
  /** Plans made in the browser (Free mode) have no server job, so they're previewed from the plan alone. */
  local?: boolean;
};

type Loaded = { spec: RenderSpec; footage: string | null; note?: string } | { error: string; needsFootage?: boolean };

const KINDS: readonly RenderKind[] = ["caption_only", "full_motion", "hybrid", "other"];
/** A saved (server) version id: a uuid, or a Convex id on NEXT_PUBLIC_ERA_BACKEND=convex. */
const isUuid = (s: string) => isRowIdLoose(s);

function tc(seconds: number, fps = 30): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const fr = Math.floor((s - Math.floor(s)) * fps);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}:${String(fr).padStart(2, "0")}`;
}

/** The plan as Era's renderer sees it, built here when the server can't (Free mode, or before the server answers). */
function localSpec(v: StudioVersion, footage: string | null): Loaded {
  try {
    const kind = (KINDS as readonly string[]).includes(v.kind) ? (v.kind as RenderKind) : "other";
    const spec = buildRenderSpec({ plan: v.plan as never, kind, aspect: aspectFromPrompt(v.prompt), hasFootage: Boolean(footage), transcript: null, prompt: v.prompt });
    return { spec, footage };
  } catch (err) {
    if (err instanceof RenderSpecError) return { error: err.message, needsFootage: /footage/i.test(err.message) };
    return { error: "This plan can’t be previewed." };
  }
}

export function StudioEditor({
  versions,
  selectedId,
  onSelect,
  localFootage,
  onOpenFootage,
  onAsk,
  onHandEdit,
  renderSlot,
}: {
  versions: StudioVersion[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Footage opened in this browser session (plays instantly, nothing downloaded). */
  localFootage: string | null;
  onOpenFootage?: () => void;
  /** Puts a request about the selected moment into the chat box. */
  onAsk: (text: string) => void;
  onHandEdit?: () => void;
  renderSlot?: (jobId: string) => React.ReactNode;
}) {
  const version = versions.find((v) => v.id === selectedId) ?? versions.at(-1) ?? null;
  const key = version ? `${version.id}|${localFootage ?? ""}` : "";
  // Shown at once, built in the browser; the server's spec (with stock media and AI images found) replaces it.
  const quick = useMemo(() => (version ? localSpec(version, localFootage) : null), [version, localFootage]);
  const [fromServer, setFromServer] = useState<Record<string, Loaded>>({});

  useEffect(() => {
    if (!version || version.local || !isUuid(version.id) || fromServer[key]) return;
    let alive = true;
    fetch(`/api/claude/preview?jobId=${version.id}`, { cache: "no-store" })
      .then(async (r) => {
        const body = (await r.json().catch(() => ({}))) as { spec?: RenderSpec; footage?: string | null };
        if (!r.ok || !body.spec) return;
        // Several main clips play from Era's copies (one per clip); the file open in this browser is only the first.
        const many = (body.spec.sources ?? 1) > 1;
        const l: Loaded = { spec: body.spec, footage: many ? body.footage ?? null : localFootage ?? body.footage ?? null };
        if (alive) setFromServer((m) => ({ ...m, [key]: l }));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [version, localFootage, key, fromServer]);

  const loaded: Loaded | null = fromServer[key] ?? quick;

  if (!version) {
    return (
      <div className="flex h-full min-h-[24rem] flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed border-stage-line-strong bg-stage-raised p-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl border border-stage-line bg-stage-overlay">
          <Scissors className="size-6 text-stage-accent" aria-hidden />
        </span>
        <h2 className="mt-4 font-display text-xl font-semibold tracking-[-0.02em]">Your edit plays here</h2>
        <p className="mt-2 max-w-sm text-sm text-stage-muted">Describe the video in the chat. Each plan VIVI makes — and every change you ask for — opens here, ready to play.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-y-auto">
      <div className="flex shrink-0 items-center gap-2">
        <select
          value={version.id}
          onChange={(e) => onSelect(e.target.value)}
          aria-label="Version"
          className="h-9 max-w-[60%] truncate rounded-lg border border-stage-line-strong bg-stage-overlay px-2.5 text-xs text-stage-ink"
        >
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
        <span className="hidden text-[11px] text-stage-muted sm:inline">{version.id === versions.at(-1)?.id ? "Latest" : "Earlier version"}</span>
        <div className="ms-auto flex items-center gap-1.5">
          {!version.local && isUuid(version.id) && (
            <Link
              href={`/editor?job=${version.id}`}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-3 text-xs font-medium text-black transition-colors duration-[var(--dur-fast)] hover:bg-white/90"
              title="Open this version on the full timeline editor"
            >
              <Pencil className="size-3.5" aria-hidden /> Edit manually
            </Link>
          )}
          {onHandEdit && (
            <button type="button" onClick={onHandEdit} className="h-9 whitespace-nowrap rounded-lg border border-stage-line-strong px-3 text-xs text-stage-ink transition-colors duration-[var(--dur-fast)] hover:bg-white/10">
              Trim by hand
            </button>
          )}
        </div>
      </div>

      {!loaded ? (
        <div role="status" aria-busy="true" className="flex min-h-[260px] flex-1 flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-stage-line bg-stage-raised text-stage-muted">
          <Loader2 className="size-5 animate-spin" aria-hidden />
          <span className="text-sm">Loading the preview…</span>
        </div>
      ) : "error" in loaded ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-[var(--radius-lg)] border border-stage-line bg-stage-raised p-8 text-center">
          <p className="max-w-sm text-sm text-stage-muted">{loaded.needsFootage ? "This edit cuts your footage. Open the video file to play it here." : loaded.error}</p>
          {loaded.needsFootage && onOpenFootage && (
            <button type="button" onClick={onOpenFootage} className="chat-user mt-4 inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium">
              Open footage
            </button>
          )}
        </div>
      ) : (
        <Stage key={`${version.id}|${loaded.footage ?? ""}`} spec={loaded.spec} footage={loaded.footage} onAsk={onAsk} />
      )}

      {renderSlot && !version.local && isUuid(version.id) && <div className="shrink-0">{renderSlot(version.id)}</div>}
    </div>
  );
}

// ── Player + transport + timeline ───────────────────────────────────────────

type Item = { track: Track; start: number; end: number; label: string; detail?: string; tone: string };
type Track = "video" | "motion" | "captions" | "audio";
const TRACKS: { key: Track; label: string }[] = [
  { key: "motion", label: "Motion" },
  { key: "captions", label: "Text" },
  { key: "video", label: "Video" },
  { key: "audio", label: "Audio" },
];

function itemsOf(spec: RenderSpec): Item[] {
  const out: Item[] = [];
  if (spec.hasFootage) {
    for (const [i, s] of spec.segments.entries()) {
      const start = s.startFrame / spec.fps;
      out.push({ track: "video", start, end: start + s.frames / spec.fps, label: `Clip ${i + 1}`, detail: `Source ${tc(s.srcIn)} → ${tc(s.srcOut)}${s.zoom !== 1 ? ` · zoom ${Math.round(s.zoom * 100)}%` : ""}`, tone: "bg-sky-600 text-white" });
    }
  } else {
    out.push({ track: "video", start: 0, end: spec.duration, label: "Animated stage", tone: "bg-sky-900 text-white" });
  }
  for (const s of spec.scenes) {
    const kind = s.media ? (s.media.kind === "logo" ? "Logo" : s.media.credit?.startsWith("AI-generated") ? "AI image" : "B-roll") : s.type === "text" ? "Text pop" : s.fullFrame ? "Motion scene" : "Card";
    out.push({
      track: "motion", start: s.start, end: s.end,
      label: `${kind}${s.keywords[0] ? ` · ${s.keywords[0]}` : s.want ? ` · ${s.want.query}` : ""}`,
      detail: [s.primitive && s.primitive !== "standard" ? s.primitive.replace("_", " ") : null, s.cameraMove?.replace("_", " "), s.vfx, s.transitionType?.replace("_", " ")].filter(Boolean).join(" · ") || undefined,
      tone: s.media ? "bg-emerald-600 text-white" : s.type === "text" ? "bg-amber-500 text-black" : "bg-fuchsia-600 text-white",
    });
  }
  for (const c of spec.captions) out.push({ track: "captions", start: c.start, end: c.end, label: c.text, detail: c.style.replace("_", " "), tone: "bg-zinc-200 text-zinc-900" });
  if (spec.voiceover) out.push({ track: "audio", start: 0, end: spec.duration, label: "Voiceover", detail: spec.voiceover.text.slice(0, 120), tone: "bg-violet-600 text-white" });
  if (spec.music) out.push({ track: "audio", start: 0, end: spec.duration, label: `Music · ${spec.music.query}`, detail: spec.music.credit, tone: "bg-teal-700 text-white" });
  return out;
}

function Stage({ spec, footage, onAsk }: { spec: RenderSpec; footage: string | null; onAsk: (text: string) => void }) {
  const player = useRef<PlayerRef>(null);
  const [frame, setFrame] = useState(() => Math.min(Math.max(0, spec.durationInFrames - 1), Math.round(spec.fps / 2)));
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(true);
  const [pxPerSec, setPxPerSec] = useState(40);
  const lane = useRef<HTMLDivElement>(null);
  // Start zoomed to fit: the whole edit across the timeline, like a desktop editor.
  useEffect(() => {
    const w = lane.current?.clientWidth;
    if (w && spec.duration > 0) setPxPerSec(Math.max(8, Math.min(240, (w - 16) / spec.duration)));
  }, [spec.duration]);
  const [selected, setSelected] = useState<Item | null>(null);
  const items = useMemo(() => itemsOf(spec), [spec]);
  const fps = spec.fps;
  const total = spec.durationInFrames;
  const inputProps = useMemo<PreviewProps>(() => ({ spec, footage }), [spec, footage]);

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const onFrame = (e: { detail: { frame: number } }) => setFrame(e.detail.frame);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    p.addEventListener("frameupdate", onFrame);
    p.addEventListener("play", onPlay);
    p.addEventListener("pause", onPause);
    p.addEventListener("ended", onPause);
    return () => {
      p.removeEventListener("frameupdate", onFrame);
      p.removeEventListener("play", onPlay);
      p.removeEventListener("pause", onPause);
      p.removeEventListener("ended", onPause);
    };
  }, []);

  const seek = useCallback((f: number) => {
    const clamped = Math.max(0, Math.min(total - 1, Math.round(f)));
    player.current?.seekTo(clamped);
    setFrame(clamped);
  }, [total]);

  function onKey(e: React.KeyboardEvent) {
    if ((e.target as HTMLElement).closest("input,select,textarea")) return;
    if (e.key === " " || e.key === "k") { e.preventDefault(); player.current?.toggle(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); seek(frame - (e.shiftKey ? fps : 1)); }
    else if (e.key === "ArrowRight") { e.preventDefault(); seek(frame + (e.shiftKey ? fps : 1)); }
    else if (e.key === "Home") seek(0);
    else if (e.key === "End") seek(total - 1);
  }

  const width = spec.duration * pxPerSec;
  const t = frame / fps;

  const scrubFrom = (el: HTMLElement, clientX: number) => {
    const r = el.getBoundingClientRect();
    seek(((clientX - r.left + el.scrollLeft) / pxPerSec) * fps);
  };
  function startScrub(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("[data-item]")) return;
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    player.current?.pause();
    scrubFrom(el, e.clientX);
    const move = (ev: PointerEvent) => scrubFrom(el, ev.clientX);
    const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
  }

  const step = pxPerSec >= 80 ? 1 : pxPerSec >= 30 ? 2 : pxPerSec >= 15 ? 5 : 10;
  const ticks = Array.from({ length: Math.floor(spec.duration / step) + 1 }, (_, i) => i * step);

  return (
    <div className="flex flex-1 flex-col gap-2 outline-none" tabIndex={0} onKeyDown={onKey} aria-label="Video preview and timeline">
      {/* Stage */}
      <div className="relative flex min-h-[260px] flex-1 items-center justify-center rounded-xl bg-stage p-2 [container-type:size]">
        <div
          className="relative overflow-hidden rounded-md shadow-[0_0_0_1px_rgba(255,255,255,0.08)]"
          style={{ aspectRatio: `${spec.width} / ${spec.height}`, width: `min(100cqw, calc(100cqh * ${spec.width} / ${spec.height}))` }}
        >
          <Player
            ref={player}
            component={PreviewComposition}
            inputProps={inputProps}
            durationInFrames={Math.max(1, total)}
            fps={fps}
            compositionWidth={spec.width}
            compositionHeight={spec.height}
            style={{ width: "100%", height: "100%" }}
            loop={loop}
            initialFrame={Math.min(Math.max(0, total - 1), Math.round(fps / 2))}
            clickToPlay
            doubleClickToFullscreen
            spaceKeyToPlayOrPause={false}
            acknowledgeRemotionLicense
            initiallyMuted={muted}
            renderLoading={() => <div className="flex size-full items-center justify-center bg-black"><Loader2 className="size-5 animate-spin text-stage-muted" aria-hidden /></div>}
          />
        </div>
      </div>

      {/* Transport */}
      <div className="flex shrink-0 items-center gap-1 rounded-lg border border-stage-line bg-stage-raised px-2 py-1.5">
        <IconBtn label="Previous frame (←)" onClick={() => seek(frame - 1)}><ChevronLeft className="size-4" /></IconBtn>
        <button type="button" onClick={() => player.current?.toggle()} aria-label={playing ? "Pause (space)" : "Play (space)"} className="flex size-10 items-center justify-center rounded-full bg-white text-black transition-colors duration-[var(--dur-fast)] hover:bg-white/90">
          {playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4 translate-x-px" fill="currentColor" />}
        </button>
        <IconBtn label="Next frame (→)" onClick={() => seek(frame + 1)}><ChevronRight className="size-4" /></IconBtn>
        <span className="ms-2 whitespace-nowrap font-mono text-[11px] tabular-nums text-stage-ink sm:text-xs">{tc(t, fps)}<span className="text-stage-muted"> / {tc(spec.duration, fps)}</span></span>
        <span className="ms-2 hidden rounded border border-stage-line px-1.5 py-0.5 text-[11px] text-stage-muted sm:inline">{spec.aspect} · {spec.width}×{spec.height} · {fps} fps</span>
        <div className="ml-auto flex items-center gap-1">
          <IconBtn label={loop ? "Loop on" : "Loop off"} active={loop} onClick={() => setLoop((l) => !l)}><Repeat className="size-4" /></IconBtn>
          <IconBtn label={muted ? "Unmute" : "Mute"} onClick={() => { const m = !muted; setMuted(m); if (m) player.current?.mute(); else player.current?.unmute(); }}>{muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}</IconBtn>
          <IconBtn label="Zoom timeline out" onClick={() => setPxPerSec((p) => Math.max(8, p / 1.5))}><ZoomOut className="size-4" /></IconBtn>
          <IconBtn label="Zoom timeline in" onClick={() => setPxPerSec((p) => Math.min(240, p * 1.5))}><ZoomIn className="size-4" /></IconBtn>
          <IconBtn label="Full screen" onClick={() => player.current?.requestFullscreen()}><Expand className="size-4" /></IconBtn>
        </div>
      </div>

      {/* Timeline */}
      <div className="shrink-0 rounded-lg border border-stage-line bg-stage-raised">
        <div className="grid grid-cols-[3.75rem_1fr]">
          <div className="border-r border-stage-line">
            <div className="h-6 border-b border-stage-line" />
            {TRACKS.map((tr) => (
              <div key={tr.key} className="flex h-9 items-center px-2 text-[11px] font-medium text-stage-muted">{tr.label}</div>
            ))}
          </div>
          <div ref={lane} className="relative overflow-x-auto overscroll-x-contain" onPointerDown={startScrub}>
            <div className="relative" style={{ width: Math.max(width, 200) }}>
              <div className="relative h-6 border-b border-stage-line">
                {ticks.map((s) => (
                  <span key={s} className="absolute top-0 h-full border-l border-stage-line-strong pl-1 font-mono text-[9px] leading-6 text-stage-muted" style={{ left: s * pxPerSec }}>
                    {Math.floor(s / 60)}:{String(Math.floor(s % 60)).padStart(2, "0")}
                  </span>
                ))}
              </div>
              {TRACKS.map((tr) => (
                <div key={tr.key} className="relative h-9 border-b border-white/[0.05]">
                  {items.filter((it) => it.track === tr.key).map((it, i) => {
                    const sel = selected === it;
                    return (
                      <button
                        key={i}
                        type="button"
                        data-item
                        title={`${it.label} (${tc(it.start)}–${tc(it.end)})`}
                        onClick={() => { setSelected(it); seek(it.start * fps); }}
                        className={cn(
                          "absolute top-1 h-7 overflow-hidden truncate rounded-[5px] px-1.5 text-left text-[10px] font-medium leading-7",
                          it.tone,
                          sel ? "ring-2 ring-white" : "ring-1 ring-black/40 hover:brightness-110",
                        )}
                        style={{ left: it.start * pxPerSec, width: Math.max(4, (it.end - it.start) * pxPerSec - 1) }}
                      >
                        {it.label}
                      </button>
                    );
                  })}
                </div>
              ))}
              {(spec.sfx ?? []).map((c, i) => (
                <span key={i} title={`Sound: ${c.sound}`} className="pointer-events-none absolute bottom-1 size-1.5 -translate-x-1/2 rounded-full bg-yellow-300" style={{ left: c.at * pxPerSec }} />
              ))}
              <div className="pointer-events-none absolute inset-y-0 w-px bg-red-500" style={{ left: t * pxPerSec }}>
                <span className="absolute -left-[5px] top-0 size-[11px] rounded-sm bg-red-500" />
              </div>
            </div>
          </div>
        </div>
        {selected && (
          <div className="flex flex-wrap items-center gap-2 border-t border-stage-line px-3 py-2 text-xs">
            <span className="font-mono text-stage-muted">{tc(selected.start)}–{tc(selected.end)}</span>
            <span className="min-w-0 flex-1 truncate text-white/85">{selected.label}{selected.detail ? <span className="text-stage-muted"> · {selected.detail}</span> : null}</span>
            <button
              type="button"
              onClick={() => onAsk(`At ${tc(selected.start).slice(0, 5)}–${tc(selected.end).slice(0, 5)} (${selected.track === "captions" ? `the caption “${selected.label}”` : selected.label}): `)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 font-medium text-on-accent transition-colors duration-[var(--dur-fast)] hover:bg-[color-mix(in_oklab,var(--accent)_88%,white)]"
            >
              <MessageSquarePlus className="size-3.5" aria-hidden /> Change this with VIVI
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, children, active }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className={cn("flex size-9 items-center justify-center rounded-lg transition-colors duration-[var(--dur-fast)] hover:bg-white/10 hover:text-white", active ? "bg-white/10 text-white" : "text-stage-muted")}>
      {children}
    </button>
  );
}
