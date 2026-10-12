import { NextResponse } from "next/server";
import { jsonError, limit } from "@/lib/http";
import { loadOwnedJob } from "@/lib/video/access";
import { getVideoService } from "@/lib/video/config";
import { publicJob } from "@/lib/video/status";

/** Status of one version. Viewing it also nudges any due work (submit / poll), within limits. */
export async function GET(req: Request, ctx: RouteContext<"/api/video-jobs/[id]">) {
  const limited = limit(req, "video-job-status", 60);
  if (limited) return limited;
  const { id } = await ctx.params;
  const found = await loadOwnedJob(id);
  if ("error" in found) return jsonError(found.error, found.error === 401 ? "Log in first." : "Not found.");
  let job = found.job;
  const service = getVideoService();
  if (service) {
    try {
      job = await service.touch(job);
    } catch (err) {
      console.error("[video-jobs] refresh failed:", job.id, (err as Error).message);
    }
  }
  return NextResponse.json({ job: publicJob(job) }, { headers: { "Cache-Control": "private, no-store" } });
}
