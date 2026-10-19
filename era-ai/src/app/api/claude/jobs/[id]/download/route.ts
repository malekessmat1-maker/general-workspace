import { z } from "zod";
import { getAccount } from "@/lib/account";
import { claudeRpc } from "@/lib/claude/server";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";

export const maxDuration = 300;

/**
 * Downloads a rendered export. The first download starts a 24-hour countdown; exports are deleted
 * then, or 7 days after rendering, whichever comes first.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/claude/jobs/[id]/download">) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(404, "Not found.");
  const r = await claudeRpc<{ ok: boolean; key?: string }>("server_claude_export_download", { p_job_id: id, p_user_id: account.id }).catch(() => null);
  if (!r?.ok || !r.key?.startsWith(`results/${account.id}/`)) return jsonError(410, "This export is no longer available. Exports are kept for 24 hours after the first download, and 7 days at most.");
  const file = await openStoredFile(r.key);
  if (!file) return jsonError(410, "This export is no longer available.");
  const name = r.key.split("/").pop() ?? "era-export.mp4";
  return new Response(file.stream, { headers: { "Content-Type": file.contentType, "Content-Disposition": `attachment; filename="${name.replace(/[^\w.\-]/g, "_")}"`, "Cache-Control": "private, no-store" } });
}
