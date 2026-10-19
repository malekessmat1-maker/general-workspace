import { formatCredits } from "./credits.ts";
import type { JobRow, Refusal } from "./service.ts";

/** What a customer sees of a job: no costs, no estimates, no internal ids beyond the job's own. */
export function publicJob(job: JobRow) {
  let plan: unknown = null;
  if (job.output) {
    try {
      plan = JSON.parse(job.output);
    } catch {
      plan = null;
    }
  }
  return {
    id: job.id,
    status: job.status,
    kind: job.kind,
    type: job.job_type,
    parentJobId: job.parent_job_id,
    prompt: job.input.prompt,
    model: job.model,
    credits: formatCredits(job.credits_tenths),
    refunded: job.refunded,
    ownKey: Boolean(job.byok),
    queued: job.status === "queued" ? "Era is busy right now. This job is in the queue and will start automatically." : null,
    /** Footage is being transcribed in the job's sandbox; the plan follows when it's done. */
    transcribing: job.status === "running" && job.transcript_status === "pending",
    footage: job.input.media?.name ?? (job.input.media ? "Uploaded video" : null),
    plan,
    text: plan === null ? job.output : null,
    /** The export this plan belongs to (its preview stills are the export's). */
    rootId: job.parent_job_id ?? job.id,
    /** Times of the preview stills (exports with footage); each is at /api/claude/jobs/<rootId>/frames/<index>. */
    previewTimes: job.preview_times ?? [],
    /** "awaiting": approve the storyboard to render. "approved": queued for rendering (once). */
    approval: job.approval_status ?? null,
    render: job.render_status ?? null,
    download: job.has_render ? `/api/claude/jobs/${job.id}/download` : null,
    downloadExpiresAt: job.has_render ? job.export_expires_at ?? null : null,
    error: job.error,
    createdAt: job.created_at,
    finishedAt: job.finished_at,
  };
}

export type PublicClaudeJob = ReturnType<typeof publicJob>;

export const PAYMENT_PAST_DUE_MESSAGE =
  "Your last plan payment didn't go through, so new jobs are paused. Update your card under Settings → Billing → Manage billing, and you can carry on as soon as it's paid.";

/** HTTP status and customer wording for a refused job. */
export function refusalResponse(r: Refusal): { status: number; message: string } {
  switch (r.code) {
    case "high_demand":
      return { status: 503, message: "Era is seeing high demand right now. Please try again a little later." };
    case "insufficient_credits":
      return { status: 402, message: `This needs ${formatCredits(r.needed_tenths)} credits and you have ${formatCredits(r.balance_tenths)}.` };
    case "daily_export_limit":
      return { status: 429, message: `You've reached today's limit of ${r.limit} exports. It resets at midnight UTC.` };
    case "invalid_parent":
      return { status: 409, message: `Can't revise: ${r.reason}.` };
    case "byok_unavailable":
      return { status: 409, message: `Your own API key can't be used: ${r.reason}.` };
    case "payment_past_due":
      return { status: 402, message: PAYMENT_PAST_DUE_MESSAGE };
  }
}
