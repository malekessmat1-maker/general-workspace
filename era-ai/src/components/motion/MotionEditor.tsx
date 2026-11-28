"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Download, Loader2, Plus, Trash2, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import type { EpochFeature } from "@/lib/epoch/features";
import type { PublicScene, TimelineSummary } from "@/lib/epoch/motion";
import { PromptComposer } from "@/components/ui/PromptComposer";
import { MotionError, motionApi } from "./api";
import { CameraPreview } from "./CameraPreview";
import { EngineNotice, SoonBadge } from "./EngineNotice";
import { PresetPicker } from "./PresetPicker";
import { SceneStrip, type StripBlock } from "./SceneStrip";
import { useCatalogue } from "./useCatalogue";

type View = { timeline: TimelineSummary; scenes: PublicScene[] };
type Tab = "scene" | "camera" | "effects";
type ExportJob = { id: string; status: string; progress: number | null; error: string | null; hasResult: boolean };

const KIND: Record<string, string> = { title: "Title", question: "Question", point: "Point", steps: "Steps", compare: "Compare", stat: "Number", definition: "Definition", summary: "Recap", outro: "Outro" };

const field = "w-full rounded-lg border border-stage-line-strong bg-stage px-3 py-2 text-sm text-stage-ink placeholder:text-stage-muted focus:border-stage-accent";
const smallBtn = "inline-flex h-9 items-center gap-1.5 rounded-full border border-stage-line-strong px-3 text-xs text-stage-ink transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-40 pointer-coarse:h-11";

/**
 * The motion editor (/motion/edit/<timeline>): an explainer's scenes on a zoomable strip (select, retitle, reorder, add,
 * remove, change length), chat edits through Ask Era, camera moves and effects on picture clips, undo and export.
 * Everything goes through Era's /api/epoch/motion routes; the engine's timeline is the source of truth.
 */
export function MotionEditor({ id, enabled, healthy }: { id: string; enabled: readonly EpochFeature[]; healthy: boolean }) {
  const [view, setView] = useState<View | null>(null);
  const [loadError, setLoadError] = useState<MotionError | null>(null);
  const [n, setN] = useState(0);
  const { data: catalogue } = useCatalogue();

  useEffect(() => {
    if (!healthy) return;
    let alive = true;
    motionApi<View>(`/timelines/${id}`)
      .then((v) => alive && (setView(v), setLoadError(null)))
      .catch((e: unknown) => alive && setLoadError(e instanceof MotionError ? e : new MotionError(0, null, "This video couldn't be opened.")));
    return () => {
      alive = false;
    };
  }, [id, n, healthy]);

  if (!healthy || loadError) {
    const down = !healthy || loadError?.unavailable;
    return (
      <div className="stage-dark flex min-h-[calc(100dvh-69px)] items-center justify-center bg-bg p-6 text-ink">
        <div className="w-full max-w-lg">
          {down ? (
            <EngineNotice title="This video can't open right now" action={<button type="button" className={smallBtn} onClick={() => setN((x) => x + 1)}>Try again</button>} />
          ) : (
            <div className="text-center">
              <p className="text-muted">{loadError?.message}</p>
              <Link href="/motion" className="mt-4 inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-sm hover:bg-white/10">Back to Motion</Link>
            </div>
          )}
        </div>
      </div>
    );
  }
  if (!view) {
    return (
      <div role="status" aria-busy="true" className="stage-dark flex min-h-[calc(100dvh-69px)] items-center justify-center gap-3 bg-stage text-stage-muted">
        <Loader2 className="size-5 animate-spin" aria-hidden /> Opening the motion editor…
      </div>
    );
  }
  return <Workspace id={id} view={view} setView={setView} enabled={enabled} catalogue={catalogue} />;
}

function Workspace({ id, view, setView, enabled, catalogue }: { id: string; view: View; setView: (v: View) => void; enabled: readonly EpochFeature[]; catalogue: ReturnType<typeof useCatalogue>["data"] }) {
  const { timeline, scenes } = view;
  const hasScenes = scenes.length > 0;
  const [selected, setSelected] = useState<number | null>(hasScenes ? 1 : timeline.clips.length ? 1 : null);
  const [tab, setTab] = useState<Tab>(hasScenes && enabled.includes("explainer") ? "scene" : enabled.includes("camera") && timeline.clips.length ? "camera" : "effects");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);
  const [moves, setMoves] = useState<Record<string, string>>({});
  const scene = hasScenes ? scenes.find((s) => s.index === selected) ?? null : null;
  const clip = !hasScenes && selected ? timeline.clips[selected - 1] ?? null : null;

  const run = useCallback(async <T,>(label: string, fn: () => Promise<T>, done?: (r: T) => string | null) => {
    setBusy(label);
    setNotice(null);
    try {
      const r = await fn();
      const msg = done?.(r);
      if (msg) setNotice({ text: msg });
      return r;
    } catch (e) {
      setNotice({ text: e instanceof Error ? e.message : "That didn't work. Please try again.", error: true });
      return null;
    } finally {
      setBusy(null);
    }
  }, []);

  const setScenes = (s: { scenes: PublicScene[]; seconds?: number }) => setView({ timeline: { ...timeline, seconds: s.seconds ?? timeline.seconds }, scenes: s.scenes });

  // ── scenes ──
  // The form follows the selected scene until it's typed in; a new scene (or a saved change) starts it afresh.
  const sceneKey = scene ? `${scene.id}|${scene.title}|${scene.body}|${scene.narration}|${scene.seconds}` : "";
  const [edit, setEdit] = useState<{ key: string; title: string; body: string; narration: string; seconds: number } | null>(null);
  const draft = edit && edit.key === sceneKey ? edit : { key: sceneKey, title: scene?.title ?? "", body: scene?.body ?? "", narration: scene?.narration ?? "", seconds: scene?.seconds ?? 0 };
  const setDraft = (d: Omit<typeof draft, "key">) => setEdit({ ...d, key: sceneKey });
  const changed = scene && (draft.title !== scene.title || draft.body !== scene.body || draft.narration !== scene.narration || Math.abs(draft.seconds - scene.seconds) > 1e-3);

  const saveScene = () => scene && run("Saving the scene…", () => motionApi<{ scenes: PublicScene[]; seconds: number }>(`/timelines/${id}/scenes/${scene.index}`, {
    method: "PATCH",
    json: {
      ...(draft.title !== scene.title ? { title: draft.title } : {}),
      ...(scene.kind === "point" && draft.body !== scene.body ? { body: draft.body } : {}),
      ...(draft.narration !== scene.narration ? { narration: draft.narration } : {}),
      ...(Math.abs(draft.seconds - scene.seconds) > 1e-3 ? { seconds: draft.seconds } : {}),
    },
  }).then((r) => (setScenes(r), r)), () => "Scene saved."); // prettier-ignore

  const moveScene = (dir: "earlier" | "later") => scene && run("Moving the scene…", () => motionApi<{ scenes: PublicScene[]; seconds: number }>(`/timelines/${id}/scenes/${scene.index}/move`, { json: { direction: dir } })
    .then((r) => (setScenes(r), setSelected(scene.index + (dir === "earlier" ? -1 : 1)), r)), () => "Scene moved."); // prettier-ignore

  const removeScene = () => scene && run("Removing the scene…", () => motionApi<{ scenes: PublicScene[]; seconds: number }>(`/timelines/${id}/scenes/${scene.index}`, { method: "DELETE" })
    .then((r) => (setScenes(r), setSelected(Math.max(1, Math.min(scene.index, r.scenes.length))), r)), () => "Scene removed. Undo brings it back."); // prettier-ignore

  const [adding, setAdding] = useState<{ title: string; body: string } | null>(null);
  const addScene = () => adding && scene && run("Adding the scene…", () => motionApi<{ scenes: PublicScene[]; seconds: number }>(`/timelines/${id}/scenes`, { json: { after: scene.index, title: adding.title.trim(), body: adding.body.trim() || undefined } })
    .then((r) => (setScenes(r), setSelected(scene.index + 1), setAdding(null), r)), () => "Scene added."); // prettier-ignore

  // ── chat edits ──
  const [ask, setAsk] = useState("");
  const askEra = () => {
    const text = ask.trim();
    if (!text) return;
    void run("Era is changing the video…", () => motionApi<{ explanation: string; scenes: PublicScene[]; seconds: number }>(`/timelines/${id}/revise`, { json: { request: text } })
      .then((r) => (setScenes(r), setAsk(""), r)), (r) => r.explanation); // prettier-ignore
  };

  const undo = () => run("Undoing…", () => motionApi<View>(`/timelines/${id}/undo`, { json: {} }).then((v) => (setView(v), v)), () => "Undone.");

  // ── camera and effects ──
  const [camPreset, setCamPreset] = useState<string | null>(null);
  const [fxPreset, setFxPreset] = useState<string | null>(null);
  const applyCamera = () => clip && camPreset && run("Adding the camera move…", () => motionApi<{ timeline: TimelineSummary }>(`/timelines/${id}/camera`, { json: { itemId: clip.id, preset: camPreset } })
    .then((r) => (setView({ timeline: r.timeline, scenes }), setMoves((m) => ({ ...m, [clip.id]: camPreset })), r)), () => "Camera move added."); // prettier-ignore
  const applyFx = (onClip: boolean) => fxPreset && run("Adding the effect…", () => motionApi<{ timeline: TimelineSummary }>(`/timelines/${id}/vfx`, { json: { preset: fxPreset, ...(onClip && clip ? { itemId: clip.id } : {}) } })
    .then((r) => (setView({ timeline: r.timeline, scenes }), r)), () => (onClip ? "Effect added to the clip." : "Effect added over the whole video.")); // prettier-ignore

  // ── export ──
  const [job, setJob] = useState<ExportJob | null>(null);
  useEffect(() => {
    if (!job || job.status === "succeeded" || job.status === "failed") return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/epoch/jobs/${job.id}`, { cache: "no-store" }).catch(() => null);
      const d = r?.ok ? ((await r.json()) as { job: ExportJob }) : null;
      setJob(d?.job ?? { ...job });
    }, 3_000);
    return () => clearTimeout(t);
  }, [job]);
  const exportVideo = () => run("Starting the export…", () => motionApi<{ job: ExportJob }>(`/timelines/${id}/export`, { json: {} }).then((r) => (setJob(r.job), r)));

  const blocks: StripBlock[] = hasScenes
    ? scenes.map((s) => ({ key: s.id, index: s.index, label: s.title || s.label, start: s.start, seconds: s.seconds, kind: KIND[s.kind] ?? undefined, hint: s.narration }))
    : timeline.clips.map((c, i) => ({ key: c.id, index: i + 1, label: c.name, start: c.start, seconds: c.seconds, kind: c.kind === "video" ? "Video" : "Picture" }));

  const tabs: { id: Tab; label: string }[] = [
    ...(hasScenes && enabled.includes("explainer") ? [{ id: "scene" as const, label: "Scene" }] : []),
    ...(enabled.includes("camera") && timeline.clips.length ? [{ id: "camera" as const, label: "Camera" }] : []),
    ...(enabled.includes("vfx") ? [{ id: "effects" as const, label: "Effects" }] : []),
  ];
  const sameKindNeighbour = (d: -1 | 1) => scene && scenes.find((s) => s.index === scene.index + d)?.template === scene.template;

  return (
    <div className="stage-dark flex min-h-[calc(100dvh-69px)] flex-col bg-stage text-stage-ink lg:h-[calc(100dvh-69px)]" aria-label="Motion editor">
      <div className="flex shrink-0 items-center gap-2 border-b border-stage-line px-3 py-2">
        <Link href="/motion" className="flex size-9 items-center justify-center rounded-lg text-stage-muted hover:bg-white/10 hover:text-white" aria-label="Back to Motion" title="Back to Motion">
          <ArrowLeft className="size-4 rtl:-scale-x-100" />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-sm font-medium" dir="auto">{timeline.title}</h1>
        <span className="hidden font-mono text-xs text-stage-muted sm:inline">{timeline.seconds.toFixed(1)} s</span>
        <button type="button" className={smallBtn} onClick={() => void undo()} disabled={Boolean(busy)} aria-label="Undo the last change" title="Undo the last change"><Undo2 className="size-4" /> <span className="max-sm:sr-only">Undo</span></button>
        {enabled.includes("export") && (
          <button type="button" onClick={() => void exportVideo()} disabled={Boolean(busy) || (job !== null && job.status !== "failed" && job.status !== "succeeded")} className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-white px-4 text-sm font-medium text-black hover:bg-white/90 disabled:opacity-60 pointer-coarse:h-11">
            <Download className="size-4" /> Export
          </button>
        )}
      </div>

      {(notice || busy || job) && (
        <div role="status" aria-live="polite" className="flex shrink-0 flex-wrap items-center gap-3 border-b border-stage-line bg-stage-overlay px-4 py-2 text-xs">
          {busy ? (
            <span className="flex items-center gap-2 text-stage-ink"><Loader2 className="size-3.5 animate-spin" aria-hidden /> {busy}</span>
          ) : notice ? (
            <span className={cn("flex-1", notice.error ? "text-stage-danger" : "text-stage-ink")}>{notice.text}</span>
          ) : null}
          {job && !busy && (
            <span className="ms-auto text-stage-muted">
              {job.status === "succeeded" ? (
                <a href={`/api/epoch/jobs/${job.id}/download`} className="font-medium text-stage-accent underline underline-offset-2">Download your video</a>
              ) : job.status === "failed" ? (
                <span className="text-stage-danger">{job.error ?? "The export didn't finish."}</span>
              ) : (
                `Exporting… ${job.progress ? Math.round(job.progress * 100) : 0}%`
              )}
            </span>
          )}
          {notice && !busy && <button type="button" className="text-stage-muted hover:text-white" onClick={() => setNotice(null)} aria-label="Dismiss">✕</button>}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section aria-label="Preview" className="flex min-h-[18rem] items-center justify-center p-3 [container-type:size]">
          <Preview id={id} timeline={timeline} scene={scene} sceneCount={scenes.length} clip={clip} move={clip ? moves[clip.id] ?? null : null} />
        </section>

        <aside aria-label="Inspector" className="min-h-0 overflow-y-auto border-stage-line max-lg:border-t lg:border-s">
          {tabs.length > 1 && (
            <div role="tablist" aria-label="Inspector" className="flex gap-1 border-b border-stage-line p-2">
              {tabs.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn("h-9 rounded-lg px-3 text-sm", tab === t.id ? "bg-white/10 text-white" : "text-stage-muted hover:text-white")}>
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {tab === "scene" && scene && (
            <div className="grid gap-4 p-4">
              <p className="t-label text-stage-muted">Scene {scene.index} of {scenes.length} · {KIND[scene.kind] ?? "Scene"}</p>
              <label className="grid gap-1.5 text-xs text-stage-muted">Title
                <input dir="auto" className={field} value={draft.title} maxLength={80} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
              </label>
              {scene.kind === "point" && (
                <label className="grid gap-1.5 text-xs text-stage-muted">Line under the title
                  <input dir="auto" className={field} value={draft.body} maxLength={200} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
                </label>
              )}
              <label className="grid gap-1.5 text-xs text-stage-muted">Narration
                <textarea dir="auto" rows={3} className={field} value={draft.narration} maxLength={600} onChange={(e) => setDraft({ ...draft, narration: e.target.value })} />
              </label>
              <label className="grid gap-1.5 text-xs text-stage-muted">Length: {draft.seconds.toFixed(1)} s
                <input type="range" min={1.5} max={30} step={0.5} value={draft.seconds} onChange={(e) => setDraft({ ...draft, seconds: Number(e.target.value) })} className="accent-[var(--stage-accent)]" />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void saveScene()} disabled={!changed || Boolean(busy) || !draft.title.trim()} className="inline-flex h-9 items-center rounded-full bg-white px-4 text-sm font-medium text-black hover:bg-white/90 disabled:opacity-40 pointer-coarse:h-11">Save scene</button>
                <button type="button" className={smallBtn} onClick={() => void moveScene("earlier")} disabled={Boolean(busy) || !sameKindNeighbour(-1) || scene.voiced} title="Swap with the scene before"><ArrowUp className="size-3.5" /> Earlier</button>
                <button type="button" className={smallBtn} onClick={() => void moveScene("later")} disabled={Boolean(busy) || !sameKindNeighbour(1) || scene.voiced} title="Swap with the scene after"><ArrowDown className="size-3.5" /> Later</button>
              </div>
              <p className="text-[11px] text-stage-muted">Scenes swap places with a neighbour of the same kind. For bigger changes, ask Era below.</p>
              <div className="flex flex-wrap gap-2 border-t border-stage-line pt-4">
                <button type="button" className={smallBtn} onClick={() => setAdding(adding ? null : { title: "", body: "" })} disabled={Boolean(busy)}><Plus className="size-3.5" /> Add a scene after</button>
                <button type="button" className={cn(smallBtn, "text-stage-danger")} onClick={() => void removeScene()} disabled={Boolean(busy) || scenes.length <= 1}><Trash2 className="size-3.5" /> Remove</button>
              </div>
              {adding && (
                <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void addScene(); }}>
                  <input dir="auto" className={field} placeholder="New scene's title" aria-label="New scene's title" value={adding.title} maxLength={90} onChange={(e) => setAdding({ ...adding, title: e.target.value })} autoFocus />
                  <input dir="auto" className={field} placeholder="A line under it (optional)" aria-label="A line under it" value={adding.body} maxLength={200} onChange={(e) => setAdding({ ...adding, body: e.target.value })} />
                  <button type="submit" className="inline-flex h-9 items-center justify-self-start rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40" disabled={!adding.title.trim() || Boolean(busy)}>Add scene</button>
                </form>
              )}
            </div>
          )}

          {tab === "camera" && (
            <div className="grid gap-3 p-4">
              <p className="text-sm">{clip ? <>Camera move on <strong>{clip.name}</strong></> : "Pick a clip on the strip below."}</p>
              {catalogue?.camera ? (
                <PresetPicker tone="stage" label="Camera move" presets={catalogue.camera.filter((p) => clip?.kind !== "video" || p.onVideo).map((p) => ({ ...p, badge: p.layered ? "Depth" : null }))} value={camPreset} onChange={setCamPreset} disabled={!clip || Boolean(busy)} />
              ) : (
                <p className="flex items-center gap-2 text-xs text-stage-muted"><Loader2 className="size-3.5 animate-spin" aria-hidden /> Loading camera moves…</p>
              )}
              <button type="button" onClick={() => void applyCamera()} disabled={!clip || !camPreset || Boolean(busy)} className="inline-flex h-9 items-center justify-self-start rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40 pointer-coarse:h-11">Apply move</button>
            </div>
          )}

          {tab === "effects" && (
            <div className="grid gap-3 p-4">
              <p className="text-sm">One-click looks and hits.{clip ? <> Put one on <strong>{clip.name}</strong>, or over the whole video.</> : " They go over the whole video."}</p>
              {catalogue?.vfx ? (
                <PresetPicker tone="stage" label="Effect" presets={catalogue.vfx} value={fxPreset} onChange={setFxPreset} disabled={Boolean(busy)} />
              ) : (
                <p className="flex items-center gap-2 text-xs text-stage-muted"><Loader2 className="size-3.5 animate-spin" aria-hidden /> Loading effects…</p>
              )}
              <div className="flex flex-wrap gap-2">
                {clip && <button type="button" onClick={() => void applyFx(true)} disabled={!fxPreset || Boolean(busy)} className="inline-flex h-9 items-center rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40 pointer-coarse:h-11">On this clip</button>}
                <button type="button" onClick={() => void applyFx(false)} disabled={!fxPreset || Boolean(busy)} className={clip ? smallBtn : "inline-flex h-9 items-center rounded-full bg-white px-4 text-sm font-medium text-black disabled:opacity-40 pointer-coarse:h-11"}>Over the whole video</button>
              </div>
              {enabled.includes("ai_effects") && (
                <div aria-disabled className="mt-2 rounded-lg border border-dashed border-stage-line p-3">
                  <p className="flex items-center justify-between gap-2 text-sm font-medium">AI effects <SoonBadge /></p>
                  <p className="mt-1 text-xs text-stage-muted">Generated effects like fire, smoke and transformations.</p>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      <div className="shrink-0 border-t border-stage-line px-3 py-2">
        {blocks.length > 0 ? (
          <SceneStrip blocks={blocks} seconds={Math.max(timeline.seconds, ...blocks.map((b) => b.start + b.seconds))} selected={selected} onSelect={setSelected} label={hasScenes ? `${scenes.length} scenes` : "Clips"} />
        ) : (
          <p className="py-3 text-center text-xs text-stage-muted">Nothing on this timeline can take a move or an effect yet.</p>
        )}
      </div>

      {hasScenes && enabled.includes("explainer") && (
        <div className="shrink-0 border-t border-stage-line px-3 py-2">
          <PromptComposer
            id="motion-ask"
            tone="stage"
            value={ask}
            onChange={setAsk}
            onSubmit={askEra}
            canSend={Boolean(ask.trim()) && !busy}
            busy={Boolean(busy)}
            placeholder="Ask Era — “make the title bigger”, “slower”, “add a scene about pricing”, “whiteboard style”…"
            label="Ask Era to change the video"
            minRows={1}
            maxHeight={120}
            sendLabel="Ask"
          />
        </div>
      )}
    </div>
  );
}

/** A rough look at the selected scene or clip. The export shows the finished frames. */
function Preview({ id, timeline, scene, sceneCount, clip, move }: { id: string; timeline: TimelineSummary; scene: PublicScene | null; sceneCount: number; clip: TimelineSummary["clips"][number] | null; move: string | null }) {
  const ratio = `${timeline.width} / ${timeline.height}`;
  const box = { aspectRatio: ratio, width: `min(100cqw, calc(100cqh * ${timeline.width} / ${timeline.height}))` };
  if (clip) {
    const src = `/api/epoch/motion/timelines/${id}/media/${clip.assetId}`;
    return (
      <div className="relative" style={box}>
        {clip.kind === "video" ? (
          <video src={src} className="size-full rounded-md bg-black object-contain" controls muted playsInline loop />
        ) : (
          <CameraPreview src={src} preset={move ?? "ken_burns_in"} seconds={clip.seconds || 5} aspect={`${timeline.width}:${timeline.height}`} alt={clip.name} className="size-full" />
        )}
        <p className="absolute inset-x-0 -bottom-6 text-center text-[11px] text-stage-muted">Rough preview · Export for the finished shot</p>
      </div>
    );
  }
  return (
    <div className="relative flex flex-col justify-center overflow-hidden rounded-md bg-[radial-gradient(120%_80%_at_30%_20%,#22263a,#0b0c12)] p-[6%] shadow-[0_0_0_1px_rgba(255,255,255,0.08)]" style={box}>
      {scene ? (
        <>
          <p className="t-label text-stage-accent">{KIND[scene.kind] ?? "Scene"} · {scene.index}/{sceneCount}</p>
          <p dir="auto" className="mt-3 font-display text-[clamp(1.25rem,6cqw,3rem)] font-semibold leading-[1.05] tracking-[-0.02em] text-white">{scene.title}</p>
          {scene.body && <p dir="auto" className="mt-3 text-[clamp(0.8rem,3cqw,1.25rem)] text-stage-muted">{scene.body}</p>}
          {scene.narration && <p dir="auto" className="absolute inset-x-[6%] bottom-[6%] rounded-md bg-black/50 px-3 py-2 text-center text-[clamp(0.7rem,2.4cqw,1rem)] text-white">{scene.narration}</p>}
          <span className="absolute end-3 top-3 font-mono text-[10px] text-stage-muted">{scene.seconds.toFixed(1)} s</span>
        </>
      ) : (
        <p className="text-center text-sm text-stage-muted">Pick a scene on the strip below.</p>
      )}
    </div>
  );
}
