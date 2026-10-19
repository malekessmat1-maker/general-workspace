import type { ClaudeModel } from "./models.ts";
import type { ClaudeStore, JobRow, Refusal } from "./service.ts";

type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;

/** The Claude store on Supabase: every call goes to a token-gated server_claude_* function. */
export function createSupabaseClaudeStore(rpc: Rpc): ClaudeStore {
  const num = (j: JobRow): JobRow => ({ ...j, est_cost_usd: Number(j.est_cost_usd), cost_usd: j.cost_usd === null ? null : Number(j.cost_usd) });
  return {
    async startJob(a) {
      const est: Record<string, number> = {};
      for (const [m, v] of Object.entries(a.est) as [ClaudeModel, number][]) est[m] = v;
      const r = await rpc<{ ok: true; job: JobRow; balance_tenths: number; duplicate?: boolean } | Refusal>("server_claude_start_job", {
        p_user_id: a.userId, p_kind: a.kind, p_job_type: a.type, p_parent_job_id: a.parentJobId, p_model: a.model,
        p_est: est, p_allow_downgrade: a.allowDowngrade, p_input: a.input, p_client_request_id: a.clientRequestId ?? null,
        ...(a.byok ? { p_byok: true } : {}),
      });
      return r.ok ? { ...r, job: num(r.job) } : r;
    },
    async finishJob(a) {
      const r = await rpc<{ job: JobRow }>("server_claude_finish_job", {
        p_job_id: a.jobId, p_ok: a.ok, p_model: a.model, p_input_tokens: a.usage.input_tokens, p_output_tokens: a.usage.output_tokens,
        p_cache_creation_input_tokens: a.usage.cache_creation_input_tokens ?? 0, p_cache_read_input_tokens: a.usage.cache_read_input_tokens ?? 0,
        p_cost_usd: a.costUsd, p_cost_estimated: a.costEstimated, p_output: a.output, p_error: a.error,
      });
      return num(r.job);
    },
    async getJob(id, userId) {
      const r = await rpc<JobRow | null>("server_claude_job", { p_job_id: id, p_user_id: userId });
      return r ? num(r) : null;
    },
    async getThread(exportId, userId) {
      const r = await rpc<JobRow[] | null>("server_claude_thread", { p_user_id: userId, p_export_id: exportId });
      return r ? r.map(num) : null;
    },
    async claimQueued(limit) {
      return (await rpc<JobRow[]>("server_claude_claim_queued", { p_limit: limit })).map(num);
    },
    async beginTranscript(jobId, tokenHash) {
      return (await rpc<{ ok: boolean }>("server_claude_transcript_begin", { p_job_id: jobId, p_token_hash: tokenHash })).ok;
    },
    async setTranscriptSandbox(jobId, sandbox) {
      await rpc("server_claude_transcript_sandbox", { p_job_id: jobId, p_sandbox: sandbox });
    },
    async finishTranscript(jobId, tokenHash, result) {
      const r = await rpc<{ ok: boolean; job?: JobRow; sandbox?: string | null }>("server_claude_transcript_finish", {
        p_job_id: jobId, p_token_hash: tokenHash,
        p_transcript: "transcript" in result ? result.transcript : null, p_text: "text" in result ? result.text : null,
        p_error: "error" in result ? result.error : null,
      });
      return r.ok && r.job ? { job: num(r.job), sandbox: r.sandbox ?? null } : null;
    },
    async setPreviews(jobId, previews) {
      await rpc("server_claude_set_previews", { p_job_id: jobId, p_previews: previews });
    },
  };
}

/** True when an error says the server_claude_* functions don't exist (migration not applied). */
export function notInstalled(err: unknown): boolean {
  return /Could not find the function|function public\.server_claude_\w+ .* does not exist/i.test((err as Error)?.message ?? "");
}
