import { NextResponse } from "next/server";
import { apiUser, corsHeaders, preflight } from "@/lib/api-auth";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { limit } from "@/lib/http";
import { failure, locked, unauthorized } from "@/lib/api-responses";
import { apiCreateVideo, apiListProjects } from "@/lib/claude/public-api";

/** POST /api/v1/videos — start an edit (VIVI plans it with Claude; rendering is coming soon). GET — list your edits. */
export async function POST(req: Request) {
  const limited = limit(req, "api-v1-create", 10);
  if (limited) return limited;
  const userId = await apiUser(req);
  if (!userId) return unauthorized();
  if (!(await apiFeatureAllowed(userId, "api"))) return locked("api");
  let body: unknown;
  try {
    body = JSON.parse((await req.text()).slice(0, 260_000));
  } catch {
    return failure(400, "invalid_json", "Body must be JSON.");
  }
  try {
    const r = await apiCreateVideo(userId, body, req.headers.get("idempotency-key"));
    if (!r.ok) return failure(r.status, r.code, r.message);
    return NextResponse.json(r.data, { status: r.status ?? 201, headers: corsHeaders });
  } catch (err) {
    console.error("[api/v1] create failed:", (err as Error).message);
    return failure(500, "internal_error", "Something went wrong. Please try again.");
  }
}

export async function GET(req: Request) {
  const limited = limit(req, "api-v1-read", 60);
  if (limited) return limited;
  const userId = await apiUser(req);
  if (!userId) return unauthorized();
  if (!(await apiFeatureAllowed(userId, "api"))) return locked("api");
  const max = Number(new URL(req.url).searchParams.get("limit") ?? 20);
  return NextResponse.json({ projects: await apiListProjects(userId, Number.isFinite(max) ? max : 20) }, { headers: corsHeaders });
}

export const OPTIONS = preflight;
