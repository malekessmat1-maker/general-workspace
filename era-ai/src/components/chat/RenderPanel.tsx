"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clapperboard, Download, Layers, Loader2, RotateCcw } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { PublicRender } from "@/lib/render/status";
import { ShareForReview } from "@/components/review/ShareForReview";
import { humanError } from "@/lib/ui/human-error";
import { PostToButton } from "@/components/social/PostToButton";

// A render takes ~15 s: a 4 s poll added up to 4 s (2 s on average) before the finished video showed.
const POLL_MS = 1500;

/**
 * Under a finished plan: render it into a video, follow it (queued → rendering → done / failed), then
 * watch and download it. Each plan (the export and every revision) has its own render, so a revised
 * plan can be rendered again. Rendering is included in the export credit; a failed render is retried free.
 * With `autoStart` (a plan that just finished on this page) the render starts by itself, once, while the
 * live preview above already plays the edit.
 */
/**
 * `onCheck`: offered under a finished render (the editor, with the engines flag): Era looks at frames of the video
 * and fixes what is clearly wrong, as a revision (lib/engines/critic.ts).
 */
export function RenderPanel({ jobId, autoStart = false, compact = false, onCheck }: { jobId: string; autoStart?: boolean; compact?: boolean; onCheck?: (videoUrl: string) => void }) {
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

  const [brand, setBrand] = useState<{ team: string; enforce: "warn" | "block"; violations: { rule: string; message: string }[] } | null>(null);

  const start = useCallback(async (acknowledgeBrand = false) => {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/claude/renders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId, acknowledgeBrand }) });
      const d = (await res.json()) as { render?: PublicRender; error?: string; code?: string; team?: string; enforce?: "warn" | "block"; violations?: { rule: string; message: string }[] };
      if (d.code === "brand_rules" && d.violations) {
        setBrand({ team: d.team ?? "your team", enforce: d.enforce ?? "warn", violations: d.violations });
        return;
      }
      setBrand(null);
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
  if (brand) {
    return (
      <div role="alert" className="mt-3 rounded-2xl border border-line-strong bg-surface px-4 py-3.5">
        <p className="flex items-center gap-2 font-medium"><AlertCircle className="size-4 text-accent-ink" aria-hidden /> This edit breaks {brand.team}’s brand rules</p>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-ink-2">
          {brand.violations.map((v, i) => <li key={i}>{v.message}</li>)}
        </ul>
        <p className="mt-2 text-sm text-muted">
          {brand.enforce === "block" ? "Your team requires these to be fixed before the video renders. Ask Era to change the edit, then render again." : "Ask Era to fix them, or render it as it is."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {brand.enforce === "warn" && (
            <button type="button" onClick={() => void start(true)} disabled={starting} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50">
              {starting && <Loader2 className="size-4 animate-spin" aria-hidden />} Render anyway
            </button>
          )}
          <button type="button" onClick={() => setBrand(null)} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-sm">Close</button>
          <Link href="/team" className="inline-flex h-9 items-center px-2 text-sm underline underline-offset-2">See the rules</Link>
        </div>
      </div>
    );
  }
  const status = render?.status ?? null;
  const ratio = (render?.aspect ?? "9:16").replace(":", " / ");

  if (status === "done" && render) {
    return (
      <div className="mt-3 rounded-2xl border border-line bg-surface p-3">
        {render.videoUrl ? (
          <video controls playsInline preload="metadata" src={render.videoUrl} className={cn("mx-auto w-auto max-w-full rounded-xl bg-black", compact ? "max-h-[40vh]" : "max-h-[70vh]")} style={{ aspectRatio: ratio }} />
        ) : (
          <p className="px-1 py-2 text-sm text-muted">Simulated render (mock mode): no sandbox ran and no video file was made.</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 px-1">
          {render.downloadUrl && (
            <a href={render.downloadUrl} download className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 text-sm font-medium text-on-accent">
              <Download className="size-4" aria-hidden /> Download MP4
            </a>
          )}
          <ProjectExport jobId={jobId} />
          {render.videoUrl && <ShareForReview renderId={render.id} />}
          {render.videoUrl && <PostToButton renderId={render.id} />}
          {render.videoUrl && onCheck && (
            <button type="button" onClick={() => onCheck(render.videoUrl!)} title="Era looks at frames of the video and fixes what is clearly wrong (a revision credit)"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line px-4 text-sm hover:bg-white/5">
              Check the video
            </button>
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
        <p className="mt-2 text-sm text-muted">
          {render?.retrying
            ? "The last try hit a problem on our side, so Era is rendering it again. Nothing extra is charged."
            : "The preview above already plays your edit. The full-quality video is ready in about a minute (longer for long videos); you can leave this page."}
        </p>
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
          {failed ? `${humanError(render?.error ?? "", "The render didn't finish.")} ${(render?.attempt ?? 1) > 1 ? "Era already retried it once by itself. " : ""}${canStart ? "Trying again is free." : ""}`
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

/**
 * "Editable project": the edit as a Premiere Pro / DaVinci Resolve / Final Cut Pro timeline with its media, as a zip
 * (/api/editor/project). Asks first, so a plan without it gets the upgrade message instead of a broken download.
 */
export function ProjectExport({ jobId, tone = "light" }: { jobId: string; tone?: "light" | "dark" }) {
  const [state, setState] = useState<"idle" | "checking" | "preparing" | "started">("idle");
  const [message, setMessage] = useState<{ text: string; upgrade: boolean } | null>(null);
  const url = `/api/editor/project?jobId=${encodeURIComponent(jobId)}`;
  async function go() {
    setState("checking");
    setMessage(null);
    try {
      // The first ask starts the transparent graphics (drawn only for a project export); wait for them, up to ~6 min,
      // then download either way (without them the project uses clips of the finished video).
      const until = Date.now() + 6 * 60_000;
      for (;;) {
        const res = await fetch(`${url}&check=1`, { cache: "no-store" });
        const d = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; code?: string; overlays?: string };
        if (!res.ok || !d.ok) {
          setMessage({ text: d.error ?? "The project couldn't be prepared. Please try again.", upgrade: d.code === "plan_upgrade_required" });
          setState("idle");
          return;
        }
        if (d.overlays !== "preparing" || Date.now() > until) break;
        setState("preparing");
        await new Promise((r) => setTimeout(r, 4_000));
      }
      // A download, not a page: the browser saves the zip as it streams.
      const a = document.createElement("a");
      a.href = url;
      a.download = "";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setState("started");
      setTimeout(() => setState("idle"), 6_000);
    } catch {
      setMessage({ text: "We couldn't reach the server. Check your connection and try again.", upgrade: false });
      setState("idle");
    }
  }
  const dark = tone === "dark";
  return (
    <>
      <button
        type="button"
        onClick={() => void go()}
        disabled={state === "checking" || state === "preparing"}
        title="A timeline for Premiere Pro, DaVinci Resolve or Final Cut Pro, with every clip, caption and sound"
        className={
          dark
            ? "inline-flex h-9 items-center gap-1.5 rounded-full border border-stage-line px-4 text-sm font-medium text-stage-ink hover:bg-white/10 disabled:opacity-60"
            : "inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-medium hover:bg-raised disabled:opacity-60"
        }
      >
        {state === "checking" || state === "preparing" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Layers className="size-4" aria-hidden />}
        {state === "started" ? "Download starting…" : state === "preparing" ? "Preparing graphics…" : "Editable project"}
        <span className={dark ? "hidden text-xs text-stage-muted sm:inline" : "hidden text-xs text-muted sm:inline"}>Premiere · Resolve · Final Cut</span>
      </button>
      {message && (
        <p role="status" className={dark ? "basis-full text-xs text-stage-muted" : "basis-full text-xs text-muted"}>
          {message.text.replace(/ Upgrade your plan at \/pricing to use it\.$/, "")}{" "}
          {message.upgrade && (
            <Link href="/pricing" className="underline underline-offset-2">
              See plans
            </Link>
          )}
        </p>
      )}
    </>
  );
}
