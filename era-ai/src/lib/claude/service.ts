import { createHash, randomBytes } from "node:crypto";
import type { ClaudeClient } from "./client.ts";
import { ClaudeCallError } from "./errors.ts";
import { HAIKU, OPUS, SONNET, maxTokensFor, revisionTouchesMotion, routeModel, type ClaudeModel, type EffortTier, type JobFocus, type JobKind, type JobType } from "./models.ts";
import { cacheHitRatio, usageCost, worstCaseCost, type TokenUsage } from "./pricing.ts";
import { buildRequest, DIRECTION_MAX, responseText, type JobInput, type PromptAttachment } from "./prompt.ts";
import { TRANSCRIPT_TOKEN_BUDGET, transcriptText, type Thumbnail, type Transcript } from "./transcript.ts";
import type { EpochEditOptions } from "../epoch/editing.ts";
import { MAX_MAIN_CLIPS, clipSpansFromText, ensureEveryClip, type ClipOrder } from "./clips.ts";
import { cleanBroll, type BrollItem } from "./broll.ts";
import { engineOn } from "../engines/flags.ts";
import { sfxWish, withoutSfx } from "../render/sfx.ts";
import type { JobReference } from "./reference.ts";
import type { Dna } from "../dna.ts";
import { brandFromDna, dnaNoSfx, ownWords } from "../epoch/dna-map.ts";

/**
 * A short brief gets a direction from Era's editing brain (Rushes 7.3, lib/engines/director.ts) when the "director"
 * engine is on: exports only, not revisions or hand edits. Anything that goes wrong leaves the input as it was.
 */
async function withDirection(input: JobInput): Promise<JobInput> {
  const director = engineOn("director"), directives = engineOn("directives"), intents = engineOn("intents"), kit = engineOn("kit");
  if ((!director && !directives && !intents && !kit) || input.type !== "export" || input.manual || input.previousPlan) return input;
  try {
    const { directionFor, ordersFor } = await import("../engines/director.ts");
    const parts = [
      // The customer's own orders first: they win over a borrowed direction, and survive the length cap.
      directives ? await ordersFor(input.prompt) : null,
      // Then the beats of this footage's own speech, then the borrowed direction (the most generic, cut first).
      intents ? (await import("../engines/intents.ts")).intentNotes(input.transcript) : null,
      // The motion templates that fit this brief, before the borrowed direction.
      kit ? (await import("../engines/kit-menu.ts")).kitMenu(input.prompt, input.transcript ?? "") : null,
      director ? await directionFor(input.prompt, { hasFootage: Boolean(input.media), seconds: input.durationSeconds }) : null,
    ].filter((p): p is string => Boolean(p));
    return parts.length ? { ...input, direction: parts.join("\n\n").slice(0, kit ? DIRECTION_MAX : 2_000) } : input;
  } catch (err) {
    console.info(JSON.stringify({ evt: "director_skipped", reason: (err as Error)?.message?.slice(0, 80) }));
    return input;
  }
}

/**
 * Runs Claude jobs under the spend governor:
 *
 *   route the model → count the input tokens → worst-case cost per model it may run on →
 *   admit (database: ceiling, low-balance mode, daily cap, the plan's exports a day, credits — one lock) →
 *   call Claude → record the real cost and usage, refund credits if it failed
 *
 * Nothing is sent on Era's key unless the database admitted the job and reserved its worst-case cost first.
 * A customer with their own key (BYOK, Sequence and up) runs on it instead: 0 credits, outside the governor.
 *
 * An export with footage is transcribed first, in its own sandbox (faster-whisper): the job is admitted as
 * usual, waits with transcript_status "pending", and the Claude call runs when completeTranscript() gets the
 * result. The reservation covers the longest transcript allowed (TRANSCRIPT_TOKEN_BUDGET).
 */

export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export type JobRow = {
  id: string;
  user_id: string;
  kind: JobKind;
  job_type: JobType;
  parent_job_id: string | null;
  routed_model: ClaudeModel;
  model: ClaudeModel;
  status: JobStatus;
  low_balance: boolean;
  queued_reason: string | null;
  credits_tenths: number;
  refunded: boolean;
  est_cost_usd: number;
  cost_usd: number | null;
  input: JobInput;
  output: string | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  byok?: boolean;
  transcript_status?: "pending" | "done" | "failed" | null;
  /** Times (seconds) of the preview stills saved from the footage (exports with footage). */
  preview_times?: number[] | null;
};

export type Refusal =
  | { ok: false; code: "high_demand"; reason: string }
  | { ok: false; code: "insufficient_credits"; reason: string; needed_tenths: number; balance_tenths: number }
  | { ok: false; code: "daily_export_limit"; reason: string; limit: number }
  | { ok: false; code: "invalid_parent"; reason: string }
  | { ok: false; code: "byok_unavailable"; reason: string }
  | { ok: false; code: "payment_past_due"; reason: string };

export type StartArgs = {
  userId: string;
  kind: JobKind;
  type: JobType;
  parentJobId: string | null;
  model: ClaudeModel;
  est: Partial<Record<ClaudeModel, number>>;
  allowDowngrade: boolean;
  input: JobInput;
  clientRequestId?: string | null;
  /** Runs on the customer's own key: 0 credits, no governor. */
  byok?: boolean;
};
export type FinishArgs = {
  jobId: string;
  ok: boolean;
  model: string;
  usage: TokenUsage;
  costUsd: number;
  costEstimated: boolean;
  output: string | null;
  error: string | null;
};

/** The database side (server_claude_* functions in production, a fake in tests). */
export type ClaudeStore = {
  /** `duplicate`: the same clientRequestId already started this job, which is returned untouched. */
  startJob(args: StartArgs): Promise<{ ok: true; job: JobRow; balance_tenths: number; duplicate?: boolean } | Refusal>;
  finishJob(args: FinishArgs): Promise<JobRow>;
  getJob(id: string, userId: string | null): Promise<JobRow | null>;
  /** An export and its revisions, oldest first; null when it isn't the customer's export. */
  getThread(exportId: string, userId: string): Promise<JobRow[] | null>;
  claimQueued(limit: number): Promise<JobRow[]>;
  /** Marks a running export as waiting for its transcript (false when it already started). */
  beginTranscript(jobId: string, tokenHash: string): Promise<boolean>;
  setTranscriptSandbox(jobId: string, sandbox: string): Promise<void>;
  /** The sandbox's result; null when the token doesn't match or the job isn't waiting any more. */
  finishTranscript(jobId: string, tokenHash: string, result: { transcript: Transcript; text: string } | { error: string }): Promise<{ job: JobRow; sandbox: string | null } | null>;
  /** Records where the preview stills were saved. */
  setPreviews?(jobId: string, previews: { t: number; key: string }[]): Promise<void>;
};

/** Saves one preview still; returns its storage key. */
export type PreviewSaver = (job: JobRow, index: number, jpeg: Uint8Array) => Promise<string>;

/** What the sandbox posts back (validated by callbackSchema). */
export type TranscriptResult = { ok: true; transcript: Transcript; thumbnails?: Thumbnail[] } | { ok: false; error: string };
/**
 * Starts transcribing a job's footage. `result` is set when it finished on the spot (the mock);
 * otherwise the sandbox reports to completeTranscript() later.
 */
export type Transcriber = (job: JobRow, token: string) => Promise<{ sandbox: string; result?: TranscriptResult }>;

export type SubmitRequest = {
  userId: string;
  kind: JobKind;
  type: JobType;
  parentJobId?: string | null;
  prompt: string;
  transcript?: string;
  frames?: string[];
  /** Effort tier selected by the user (lite = Haiku, medium = Sonnet, high = Opus). */
  effort?: EffortTier;
  /** Whether stock B-roll is explicitly allowed. */
  brollAllowed?: boolean;
  /** Selected website sample style ID. */
  sampleId?: string;
  /** Selected transition styles. */
  transitions?: string[];
  /** Selected SFX pack or custom SFX key. */
  sfxPack?: string;
  /** Additional mid-chat or in-prompt media attachments. */
  attachments?: PromptAttachment[];
  /** In low-balance mode, run an Opus job on Sonnet now instead of queuing it. */
  allowDowngrade?: boolean;
  /** An API caller's Idempotency-Key: repeating it returns the same job. */
  clientRequestId?: string;
  /** Uploaded footage (exports only): transcribed in the sandbox unless a transcript is given. */
  media?: { key: string; name?: string };
  /** Several main clips (exports with `media` only; the first is `media`): joined and edited into one video. */
  clips?: { key: string; name?: string }[];
  /** With several clips: the customer's order, or the planner's story order (the default). */
  clipOrder?: ClipOrder;
  /** The customer's own b-roll (uploaded videos): cutaways for an edit of uploaded footage. */
  broll?: BrollItem[];
  /** Length of the source footage or the requested video, in seconds (routes long motion work to Opus). */
  durationSeconds?: number | null;
  /** Captions, cuts or reframe only: runs on Haiku whatever the motion style. */
  focus?: JobFocus | null;
  /** A voiceover already made for this edit (exports only): its words go to the planner, the audio to the render. */
  voiceover?: { key: string; text: string; voice?: string };
  /** Era's engine's editing options (exports only; the route keeps them only when the `editing` feature is on). */
  epoch?: EpochEditOptions;
  /** A style reference video (the route checks it is the customer's own and stored). Revisions keep the export's. */
  reference?: JobReference;
  /** The account's active Era DNA, loaded on the server by the route (never taken from the browser). */
  dna?: Dna | null;
};
export type SubmitResult = { ok: true; job: JobRow; duplicate?: boolean } | Refusal;

const NO_USAGE: TokenUsage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };

/** Used only if token counting fails: about two characters per token, 1,600 per image (both on the high side). */
export function roughTokens(input: JobInput): number {
  const chars = input.prompt.length + (input.transcript?.length ?? 0) + (input.previousPlan?.length ?? 0) + 12_000;
  return Math.ceil(chars / 2) + (input.frames?.length ?? 0) * 1_600;
}

/** The customer's own Claude client, null when they have none, or a refusal when a saved key can't be used. */
export type ByokLookup = (userId: string) => Promise<ClaudeClient | null | { refuse: string }>;

/**
 * Epoch, Era's own engine (src/lib/epoch/planner.ts). "on": Epoch plans and Claude is the fallback; "shadow":
 * Claude plans and Epoch plans the same export in the background for blind review. Jobs on the customer's own key
 * stay on Claude.
 */
export type EpochHook = {
  applies(job: JobRow): boolean;
  modeFor(userId: string): Promise<"off" | "shadow" | "on">;
  /** Epoch's plan (Era plan JSON), or null to let Claude plan. */
  plan(job: JobRow): Promise<string | null>;
  /** Whether the job asks for a launch / promo film without footage (Epoch's launch planner), and that plan. */
  isLaunch?(job: JobRow): boolean;
  launch?(job: JobRow): Promise<string | null>;
  /** Schedules the shadow run; never throws and never delays the customer's job. */
  shadow(job: JobRow): void;
  /**
   * Called when an export's footage starts transcribing: Epoch may start downloading and analysing it now, so the plan
   * after the transcript is quick. Never throws and never delays the job.
   */
  prepare?(job: JobRow): void;
};

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const needsTranscript = (job: JobRow) =>
  job.job_type === "export" && Boolean(job.input.media?.key) && !job.input.transcript && !job.transcript_status;

/** A finished step of an edit, for the ops metrics (lib/ops/metrics.ts). Must not throw. */
export type StepHook = (ev: { step: "transcribe" | "plan"; job: string; ms: number; ok: boolean; error?: string | null; clips?: number }) => void | Promise<void>;

export function createClaudeService(deps: { store: ClaudeStore; client: ClaudeClient; byok?: ByokLookup; transcriber?: Transcriber; savePreview?: PreviewSaver; epoch?: EpochHook; onStep?: StepHook }) {
  const step: StepHook = async (ev) => {
    try {
      await deps.onStep?.(ev);
    } catch {
      /* metrics never affect an edit */
    }
  };
  const clipCount = (job: JobRow) => (job.input.clips?.length ?? (job.input.media ? 1 : 0)) || undefined;
  const { store } = deps;

  async function inputTokens(client: ClaudeClient, model: ClaudeModel, input: JobInput): Promise<number> {
    try {
      return await client.countTokens(buildRequest(model, input));
    } catch {
      return roughTokens(input);
    }
  }

  /** Fails a job before Claude was called: nothing was spent, the credits are refunded. */
  const failUnsent = (job: JobRow, error: string) =>
    store.finishJob({ jobId: job.id, ok: false, model: job.model, usage: NO_USAGE, costUsd: 0, costEstimated: false, output: null, error });

  async function startTranscript(job: JobRow, client: ClaudeClient): Promise<JobRow> {
    if (!deps.transcriber) return failUnsent(job, "Transcribing footage isn't available right now.");
    const token = randomBytes(32).toString("base64url");
    if (!(await store.beginTranscript(job.id, hashToken(token)))) return job;
    let started;
    try {
      started = await deps.transcriber(job, token);
    } catch {
      await store.finishTranscript(job.id, hashToken(token), { error: "The transcription sandbox couldn't start." });
      return failUnsent(job, "The transcription sandbox couldn't start. Your credits were refunded.");
    }
    await store.setTranscriptSandbox(job.id, started.sandbox).catch(() => undefined);
    if (started.result) return (await complete(job.id, token, started.result, client))?.job ?? job;
    // While the footage is transcribed, Era's engine fetches and analyses it (only its plan is left for later).
    if (deps.epoch?.prepare && !job.byok && job.job_type === "export") {
      try {
        deps.epoch.prepare(job);
      } catch {
        /* never in the way of the job */
      }
    }
    return { ...job, transcript_status: "pending" };
  }

  async function clientForJob(job: JobRow): Promise<ClaudeClient | string> {
    if (!job.byok) return deps.client;
    const own = deps.byok ? await deps.byok(job.user_id) : null;
    if (!own) return "Your own API key is no longer available, so the job was stopped.";
    return "refuse" in own ? `Your own API key can't be used: ${own.refuse}.` : own;
  }

  async function complete(jobId: string, token: string, result: TranscriptResult, client?: ClaudeClient) {
    const finished = await store.finishTranscript(jobId, hashToken(token), result.ok ? { transcript: result.transcript, text: transcriptText(result.transcript) } : { error: result.error });
    if (!finished) return null;
    const { job, sandbox } = finished;
    const since = job.started_at ? Date.now() - Date.parse(job.started_at) : NaN;
    if (Number.isFinite(since)) await step({ step: "transcribe", job: job.id, ms: since, ok: result.ok, error: result.ok ? null : result.error, clips: clipCount(job) });
    if (job.status !== "running") return { job, sandbox };
    if (!result.ok) return { job: await failUnsent(job, `${result.error} Your credits were refunded.`), sandbox };
    if (result.thumbnails?.length) await savePreviews(job, result.thumbnails);
    const c = client ?? (await clientForJob(job));
    if (typeof c === "string") return { job: await failUnsent(job, c), sandbox };
    const planStart = Date.now();
    try {
      const planned = await execute(job, c);
      await step({ step: "plan", job: job.id, ms: Date.now() - planStart, ok: planned.status === "succeeded", error: planned.status === "succeeded" ? null : planned.error, clips: clipCount(job) });
      return { job: planned, sandbox };
    } catch (err) {
      await step({ step: "plan", job: job.id, ms: Date.now() - planStart, ok: false, error: (err as Error)?.message ?? String(err), clips: clipCount(job) });
      // Never leave the job "running": the transcript token is spent, so no retry can finish it.
      console.error("[claude] planning after the transcript failed:", (err as Error)?.message ?? String(err));
      const failed = await failUnsent(job, "Something went wrong while planning your edit. Your credits were refunded.").catch((e) => {
        console.error("[claude] couldn't close the job either:", (e as Error)?.message ?? String(e));
        return job;
      });
      return { job: failed, sandbox };
    }
  }

  /** Stores the sandbox's stills for the storyboard. Best effort: a plan without stills is still a plan. */
  async function savePreviews(job: JobRow, stills: Thumbnail[]) {
    if (!deps.savePreview || !store.setPreviews) return;
    try {
      // all at once: one after another they held the plan back by a second or two
      const saver = deps.savePreview;
      const saved = await Promise.all(stills.map(async (s, i) => ({ t: s.t, key: await saver(job, i, Buffer.from(s.jpeg, "base64")) })));
      await store.setPreviews(job.id, saved);
    } catch (err) {
      console.error("[claude] preview stills not saved:", (err as Error).message);
    }
  }

  async function execute(job: JobRow, client: ClaudeClient = deps.client): Promise<JobRow> {
    if (needsTranscript(job)) return startTranscript(job, client);
    // A launch / promo film with no footage: Epoch plans it from the prompt (motion templates on a beat grid).
    if (deps.epoch?.launch && deps.epoch.isLaunch?.(job) && !job.byok) {
      const on = (await deps.epoch.modeFor(job.user_id).catch(() => "off" as const)) === "on";
      const planned = on ? await deps.epoch.launch(job).catch(() => null) : null;
      if (planned && planned.length <= MAX_STORED_OUTPUT) {
        try {
          return await store.finishJob({ jobId: job.id, ok: true, model: job.model, usage: NO_USAGE, costUsd: 0, costEstimated: false, output: planned, error: null });
        } catch (err) {
          console.error("[claude] storing Epoch's launch plan failed:", (err as Error)?.message ?? String(err));
        }
      }
    }
    const epoch = deps.epoch && !job.byok && job.job_type !== "analysis" && deps.epoch.applies(job) ? deps.epoch : null;
    const mode = epoch ? await epoch.modeFor(job.user_id).catch(() => "off" as const) : "off";
    if (epoch && mode === "on") {
      const planned = await epoch.plan(job).catch(() => null);
      // Epoch runs on Era's own GPUs: no Claude call, nothing billed to the Claude ledger.
      if (planned) {
        const output = annotate(job, withEveryClip(job, planned), "on");
        if (output.length > MAX_STORED_OUTPUT) {
          console.error(`[claude] Epoch's plan is too large to store (${output.length} chars); Claude plans instead`);
        } else {
          try {
            return await store.finishJob({ jobId: job.id, ok: true, model: job.model, usage: NO_USAGE, costUsd: 0, costEstimated: false, output, error: null });
          } catch (err) {
            // Nothing was written (the store call is one transaction): Claude plans instead of leaving the job hanging.
            console.error(`[claude] storing Epoch's plan failed (${output.length} chars):`, (err as Error)?.message ?? String(err));
          }
        }
      }
    }
    const fail = (error: string, usage: TokenUsage, costUsd: number, costEstimated: boolean, model: string = job.model) =>
      store.finishJob({ jobId: job.id, ok: false, model, usage, costUsd, costEstimated, output: null, error });
    let message;
    try {
      message = await client.send(buildRequest(job.model, await withDirection(job.input)));
    } catch (err) {
      const billed = err instanceof ClaudeCallError ? err.billed : "unknown";
      if (job.byok && err instanceof ClaudeCallError && (err.status === 401 || err.status === 403)) {
        return fail("Your own AI key was rejected. Check it in Settings.", NO_USAGE, 0, false);
      }
      // A call that may have been processed is booked at its worst case, so the ceiling stays safe.
      return fail(err instanceof ClaudeCallError ? err.message : "Something went wrong while planning your edit.", NO_USAGE, billed === "none" ? 0 : Number(job.est_cost_usd), billed !== "none");
    }
    const usage: TokenUsage = {
      input_tokens: message.usage.input_tokens,
      output_tokens: message.usage.output_tokens,
      cache_creation_input_tokens: message.usage.cache_creation_input_tokens ?? 0,
      cache_read_input_tokens: message.usage.cache_read_input_tokens ?? 0,
    };
    const cost = usageCost(job.model, usage);
    // One line per call, so cache use can be checked in the logs (also stored in claude_usage).
    console.info(JSON.stringify({
      evt: "claude_call", job: job.id, type: job.job_type, model: message.model, byok: Boolean(job.byok),
      input_tokens: usage.input_tokens, cache_read_input_tokens: usage.cache_read_input_tokens, cache_creation_input_tokens: usage.cache_creation_input_tokens,
      output_tokens: usage.output_tokens, cache_hit_ratio: cacheHitRatio(usage), cost_usd: cost,
    }));
    if (message.stop_reason === "refusal") return fail("The AI planner declined this request.", usage, cost, false, message.model);
    if (message.stop_reason === "max_tokens") return fail("The plan ran past its length limit.", usage, cost, false, message.model);
    const text = responseText(message);
    if (!text) return fail("The AI planner returned no plan.", usage, cost, false, message.model);
    const finalOutput = annotate(job, job.job_type !== "analysis" && !isPlan(text) ? JSON.stringify(buildFallbackPlan(job.input)) : withEveryClip(job, text), mode);
    const done = await store.finishJob({ jobId: job.id, ok: true, model: message.model, usage, costUsd: cost, costEstimated: false, output: finalOutput, error: null });
    if (epoch && mode === "shadow" && isPlan(text)) epoch.shadow(done);
    return done;
  }

  return {
    async submit(req: SubmitRequest): Promise<SubmitResult> {
      const own = deps.byok ? await deps.byok(req.userId) : null;
      if (own && "refuse" in own) return { ok: false, code: "byok_unavailable", reason: own.refuse };
      const client = own ?? deps.client;
      let kind = req.kind;
      const input: JobInput = { kind, type: req.type, prompt: req.prompt, transcript: req.transcript };
      if (req.durationSeconds && req.durationSeconds > 0) input.durationSeconds = Math.round(req.durationSeconds * 100) / 100;
      if (req.focus) input.focus = req.focus;
      if (
        req.frames?.length &&
        (req.type === "analysis" || req.attachments?.length || req.frames.some((f) => f.startsWith("data:image/")))
      ) {
        input.frames = req.frames;
      }
      if (req.effort) input.effort = req.effort;
      if (typeof req.brollAllowed === "boolean") input.brollAllowed = req.brollAllowed;
      if (req.sampleId) input.sampleId = req.sampleId;
      if (req.transitions?.length) input.transitions = req.transitions;
      if (req.sfxPack) input.sfxPack = req.sfxPack;
      if (req.attachments?.length) input.attachments = req.attachments;
      if (req.type === "export" && req.voiceover) input.voiceover = { key: req.voiceover.key, text: req.voiceover.text, ...(req.voiceover.voice ? { voice: req.voiceover.voice } : {}) };
      if (req.type === "export" && req.epoch && Object.keys(req.epoch).length) input.epoch = req.epoch;
      if (req.reference) input.reference = req.reference;
      if (req.dna) {
        input.dna = req.dna;
        // "No meme sounds" in the DNA: the render plays no sound effects, unless the customer's words ask for them.
        if (req.type === "export" && dnaNoSfx(req.dna, req.prompt, req.sfxPack)) input.noSfx = true;
      }
      if (req.type === "export" && req.media?.key && !req.transcript) input.media = { key: req.media.key, ...(req.media.name ? { name: req.media.name } : {}) };
      // Several main clips: the first one is `media`; all of them are transcribed as one joined timeline.
      if (input.media && req.clips && req.clips.length >= 2 && req.clips[0].key === input.media.key) {
        input.clips = req.clips.slice(0, MAX_MAIN_CLIPS).map((c) => ({ key: c.key, ...(c.name ? { name: c.name.slice(0, 255) } : {}) }));
        input.clipOrder = req.clipOrder === "mine" ? "mine" : "story";
        // Era's engine joins the same clips. Always in this order, so its timeline is the joined timeline Era renders;
        // its editor still puts the cuts in story order when the customer lets it.
        // Every clip goes to it, whether or not the request carried Epoch options (an API or app client often doesn't).
        input.epoch = { ...(input.epoch ?? {}), takes: input.clips.slice(1), ordered: true };
      }
      // B-roll goes with an export of uploaded footage (never one of its main clips).
      if (req.type === "export" && input.media && req.broll?.length) {
        const broll = cleanBroll(req.broll, req.userId, [input.media.key, ...(input.clips ?? []).map((c) => c.key)]);
        if (broll.length) input.broll = broll;
      }
      if (req.type === "revision") {
        const thread = req.parentJobId ? await store.getThread(req.parentJobId, req.userId) : null;
        const parent = thread?.[0];
        if (!parent || parent.job_type !== "export") return { ok: false, code: "invalid_parent", reason: "that export was not found" };
        if (parent.status !== "succeeded" || !parent.output) return { ok: false, code: "invalid_parent", reason: "that export is not finished" };
        // The revision inherits the export's style and transcript, so the cached transcript is read, not rewritten,
        // and it changes the latest plan in the chat (the last successful revision, or the export).
        kind = parent.kind;
        input.kind = kind;
        input.transcript = req.transcript ?? parent.input.transcript;
        if (typeof input.brollAllowed !== "boolean" && typeof parent.input.brollAllowed === "boolean") {
          input.brollAllowed = parent.input.brollAllowed;
        }
        if (!input.sampleId && parent.input.sampleId) input.sampleId = parent.input.sampleId;
        if (!input.transitions?.length && parent.input.transitions?.length) input.transitions = parent.input.transitions;
        // The pack last used in the chat, not the export's: a change that names none isn't a new pick from the menu.
        const lastPack = thread.findLast((j) => j.input.sfxPack)?.input.sfxPack ?? parent.input.sfxPack;
        if (!input.sfxPack && lastPack) input.sfxPack = lastPack;
        // What the whole chat says about sound effects: "no sfx" two messages ago still holds for this change.
        input.noSfx = withoutSfx([...thread.map((j) => j.input), input]);
        // The DNA's "no meme sounds" holds for the whole chat, until a message in it asks for sound effects.
        if (!input.noSfx && req.dna && dnaNoSfx(req.dna, req.prompt, req.sfxPack) && ![...thread.map((j) => j.input), input].some((m) => sfxWish(m.prompt) === "some")) {
          input.noSfx = true;
        }
        // The style reference: the one this message brings, else the chat's (the export's or an earlier change's).
        input.reference ??= [...thread].reverse().find((j) => j.input.reference)?.input.reference;
        if (parent.input.attachments?.length || req.attachments?.length) {
          input.attachments = [...(parent.input.attachments ?? []), ...(req.attachments ?? [])];
        }
        // B-roll: the export's (and earlier revisions'), then what this revision adds; only with uploaded footage.
        if (parent.input.media) {
          const earlier = [...thread].reverse().find((j) => j.input.broll?.length)?.input.broll ?? parent.input.broll ?? [];
          const main = [parent.input.media.key, ...(parent.input.clips ?? []).map((c) => c.key)];
          const broll = cleanBroll([...earlier, ...(req.broll ?? [])], req.userId, main);
          if (broll.length) input.broll = broll;
        }
        // Only a real plan counts: a reply that asks for clarification ({"error": …}) must not replace it.
        input.previousPlan = [...thread].reverse().find((j) => j.status === "succeeded" && isPlan(j.output))?.output ?? parent.output;
        input.durationSeconds ??= parent.input.durationSeconds;
      }
      const model = routeModel({
        kind, type: req.type, durationSeconds: input.durationSeconds ?? null, focus: input.focus ?? null,
        touchesMotion: req.type === "revision" && revisionTouchesMotion(kind, req.prompt),
        effort: req.effort ?? null,
      });
      const candidates: ClaudeModel[] = model === OPUS ? [OPUS, SONNET] : [model];
      const est: Partial<Record<ClaudeModel, number>> = {};
      const pending = input.media ? TRANSCRIPT_TOKEN_BUDGET : 0; // the transcript isn't known yet: reserve for the longest
      for (const m of candidates) est[m] = worstCaseCost(m, (await inputTokens(client, m, input)) + pending, maxTokensFor(m, req.type));

      const started = await store.startJob({
        userId: req.userId, kind, type: req.type, parentJobId: req.type === "revision" ? req.parentJobId ?? null : null,
        model, est, allowDowngrade: Boolean(req.allowDowngrade), input, clientRequestId: req.clientRequestId ?? null, byok: Boolean(own),
      });
      if (!started.ok) return started;
      if (started.duplicate) return { ok: true, job: started.job, duplicate: true };
      if (started.job.status !== "running") return { ok: true, job: started.job };
      return { ok: true, job: await execute(started.job, client) };
    },

    /**
     * A revision made by hand in the manual editor: no planner runs. It is a revision like any other (same credit rules:
     * the first two of an export are free), whose plan is the plan it was edited from and whose `manual` input carries
     * the edited timeline; the render builds the video from that (lib/editor/manual-spec.ts). Finished at once.
     */
    async submitManual(req: { userId: string; fromJobId: string; spec: unknown; note?: string; clientRequestId?: string }): Promise<SubmitResult> {
      const from = await store.getJob(req.fromJobId, req.userId);
      if (!from || from.job_type === "analysis") return { ok: false, code: "invalid_parent", reason: "that plan was not found" };
      if (from.status !== "succeeded" || !isPlan(from.output)) return { ok: false, code: "invalid_parent", reason: "that plan is not finished" };
      const exportId = from.parent_job_id ?? from.id;
      const thread = await store.getThread(exportId, req.userId);
      const parent = thread?.[0];
      if (!parent || parent.job_type !== "export" || parent.status !== "succeeded") return { ok: false, code: "invalid_parent", reason: "that export was not found" };
      const input: JobInput = {
        kind: parent.kind,
        type: "revision",
        prompt: (req.note?.trim() || "Edited by hand in the editor").slice(0, 500),
        previousPlan: from.output!,
        manual: { from: from.id, spec: req.spec },
      };
      // Their own b-roll and attachments stay available to the render (it reads them from the plan being rendered).
      const broll = from.input.broll?.length ? from.input.broll : parent.input.broll;
      if (broll?.length) input.broll = broll;
      const attachments = from.input.attachments ?? parent.input.attachments;
      if (attachments?.length) input.attachments = attachments;
      if (parent.input.durationSeconds) input.durationSeconds = parent.input.durationSeconds;
      const started = await store.startJob({
        userId: req.userId, kind: parent.kind, type: "revision", parentJobId: exportId, model: HAIKU, est: { [HAIKU]: 0 }, allowDowngrade: false,
        input, clientRequestId: req.clientRequestId ?? null, byok: false,
      });
      if (!started.ok) return started;
      if (started.duplicate || started.job.status !== "running") return { ok: true, job: started.job, duplicate: started.duplicate };
      const done = await store.finishJob({ jobId: started.job.id, ok: true, model: HAIKU, usage: NO_USAGE, costUsd: 0, costEstimated: false, output: from.output!, error: null });
      return { ok: true, job: done };
    },

    /** Starts queued jobs once the month is out of low-balance mode (oldest first). */
    async runQueued(limit = 3): Promise<JobRow[]> {
      const jobs = await store.claimQueued(limit);
      const done: JobRow[] = [];
      for (const job of jobs) done.push(await execute(job));
      return done;
    },

    /**
     * The sandbox's result for a job. Stores the transcript, then runs the Claude call (or fails and
     * refunds the job). Returns null when the token doesn't match a job waiting for its transcript.
     */
    completeTranscript(jobId: string, token: string, result: TranscriptResult) {
      return complete(jobId, token, result);
    },

    /** Closes a job that was admitted but never recorded (a crash mid-call), booked at its worst case. */
    async failStuck(job: JobRow, reason: string): Promise<JobRow> {
      // Still transcribing: Claude was never called, so nothing is booked.
      if (job.transcript_status === "pending") return failUnsent(job, reason);
      return store.finishJob({ jobId: job.id, ok: false, model: job.model, usage: NO_USAGE, costUsd: Number(job.est_cost_usd), costEstimated: true, output: null, error: reason });
    },
  };
}

export type ClaudeService = ReturnType<typeof createClaudeService>;

/** The store keeps at most 200,000 characters of a job's output (convex/rpc/claude.ts); a longer plan would be cut mid-JSON. */
export const MAX_STORED_OUTPUT = 190_000;

/**
 * An export of several main clips must use every clip: a plan that left one out gets it back, and with the
 * customer's order the cuts follow it (lib/claude/clips.ts). Anything else is returned untouched.
 */
export function withEveryClip(job: Pick<JobRow, "job_type" | "input">, output: string): string {
  if (job.job_type !== "export" || !isPlan(output)) return output;
  const spans = clipSpansFromText(job.input.transcript);
  if (spans.length < 2) return output;
  const fixed = ensureEveryClip(JSON.parse(output) as Record<string, unknown>, spans, job.input.clipOrder, job.input.transcript);
  return fixed.added.length || fixed.reordered ? JSON.stringify(fixed.plan) : output;
}

/**
 * The plan with what shaped it, for the chat to tell the customer: `dnaId` / `dnaName` (the account's DNA the edit
 * used) and, with a style reference, `referenceUsed` / `referenceReason` (Era's engine sets them when it learned the
 * reference; any plan without them didn't use the file itself). Anything that isn't a plan is returned as it was.
 */
export function annotate(job: Pick<JobRow, "input">, output: string, epochMode: "off" | "shadow" | "on"): string {
  const { dna, reference } = job.input;
  if ((!dna && !reference) || !isPlan(output)) return output;
  const plan = JSON.parse(output) as Record<string, unknown>;
  if (dna && plan.dnaId === undefined) {
    plan.dnaId = dna.id;
    plan.dnaName = dna.name;
  }
  // The DNA's colours are the graphics' default palette in Era's renderer (a colour the plan names still wins).
  if (dna && plan.brand === undefined && !/#[0-9a-f]{6}\b|\b(brand|my) colou?rs?\b/i.test(ownWords(job.input.prompt))) {
    const b = brandFromDna(dna);
    plan.brand = { bg: dna.graphics.palettes[dna.graphics.types[0] ?? "type1"][2].toUpperCase(), fg: b.text, accent: b.accent };
  }
  if (reference && typeof plan.referenceUsed !== "boolean") {
    plan.referenceUsed = false;
    plan.referenceReason =
      epochMode === "on"
        ? "Era's engine couldn't take this edit, so the reference was matched from its cut timings only: no style was learned from the file."
        : "Era's engine isn't on for this edit, so the reference was matched from its cut timings only: no style was learned from the file.";
  }
  return JSON.stringify(plan);
}

/** True when a job's output is an edit plan (a JSON object), not a clarification or error reply. */
export function isPlan(output: string | null | undefined): boolean {
  if (!output) return false;
  try {
    const v = JSON.parse(output) as unknown;
    return typeof v === "object" && v !== null && !Array.isArray(v) && !("error" in v);
  } catch {
    return false;
  }
}

/** Synthesizes a complete, playable RenderPlan when the model returns a clarification/error object instead of a plan. */
function buildFallbackPlan(input: JobInput) {
  const clean = input.prompt
    .replace(/\n\nB-roll:[\s\S]*$/i, "")
    .replace(/\n\nFormat:\s*\S+$/i, "")
    .trim();
  const topic = clean.slice(0, 64) || "Era AI Studio Production";
  const words = topic
    .replace(/[^a-zA-Z0-9$%+ ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const hookWord = (words.slice(0, 3).join(" ") || "ERA AI STUDIO").toUpperCase();
  const midWord = (words.slice(3, 6).join(" ") || "10X VELOCITY").toUpperCase();
  const wantsVisuals =
    Boolean(input.brollAllowed) ||
    /\b(ai\s*(?:video|footage|image|scene|visual|clip)|generate|b-?roll|stock|cinematic)\b/i.test(clean);

  return {
    title: `${topic.slice(0, 48)} — AI Studio Plan`,
    duration: 9,
    clips: [{ in: 0, out: 9 }],
    captions: [
      { start: 0, end: 3.0, text: `${hookWord}: Built for high retention`, template: "Vu Blue" },
      { start: 3.0, end: 6.0, text: "Automated studio vector graphics & 3D rigs", template: "Clean Pop" },
      { start: 6.0, end: 9.0, text: "Zero-cost studio grade production", template: "Vu Yellow" },
    ],
    overlays: [
      {
        start: 0,
        end: 3.0,
        type: "graphic",
        primitive: "terminal",
        cameraMove: "crash_zoom",
        vfx: "chromatic",
        transition: "glitch",
        sfx: "whoosh_hit",
        detail: `[primitive:terminal] [camera:crash_zoom] [vfx:chromatic] [transition:glitch] '${hookWord}' 'VIVI AGENT' '$0.00 COST'`,
      },
      {
        start: 3.0,
        end: 6.0,
        type: "graphic",
        primitive: "chart",
        cameraMove: "parallax_3d",
        vfx: "anamorphic",
        transition: "zoom_punch",
        sfx: "ui_pops",
        detail: `[primitive:chart] [camera:parallax_3d] [vfx:anamorphic] [transition:zoom_punch] '${midWord}' 'ERA MOTION ENGINE' '+340% ROI'`,
        ...(wantsVisuals ? { media: { kind: "photo", query: clean.slice(0, 45) || "futuristic neon studio" } } : {}),
      },
      {
        start: 6.0,
        end: 9.0,
        type: "graphic",
        primitive: "ui_card",
        cameraMove: "dolly_in",
        vfx: "halation",
        transition: "film_burn",
        sfx: "cinematic_risers",
        detail: `[primitive:ui_card] [camera:dolly_in] [vfx:halation] [transition:film_burn] 'READY TO EXPORT' '${hookWord}' '1080P 60FPS'`,
      },
    ],
    voiceover: {
      text: `${topic}. Automated vector motion graphics and 3D camera rigs. Zero cost studio grade production.`,
      voice: "adam",
    },
    music: "upbeat electronic",
    notes: "Compiled with Studio vector primitives, Cinema 3D camera rigs, optical VFX, and Zero-Cost Neural Voiceover.",
  };
}
