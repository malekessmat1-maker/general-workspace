"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clapperboard, Download, Loader2, RotateCcw } from "lucide-react";
import type { PublicRender } from "@/lib/render/status";

// A render takes ~15 s: a 4 s poll added up to 4 s (2 s on average) before the finished video showed.
const POLL_MS = 1500;

/**
 * Under a finished plan: render it into a video, follow it (queued → rendering → done / failed), then
 * watch and download it. Each plan (the export and every revision) has its own render, so a revised
 * plan can be rendered again. Rendering is included in the export credit; a failed render is retried free.
 * With `autoStart` (a plan that just finished on this page) the render starts by itself, once, while the
 * live preview above already plays the edit.
 */
export function RenderPanel({ jobId, autoStart = false }: { jobId: string; autoStart?: boolean }) {
  const [render, setRender] = useState<PublicRender | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let stopped = false;
    fetch(`/api/claude/renders?jobId=${jobId}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ render: PublicRender | null }>) : { render: null }))
      .then((d) => !stopped && setRender(d.render))
      .catch(() => !stopped && setRender(null));
    return () => {
      stopped = true;
    };
  }, [jobId]);

  // Follow a render in progress.
  const live = render && (render.status === "queued" || render.status === "rendering") ? render.id : null;
  useEffect(() => {
    if (!live) return;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/claude/renders/${live}`, { cache: "no-store" });
        if (!res.ok) return;
        const d = (await res.json()) as { render: PublicRender };
        if (!stopped) setRender(d.render);
      } catch {
        // offline for a moment — next tick
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [live]);

  const start = useCallback(async () => {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/claude/renders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId }) });
      const d = (await res.json()) as { render?: PublicRender; error?: string };
      if (!res.ok || !d.render) setError(d.error ?? "The render couldn't be started.");
      else setRender(d.render);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setStarting(false);
    }
  }, [jobId]);

  // Start once per plan: the preview plays meanwhile, and the video is ready sooner.
  const shouldAuto = autoStart && render === null;
  useEffect(() => {
    if (!shouldAuto) return;
    const key = `era-autorender-${jobId}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {}
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
      void start();
    }, 0);
    return () => clearTimeout(t);
  }, [shouldAuto, jobId, start]);

  if (render === undefined) return null;
  const status = render?.status ?? null;
  const ratio = (render?.aspect ?? "9:16").replace(":", " / ");

  if (status === "done" && render) {
    return (
      <div className="mt-3 rounded-2xl border border-line bg-surface p-3">
        {render.videoUrl ? (
          <video controls playsInline preload="metadata" src={render.videoUrl} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-xl bg-black" style={{ aspectRatio: ratio }} />
        ) : (
          <p className="px-1 py-2 text-sm text-muted">Simulated render (mock mode): no sandbox ran and no video file was made.</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
          {render.downloadUrl && (
            <a href={render.downloadUrl} download className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent">
              <Download className="size-4" aria-hidden /> Download MP4
            </a>
          )}
          <span className="text-xs text-muted">
            {[render.duration ? `${Math.round(render.duration)} s` : null, render.bytes ? `${(render.bytes / 1024 / 1024).toFixed(1)} MB` : null,
              render.expiresAt ? `kept until ${new Date(render.expiresAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : null].filter(Boolean).join(" · ")}
          </span>
        </div>
      </div>
    );
  }

  if (status === "queued" || status === "rendering") {
    const pct = Math.round((render?.progress ?? 0) * 100);
    return (
      <div role="status" aria-live="polite" className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3.5">
        <p className="flex items-center gap-2 font-medium">
          <Loader2 className="size-4 animate-spin text-accent-ink" aria-hidden /> {status === "queued" ? "Starting the renderer…" : `Rendering your video… ${pct}%`}
        </p>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-accent transition-[width] duration-700" style={{ width: `${Math.max(3, pct)}%` }} />
        </div>
        <p className="mt-2 text-sm text-muted">The preview above already plays your edit. The full-quality video is ready in about a minute (longer for long videos); you can leave this page.</p>
      </div>
    );
  }

  const failed = status === "failed";
  const expired = status === "expired";
  const canStart = !render || render.canRetry;
  return (
    <div role={failed ? "alert" : "note"} className="mt-3 flex items-start gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-3.5">
      {failed ? <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> : <Clapperboard className="mt-0.5 size-4 shrink-0 text-accent-ink" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{failed ? "The render failed" : expired ? "This video has expired" : "Turn this plan into a video"}</p>
        <p className="mt-0.5 text-sm text-muted">
          {failed ? `${render?.error ?? "Something went wrong."} ${canStart ? "Trying again is free." : ""}`
            : expired ? "Rendered videos are kept for 24 hours. Rendering it again is free."
              : "Cuts, captions and motion from this plan, rendered at full quality. Included in this edit’s credits."}
        </p>
        {error && (
          <div className="mt-1.5 space-y-1">
            <p className="text-sm text-danger">{error}</p>
            <p className="text-xs text-muted">Tip: You can also export this video instantly at $0 cost using the &quot;Export Video Free ($0)&quot; button on the live stage above.</p>
          </div>
        )}
      </div>
      {canStart && (
        <button type="button" onClick={() => void start()} disabled={starting}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
          {starting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : failed || expired ? <RotateCcw className="size-4" aria-hidden /> : null}
          {failed ? "Try again" : expired ? "Render again" : "Render video"}
        </button>
      )}
    </div>
  );
}
