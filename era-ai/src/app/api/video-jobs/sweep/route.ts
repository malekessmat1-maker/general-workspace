import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
import { billingSweep } from "@/lib/billing/server";
import { getVideoService } from "@/lib/video/config";

export const maxDuration = 300;

function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization") ?? "";
  if (!secret) return false;
  const a = Buffer.from(given), b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Background check (Vercel Cron, or an admin): sends waiting jobs, polls
 * running ones whose next check is due, and recovers interrupted work; then
 * retries stored payment events and follows billable jobs in the billing ledger.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req) && !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const service = getVideoService();
  const out: Record<string, unknown> = {};
  let failed = false;
  try {
    out.video = service ? await service.sweep(25) : { skipped: "provider off" };
  } catch (err) {
    console.error("[video-jobs/sweep] failed:", (err as Error).message);
    failed = true;
  }
  try {
    out.billing = await billingSweep();
  } catch (err) {
    console.error("[video-jobs/sweep] billing failed:", (err as Error).message);
    failed = true;
  }
  return NextResponse.json(failed ? { ...out, error: "Sweep failed" } : out, { status: failed ? 500 : 200 });
}
