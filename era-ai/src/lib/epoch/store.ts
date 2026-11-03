import type { GenJob, GenStore, StartResult } from "./jobs.ts";

type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;

/** Era's Epoch jobs on Supabase: every call is a token-gated server_epoch_gen_* function (migration 20261027180000). */
export function createSupabaseGenStore(rpc: Rpc): GenStore {
  const num = (j: GenJob): GenJob => ({ ...j, progress: j.progress === null || j.progress === undefined ? null : Number(j.progress) });
  return {
    async start(a) {
      const r = await rpc<StartResult>("server_epoch_gen_start", {
        p_user_id: a.userId, p_kind: a.kind, p_credits: a.credits, p_params: a.params, p_source_job_id: a.sourceJobId ?? null,
        p_voice_id: a.voiceId ?? null, p_client_request_id: a.requestId ?? null,
      });
      return r.ok ? { ...r, job: num(r.job) } : r;
    },
    async submitted(id, epochJobId) {
      await rpc("server_epoch_gen_submitted", { p_id: id, p_epoch_job_id: epochJobId });
    },
    async finish(id, status, result, error) {
      const r = await rpc<GenJob | null>("server_epoch_gen_finish", { p_id: id, p_status: status, p_result: result ?? null, p_error: error });
      return r ? num(r) : null;
    },
    async progress(id, progress) {
      await rpc("server_epoch_gen_progress", { p_id: id, p_progress: progress });
    },
    async get(id, userId) {
      const r = await rpc<GenJob | null>("server_epoch_gen_get", { p_user_id: userId, p_id: id });
      return r ? num(r) : null;
    },
    async list(userId, f) {
      const r = await rpc<GenJob[] | null>("server_epoch_gen_list", { p_user_id: userId, p_source_job_id: f.sourceJobId ?? null, p_kind: f.kind ?? null });
      return (r ?? []).map(num);
    },
    async event(e) {
      return rpc<{ duplicate: boolean; matched: boolean; mismatch?: boolean }>("server_epoch_gen_event", {
        p_event_id: e.eventId, p_type: e.type, p_epoch_job_id: e.epochJobId, p_status: e.status, p_result: e.result ?? null, p_error: e.error, p_progress: e.progress,
        p_user_id: e.userId,
      });
    },
  };
}
