"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Clapperboard, Film, Loader2, Scissors, Upload } from "lucide-react";
import type { ChatSummary } from "@/components/chat/ChatApp";
import type { PublicClaudeJob } from "@/lib/claude/public";
import { ACCEPT_ATTRIBUTE, resolveVideoType } from "@/lib/storage/config";
import { uploadFootage } from "@/lib/upload-footage";
import { humanError } from "@/lib/ui/human-error";

/** What the editor asks the AI for when footage starts a project from scratch: the footage, cut clean, nothing added. */
export const FROM_SCRATCH_PROMPT =
  "Prepare this footage for manual editing: keep it in order, cut only long silences and obvious mistakes, add simple captions. No motion graphics, no b-roll, no music.";

type Step = { label: string; progress?: number } | null;

/**
 * The editor's start screen: open one of your projects on the timeline, or start from your own footage (it is
 * uploaded and prepared as an edit first, which costs what an export costs, then opens here).
 */
export function EditorHome({ projects, motion = false }: { projects: ChatSummary[]; motion?: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(file: File) {
    setError(null);
    if (!resolveVideoType(file.name, file.type)) {
      setError("Choose a video: MP4, MOV, WebM or MKV.");
      return;
    }
    try {
      setStep({ label: "Uploading", progress: 0 });
      const key = await uploadFootage(file, (p) => setStep({ label: "Uploading", progress: p }));
      setStep({ label: "Preparing your footage" });
      const res = await fetch("/api/claude/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "export", kind: "caption_only", focus: "cuts", prompt: FROM_SCRATCH_PROMPT, media: { key, name: file.name.slice(0, 255) } }),
      });
      const data = (await res.json().catch(() => ({}))) as { job?: PublicClaudeJob; error?: string };
      if (!res.ok || !data.job) throw new Error(data.error ?? "The footage couldn't be prepared.");
      const id = data.job.id;
      for (let i = 0; i < 600; i++) {
        await new Promise((r) => setTimeout(r, 2_000));
        const r = await fetch(`/api/claude/jobs/${id}`, { cache: "no-store" });
        if (!r.ok) continue;
        const { job } = (await r.json()) as { job: PublicClaudeJob };
        setStep({ label: job.transcribing ? "Reading your footage" : "Preparing the timeline" });
        if (job.status === "succeeded") {
          router.push(`/editor?job=${id}`);
          return;
        }
        if (job.status === "failed" || job.status === "cancelled") throw new Error("The footage couldn't be prepared. You weren't charged for it.");
      }
      throw new Error("This is taking longer than usual. Open it from your projects in a minute.");
    } catch (err) {
      setStep(null);
      setError(humanError(err));
    }
  }

  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-stage px-4 py-10 text-stage-ink sm:px-8">
      <div className="mx-auto max-w-4xl">
        <p className="t-label text-stage-accent">Editor</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">Edit it yourself, frame by frame</h1>
        <p className="mt-3 max-w-2xl text-stage-muted">
          Trim, split and reorder clips, change captions word by word, add text, effects, sounds and transitions — then export with Era&rsquo;s renderer.
          Open an edit Era made, or start from your own footage.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            disabled={Boolean(step)}
            onClick={() => input.current?.click()}
            className="flex min-h-40 flex-col items-start justify-between rounded-[var(--radius-lg)] border border-dashed border-stage-line-strong bg-stage-raised p-5 text-left transition-colors duration-[var(--dur-fast)] hover:border-stage-accent disabled:opacity-70"
          >
            <span className="flex size-11 items-center justify-center rounded-xl border border-stage-line bg-stage-overlay">
              {step ? <Loader2 className="size-5 animate-spin text-stage-accent" aria-hidden /> : <Upload className="size-5 text-stage-accent" aria-hidden />}
            </span>
            <span>
              <span className="block font-medium">{step ? step.label : "Start from your footage"}</span>
              <span className="mt-1 block text-sm text-stage-muted">
                {step?.progress !== undefined
                  ? `${Math.round(step.progress * 100)}%`
                  : step
                    ? "This takes about a minute."
                    : "Upload a video. Era cleans it up and adds captions, then it opens on the timeline. Costs one export."}
              </span>
            </span>
          </button>
          <input
            ref={input}
            type="file"
            accept={ACCEPT_ATTRIBUTE}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void start(f);
            }}
          />
          <Link
            href="/chat"
            className="flex min-h-40 flex-col items-start justify-between rounded-[var(--radius-lg)] border border-stage-line bg-stage-raised p-5 transition-colors duration-[var(--dur-fast)] hover:border-stage-line-strong"
          >
            <span className="flex size-11 items-center justify-center rounded-xl border border-stage-line bg-stage-overlay">
              <Film className="size-5 text-stage-accent" aria-hidden />
            </span>
            <span>
              <span className="block font-medium">Let Era make the first cut</span>
              <span className="mt-1 block text-sm text-stage-muted">Describe the video in Studio, then press &ldquo;Edit manually&rdquo; to finish it here.</span>
            </span>
          </Link>
        </div>
        {/* Only when a Motion tool is switched on for this customer (features.ts); otherwise nothing changes here. */}
        {motion && (
          <Link
            href="/motion"
            className="mt-4 flex items-center gap-4 rounded-[var(--radius-lg)] border border-stage-line bg-stage-raised p-4 transition-colors duration-[var(--dur-fast)] hover:border-stage-line-strong"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-stage-line bg-stage-overlay">
              <Clapperboard className="size-5 text-stage-accent" aria-hidden />
            </span>
            <span>
              <span className="block font-medium">Motion</span>
              <span className="mt-0.5 block text-sm text-stage-muted">Explainers from a prompt, animated photos and sketches, with camera moves and effects.</span>
            </span>
          </Link>
        )}
        {error && (
          <p role="alert" className="mt-4 text-sm text-stage-danger">
            {error}
          </p>
        )}

        <h2 className="mt-12 text-sm font-medium text-stage-muted">Your projects</h2>
        {projects.length === 0 ? (
          <p className="mt-3 text-sm text-stage-muted">Projects you make in Studio appear here.</p>
        ) : (
          <ul className="mt-3 divide-y divide-stage-line overflow-hidden rounded-[var(--radius-lg)] border border-stage-line bg-stage-raised">
            {projects.map((p) => (
              <li key={p.id}>
                <Link href={`/editor?project=${p.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors duration-[var(--dur-fast)] hover:bg-white/5">
                  <Scissors className="size-4 shrink-0 text-stage-muted" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-sm">{p.title || "Untitled edit"}</span>
                  <span className="shrink-0 text-xs text-stage-muted">{new Date(p.createdAt).toLocaleDateString()}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
