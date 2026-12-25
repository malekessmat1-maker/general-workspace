import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { publicJob } from "@/lib/claude/public";
import { claudeRpc, getClaudeService } from "@/lib/claude/server";
import { expireStuckTranscripts } from "@/lib/claude/stuck";
import { createSupabaseClaudeStore, notInstalled } from "@/lib/claude/supabase-store";
import { jsonError, limit, sameOrigin } from "@/lib/http";
import { isRowId } from "@/lib/ids";
import { removeStored } from "@/lib/storage/results";
import { exportDeleted } from "@/lib/training/server";

/** One of the signed-in customer's Claude jobs (or its full thread when ?thread=1). */
export async function GET(req: Request, ctx: RouteContext<"/api/claude/jobs/[id]">) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!isRowId(id)) return jsonError(404, "Not found.");
  const url = new URL(req.url);
  const wantThread = url.searchParams.get("thread") === "1";
  try {
    const store = createSupabaseClaudeStore(claudeRpc);
    const service = getClaudeService();
    const expire = <T extends Parameters<typeof publicJob>[0]>(rows: T[]) =>
      expireStuckTranscripts(rows, service ? (j, why) => service.failStuck(j, why) : null);
    if (wantThread) {
      const found = await store.getThread(id, account.id);
      const rows = found?.length ? await expire(found) : found;
      if (!rows?.length) {
        const one = await store.getJob(id, account.id);
        if (!one) return jsonError(404, "Not found.");
        const [single] = await expire([one]);
        return NextResponse.json(
          {
            job: publicJob(single),
            thread: [{ ...publicJob(single), prompt: typeof single.input?.prompt === "string" ? single.input.prompt : "" }],
          },
          { headers: { "Cache-Control": "private, no-store" } },
        );
      }
      return NextResponse.json(
        {
          job: publicJob(rows[0]),
          thread: rows.map((r) => ({ ...publicJob(r), prompt: typeof r.input?.prompt === "string" ? r.input.prompt : "" })),
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const row = await store.getJob(id, account.id);
    if (!row) return jsonError(404, "Not found.");
    const [job] = await expire([row]);
    return NextResponse.json({ job: publicJob(job) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    return jsonError(503, "This job can't be read right now.");
  }
}

/** Delete one chat: its prompts, plans, transcript and rendered videos, and what Era's editor kept of it. */
export async function DELETE(req: Request, ctx: RouteContext<"/api/claude/jobs/[id]">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "chat-delete", 30);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!isRowId(id)) return jsonError(404, "Not found.");
  let r: { ok: boolean; code?: string; keys?: string[] };
  try {
    r = await claudeRpc("server_claude_chat_remove", { p_user_id: account.id, p_export_id: id });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    console.error("[chats] delete failed:", (err as Error).message);
    return jsonError(500, "We couldn't delete it. Please try again.");
  }
  if (!r.ok && r.code === "in_progress") return jsonError(409, "This edit is still being made. You can delete it once it has finished.", { code: "in_progress" });
  if (!r.ok) return jsonError(404, "Not found.");
  await removeStored(account.id, r.keys ?? []).catch(() => 0);
  exportDeleted(account.id, id);
  return NextResponse.json({ ok: true });
}
