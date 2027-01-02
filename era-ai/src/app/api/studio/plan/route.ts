import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { planFeatureAllowed } from "@/lib/plan-access";
import { includedWith } from "@/lib/plan-features";
import { engineOn } from "@/lib/engines/flags";
import { voiceGate } from "@/lib/engines/voice";
import { rulePlan } from "@/lib/studio/plan";

export const maxDuration = 30;

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(20_000),
  hasFootage: z.boolean().default(false),
  aspect: z.string().max(8).optional(),
});

/**
 * POST /api/studio/plan: which of Era's tools one prompt needs (edit, AI clips, voiceover), so the composer never
 * asks for a mode. Word rules answer; nothing is sent to an AI provider.
 * Starts nothing and charges nothing: the steps run through their own endpoints (and their own checks) afterwards.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const limited = limit(req, "studio-plan", 20);
  if (limited) return limited;
  const account = await getAccount();
  if (!account) return jsonError(401, "Log in first.", { code: "auth_required" });
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 100_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, "Describe what you want.");
  const { prompt, hasFootage, aspect } = parsed.data;
  const ctx = { hasFootage, aspect: aspect ?? null };

  // The word rules answer. The request is not sent to any AI provider.
  const plan = rulePlan(prompt, ctx);
  const source = "rules" as const;

  const voiceover = await planFeatureAllowed(account, "voice").catch(() => false);

  // Rushes 7.3 engines, each only when the owner switched it on (lib/engines/flags.ts). Both are advice for the
  // composer: nothing is started or charged here.
  //   preflight  at most one question, only when a wrong guess would ruin the edit (the footage isn't measured yet,
  //              so only what the words leave open is asked)
  //   voicegate  whether Era may narrate without being asked: pure AI video (AI clips, no footage) is narrated
  const extra: Record<string, unknown> = {};
  if (engineOn("preflight")) {
    const { questionsFor } = await import("@/lib/engines/director");
    extra.questions = questionsFor(prompt, { aspect: aspect ?? "9:16", footage: null });
  }
  if (engineOn("voicegate")) {
    const gate = hasFootage
      ? voiceGate({ clips: [{ seconds: 60, words: null }] })
      : voiceGate({ clips: plan.aiClips.map((c) => ({ seconds: c.seconds, ai: true })), requiresVoiceover: Boolean(plan.voiceover) });
    extra.voiceGate = { mode: gate.mode, reason: gate.reason, placement: gate.placement };
  }
  return NextResponse.json(
    { plan, source, voiceover: { allowed: voiceover, note: voiceover ? null : `${includedWith("voice")} Era will skip the voiceover.` }, ...extra },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
