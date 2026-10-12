import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getAccount } from "@/lib/account";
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
 * running ones whose next check is due, and recovers interrupted work.
 */
export async function GET(req: Request) {
  if (!cronAuthorized(req) && !(await getAccount())?.isAdmin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const service = getVideoService();
  if (!service) return NextResponse.json({ skipped: "provider off" });
  try {
    return NextResponse.json(await service.sweep(25));
  } catch (err) {
    console.error("[video-jobs/sweep] failed:", (err as Error).message);
    return NextResponse.json({ error: "Sweep failed" }, { status: 500 });
  }
}
