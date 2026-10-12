import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { getVideoService } from "@/lib/video/config";
import { publicJob } from "@/lib/video/status";

const bodySchema = z.object({ id: z.uuid(), action: z.enum(["refresh", "resubmit", "fail"]) });

/** Admin tools for jobs that need a person (see /admin). */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  const service = getVideoService();
  if (!service) return jsonError(503, "The video provider is off.");
  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 1_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Invalid request.");
  const job = await service.admin(body.data.id, body.data.action);
  if (!job) return jsonError(404, "Job not found.");
  return NextResponse.json({ job: publicJob(job), status: job.status });
}
