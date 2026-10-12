import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getLook, looks } from "@/content/looks";
import { durationsFor, getOutput, outputCredits } from "@/lib/credits";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { notifyOps } from "@/lib/notify";
import { currentUser } from "@/lib/supabase/server";
import { getVideoService } from "@/lib/video/config";
import { checkReferences, clientRequestIdSchema, referenceSchema } from "@/lib/video/requests";
import { publicJob } from "@/lib/video/status";

const lookIds = looks.map((l) => l.id) as [string, ...string[]];

const bodySchema = z.object({
  clientRequestId: clientRequestIdSchema,
  output: z.enum(["motion", "graphic"]),
  prompt: z.string().trim().min(3, "Describe what you want in a few words.").max(4000),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]),
  durationSeconds: z.number().int(),
  lookId: z.enum(lookIds).nullable().optional(),
  visuals: z.enum(["graphics", "mixed"]).optional(),
  narration: z.boolean().optional(),
  music: z.boolean().optional(),
  references: z.array(referenceSchema).max(20).default([]),
});

function projectRef(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "ERA-" + Array.from(randomBytes(6), (b) => alphabet[b % alphabet.length]).join("");
}

/**
 * Starts a generated video. Pricing, ownership of reference images and the
 * per-customer limits are all checked here and in the database; the browser
 * never talks to the video provider.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "video-jobs", 10);
  if (limited) return limited;

  const user = await currentUser();
  if (!user) return jsonError(401, "Log in to create a video.", { code: "auth_required" });
  const service = getVideoService();
  if (!service) return jsonError(503, "Instant generation isn't switched on yet.", { code: "provider_off" });

  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 16_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, body.error.issues[0]?.message ?? "Invalid request.");
  const d = body.data;

  if (!durationsFor(d.output).includes(d.durationSeconds)) return jsonError(400, `Choose a supported length: ${durationsFor(d.output).join(", ")} seconds.`);
  const refs = await checkReferences(user.id, d.references);
  if (!refs.ok) return jsonError(refs.status, refs.message);

  const look = getLook(d.lookId);
  const credits = outputCredits(d.output, d.durationSeconds);
  const title = `${getOutput(d.output).prefix} · ${d.prompt.replace(/\s+/g, " ").slice(0, 70)}`.slice(0, 140);
  const multiScene = d.output === "motion";

  let outcome;
  try {
    outcome = await service.request({
      userId: user.id,
      projectRef: projectRef(),
      clientRequestId: d.clientRequestId,
      prompt: d.prompt,
      title,
      credits,
      references: refs.refs,
      options: {
        output: d.output,
        aspect: d.aspect,
        durationSeconds: d.durationSeconds,
        ...(multiScene ? { visuals: d.visuals, narration: d.narration, music: d.music } : {}),
        ...(look ? { brand: { visualStyle: `${look.name}: ${look.vibe}` } } : {}),
      },
    });
  } catch (err) {
    console.error("[video-jobs] create failed:", (err as Error).message);
    return jsonError(500, "We couldn't start your video. Please try again.");
  }
  if (!outcome.ok) return jsonError(outcome.status, outcome.message, { code: outcome.code, balance: outcome.balance, required: outcome.required });
  if (!outcome.duplicate) await notifyOps(`New generated video ${outcome.job.projectRef}`, `${user.email ?? user.id}\n${title}\n\n${credits} credits`, outcome.job.projectRef);
  return NextResponse.json({ ref: outcome.job.projectRef, credits: outcome.job.credits, job: publicJob(outcome.job) }, { status: outcome.duplicate ? 200 : 201 });
}
