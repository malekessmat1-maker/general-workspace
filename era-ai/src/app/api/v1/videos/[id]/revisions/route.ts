import { NextResponse } from "next/server";
import { apiUser, corsHeaders, preflight } from "@/lib/api-auth";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { limit } from "@/lib/http";
import { apiReviseVideo } from "@/lib/claude/public-api";
import { failure, locked, unauthorized } from "@/lib/api-responses";

/** POST /api/v1/videos/{id}/revisions — ask for changes to the latest plan; returns the revision. */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/videos/[id]/revisions">) {
  const limited = limit(req, "api-v1-create", 10);
  if (limited) return limited;
  const userId = await apiUser(req);
  if (!userId) return unauthorized();
  if (!(await apiFeatureAllowed(userId, "api"))) return locked("api");
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = JSON.parse((await req.text()).slice(0, 8_000));
  } catch {
    return failure(400, "invalid_json", "Body must be JSON.");
  }
  const r = await apiReviseVideo(userId, id, body, req.headers.get("idempotency-key"));
  if (!r.ok) return failure(r.status, r.code, r.message);
  return NextResponse.json(r.data, { status: r.status ?? 201, headers: corsHeaders });
}
export const OPTIONS = preflight;
