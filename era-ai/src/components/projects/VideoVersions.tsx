"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Download, Loader2, RotateCcw, Scissors, Sparkles, Wand2 } from "lucide-react";
import { TimelineEditor } from "@/components/projects/TimelineEditor";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/storage/config";
import { type PublicJob, resultFileName } from "@/lib/video/status";

const POLL_MS = 6000;

/**
 * Every version of a generated video: live status while it's being made,
 * preview + download when it's ready, and "request changes" to make the next
 * version. Earlier versions stay available.
 */
export function VideoVersions({
  initial,
  revisable,
  revisionCredits,
  title,
  projectRef,
  owner = false,
}: {
  initial: PublicJob[];
  revisable: boolean;
  revisionCredits: number;
  title: string;
  projectRef?: string;
  owner?: boolean;
}) {
  const router = useRouter();
  const [versions, setVersions] = useState(initial);
  const [selected, setSelected] = useState(initial[initial.length - 1]?.id);
  const current = versions.find((v) => v.id === selected) ?? versions[versions.length - 1];
  const [timeline, setTimeline] = useState(false);

  // Poll the versions that are still being made.
  const active = versions.filter((v) => v.active).map((v) => v.id).join(",");
  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const tick = async () => {
      for (const id of active.split(",")) {
        try {
          const res = await fetch(`/api/video-jobs/${id}`, { cache: "no-store" });
          if (!res.ok) continue;
          const { job } = (await res.json()) as { job: PublicJob };
          if (stopped) return;
          setVersions((list) => list.map((v) => (v.id === job.id ? job : v)));
          if (!job.active) router.refresh();
        } catch {
          // offline for a moment — try again on the next tick
        }
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    void tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [active, router]);

  const added = useCallback((job: PublicJob) => {
    setVersions((list) => [...list.filter((v) => v.id !== job.id), job]);
    setSelected(job.id);
    setTimeline(false);
    window.dispatchEvent(new Event("era:credits"));
    router.refresh();
  }, [router]);

  if (!current) return null;
  const latestReady = [...versions].reverse().find((v) => v.phase === "ready");
  const busy = versions.some((v) => v.active);

  const nextVersion = Math.max(...versions.map((v) => v.version)) + 1;
  const editing = timeline && current.phase === "ready" && current.hasFile;

  return (
    <>
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <Stage job={current} />
        {current.phase === "ready" && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a href={`/api/video-jobs/${current.id}/file?download=1`} className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-5 text-[0.9375rem] font-medium text-bg">
              <Download className="size-4" aria-hidden /> Download v{current.version}
            </a>
            {current.hasFile && (
              <button
                type="button"
                onClick={() => setTimeline((v) => !v)}
                aria-expanded={editing}
                className={cn("inline-flex h-11 items-center gap-2 rounded-full border px-5 text-[0.9375rem] font-medium transition-colors", editing ? "border-accent text-accent-ink" : "border-line-strong hover:border-ink")}
              >
                <Scissors className="size-4" aria-hidden /> {editing ? "Close timeline" : "Edit in timeline"}
              </button>
            )}
            {current.fileSize ? <span className="font-mono text-xs text-muted">MP4 · {formatBytes(current.fileSize)}</span> : null}
          </div>
        )}
        <p className="mt-6 flex gap-2 rounded-[var(--radius-md)] border border-line bg-surface px-4 py-3 text-sm text-ink-2">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden />
          <span>
            <strong className="font-medium text-ink">AI-generated video.</strong> This video was made with generative AI. When you publish it, label it as AI-generated wherever a platform or the law asks you to. Files are delivered exactly as rendered and may carry embedded content credentials — please don’t strip them.
          </span>
        </p>
      </div>

      <aside className="lg:col-span-4">
        <h2 className="t-label text-muted">Versions</h2>
        <ol className="mt-3 border-t border-line-strong">
          {[...versions].reverse().map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => setSelected(v.id)}
                aria-current={v.id === current.id ? "true" : undefined}
                className={cn("flex w-full items-start gap-3 border-b border-line px-1 py-3.5 text-left transition-colors hover:bg-surface", v.id === current.id && "bg-surface")}
              >
                <span className="mt-0.5 font-mono text-xs text-muted">v{v.version}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{v.kind === "revise" ? `Edit: ${v.prompt}` : v.prompt}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                    <PhaseIcon job={v} /> {v.label}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>

        {revisable && latestReady && (
          <Revise parent={latestReady} nextVersion={nextVersion} disabled={busy} credits={revisionCredits} onCreated={added} />
        )}
      </aside>
    </div>
    {editing && (
      <TimelineEditor
        key={current.id}
        src={`/api/video-jobs/${current.id}/file`}
        fileName={resultFileName(title, current.version)}
        storageKey={`era.timeline.${current.id}`}
        onClose={() => setTimeline(false)}
        revise={revisable ? { jobId: current.id, credits: revisionCredits, nextVersion, disabled: busy, onCreated: added } : undefined}
        project={owner && projectRef ? { ref: projectRef, source: current.id } : undefined}
      />
    )}
    </>
  );
}

function PhaseIcon({ job }: { job: PublicJob }) {
  if (job.phase === "ready") return <Check className="size-3.5 text-success" aria-hidden />;
  if (job.phase === "failed" || job.phase === "canceled") return <AlertCircle className="size-3.5 text-danger" aria-hidden />;
  return <Loader2 className="size-3.5 animate-spin" aria-hidden />;
}

function Stage({ job }: { job: PublicJob }) {
  const aspect = job.options.aspect.replace(":", " / ");
  if (job.phase === "ready" && job.hasFile) {
    return (
      <div className="frame overflow-hidden bg-black">
        <video key={job.id} src={`/api/video-jobs/${job.id}/file`} controls playsInline preload="metadata" className="mx-auto max-h-[72vh] w-full bg-black" style={{ aspectRatio: aspect }} />
      </div>
    );
  }
  const pct = job.progress ? Math.round((job.progress.done / job.progress.total) * 100) : null;
  return (
    <div role="status" aria-live="polite" className="frame relative flex min-h-[22rem] flex-col items-center justify-center overflow-hidden bg-[#151E30] px-6 py-14 text-center text-white">
      {job.active && (
        <div aria-hidden className="pointer-events-none absolute -inset-[30%] opacity-40 blur-[80px] motion-safe:animate-[aurora_22s_ease-in-out_infinite_alternate]">
          <div className="absolute left-[15%] top-[20%] size-[34%] rounded-full bg-accent" />
          <div className="absolute right-[12%] top-[14%] size-[30%] rounded-full bg-track-motion" />
          <div className="absolute bottom-[12%] left-[42%] size-[32%] rounded-full bg-track-footage" />
        </div>
      )}
      <div className="relative">
        {job.active ? <Loader2 className="mx-auto size-7 animate-spin text-white/80" aria-hidden /> : <AlertCircle className="mx-auto size-7 text-white/80" aria-hidden />}
        <p className="mt-5 font-display text-2xl font-semibold tracking-tight">{job.label}</p>
        <p className="mx-auto mt-2 max-w-md text-white/70">{job.detail}</p>
        {job.active && (
          <div className="mx-auto mt-6 h-1.5 w-64 overflow-hidden rounded-full bg-white/15">
            <div className={cn("h-full rounded-full bg-accent transition-[width] duration-700", pct === null && "w-1/3 animate-pulse")} style={pct !== null ? { width: `${Math.max(6, pct)}%` } : undefined} />
          </div>
        )}
        {job.active && <p className="mt-4 text-xs text-white/50">Most videos are ready in 3–8 minutes; longer ones can take up to 15. You can leave this page.</p>}
      </div>
    </div>
  );
}

function Revise({ parent, nextVersion, disabled, credits, onCreated }: { parent: PublicJob; nextVersion: number; disabled: boolean; credits: number; onCreated: (job: PublicJob) => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<{ status: "idle" | "sending" } | { status: "error"; message: string }>({ status: "idle" });
  const requestId = useRef<string | null>(null);

  async function send() {
    if (text.trim().length < 3 || state.status === "sending") return;
    requestId.current ??= crypto.randomUUID();
    setState({ status: "sending" });
    try {
      const res = await fetch(`/api/video-jobs/${parent.id}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientRequestId: requestId.current, prompt: text.trim() }),
      });
      const data = (await res.json()) as { job?: PublicJob; error?: string };
      requestId.current = null;
      if (!res.ok || !data.job) return setState({ status: "error", message: data.error ?? "Something went wrong." });
      setText("");
      setState({ status: "idle" });
      onCreated(data.job);
    } catch {
      setState({ status: "error", message: "We couldn't reach the server. Try again." });
    }
  }

  return (
    <form className="mt-8" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <label htmlFor="revise" className="flex items-center gap-2 font-medium">
        <Wand2 className="size-4 text-accent-ink" aria-hidden /> Request changes to v{parent.version}
      </label>
      <textarea
        id="revise"
        rows={3}
        maxLength={2000}
        value={text}
        onChange={(e) => { setText(e.target.value); requestId.current = null; }}
        placeholder="e.g. Make the palette warmer and shorten it to 20 seconds"
        className="mt-3 block w-full resize-y rounded-[var(--radius-md)] border border-line-strong bg-raised px-3.5 py-3 text-[0.9375rem] outline-none focus:border-[var(--focus)]"
      />
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="font-mono text-xs text-muted">{credits} credits · makes v{nextVersion}, keeps every earlier version</span>
        <button type="submit" disabled={disabled || text.trim().length < 3 || state.status === "sending"} className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-40">
          {state.status === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RotateCcw className="size-4" aria-hidden />} Make changes
        </button>
      </div>
      {disabled && <p className="mt-2 text-xs text-muted">Wait for the current version to finish before asking for more changes.</p>}
      {state.status === "error" && <p role="alert" className="mt-2 text-sm text-danger">{state.message}</p>}
    </form>
  );
}
