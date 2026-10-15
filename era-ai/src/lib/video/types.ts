/**
 * Shared types for Era's video jobs. A "job" is one version of a customer's
 * video: the first generation is v1, and every further edit is a new job that
 * points at its parent, so earlier finished versions are never overwritten.
 *
 * Everything here is provider-neutral. Provider ids live only in `ServerJob`
 * and are never serialised to the browser (see `publicJob` in ./status.ts).
 */

export type JobKind = "generate" | "revise";

/**
 * waiting          created, not yet sent (or the provider asked us to wait)
 * submitting       being sent right now (claimed by exactly one worker)
 * queued           accepted by the provider, not started
 * in_progress      being made (see `stage`)
 * delivering       finished at the provider, copying the file into Era storage
 * completed        stored in Era storage, ready to preview and download
 * failed           did not finish; credits refunded
 * canceled         canceled; credits refunded
 * needs_attention  outcome unknown (e.g. a timeout while sending) — never
 *                  re-sent automatically; an admin decides
 */
export type JobStatus =
  | "waiting"
  | "submitting"
  | "queued"
  | "in_progress"
  | "delivering"
  | "completed"
  | "failed"
  | "canceled"
  | "needs_attention";

export type JobStage = "planning" | "generating" | "finishing" | "rendering" | null;

export const ACTIVE_STATUSES: readonly JobStatus[] = ["waiting", "submitting", "queued", "in_progress", "delivering"];
export const TERMINAL_STATUSES: readonly JobStatus[] = ["completed", "failed", "canceled"];

/** Era's own failure codes. Customer messages come from ./status.ts, never from the provider. */
export type FailureCode =
  | "rejected" // the request was refused (bad input, unsupported option)
  | "reference_unreadable" // a reference image could not be used
  | "capacity" // provider stayed busy for too long
  | "provider_account" // our provider account/plan problem (ops notified)
  | "generation_failed" // the provider reported a failed build
  | "canceled"
  | "delivery_failed" // finished but we could not copy the file
  | "timed_out" // no result within the allowed time
  | "paused"; // never sent: Era isn't starting this kind of job right now (credits returned)

/** Options a customer can choose. Only settings the provider documents are mapped. */
export type JobOptions = {
  /** Era output id: "motion" (multi-scene video) or "graphic" (single animated element). */
  output: "motion" | "graphic";
  aspect: "16:9" | "9:16" | "1:1" | "4:5";
  durationSeconds: number;
  /** "graphics" = motion graphics only; "mixed" = AI footage where the story needs it. */
  visuals?: "graphics" | "mixed";
  narration?: boolean;
  music?: boolean;
  sfx?: boolean;
  /** BCP-47 language code without region, e.g. "en". */
  narrationLanguage?: string;
  /** Sent as brand_settings; visualStyle comes from the Era look the customer picked. */
  brand?: { name?: string; primaryColor?: string; secondaryColor?: string; accentColor?: string; visualStyle?: string };
};

/** A customer upload used as a reference image (already ownership-checked). */
export type ReferenceImage = { key: string; name: string; contentType: string; size: number; note?: string };

export type ServerJob = {
  id: string;
  userId: string;
  projectRef: string;
  parentJobId: string | null;
  version: number;
  kind: JobKind;
  clientRequestId: string;
  prompt: string;
  options: JobOptions;
  references: ReferenceImage[];
  credits: number;
  refunded: boolean;
  status: JobStatus;
  stage: JobStage;
  progressDone: number | null;
  progressTotal: number | null;
  failure: FailureCode | null;
  attempts: number;
  /** When a worker may next submit/poll/deliver this job (ISO). */
  nextCheckAt: string | null;
  submittedAt: string | null;
  completedAt: string | null;
  resultKey: string | null;
  resultSize: number | null;
  createdAt: string;
  updatedAt: string;
  /** Server-only. */
  provider: string | null;
  providerJobId: string | null;
};

export type NewJob = Pick<ServerJob, "userId" | "projectRef" | "parentJobId" | "kind" | "clientRequestId" | "prompt" | "options" | "references" | "credits"> & {
  title: string;
};

export type JobPatch = Partial<
  Pick<
    ServerJob,
    | "status"
    | "stage"
    | "progressDone"
    | "progressTotal"
    | "failure"
    | "attempts"
    | "nextCheckAt"
    | "submittedAt"
    | "completedAt"
    | "resultKey"
    | "resultSize"
    | "provider"
    | "providerJobId"
  >
>;

export type CreateResult =
  | { ok: true; job: ServerJob; duplicate: boolean }
  | { ok: false; code: "insufficient_credits"; balance: number; required: number }
  | { ok: false; code: "too_many_active"; limit: number }
  | { ok: false; code: "parent_not_found" };

/** Persistence for jobs. Supabase in production; in memory for tests. */
export interface JobStore {
  /** Creates a job and charges credits atomically. Same user + clientRequestId returns the existing job. */
  create(input: NewJob, opts: { activeLimit: number }): Promise<CreateResult>;
  get(id: string): Promise<ServerJob | null>;
  byProviderJobId(provider: string, providerJobId: string): Promise<ServerJob | null>;
  /** All versions of a project, oldest first. */
  forProject(projectRef: string): Promise<ServerJob[]>;
  /** Compare-and-set: applies the patch only if the job is still in `from`. Returns the updated job or null. */
  transition(id: string, from: readonly JobStatus[], patch: JobPatch): Promise<ServerJob | null>;
  /** Jobs whose nextCheckAt has passed, in the given statuses. */
  due(statuses: readonly JobStatus[], now: string, limit: number): Promise<ServerJob[]>;
  /** Jobs stuck in a status since before `before` (by updatedAt). */
  stale(status: JobStatus, before: string, limit: number): Promise<ServerJob[]>;
  /** Returns credits once; later calls are no-ops. */
  refund(id: string): Promise<void>;
  /** Records a webhook delivery id; false when it was already seen. */
  rememberEvent(eventId: string): Promise<boolean>;
}
