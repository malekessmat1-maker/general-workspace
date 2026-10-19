import { z } from "zod";
import { getAccount } from "@/lib/account";
import { claudeRpc } from "@/lib/claude/server";
import { jsonError } from "@/lib/http";
import { openStoredFile } from "@/lib/storage/read";

/** One preview still of an export (for its storyboard), for the export's owner only. */
export async function GET(_req: Request, ctx: RouteContext<"/api/claude/jobs/[id]/frames/[n]">) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.");
  const { id, n } = await ctx.params;
  const index = Number(n);
  if (!z.uuid().safeParse(id).success || !Number.isInteger(index) || index < 0 || index > 23) return jsonError(404, "Not found.");
  const transcript = await claudeRpc<{ previews?: { t: number; key: string }[] } | null>("server_claude_job_transcript", { p_job_id: id, p_user_id: account.id }).catch(() => null);
  const key = transcript?.previews?.[index]?.key;
  if (!key?.startsWith(`results/${account.id}/`)) return jsonError(404, "Not found.");
  const file = await openStoredFile(key);
  if (!file) return jsonError(404, "Not found.");
  return new Response(file.stream, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400, immutable" } });
}
