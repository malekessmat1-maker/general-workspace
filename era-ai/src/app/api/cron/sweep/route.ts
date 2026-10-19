import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingSweep } from "@/lib/billing/server";
import { purgeExpiredExports } from "@/lib/claude/render";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { cronAuthorized } from "@/lib/cron-auth";

export const maxDuration = 300;

/**
 * Background check (Vercel Cron, or an admin): retries stored payment events, sends due renewal
 * reminders, then starts queued Claude jobs if the month is out of low-balance mode.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req) && !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const out: Record<string, unknown> = {};
  let failed = false;
  try {
    out.billing = await billingSweep();
  } catch (err) {
    console.error("[cron/sweep] billing failed:", (err as Error).message);
    failed = true;
  }
  try {
    out.exports = await purgeExpiredExports();
  } catch (err) {
    if (notInstalled(err)) out.exports = { skipped: "export retention not installed" };
    else {
      console.error("[cron/sweep] export purge failed:", (err as Error).message);
      failed = true;
    }
  }
  try {
    const claude = getClaudeService();
    out.claude = claude ? { started: (await claude.runQueued(5)).map((j) => ({ id: j.id, status: j.status })) } : { skipped: "claude off" };
  } catch (err) {
    if (notInstalled(err)) out.claude = { skipped: "claude tables not installed" };
    else {
      console.error("[cron/sweep] claude failed:", (err as Error).message);
      failed = true;
    }
  }
  return NextResponse.json(failed ? { ...out, error: "Sweep failed" } : out, { status: failed ? 500 : 200 });
}
