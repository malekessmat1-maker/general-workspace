import "server-only";
import { serverRpc } from "@/lib/supabase/server";
import type { CreateResult, JobStore, ServerJob } from "./types.ts";

/** JobStore backed by the token-gated database functions in supabase/migrations/…_video_jobs.sql. */

type Row = Record<string, unknown>;

function toJob(r: Row): ServerJob {
  const s = (k: string) => (r[k] == null ? null : String(r[k]));
  const n = (k: string) => (r[k] == null ? null : Number(r[k]));
  return {
    id: String(r.id),
    userId: String(r.user_id),
    projectRef: String(r.project_ref),
    parentJobId: s("parent_job_id"),
    version: Number(r.version),
    kind: r.kind as ServerJob["kind"],
    clientRequestId: String(r.client_request_id),
    prompt: String(r.prompt),
    options: r.options as ServerJob["options"],
    references: (r.reference_files ?? []) as ServerJob["references"],
    credits: Number(r.credits),
    refunded: Boolean(r.refunded),
    status: r.status as ServerJob["status"],
    stage: (r.stage ?? null) as ServerJob["stage"],
    progressDone: n("progress_done"),
    progressTotal: n("progress_total"),
    failure: (r.failure ?? null) as ServerJob["failure"],
    attempts: Number(r.attempts ?? 0),
    nextCheckAt: s("next_check_at"),
    submittedAt: s("submitted_at"),
    completedAt: s("completed_at"),
    resultKey: s("result_key"),
    resultSize: n("result_size"),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    provider: s("provider"),
    providerJobId: s("provider_job_id"),
  };
}
const maybe = (r: Row | null) => (r ? toJob(r) : null);
const list = (rows: Row[] | null) => (rows ?? []).map(toJob);

export const supabaseJobStore: JobStore = {
  async create(input, { activeLimit }) {
    const r = await serverRpc<Row>("server_video_job_create", {
      p_user_id: input.userId,
      p_project_ref: input.projectRef,
      p_parent_job_id: input.parentJobId,
      p_kind: input.kind,
      p_client_request_id: input.clientRequestId,
      p_title: input.title,
      p_prompt: input.prompt,
      p_options: input.options,
      p_references: input.references,
      p_credits: input.credits,
      p_active_limit: activeLimit,
      p_aspect: input.options.aspect,
      p_duration: input.options.durationSeconds,
    });
    if (r.ok) return { ok: true, job: toJob(r.job as Row), duplicate: Boolean(r.duplicate) };
    if (r.code === "insufficient_credits") return { ok: false, code: "insufficient_credits", balance: Number(r.balance), required: Number(r.required) };
    if (r.code === "too_many_active") return { ok: false, code: "too_many_active", limit: Number(r.limit) };
    return { ok: false, code: "parent_not_found" } satisfies CreateResult;
  },
  async get(id) {
    return maybe(await serverRpc<Row | null>("server_video_job_get", { p_id: id }));
  },
  async byProviderJobId(provider, providerJobId) {
    return maybe(await serverRpc<Row | null>("server_video_job_by_provider", { p_provider: provider, p_provider_job_id: providerJobId }));
  },
  async forProject(projectRef) {
    return list(await serverRpc<Row[]>("server_video_jobs_for_project", { p_project_ref: projectRef }));
  },
  async transition(id, from, patch) {
    return maybe(await serverRpc<Row | null>("server_video_job_transition", { p_id: id, p_from: from, p_patch: patch }));
  },
  async due(statuses, now, limit) {
    return list(await serverRpc<Row[]>("server_video_jobs_due", { p_statuses: statuses, p_now: now, p_limit: limit }));
  },
  async stale(status, before, limit) {
    return list(await serverRpc<Row[]>("server_video_jobs_stale", { p_status: status, p_before: before, p_limit: limit }));
  },
  async refund(id) {
    await serverRpc("server_video_job_refund", { p_id: id });
  },
  async rememberEvent(eventId) {
    return Boolean(await serverRpc<boolean>("server_video_webhook_seen", { p_event_id: eventId }));
  },
};

/** Jobs a person should look at, for /admin. */
export async function attentionJobs(limit = 50): Promise<ServerJob[]> {
  return list(await serverRpc<Row[]>("server_video_jobs_attention", { p_limit: limit }));
}
