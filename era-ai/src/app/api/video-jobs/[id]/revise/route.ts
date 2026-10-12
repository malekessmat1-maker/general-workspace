import { NextResponse } from "next/server";
import { z } from "zod";
import { REVISION_CREDITS } from "@/lib/credits";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { loadOwnedJob } from "@/lib/video/access";
import { getVideoService } from "@/lib/video/config";
import { checkReferences, clientRequestIdSchema, referenceSchema } from "@/lib/video/requests";
import { publicJob } from "@/lib/video/status";

const bodySchema = z.object({
  clientRequestId: clientRequestIdSchema,
  prompt: z.string().trim().min(3, "Describe the change in a few words.").max(2000),
  references: z.array(referenceSchema).max(20).default([]),
});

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
  const service = getVideoService();
  if (!service) return jsonError(503, "Edits aren't switched on yet.", { code: "provider_off" });

  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 8_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");
  const refs = await checkReferences(found.account.id, body.data.references);
  if (!refs.ok) return jsonError(refs.status, refs.message);

  let outcome;
  try {
    outcome = await service.revise({
      userId: found.account.id,
      parentJobId: found.job.id,
      prompt: body.data.prompt,
      references: refs.refs,
      credits: REVISION_CREDITS,
      clientRequestId: body.data.clientRequestId,
      title: found.job.prompt.slice(0, 140),
    });
  } catch (err) {
    console.error("[video-jobs] revise failed:", (err as Error).message);
    return jsonError(500, "We couldn't start that edit. Please try again.");
  }
  if (!outcome.ok) return jsonError(outcome.status, outcome.message, { code: outcome.code, balance: outcome.balance, required: outcome.required });
  return NextResponse.json({ job: publicJob(outcome.job), credits: outcome.job.credits }, { status: outcome.duplicate ? 200 : 201 });
}
