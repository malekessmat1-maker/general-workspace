"use client";

import { useEffect, useRef, useState } from "react";
import { StockCredit } from "@/components/legal/StockCredit";
import { useRouter } from "next/navigation";
import { Check, Download, Film, Flame, Link2, Loader2, MessageSquare, MessagesSquare, RotateCcw, Scissors, Sparkles, Upload, X } from "lucide-react";
import { displayCredits } from "@/lib/claude/credits";
import { savePendingChat } from "@/lib/chat-handoff";
import { CLIP_TENTHS, TRIM_MAX, TRIM_MIN, TRIM_REACH } from "@/lib/clips/service";
import { countChat, type ChatCounts } from "@/lib/clips/chat";
import { MULTIPART_ABOVE_BYTES } from "@/lib/storage/config";
import type { ClipProjectView } from "@/lib/clips/service";
import { cn } from "@/lib/cn";
import { uploadFootage, uploadLargeFootage } from "@/lib/upload-footage";
import { humanError } from "@/lib/ui/human-error";
import { ChannelVideoPicker } from "@/components/social/ChannelVideoPicker";

const COUNTS = [3, 5, 8, 10, 15, 20] as const;
const LENGTHS = [15, 30, 45, 60, 90] as const;
const ASPECTS = [
  { id: "9:16", label: "Vertical", hint: "Shorts, Reels, TikTok" },
  { id: "1:1", label: "Square", hint: "Feed posts" },
  { id: "16:9", label: "Wide", hint: "YouTube, X" },
] as const;
const STYLES = [
  { id: "viral_talking_head", label: "Viral", hint: "Hook title, punch-ins, pop-ups, sound and music" },
  { id: "dynamic_captions", label: "Captions", hint: "Word-by-word captions" },
  { id: "popup", label: "Pop-ups", hint: "Captions with stickers and stamps" },
  { id: "hybrid", label: "Hybrid", hint: "Captions and motion graphics" },
  { id: "full_motion", label: "Full motion", hint: "Graphics-led, high energy" },
  { id: "cinematic_light", label: "Cinematic", hint: "Film grade, headlines beside the speaker" },
] as const;
const FOCUS_IDEAS = ["the funniest moments", "advice and tips", "a story", "money and business", "bold opinions"];
const LAYOUTS = [
  { id: "auto", label: "Auto", hint: "Picked from the video: a facecam stream gets the stream layout" },
  { id: "speaker", label: "Follow the speaker", hint: "One person, kept in frame" },
  { id: "split", label: "Split screen", hint: "Two people stacked: a podcast or interview" },
  { id: "stream", label: "Stream", hint: "Your facecam on top, the gameplay below" },
] as const;

const STAGES: { id: ClipProjectView["stage"] | "uploading"; label: string }[] = [
  { id: "uploading", label: "Uploading" },
  { id: "analyzing", label: "Listening and watching" },
  { id: "finding", label: "Finding the best moments" },
  { id: "rendering", label: "Editing your clips" },
  { id: "done", label: "Done" },
];

type Opts = { count: number; seconds: number; aspect: string; style: string; focus: string; music: boolean; stockBroll: boolean; layout: string };
const DEFAULTS: Opts = { count: 5, seconds: 45, aspect: "9:16", style: "viral_talking_head", focus: "", music: true, stockBroll: true, layout: "auto" };

const fmt = (s: number) => {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const ss = String(t % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: readonly { id: T; label: string; hint?: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          title={o.hint}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-9 rounded-full border px-3.5 text-sm transition-colors",
            value === o.id ? "border-ink bg-ink text-bg" : "border-line bg-raised text-ink-2 hover:border-ink/40 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ClipsStudio() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [opts, setOpts] = useState<Opts>(DEFAULTS);
  const [upload, setUpload] = useState<number | null>(null);
  const [project, setProject] = useState<ClipProjectView | null>(null);
  const [recent, setRecent] = useState<ClipProjectView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [drag, setDrag] = useState(false);
  const [link, setLink] = useState("");
  const [chat, setChat] = useState<{ name: string; counts: ChatCounts } | null>(null);
  const [trimming, setTrimming] = useState<{ rank: number; start: number; end: number } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const chatInput = useRef<HTMLInputElement>(null);

  const set = <K extends keyof Opts>(k: K, v: Opts[K]) => setOpts((o) => ({ ...o, [k]: v }));

  const [recentTick, setRecentTick] = useState(0);
  useEffect(() => {
    let alive = true;
    fetch("/api/clips", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ projects: ClipProjectView[] }>) : null))
      .then((d) => {
        if (alive && d) setRecent(d.projects);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [recentTick]);

  // Poll the open project until it's finished.
  const projectId = project?.id;
  const finished = project?.stage === "done" || project?.stage === "failed";
  useEffect(() => {
    if (!projectId || finished) return;
    let stop = false;
    const tick = async () => {
      const r = await fetch(`/api/clips/${projectId}`, { cache: "no-store" }).catch(() => null);
      const d = r && r.ok ? ((await r.json()) as { project: ClipProjectView }) : null;
      if (!stop && d) {
        setProject(d.project);
        if (d.project.stage === "done" || d.project.stage === "failed") setRecentTick((n) => n + 1);
      }
    };
    const id = window.setInterval(tick, 4000);
    void tick();
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [projectId, finished]);


  function pick(f: File | null | undefined) {
    setError(null);
    if (!f) return;
    if (!/^video\//.test(f.type) && !/\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name)) {
      setError("Pick a video file (MP4, MOV, WebM or MKV).");
      return;
    }
    setFile(f);
    setLink("");
  }

  async function pickChat(f: File | null | undefined) {
    setError(null);
    if (!f) return;
    if (f.size > 400 * 1024 ** 2) {
      setError("That chat file is too large (400 MB at most).");
      return;
    }
    try {
      const counts = countChat(await f.text());
      setChat({ name: f.name, counts });
    } catch (e) {
      setError(humanError(e));
    }
  }

  async function start() {
    const url = link.trim();
    if (!file && !url) return;
    setError(null);
    setProject(null);
    const ac = new AbortController();
    abort.current = ac;
    try {
      let source: { key: string; name: string } | { url: string; name: string };
      if (file) {
        setUpload(0);
        const send = file.size > MULTIPART_ABOVE_BYTES ? uploadLargeFootage : uploadFootage;
        const key = await send(file, (p) => setUpload(p), ac.signal);
        setUpload(1);
        source = { key, name: file.name };
      } else {
        source = { url, name: decodeURIComponent(new URL(url).pathname.split("/").pop() || "") || "video.mp4" };
      }
      const counts = chat?.counts;
      const r = await fetch("/api/clips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...source, ...opts, ...(counts ? { chat: { perSecond: counts.perSecond, hypePerSecond: counts.hypePerSecond } } : {}) }),
      });
      const d = (await r.json().catch(() => ({}))) as { project?: ClipProjectView; error?: string };
      if (!r.ok || !d.project) throw new Error(d.error ?? "Couldn't start. Try again.");
      setProject(d.project);
      setFile(null);
      setLink("");
    } catch (e) {
      setError(humanError(e));
    } finally {
      setUpload(null);
      abort.current = null;
    }
  }

  async function retry(rank: number) {
    if (!project) return;
    setBusy(rank);
    const r = await fetch(`/api/clips/${project.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "retry", rank }) });
    const d = (await r.json().catch(() => ({}))) as { project?: ClipProjectView; error?: string };
    if (d.project) setProject(d.project);
    else setError(d.error ?? "Couldn't retry.");
    setBusy(null);
  }

  async function saveTrim() {
    if (!project || !trimming) return;
    const { rank, start, end } = trimming;
    setBusy(rank);
    const r = await fetch(`/api/clips/${project.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trim", rank, start, end }),
    });
    const d = (await r.json().catch(() => ({}))) as { project?: ClipProjectView; error?: string };
    setBusy(null);
    if (d.project) {
      setProject(d.project);
      setTrimming(null);
    } else setError(d.error ?? "Couldn't re-cut that clip.");
  }

  const [bundleError, setBundleError] = useState<string | null>(null);

  /** One zip of every finished clip; `projects` adds an editable timeline per clip (plan-gated, like 4K). */
  async function downloadAll(projects: boolean) {
    if (!project) return;
    setBundleError(null);
    const url = `/api/clips/${project.id}/bundle${projects ? "?projects=1" : ""}`;
    if (projects) {
      // Ask first so an upgrade message shows here instead of as a downloaded error page.
      const r = await fetch(`${url}&check=1`).catch(() => null);
      if (r && r.status === 403) {
        setBundleError("Editable projects (Premiere Pro, DaVinci Resolve, Final Cut Pro) are included with Sequence and above.");
        return;
      }
    }
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function toChat(rank: number, title: string) {
    if (!project) return;
    setBusy(rank);
    const r = await fetch(`/api/clips/${project.id}/to-chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rank, title }) });
    const d = (await r.json().catch(() => ({}))) as { key?: string; name?: string; error?: string };
    setBusy(null);
    if (!r.ok || !d.key) {
      setError(d.error ?? "Couldn't open it in the chat.");
      return;
    }
    savePendingChat({ prompt: "", uploadedMedia: { key: d.key, name: d.name ?? `${title}.mp4` }, aspect: (project.opts.aspect as "9:16") ?? "9:16" });
    router.push("/chat");
  }

  const stageIndex = upload !== null ? 0 : project ? STAGES.findIndex((s) => s.id === project.stage) : -1;
  const readyCount = project?.clips.filter((c) => c.state === "ready").length ?? 0;
  const perClip = displayCredits(CLIP_TENTHS);

  return (
    <div className="grid gap-10">
      {/* ── new project ── */}
      <section aria-labelledby="new" className="rounded-[22px] border border-line bg-raised p-5 md:p-7">
        <h2 id="new" className="t-h3">New clips</h2>
        <p className="mt-1.5 text-sm text-muted">
          Podcasts, streams and long videos, up to 8 hours and 30 GB. Era finds the moments people react to — the hooks, the laughs, the
          chat spikes — and cuts each into a finished short.
        </p>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "mt-5 flex flex-col items-center justify-center rounded-[18px] border border-dashed px-6 py-10 text-center transition-colors",
            drag ? "border-accent bg-accent/5" : "border-line bg-bg/40",
          )}
        >
          {file ? (
            <div className="flex items-center gap-3 text-sm">
              <Film className="size-5 text-accent-ink" aria-hidden />
              <span className="max-w-[22rem] truncate font-medium text-ink">{file.name}</span>
              <span className="text-muted">{(file.size / 1024 ** 3 >= 1 ? `${(file.size / 1024 ** 3).toFixed(2)} GB` : `${Math.round(file.size / 1024 ** 2)} MB`)}</span>
              {upload === null && (
                <button type="button" onClick={() => setFile(null)} aria-label="Remove video" className="rounded-full p-1 text-muted hover:text-ink">
                  <X className="size-4" />
                </button>
              )}
            </div>
          ) : (
            <>
              <Upload className="size-6 text-muted" aria-hidden />
              <p className="mt-3 text-sm text-ink-2">Drop your podcast, stream or long video here</p>
              <button type="button" onClick={() => input.current?.click()} className="mt-3 inline-flex h-10 items-center rounded-full bg-ink px-4 text-sm font-medium text-bg">
                Choose a video
              </button>
            </>
          )}
          <input ref={input} type="file" accept="video/*,.mp4,.mov,.m4v,.webm,.mkv" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
          {!file && upload === null && <ChannelVideoPicker kinds={["vod", "video"]} returnTo="/clips" label="Your streams and videos" />}
          {!file && upload === null && (
            <div className="mt-5 flex w-full max-w-md items-center gap-2">
              <Link2 className="size-4 shrink-0 text-muted" aria-hidden />
              <label htmlFor="clip-link" className="sr-only">Or a link to the video file</label>
              <input
                id="clip-link"
                type="url"
                inputMode="url"
                value={link}
                onChange={(e) => setLink(e.target.value.slice(0, 2000))}
                placeholder="…or paste a link to the file"
                className="h-10 w-full rounded-full border border-line bg-bg px-4 text-sm text-ink placeholder:text-muted focus:border-ink/50 focus:outline-none"
              />
            </div>
          )}
          {upload !== null && (
            <div className="mt-5 w-full max-w-sm">
              <div className="h-1.5 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${Math.round(upload * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">Uploading… {Math.round(upload * 100)}%</p>
            </div>
          )}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-ink">How many clips</p>
            <div className="mt-2">
              <Segmented label="How many clips" value={opts.count} options={COUNTS.map((n) => ({ id: n, label: String(n) }))} onChange={(v) => set("count", v)} />
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-ink">Length of each</p>
            <div className="mt-2">
              <Segmented label="Length of each clip" value={opts.seconds} options={LENGTHS.map((n) => ({ id: n, label: `${n}s` }))} onChange={(v) => set("seconds", v)} />
            </div>
          </div>
        </div>

        {/* How many and how long cover most runs; everything else waits behind one toggle. */}
        <details className="group mt-5 rounded-[var(--radius-md)] border border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
            More options
            <span aria-hidden className="text-muted transition-transform group-open:rotate-45">+</span>
          </summary>
          <div className="grid gap-5 border-t border-line px-4 pb-5 pt-4">
            <div className="grid gap-5 md:grid-cols-2">
          <div>
              <p className="text-sm font-medium text-ink">Shape</p>
              <div className="mt-2">
                <Segmented label="Shape" value={opts.aspect} options={ASPECTS.map((a) => ({ id: a.id, label: `${a.label} ${a.id}`, hint: a.hint }))} onChange={(v) => set("aspect", v)} />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-ink">Edit style</p>
              <div className="mt-2">
                <Segmented label="Edit style" value={opts.style} options={STYLES} onChange={(v) => set("style", v)} />
              </div>
            </div>
            </div>
        <div>
          <label htmlFor="focus" className="text-sm font-medium text-ink">
            What to look for <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="focus"
            value={opts.focus}
            onChange={(e) => set("focus", e.target.value.slice(0, 500))}
            placeholder="e.g. clips about pricing, or the moments where he talks about his first business"
            className="mt-2 h-11 w-full rounded-full border border-line bg-bg px-4 text-sm text-ink placeholder:text-muted focus:border-ink/50 focus:outline-none"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FOCUS_IDEAS.map((f) => (
              <button key={f} type="button" onClick={() => set("focus", f)} className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-ink/40 hover:text-ink">
                {f}
              </button>
            ))}
          </div>
        </div>

            <div>
              <p className="text-sm font-medium text-ink">Layout</p>
              <div className="mt-2">
                <Segmented label="Layout" value={opts.layout} options={LAYOUTS} onChange={(v) => set("layout", v)} />
              </div>
              <p className="mt-1.5 text-xs text-muted">{LAYOUTS.find((l) => l.id === opts.layout)?.hint}</p>
            </div>

            <div>
              <p className="text-sm font-medium text-ink">
                Stream chat replay <span className="font-normal text-muted">(optional)</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                Your chat log (Twitch chat JSON, YouTube live chat, or a timestamped text file): the moments chat exploded become clips. Read on
                your device — only the per-second counts are sent.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => chatInput.current?.click()} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs text-ink hover:border-ink/40">
                  <MessagesSquare className="size-3.5" /> {chat ? "Change chat file" : "Add chat file"}
                </button>
                {chat && (
                  <span className="inline-flex items-center gap-2 text-xs text-ink-2">
                    {chat.name} · {chat.counts.messages.toLocaleString()} messages
                    <button type="button" aria-label="Remove chat file" onClick={() => setChat(null)} className="rounded-full p-1 text-muted hover:text-ink">
                      <X className="size-3.5" />
                    </button>
                  </span>
                )}
                <input ref={chatInput} type="file" accept=".json,.jsonl,.txt,.csv,.log,application/json,text/plain,text/csv" className="sr-only" onChange={(e) => void pickChat(e.target.files?.[0])} />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" checked={opts.music} onChange={(e) => set("music", e.target.checked)} className="size-4 accent-[var(--accent)]" />
              Background music
            </label>
            <label className="flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" checked={opts.stockBroll} onChange={(e) => set("stockBroll", e.target.checked)} className="size-4 accent-[var(--accent)]" />
              Stock b-roll
            </label>
            {opts.stockBroll ? <StockCredit className="basis-full" /> : null}
          </div>
          </div>
        </details>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-4">
          <div className="flex items-center gap-4">
            <p className="text-xs text-muted">
              {perClip} credits a clip, charged as each one is made · up to {perClip * opts.count} for {opts.count}
            </p>
            <button
              type="button"
              disabled={(!file && !/^https:\/\/\S+$/.test(link.trim())) || upload !== null}
              onClick={start}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {upload !== null ? <Loader2 className="size-4 animate-spin" /> : <Scissors className="size-4" />}
              Make clips
            </button>
          </div>
        </div>
        {error && <p role="alert" className="mt-4 text-sm text-[#e5484d]">{error}</p>}
      </section>

      {/* ── the open project ── */}
      {(project || upload !== null) && (
        <section aria-labelledby="now" className="grid gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="now" className="t-h3">{project?.name ?? file?.name ?? "Your clips"}</h2>
              {project && project.stage !== "failed" && (
                <p className="mt-1 text-sm text-muted">
                  {project.stage === "done" ? `${readyCount} of ${project.clips.length} clips ready, strongest first` : "You can leave this page — your clips keep going and wait here."}
                </p>
              )}
            </div>
            {readyCount > 1 && (
              <div className="flex flex-col items-end gap-1.5">
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" onClick={() => void downloadAll(false)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm text-ink hover:border-ink/40">
                    <Download className="size-4" /> Download all ({readyCount})
                  </button>
                  <button type="button" onClick={() => void downloadAll(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm text-muted hover:border-ink/40 hover:text-ink" title="Every clip plus an editable timeline for Premiere Pro, DaVinci Resolve and Final Cut Pro">
                    + Editable projects
                  </button>
                </div>
                {bundleError && (
                  <p className="text-xs text-muted">
                    {bundleError} <a href="/pricing" className="underline">See plans</a>
                  </p>
                )}
              </div>
            )}
          </div>
          {project?.stage !== "failed" && (
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {STAGES.map((s, i) => (
                <li key={s.id} className={cn("flex items-center gap-2 rounded-full border px-3 py-2 text-xs", i < stageIndex ? "border-line text-ink-2" : i === stageIndex ? "border-accent text-ink" : "border-line text-muted")}>
                  {i < stageIndex || (s.id === "done" && i === stageIndex) ? <Check className="size-3.5 text-accent-ink" /> : i === stageIndex ? <Loader2 className="size-3.5 animate-spin text-accent-ink" /> : <span className="size-3.5 rounded-full border border-line" />}
                  {s.label}
                </li>
              ))}
            </ol>
          )}
          {project?.stage === "failed" && <p role="alert" className="rounded-[14px] border border-line bg-raised p-4 text-sm text-ink-2">{project.error}</p>}

          {project && project.clips.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {project.clips.map((c) => (
                <li key={c.rank} className="flex flex-col overflow-hidden rounded-[18px] border border-line bg-raised">
                  <div className={cn("relative bg-black", project.opts.aspect === "16:9" ? "aspect-video" : project.opts.aspect === "1:1" ? "aspect-square" : "aspect-[9/16] max-h-[460px]")}>
                    {c.state === "ready" ? (
                      <video src={`/api/clips/${project.id}/download?rank=${c.rank}`} controls playsInline preload="metadata" className="size-full object-contain" />
                    ) : (
                      <div className="flex size-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-white/70">
                        {c.state === "failed" || c.state === "no_credits" ? <X className="size-5" /> : <Loader2 className="size-5 animate-spin" />}
                        <span>{c.state === "rendering" ? `Editing… ${Math.round((c.progress ?? 0) * 100)}%` : c.state === "waiting" ? "Waiting to start" : c.error}</span>
                      </div>
                    )}
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
                      #{c.rank}
                      {typeof c.virality === "number" && (
                        <span title={`Stronger than about ${c.virality}% of the video`} className="inline-flex items-center gap-0.5 border-l border-white/25 pl-1.5">
                          <Flame className="size-3 text-[#ff8a3d]" aria-hidden />
                          {c.virality}
                        </span>
                      )}
                    </span>
                    <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur">{fmt(c.seconds)}</span>

                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="text-[0.95rem] font-semibold leading-snug text-ink">{c.title}</h3>
                    {c.hook && <p className="mt-1.5 line-clamp-3 text-xs text-muted">“{c.hook}”</p>}
                    {c.reasons.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {c.reasons.slice(0, 3).map((r) => (
                          <span key={r} className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] text-accent-ink">
                            <Sparkles className="size-3" aria-hidden />
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                    {c.source && <p className="mt-2 text-[11px] text-muted">From {fmt(c.source.start)} – {fmt(c.source.end)} in the original{c.trims ? " · re-cut" : ""}</p>}
                    {trimming?.rank === c.rank && c.source && (
                      <TrimRange
                        around={c.source}
                        value={trimming}
                        onChange={(start, end) => setTrimming({ rank: c.rank, start, end })}
                        onCancel={() => setTrimming(null)}
                        onSave={() => void saveTrim()}
                        saving={busy === c.rank}
                        credits={perClip}
                      />
                    )}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      {c.state === "ready" && (
                        <>
                          <a href={`/api/clips/${project.id}/download?rank=${c.rank}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-medium text-bg">
                            <Download className="size-3.5" /> Download
                          </a>
                          <button type="button" disabled={busy === c.rank} onClick={() => toChat(c.rank, c.title)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs text-ink hover:border-ink/40 disabled:opacity-50">
                            {busy === c.rank ? <Loader2 className="size-3.5 animate-spin" /> : <MessageSquare className="size-3.5" />} Edit in chat
                          </button>
                          {c.source && trimming?.rank !== c.rank && (
                            <button type="button" onClick={() => setTrimming({ rank: c.rank, start: c.source!.start, end: c.source!.end })} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs text-ink hover:border-ink/40">
                              <Scissors className="size-3.5" /> Trim
                            </button>
                          )}
                        </>
                      )}
                      {c.state === "no_credits" && (
                        <>
                          <a href="/pricing" className="inline-flex h-9 items-center rounded-full bg-ink px-3.5 text-xs font-medium text-bg">Get credits</a>
                          <button type="button" disabled={busy === c.rank} onClick={() => retry(c.rank)} className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-3.5 text-xs text-ink disabled:opacity-50">
                            <RotateCcw className="size-3.5" /> Try again
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ── earlier projects ── */}
      {recent.filter((r) => r.id !== project?.id).length > 0 && (
        <section aria-labelledby="recent">
          <h2 id="recent" className="text-sm font-medium text-ink">Earlier clips</h2>
          <ul className="mt-3 grid gap-2">
            {recent
              .filter((r) => r.id !== project?.id)
              .map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setProject(r)} className="flex w-full items-center justify-between gap-3 rounded-[14px] border border-line bg-raised px-4 py-3 text-left text-sm hover:border-ink/40">
                    <span className="truncate text-ink">{r.name}</span>
                    <span className="shrink-0 text-xs text-muted">
                      {r.stage === "done" ? `${r.clips.filter((c) => c.state === "ready").length} clips` : r.stage === "failed" ? "Didn't work" : "In progress"} · {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * Two handles on the stretch of the original around a clip (a minute either side): drag them (or nudge with the
 * buttons / arrow keys) to move where the clip starts and ends, then re-cut. Handles are 44 px touch targets.
 */
function TrimRange({ around, value, onChange, onCancel, onSave, saving, credits }: {
  around: { start: number; end: number };
  value: { start: number; end: number };
  onChange: (start: number, end: number) => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  credits: number;
}) {
  const lo = Math.max(0, around.start - TRIM_REACH);
  const hi = around.end + TRIM_REACH;
  const bar = useRef<HTMLDivElement>(null);
  const pct = (t: number) => ((t - lo) / (hi - lo)) * 100;
  const clampPair = (a: number, b: number, moving: "start" | "end") => {
    let s = Math.max(lo, Math.min(hi, a));
    let e = Math.max(lo, Math.min(hi, b));
    if (moving === "start") s = Math.min(Math.max(s, e - TRIM_MAX), e - TRIM_MIN);
    else e = Math.max(Math.min(e, s + TRIM_MAX), s + TRIM_MIN);
    return [Math.round(s * 10) / 10, Math.round(e * 10) / 10] as const;
  };
  const set = (moving: "start" | "end", t: number) => {
    const [s, e] = moving === "start" ? clampPair(t, value.end, "start") : clampPair(value.start, t, "end");
    onChange(s, e);
  };
  const drag = (moving: "start" | "end") => (ev: React.PointerEvent<HTMLButtonElement>) => {
    ev.preventDefault();
    const el = bar.current;
    if (!el) return;
    const target = ev.currentTarget;
    target.setPointerCapture(ev.pointerId);
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      set(moving, lo + ((e.clientX - r.left) / r.width) * (hi - lo));
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };
  const key = (moving: "start" | "end") => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 5 : 0.5;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      set(moving, value[moving] + (e.key === "ArrowLeft" ? -step : step));
    }
  };
  const handle = (moving: "start" | "end") => (
    <button
      type="button"
      role="slider"
      aria-label={moving === "start" ? "Clip start" : "Clip end"}
      aria-valuemin={Math.round(lo)}
      aria-valuemax={Math.round(hi)}
      aria-valuenow={value[moving]}
      aria-valuetext={fmt(value[moving])}
      onPointerDown={drag(moving)}
      onKeyDown={key(moving)}
      className="absolute top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center focus:outline-none [&:focus-visible>span]:ring-2 [&:focus-visible>span]:ring-accent"
      style={{ left: `${pct(value[moving])}%` }}
    >
      <span className="h-7 w-2.5 rounded-full bg-ink shadow" />
    </button>
  );
  return (
    <div className="mt-3 rounded-[14px] border border-line bg-bg/60 p-3">
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>{fmt(value.start)}</span>
        <span className="font-medium text-ink">{Math.round(value.end - value.start)}s</span>
        <span>{fmt(value.end)}</span>
      </div>
      <div ref={bar} className="relative mx-3 my-3 h-11">
        <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-line" />
        <div className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-accent/25" style={{ left: `${pct(around.start)}%`, width: `${pct(around.end) - pct(around.start)}%` }} />
        <div className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${pct(value.start)}%`, width: `${pct(value.end) - pct(value.start)}%` }} />
        {handle("start")}
        {handle("end")}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted">Drag the handles · re-cutting renders it again ({credits} credits)</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="inline-flex h-9 items-center rounded-full border border-line px-3.5 text-xs text-ink hover:border-ink/40">
            Cancel
          </button>
          <button type="button" disabled={saving} onClick={onSave} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-medium text-bg disabled:opacity-50">
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <Scissors className="size-3.5" />} Re-cut
          </button>
        </div>
      </div>
    </div>
  );
}
