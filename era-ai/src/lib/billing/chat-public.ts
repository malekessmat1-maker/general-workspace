import type { PublicJob } from "../video/status.ts";
import type { JobOptions } from "../video/types.ts";
import type { Operation } from "./orchestrator.ts";

/**
 * Customer wording for a billing-engine job in the chat. Nothing here names the
 * provider or repeats its text. Pure, so every state is unit-tested.
 */

type Op = Operation & { created_at: string; terminal_at: string | null; terminal_status: string | null };

const res = (op: Op, unit: string) => op.reservations.find((r) => r.unit === unit);

/** What a video stopped for credits needed set aside: the estimate plus the margin, once it arrived. */
function needed(op: Op): { generation: number; export: number } {
  const est = (op.provider_estimate ?? {}) as { required_generation?: unknown; required_export?: unknown };
  const n = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
  return { generation: n(est.required_generation, res(op, "generation")?.amount ?? 0), export: n(est.required_export, res(op, "export")?.amount ?? 0) };
}

export function publicOperation(op: Op, version: number): PublicJob {
  const req = (op.request ?? {}) as { prompt?: string; options?: JobOptions };
  const gen = res(op, "generation");
  const settled = op.state === "settled";
  const charged = settled ? (gen?.consumed ?? 0) : null;
  const base = {
    id: op.id,
    version,
    kind: op.kind === "revise" ? ("revise" as const) : ("generate" as const),
    progress: null,
    prompt: String(req.prompt ?? ""),
    options: (req.options ?? { output: "motion", aspect: "9:16", durationSeconds: 15 }) as JobOptions,
    createdAt: op.created_at,
    completedAt: op.terminal_at,
    fileUrl: `/api/billing/operations/${op.id}/file`,
    partialUrl: op.partial_result ? `/api/billing/operations/${op.id}/file?partial=1` : null,
    stopCode: op.stop_code,
    cost: gen ? { setAside: gen.amount, charged } : null,
    need: op.stop_code === "out_of_credits" ? needed(op) : null,
  };
  const hasResult = Boolean(op.result);
  const done = (phase: PublicJob["phase"], label: string, detail: string, file = false): PublicJob => ({
    ...base,
    phase,
    label,
    detail,
    hasFile: file,
    fileSize: file ? (op.result?.size ?? null) : null,
    // "checking" too: the chat keeps polling, and each poll re-reads the job from the provider and settles it.
    active: phase === "queued" || phase === "working" || phase === "checking",
  });
  const chargedText = charged === null ? "" : charged > 0 ? ` You were charged ${charged} credit${charged === 1 ? "" : "s"}.` : " Nothing was charged.";

  switch (op.state) {
    case "reserved":
      if ((op.attempts ?? 0) > 0) return done("queued", "Waiting for the studio", "The studio is busy. Its cost is set aside, and it starts as soon as there's room.");
      return done("queued", "Starting", "Its cost is set aside; it starts in a moment.");
    case "submitting":
      return done("queued", "Starting", "Its cost is set aside; it starts in a moment.");
    case "running":
      return done("working", "Making your video", "In production.");
    case "stopping":
      return op.stop_code === "out_of_credits"
        ? done("working", "Stopping: out of credits", "This video needs more credits than you have, so we're stopping it.")
        : done("working", "Stopping", "We asked the studio to stop. This can take a moment.");
    case "submission_uncertain":
    case "reconciling":
      return done("checking", "Checking on it", "We're confirming this video with the studio. You'll never be charged more than was set aside.");
    case "completed":
      return hasResult ? done("ready", "Ready", "Preview it below or download the file.", true) : done("working", "Preparing your file", "Saving the finished video to your account.");
    case "failed":
    case "canceled":
      return done("working", "Finishing up", "Confirming what this video cost.");
    case "released":
      if (op.stop_code === "out_of_credits") return done("failed", "Out of credits", "You don't have enough credits for this video, so it wasn't made. Nothing was charged.");
      if (op.stop_code === "daily_limit") return done("failed", "Paused for today", "New videos are paused for today, so this one wasn't made. Nothing was charged.");
      return done("failed", "Not started", "This video wasn't started. Nothing was charged.");
    case "settled":
      if (op.terminal_status === "completed" && hasResult) return done("ready", "Ready", `Preview it below or download the file.${chargedText}`, true);
      if (op.stop_code === "out_of_credits") return done("failed", "Stopped: out of credits", `This video needs more credits than you have, so we stopped it.${chargedText}`);
      if (op.stop_code === "daily_limit") return done("failed", "Paused for today", `New videos are paused for today, so this one was stopped.${chargedText}`);
      if (op.terminal_status === "canceled") return done("canceled", "Stopped", `This video was stopped.${chargedText}`);
      return done("failed", "Didn't finish", `The video didn't finish.${chargedText}`);
    default:
      return done("checking", "Checking on it", "We're confirming this video's status.");
  }
}
