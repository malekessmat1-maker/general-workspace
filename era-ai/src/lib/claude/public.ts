import { creditsLabel, formatDisplayCredits } from "./credits.ts";
import { HAIKU, OPUS } from "./models.ts";
import { INVITED_ONLY } from "../paid-access.ts";
import type { JobRow, Refusal } from "./service.ts";

/** The quality tier a customer chose or was given (Lite / Medium / High), never the underlying model's name. */
export function publicTier(model: string | null | undefined): "lite" | "medium" | "high" | null {
  if (!model) return null;
  return model === HAIKU ? "lite" : model === OPUS ? "high" : "medium";
}

/** What a customer sees of a job: no costs, no estimates, no model names, no internal ids beyond the job's own. */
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
    /** The sound pack picked in the chat's menu, so a chat opened again shows (and sends) the same one. */
    sfxPack: job.input.sfxPack ?? null,
    tier: publicTier(job.model),
    /** Display credits ("40", "60", "0"): the web app's own API, so it carries what the customer sees. */
    credits: formatDisplayCredits(job.credits_tenths).replace(/,/g, ""),
    refunded: job.refunded,
    ownKey: Boolean(job.byok),
    queued: job.status === "queued" ? "Era is busy right now. This job is in the queue and will start automatically." : null,
    /** Footage is being transcribed in the job's sandbox; the plan follows when it's done. */
    transcribing: job.status === "running" && job.transcript_status === "pending",
    /** The footage's transcription: "pending" while it runs, "done"/"failed" after, null when the job has none. */
    transcript: job.transcript_status ?? null,
    /** When the job started running (null while queued): the chat's elapsed time counts from here. */
    startedAt: job.started_at ?? null,
    footage: job.input.media?.name ?? (job.input.media ? "Uploaded video" : null),
    /** How many main clips the export joins into one video (absent: one, or none). */
    ...(job.input.clips && job.input.clips.length > 1 ? { clips: job.input.clips.length } : {}),
    plan,
    text: plan === null ? job.output : null,
    /** The export this plan belongs to (its preview stills are the export's). */
    rootId: job.parent_job_id ?? job.id,
    /** Times of the preview stills (exports with footage); each is at /api/claude/jobs/<rootId>/frames/<index>. */
    previewTimes: job.preview_times ?? [],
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
    case "invited_only":
      return { status: 403, message: INVITED_ONLY };
    case "insufficient_credits":
      return { status: 402, message: `This needs ${creditsLabel(r.needed_tenths)} and you have ${formatDisplayCredits(r.balance_tenths)}.` };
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
