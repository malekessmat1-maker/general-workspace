import { NextResponse } from "next/server";
import { apiEntitled, apiUser, corsHeaders, preflight } from "@/lib/api-auth";
import { limit } from "@/lib/http";
import { apiApproveVideo } from "@/lib/claude/public-api";
import { failure, locked, unauthorized } from "@/lib/api-responses";

/** POST /api/v1/videos/{id}/approve — approve a finished plan's storyboard for rendering (once). */
export async function POST(req: Request, ctx: RouteContext<"/api/v1/videos/[id]/approve">) {
  const limited = limit(req, "api-v1-approve", 20);
  if (limited) return limited;
  const userId = await apiUser(req);
  if (!userId) return unauthorized();
  if (!(await apiEntitled(userId))) return locked();
  const { id } = await ctx.params;
  const r = await apiApproveVideo(userId, id);
  if (!r.ok) return failure(r.status, r.code, r.message);
  return NextResponse.json(r.data, { headers: corsHeaders });
}
export const OPTIONS = preflight;
