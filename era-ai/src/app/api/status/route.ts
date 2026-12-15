import { NextResponse } from "next/server";
import { onConvex } from "@/lib/backend";
import { limit } from "@/lib/http";
import { currentChecks, statusHistory } from "@/lib/status/checks";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * The live state of Era's services and the last 90 days of incidents, for /status and the Convex probe
 * (convex/statusProbe.ts). The checks run at most once a minute; nothing secret is returned.
 */
export async function GET(req: Request) {
  const limited = limit(req, "status", 30);
  if (limited) return limited;
  const checks = await currentChecks();
  const history = onConvex() ? await statusHistory() : null;
  const overall = checks.some((c) => c.state === "down") ? "down" : checks.some((c) => c.state === "degraded") ? "degraded" : "operational";
  return NextResponse.json(
    { overall, checked_at: new Date().toISOString(), services: checks.map(({ service, state, latency_ms }) => ({ service, state, latency_ms })), incidents: history?.incidents ?? [] },
    { headers: { "Cache-Control": "public, max-age=30" } },
  );
}
