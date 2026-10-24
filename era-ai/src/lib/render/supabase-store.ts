import type { JobRow } from "../claude/service.ts";
import { createSupabaseClaudeStore } from "../claude/supabase-store.ts";
import type { RenderRefusal, RenderStore } from "./service.ts";
import type { RenderRow } from "./status.ts";

type Rpc = <T>(fn: string, args: Record<string, unknown>) => Promise<T>;

/** The render store on Supabase: every call goes to a token-gated server_claude_render_* function. */
export function createSupabaseRenderStore(rpc: Rpc): RenderStore {
  const jobs = createSupabaseClaudeStore(rpc);
  const num = (r: RenderRow): RenderRow => ({
    ...r,
    progress: r.progress === null ? null : Number(r.progress),
    output_bytes: r.output_bytes === null ? null : Number(r.output_bytes),
    duration_s: r.duration_s === null ? null : Number(r.duration_s),
  });
  return {
    getJob: (id, userId) => jobs.getJob(id, userId) as Promise<JobRow | null>,
    async getTranscript(exportId, userId) {
      return rpc<unknown | null>("server_claude_job_transcript", { p_job_id: exportId, p_user_id: userId });
    },
    async getRender(id, userId) {
      const r = await rpc<RenderRow | null>("server_claude_render_get", { p_render_id: id, p_user_id: userId });
      return r ? num(r) : null;
    },
    async forJob(planJobId, userId) {
      const r = await rpc<RenderRow | null>("server_claude_render_for_job", { p_plan_job_id: planJobId, p_user_id: userId });
      return r ? num(r) : null;
    },
    async begin(a) {
      const r = await rpc<{ ok: true; started: boolean; render: RenderRow } | RenderRefusal>("server_claude_render_begin", {
        p_user_id: a.userId, p_plan_job_id: a.planJobId, p_export_id: a.exportId, p_media_key: a.mediaKey, p_aspect: a.aspect,
        p_spec: a.spec, p_token_hash: a.tokenHash,
      });
      return r.ok ? { ok: true, started: r.started, render: num(r.render) } : r;
    },
    async setSandbox(id, sandbox) {
      await rpc("server_claude_render_sandbox", { p_render_id: id, p_sandbox: sandbox });
    },
    async progress(id, tokenHash, progress) {
      return Boolean(await rpc<boolean>("server_claude_render_progress", { p_render_id: id, p_token_hash: tokenHash, p_progress: progress }));
    },
    async finish(id, tokenHash, result) {
      const r = await rpc<{ ok: boolean; render?: RenderRow; sandbox?: string | null }>("server_claude_render_finish", {
        p_render_id: id, p_token_hash: tokenHash, p_ok: result.ok,
        p_mock: result.ok && "mock" in result ? true : false,
        p_output_key: result.ok && "key" in result ? result.key : null,
        p_output_bytes: result.ok && "bytes" in result ? result.bytes : null,
        p_duration: result.ok ? result.duration : null,
        p_error: result.ok ? null : result.error,
      });
      return r.ok && r.render ? { render: num(r.render), sandbox: r.sandbox ?? null } : null;
    },
  };
}

/** The daily sweep's work: expired files to delete and dead sandboxes to stop. */
export async function sweepRenders(rpc: Rpc): Promise<{ expired: { id: string; key: string | null }[]; stuck: { id: string; sandbox: string | null }[] }> {
  return rpc("server_claude_render_sweep", {});
}

/** True when an error says the render functions don't exist (migration not applied). */
export function renderNotInstalled(err: unknown): boolean {
  return /Could not find the function|function public\.server_claude_render\w* .* does not exist|relation "public\.claude_renders" does not exist/i.test((err as Error)?.message ?? "");
}
