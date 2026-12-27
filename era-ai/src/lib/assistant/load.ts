import "server-only";
import { claudeRpc } from "@/lib/claude/server";
import { createSupabaseClaudeStore } from "@/lib/claude/supabase-store";
import type { EpochRun } from "@/lib/epoch/planner";
import { isRowId } from "@/lib/ids";
import { serverRpc } from "@/lib/supabase/server";
import { buildFacts, type JobFacts, type RunFacts } from "./facts";
import type { LlmDeps } from "./llm";

/**
 * The fact sheet for the signed-in customer's chat. Ownership is checked by the store itself (server_claude_thread and
 * server_claude_job only return the customer's own rows, as /api/claude/jobs/[id] relies on). Null when the job isn't
 * theirs, doesn't exist or can't be read: VIVI then answers as if there were no edit.
 */
export async function loadFacts(userId: string, jobId: string): Promise<JobFacts | null> {
  if (!isRowId(jobId)) return null;
  try {
    const store = createSupabaseClaudeStore(claudeRpc);
    let thread = await store.getThread(jobId, userId);
    if (!thread?.length) {
      const one = await store.getJob(jobId, userId);
      if (!one) return null;
      thread = one.parent_job_id ? ((await store.getThread(one.parent_job_id, userId)) ?? [one]) : [one];
    }
    const target = thread.find((j) => j.id === jobId) ? jobId : undefined;
    const latest = target ?? thread[thread.length - 1].id;
    const run = await serverRpc<EpochRun | null>("server_epoch_run", { p_job_id: latest }).catch(() => null);
    return buildFacts(thread, run as RunFacts, target);
  } catch {
    return null;
  }
}

/** The Worker's AI binding and the durable daily budget, for lib/assistant/llm.ts. */
export function llmDeps(): LlmDeps {
  return {
    env: process.env,
    ai: async () => {
      try {
        const { getCloudflareContext } = await import("@opennextjs/cloudflare");
        const { env } = await getCloudflareContext({ async: true });
        const ai = (env as unknown as { AI?: { run: (model: string, input: unknown) => Promise<unknown> } }).AI;
        return ai && typeof ai.run === "function" ? ai : null;
      } catch {
        return null;
      }
    },
    take: async (cap) => {
      try {
        const r = await serverRpc<{ ok: boolean }>("server_assistant_llm_take", { p_cap: cap });
        return r?.ok === true;
      } catch {
        return false; // no durable budget, no model call
      }
    },
  };
}
