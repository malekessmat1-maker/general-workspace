import "server-only";
import { siteUrl } from "@/lib/site";
import { serverRpc } from "@/lib/supabase/server";
import { byokSecret, decryptKey } from "./byok";
import { createClaudeClient, createLiveClaude, type ClaudeClient } from "./client";
import { claudeConfig } from "./config";
import { createMockClaude, mockTranscript } from "./mock";
import { getStorage } from "@/lib/storage";
import { getBoxLauncher } from "@/lib/box";
import { createClaudeService, type ByokLookup, type ClaudeService, type JobRow, type PreviewSaver, type StepHook, type Transcriber } from "./service";
import { createSupabaseClaudeStore, notInstalled } from "./supabase-store";
import { epochConfig, epochHook } from "@/lib/epoch/server";
import { recordStep } from "@/lib/ops/metrics";
import { spanMs } from "@/lib/ops/metrics-core";
import { after } from "next/server";
import { rewrite } from "@/lib/rewrite/rewrite";
import { getRenderService, renderUnavailable } from "@/lib/render/server";
import { planFinished } from "@/lib/training/server";

/** When this Worker last asked Era Box to start a render container (one prewarm per 30 s is plenty). */
let lastRenderWarm = 0;

/**
 * Each step's metrics; and once the transcript is in (the plan takes a few seconds more), a render container is
 * started, so the render the customer asks for next lands on a started one (Era Box keeps it for about two minutes).
 */
const onStep: StepHook = async (ev) => {
  if (ev.step === "transcribe" && ev.ok && Date.now() - lastRenderWarm > 30_000) {
    lastRenderWarm = Date.now();
    void getBoxLauncher().warm?.("render").catch(() => undefined);
  }
  await recordStep(ev);
};

/**
 * The customer's own key, if they saved one and their plan includes it. It goes straight to
 * api.anthropic.com (never through ANTHROPIC_BASE_URL, which may be Era's gateway). Under
 * MOCK_CLAUDE the mock answers, so previews never spend a customer's key.
 */
const byokLookup: ByokLookup = async (userId) => {
  let saved: { ciphertext: string; usable: boolean } | null;
  try {
    saved = await serverRpc<{ ciphertext: string; usable: boolean } | null>("server_claude_byok_get", { p_user_id: userId });
  } catch (err) {
    if (notInstalled(err)) return null; // BYOK migration not applied yet
    throw err;
  }
  if (!saved?.usable) return null;
  const secret = byokSecret();
  const key = secret ? decryptKey(saved.ciphertext, secret, userId) : null;
  if (!key) return { refuse: "it can't be read right now; save it again in Settings" };
  const client: ClaudeClient = claudeConfig().mode === "mock" ? createMockClaude() : createLiveClaude(key, undefined);
  return client;
};

/** Where the job reaches Era: this deployment's own URL (a preview answers for its own jobs). */
function callbackBase(): string {
  if (process.env.VERCEL_ENV !== "production" && process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return siteUrl();
}

/** Footage is transcribed in Era Box (a Vercel Sandbox or a Docker container, src/lib/box); under MOCK_CLAUDE a fixed transcript stands in, with no sandbox. */
const transcriber: Transcriber = async (job, token) => {
  if (claudeConfig().mode === "mock") return { sandbox: "mock", result: { ok: true, transcript: mockTranscript((job.input.clips ?? []).map((c) => c.name)) } };
  const started = await getBoxLauncher().start({ kind: "transcribe", id: job.id, token, baseUrl: callbackBase() });
  return { sandbox: started.sandbox };
};

/** Preview stills live next to the customer's results: results/<user>/claude/<job>/still-<n>.jpg. */
export const previewKey = (userId: string, jobId: string, index: number) => `results/${userId}/claude/${jobId}/still-${index}.jpg`;
const savePreview: PreviewSaver = async (job, index, jpeg) => {
  const storage = getStorage();
  if (!storage) throw new Error("storage isn't configured");
  const key = previewKey(job.user_id, job.id, index);
  await storage.put(key, jpeg, "image/jpeg");
  return key;
};

/** The customer's words turned into a brief that fits their recording, for the accounts the route let in. */
const rewriteJob = (job: JobRow) =>
  rewrite(
    {
      type: job.job_type === "revision" ? "revision" : "export", prompt: job.input.prompt, transcript: job.input.transcript,
      seconds: job.input.durationSeconds, clips: job.input.clips?.length, styleIsSet: Boolean(job.input.dna || job.input.reference || job.input.epoch?.style),
    },
    { take: async (cap) => (await serverRpc<{ ok: boolean }>("server_assistant_llm_take", { p_cap: cap }))?.ok === true },
  );

let cached: { key: string; service: ClaudeService } | null = null;

/** The Claude service, or null when Claude is off (no key and MOCK_CLAUDE isn't "true"). */
export function getClaudeService(): ClaudeService | null {
  const config = claudeConfig();
  const epoch = epochConfig();
  const key = `${config.mode === "live" ? `live:${config.baseURL ?? ""}` : config.mode}|${epoch ? `${epoch.url}|${epoch.mode}` : "no-epoch"}`;
  if (cached?.key === key) return cached.service;
  const client = createClaudeClient(config);
  if (!client) return null;
  cached = { key, service: createClaudeService({ store: withEditMetrics(createSupabaseClaudeStore(serverRpc)), client, byok: byokLookup, transcriber, savePreview, epoch: epochHook(), onStep, rewrite: rewriteJob }) };
  return cached.service;
}

/** For /admin: which mode Claude runs in, without exposing the key. */
export function claudeHealth() {
  const config = claudeConfig();
  return {
    mode: config.mode,
    reason: config.mode === "off" ? config.reason : null,
    baseURL: config.mode === "live" ? config.baseURL ?? "default (api.anthropic.com)" : null,
    byok: byokSecret() ? "on" : "off (BYOK_ENCRYPTION_KEY not set)",
  };
}

export const claudeRpc = serverRpc;

/**
 * Renders a plan that just finished, ahead of the customer asking (render/service.ts, prerender): after the
 * response where Next allows it, else in the background. ERA_RENDER_AHEAD=0 turns it off.
 */
function renderAhead(job: JobRow): void {
  if (process.env.ERA_RENDER_AHEAD === "0" || job.status !== "succeeded" || job.job_type === "analysis") return;
  if (claudeConfig().mode === "mock" || renderUnavailable()) return;
  const run = async () => {
    // Not ahead of a team's brand-rule check: the customer sees the rules it breaks first (lib/teams/gate.ts).
    const { brandGate } = await import("@/lib/teams/gate");
    if (await brandGate(job.user_id, job.id)) return console.log(`[render-ahead] ${job.id}: skipped (brand rules)`);
    const r = await getRenderService().prerender(job.user_id, job);
    if (!r.started) console.log(`[render-ahead] ${job.id}: ${r.reason}`);
  };
  try {
    after(run);
  } catch {
    void run();
  }
}

/**
 * Records each export's whole run (created → finished, so queueing, transcription and planning) when it finishes, for
 * /admin/status and the slow/failed alerts (lib/ops/metrics.ts). Revisions and analyses aren't edits of footage.
 */
function withEditMetrics(store: ReturnType<typeof createSupabaseClaudeStore>): ReturnType<typeof createSupabaseClaudeStore> {
  return {
    ...store,
    async finishJob(args) {
      const job = await store.finishJob(args);
      const fresh = job.finished_at ? Date.now() - Date.parse(job.finished_at) < 60_000 : false;
      const ms = spanMs(job.created_at, job.finished_at);
      if (fresh) renderAhead(job);
      // Era's own editing engine learns from what customers keep and change (only for those who allow it).
      if (fresh) planFinished(job, args.usage.input_tokens + args.usage.output_tokens > 0 || args.costUsd > 0);
      if (fresh && ms !== null && job.job_type === "export") {
        const clips = job.input.clips?.length ?? (job.input.media ? 1 : undefined);
        await recordStep({ step: "edit", job: job.id, ms, ok: job.status === "succeeded", error: job.status === "succeeded" ? null : job.error, clips });
      }
      return job;
    },
  };
}
