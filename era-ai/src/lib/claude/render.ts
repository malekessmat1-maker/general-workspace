import "server-only";
import { removeStored } from "@/lib/storage/results";
import { claudeRpc } from "./server";
import type { JobRow } from "./service";

/**
 * Rendering approved plans. The renderer itself isn't built yet; these are the only ways in and out,
 * so its rules hold whoever implements it:
 *  - claimRenders: approved plans waiting to render (nothing else can be claimed: an unapproved plan
 *    never renders, and a rendered plan isn't rendered again);
 *  - finishRender: stores where the export is (results/<user>/…), keeps it for 7 days at most, and
 *    deletes the source footage the export was made from;
 *  - purgeExpiredExports (daily sweep): deletes exports 24 hours after their first download, or 7 days
 *    after rendering.
 */

export async function claimRenders(limit = 1): Promise<JobRow[]> {
  return claudeRpc<JobRow[]>("server_claude_render_claim", { p_limit: limit });
}

export async function finishRender(jobId: string, result: { ok: true; key: string } | { ok: false; error: string }) {
  const r = await claudeRpc<{ ok: boolean; rendered?: boolean; user_id?: string; delete_source?: string | null }>("server_claude_render_finish", {
    p_job_id: jobId, p_ok: result.ok, p_render_key: result.ok ? result.key : null, p_error: result.ok ? null : result.error,
  });
  if (r.ok && r.rendered && r.user_id && r.delete_source) await removeStored(r.user_id, [r.delete_source]);
  return r;
}

export async function purgeExpiredExports(limit = 200): Promise<{ deleted: number }> {
  const due = await claudeRpc<{ job_id: string; user_id: string; key: string }[]>("server_claude_exports_expired", { p_now: new Date().toISOString(), p_limit: limit });
  for (const e of due) {
    await removeStored(e.user_id, [e.key]);
    await claudeRpc("server_claude_export_deleted", { p_job_id: e.job_id });
  }
  return { deleted: due.length };
}
