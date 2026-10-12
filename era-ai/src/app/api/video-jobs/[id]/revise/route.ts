import { NextResponse } from "next/server";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { loadOwnedJob } from "@/lib/video/access";
import { reviseSchema, reviseVideo } from "@/lib/video/start";
import { publicJob } from "@/lib/video/status";

/** Asks for a further edit of a finished version. The result is a new version; earlier ones are kept. */
export async function POST(req: Request, ctx: RouteContext<"/api/video-jobs/[id]/revise">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "video-jobs", 10);
  if (limited) return limited;
  const { id } = await ctx.params;
  const found = await loadOwnedJob(id);
  if ("error" in found) return jsonError(found.error, found.error === 401 ? "Log in first." : "Not found.");
  // Only the owner can spend their credits on an edit, even if an admin can view the job.
  if (found.job.userId !== found.account.id) return jsonError(404, "Not found.");

  let body;
  try {
    body = reviseSchema.safeParse(await readJson(req, 8_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");
  let outcome;
  try {
    outcome = await reviseVideo(found.account.id, found.job.id, body.data, found.job.prompt.slice(0, 140));
  } catch (err) {
    console.error("[video-jobs] revise failed:", (err as Error).message);
    return jsonError(500, "We couldn't start that edit. Please try again.");
  }
  if (!outcome.ok) return jsonError(outcome.status, outcome.message, { code: outcome.code, ...("balance" in outcome ? { balance: outcome.balance, required: outcome.required } : {}) });
  return NextResponse.json({ job: publicJob(outcome.job), credits: outcome.job.credits }, { status: outcome.duplicate ? 200 : 201 });
}
