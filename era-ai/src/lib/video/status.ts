import type { FailureCode, JobOptions, JobStatus, ServerJob } from "./types.ts";

/**
 * Era-branded wording for every job state. Nothing here repeats provider
 * text, and `publicJob` is the only shape that leaves the server.
 */

export type PublicPhase = "queued" | "working" | "ready" | "failed" | "canceled" | "checking";

export type PublicJob = {
  id: string;
  version: number;
  kind: "generate" | "revise";
  phase: PublicPhase;
  label: string;
  detail: string;
  progress: { done: number; total: number } | null;
  prompt: string;
  options: JobOptions;
  createdAt: string;
  completedAt: string | null;
  hasFile: boolean;
  fileSize: number | null;
  /** True while the page should keep polling. */
  active: boolean;
  /** Billing-engine videos only: where the finished file (and a verified partial, if any) is served. */
  fileUrl?: string;
  partialUrl?: string | null;
  /** Billing-engine videos only: why it stopped ("out_of_credits" locks the chat). */
  stopCode?: string | null;
  /** Billing-engine videos only: credits set aside and (once settled) charged. */
  cost?: { setAside: number; charged: number | null } | null;
  /** Billing-engine videos stopped for credits: what the video needed set aside (export in quarter-minutes). */
  need?: { generation: number; export: number } | null;
};

const FAILURE_TEXT: Record<FailureCode, string> = {
  rejected: "We couldn't make a video from that request. Try rewording it or changing the options.",
  reference_unreadable: "One of your reference images couldn't be used. Try a different PNG, JPEG or WebP.",
  capacity: "Our studio was too busy to start this one.",
  provider_account: "Something went wrong on our side. Our team has been notified.",
  generation_failed: "The video didn't finish rendering.",
  canceled: "This video was canceled.",
  delivery_failed: "The video finished but we couldn't prepare the file.",
  timed_out: "This video took too long to finish.",
  paused: "Instant generation is paused, so this video wasn't started. Your credits were returned.",
};

export const failureText = (code: FailureCode | null) => (code ? FAILURE_TEXT[code] : FAILURE_TEXT.generation_failed);

function describe(job: ServerJob): { phase: PublicPhase; label: string; detail: string } {
  const s: JobStatus = job.status;
  if (s === "waiting") return { phase: "queued", label: "Queued", detail: "Waiting for a free slot — it starts automatically." };
  if (s === "submitting" || s === "queued") return { phase: "queued", label: "Queued", detail: "Your video is in line." };
  if (s === "in_progress") {
    switch (job.stage) {
      case "planning":
        return { phase: "working", label: "Writing the script", detail: "Planning the story and the scenes. This part can take a few minutes." };
      case "generating": {
        const d = job.progressDone, t = job.progressTotal;
        return { phase: "working", label: "Building scenes", detail: d !== null && t ? `Scene ${Math.min(d + 1, t)} of ${t}` : "Animating your scenes." };
      }
      case "finishing":
        return { phase: "working", label: "Adding sound and final checks", detail: "Almost there." };
      case "rendering":
        return { phase: "working", label: "Rendering your video", detail: "Exporting the final file." };
      default:
        return { phase: "working", label: "In production", detail: "Your video is being made." };
    }
  }
  if (s === "delivering") return { phase: "working", label: "Preparing your file", detail: "Saving the finished video to your account." };
  if (s === "completed") return { phase: "ready", label: "Ready", detail: "Preview it below or download the file." };
  if (s === "canceled") return { phase: "canceled", label: "Canceled", detail: `${failureText("canceled")}${job.refunded ? " Your credits were returned." : ""}` };
  if (s === "needs_attention")
    return { phase: "checking", label: "Checking on it", detail: "This is taking longer than usual and our team is looking into it. You won't be charged twice." };
  return { phase: "failed", label: "Didn't finish", detail: `${failureText(job.failure)}${job.refunded ? " Your credits were returned." : ""}` };
}

export function publicJob(job: ServerJob): PublicJob {
  const { phase, label, detail } = describe(job);
  const progress =
    job.status === "in_progress" && job.progressTotal && job.progressDone !== null
      ? { done: Math.min(job.progressDone, job.progressTotal), total: job.progressTotal }
      : null;
  return {
    id: job.id,
    version: job.version,
    kind: job.kind,
    phase,
    label,
    detail,
    progress,
    prompt: job.prompt,
    options: job.options,
    createdAt: job.createdAt,
    completedAt: job.completedAt,
    hasFile: job.status === "completed" && !!job.resultKey,
    fileSize: job.status === "completed" ? job.resultSize : null,
    active: phase === "queued" || phase === "working",
  };
}

/** Download name in Era's branding, e.g. era-ai_product-launch_v2.mp4 */
export function resultFileName(title: string, version: number): string {
  const slug = title
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "video";
  return `era-ai_${slug}_v${version}.mp4`;
}
