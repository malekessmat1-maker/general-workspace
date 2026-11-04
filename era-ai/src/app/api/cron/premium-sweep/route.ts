import { NextResponse } from "next/server";
import { sweepPremiumShots } from "@/lib/premium/server";

export const maxDuration = 60;

/**
 * Called every 2 minutes by the Convex cron (convex/premiumSweep.ts) with a one-time token, only while a premium shot
 * is unfinished. Finishes shots nobody is watching, or fails and refunds them once they time out.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === "string" ? body.token.slice(0, 100) : "";
  const r = await sweepPremiumShots(token);
  return NextResponse.json(r.body, { status: r.status });
}
