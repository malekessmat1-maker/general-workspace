import { NextResponse } from "next/server";
import { apiUser, corsHeaders, preflight } from "@/lib/api-auth";
import { apiFeatureAllowed } from "@/lib/plan-access";
import { limit } from "@/lib/http";
import { apiGetVideo } from "@/lib/claude/public-api";
import { failure, locked, unauthorized } from "@/lib/api-responses";

/** GET /api/v1/videos/{id} — status and, once it has succeeded, the edit plan. */
export async function GET(req: Request, ctx: RouteContext<"/api/v1/videos/[id]">) {
  const limited = limit(req, "api-v1-read", 60);
  if (limited) return limited;
  const userId = await apiUser(req);
  if (!userId) return unauthorized();
  if (!(await apiFeatureAllowed(userId, "api"))) return locked("api");
  const { id } = await ctx.params;
  const r = await apiGetVideo(userId, id);
  if (!r.ok) return failure(r.status, r.code, r.message);
  return NextResponse.json(r.data, { headers: corsHeaders });
}
export const OPTIONS = preflight;
