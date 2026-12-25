import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { createClaudeClient } from "@/lib/claude/client";
import { claudeConfig } from "@/lib/claude/config";
import { HAIKU } from "@/lib/claude/models";
import { responseText } from "@/lib/claude/prompt";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { planFeatureAllowed } from "@/lib/plan-access";
import { includedWith } from "@/lib/plan-features";
import { engineOn } from "@/lib/engines/flags";
import { voiceGate } from "@/lib/engines/voice";
import { MAX_PLAN_PROMPT, parseStudioPlan, planRequest, rulePlan, type StudioPlan } from "@/lib/studio/plan";

export const maxDuration = 30;

const bodySchema = z.object({
  prompt: z.string().trim().min(1).max(20_000),
  hasFootage: z.boolean().default(false),
  aspect: z.string().max(8).optional(),
});

const PLAN_TIMEOUT_MS = 12_000;

/**
 * POST /api/studio/plan: which of Era's tools one prompt needs (edit, AI clips, voiceover), so the composer never
 * asks for a mode. A small, structured AI call on the fast model; the word rules answer when it's off, slow or wrong.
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

  let plan: StudioPlan | null = null;
  let source: "ai" | "rules" = "rules";
  const config = claudeConfig();
  if (config.mode === "live") {
    const client = createClaudeClient(config);
    try {
      const message = await Promise.race([
        client!.send(planRequest(HAIKU, prompt.slice(0, MAX_PLAN_PROMPT), ctx)),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), PLAN_TIMEOUT_MS)),
      ]);
      plan = parseStudioPlan(responseText(message), ctx);
      if (plan) source = "ai";
    } catch (err) {
      console.info(JSON.stringify({ evt: "studio_plan_fallback", reason: (err as Error).message?.slice(0, 80) }));
    }
  }
  plan ??= rulePlan(prompt, ctx);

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
