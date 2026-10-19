import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { publicJob } from "@/lib/claude/public";
import { claudeRpc } from "@/lib/claude/server";
import { createSupabaseClaudeStore, notInstalled } from "@/lib/claude/supabase-store";
import { jsonError } from "@/lib/http";

/** One of the signed-in customer's Claude jobs. */
export async function GET(_req: Request, ctx: RouteContext<"/api/claude/jobs/[id]">) {
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError(404, "Not found.");
  try {
    const job = await createSupabaseClaudeStore(claudeRpc).getJob(id, account.id);
    if (!job) return jsonError(404, "Not found.");
    return NextResponse.json({ job: publicJob(job) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err) {
    if (notInstalled(err)) return jsonError(503, "Editing with VIVI isn't set up yet.", { code: "not_installed" });
    return jsonError(503, "This job can't be read right now.");
  }
}
