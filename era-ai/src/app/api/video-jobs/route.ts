import { NextResponse } from "next/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";
import { startSchema, startVideo } from "@/lib/video/start";
import { publicJob } from "@/lib/video/status";

/**
 * Starts a generated video. Pricing, ownership of reference images and the
 * per-customer limits are all checked on the server and in the database; the
 * browser never talks to the video provider.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "video-jobs", 10);
  if (limited) return limited;

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to create a video.", { code: "auth_required" });

  let body;
  try {
    body = startSchema.safeParse(await readJson(req, 16_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");

  let outcome;
  try {
    outcome = await startVideo(user, body.data);
  } catch (err) {
    console.error("[video-jobs] create failed:", (err as Error).message);
    return jsonError(500, "We couldn't start your video. Please try again.");
  }
  if (!outcome.ok) return jsonError(outcome.status, outcome.message, { code: outcome.code, ...("balance" in outcome ? { balance: outcome.balance, required: outcome.required } : {}) });
  return NextResponse.json({ ref: outcome.job.projectRef, credits: outcome.job.credits, job: publicJob(outcome.job) }, { status: outcome.duplicate ? 200 : 201 });
}
