import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingSweep } from "@/lib/billing/server";
import { getClaudeService } from "@/lib/claude/server";
import { notInstalled } from "@/lib/claude/supabase-store";
import { stopRenderSandbox } from "@/lib/render/sandbox";
import { renderRpc } from "@/lib/render/server";
import { renderNotInstalled, sweepRenders } from "@/lib/render/supabase-store";

export const maxDuration = 300;

function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const a = Buffer.from(given), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Background check (Vercel Cron, or an admin): retries stored payment events, sends due renewal
 * reminders, then starts queued Claude jobs if the month is out of low-balance mode, then deletes rendered
 * videos past their 24 hours and fails renders whose sandbox never reported back.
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
    const claude = getClaudeService();
    out.claude = claude ? { started: (await claude.runQueued(5)).map((j) => ({ id: j.id, status: j.status })) } : { skipped: "claude off" };
  } catch (err) {
    if (notInstalled(err)) out.claude = { skipped: "claude tables not installed" };
    else {
      console.error("[cron/sweep] claude failed:", (err as Error).message);
      failed = true;
    }
  }
  try {
    const swept = await sweepRenders(renderRpc);
    const keys = swept.expired.flatMap((e) => (e.key ? [e.key] : []));
    if (keys.length && process.env.BLOB_READ_WRITE_TOKEN) {
      const { del } = await import("@vercel/blob");
      await del(keys);
    }
    await Promise.all(swept.stuck.map((s) => stopRenderSandbox(s.sandbox)));
    out.renders = { expired: swept.expired.length, deleted: keys.length, stuck: swept.stuck.length };
  } catch (err) {
    if (renderNotInstalled(err)) out.renders = { skipped: "render tables not installed" };
    else {
      console.error("[cron/sweep] renders failed:", (err as Error).message);
      failed = true;
    }
  }
  return NextResponse.json(failed ? { ...out, error: "Sweep failed" } : out, { status: failed ? 500 : 200 });
}
