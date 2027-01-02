import { engineOn } from "../engines/flags.ts";
import { applyArchetype } from "../engines/archetype.ts";
import { createHash, randomBytes } from "node:crypto";
import type { JobRow } from "../claude/service.ts";
import type { RenderKind, RenderSpec } from "../../../sandbox/render/src/types.ts";
import { aspectFromPrompt, buildRenderSpec, parsePlan, RenderSpecError } from "./spec.ts";
import { withoutSfx } from "./sfx.ts";
import { INVITED_ONLY } from "../paid-access.ts";
import { startDecision, type RenderRow } from "./status.ts";
import { applyStudioMedia } from "../studio/media.ts";
import { MAX_MAIN_CLIPS, type ClipSpan } from "../claude/clips.ts";
import { ManualSpecError, buildManualSpec } from "../editor/manual-spec.ts";

/**
 * Renders a VIVI plan into a video:
 *
 *   check the plan is the customer's and finished → build the render spec (pure) →
 *   begin (database: one render per plan, the customer's and Era's concurrent limits, the daily cap) →
 *   start a sandbox, which cuts with ffmpeg, draws with Remotion, uploads to Blob and reports back
 *
 * Rendering costs no credits: it is part of the export credit. A failed render can be started again.
 */

export type RenderRefusal = {
  ok: false;
  code: "not_found" | "not_ready" | "no_footage" | "invalid_plan" | "busy" | "high_demand" | "daily_limit" | "attempts" | "invited_only";
  reason: string;
};

export type BeginArgs = {
  userId: string;
  planJobId: string;
  exportId: string;
  mediaKey: string | null;
  aspect: string;
  spec: RenderSpec;
  tokenHash: string;
};

export type FinishResult =
  | { ok: true; key: string; bytes: number; duration: number }
  | { ok: true; mock: true; duration: number }
  | { ok: false; error: string };

export type RenderStore = {
  getJob(id: string, userId: string): Promise<JobRow | null>;
  /** The export's transcript JSON (word timings), when it was transcribed. */
  getTranscript(exportId: string, userId: string): Promise<unknown | null>;
  getRender(id: string, userId: string | null): Promise<RenderRow | null>;
  forJob(planJobId: string, userId: string): Promise<RenderRow | null>;
  /** `started`: false when the plan already has a live render (returned untouched). */
  begin(args: BeginArgs): Promise<{ ok: true; render: RenderRow; started: boolean } | RenderRefusal>;
  setSandbox(id: string, sandbox: string): Promise<void>;
  progress(id: string, tokenHash: string, progress: number): Promise<boolean>;
  /** The sandbox's result; null when the token doesn't match a running render. The token works once. */
  finish(id: string, tokenHash: string, result: FinishResult): Promise<{ render: RenderRow; sandbox: string | null } | null>;
};

/** Fills in real media (footage, photos, logos, AI images kept in the customer's storage) for the scenes that asked for it. Must not throw. */
export type MediaFinder = (spec: RenderSpec, userId: string) => Promise<RenderSpec>;

/** Starts the render in a sandbox. `result` is set when it finished on the spot (the mock). */
export type RenderRunner = (render: RenderRow, token: string, spec: RenderSpec, mediaKey: string | null) => Promise<{ sandbox: string; result?: FinishResult }>;

/** A layer the plan asked for that the render goes without (media search or Era's voices failed), and why. */
export type DroppedLayer = { layer: "media" | "voiceover"; reason: string };

const why = (err: unknown) => ((err as Error)?.message || String(err) || "unknown error").slice(0, 300);

/**
 * Fills in the plan's media (b-roll, photos, AI images). On a failure the render still goes ahead without them, but
 * the miss is recorded on the spec (`droppedLayers`) and logged, so the chat can say what's missing instead of
 * pretending the video is complete.
 */
async function withMedia(finder: MediaFinder | undefined, spec: RenderSpec, userId: string): Promise<RenderSpec> {
  if (!finder) return spec;
  try {
    return await finder(spec, userId);
  } catch (err) {
    console.error("[render] media search failed; rendering without b-roll/media:", why(err));
    return noteDropped(spec, { layer: "media", reason: `B-roll, photos and AI images couldn't be fetched (${why(err)}), so this video has none.` });
  }
}

export function noteDropped(spec: RenderSpec, d: DroppedLayer): RenderSpec {
  return { ...spec, droppedLayers: [...(spec.droppedLayers ?? []), d] };
}

export const hashRenderToken = (token: string) => createHash("sha256").update(token).digest("hex");

const KINDS: readonly RenderKind[] = ["caption_only", "full_motion", "hybrid", "other"];

type Transcriptish = { language?: string; duration?: number; segments?: { words?: { word: string; start: number; end: number }[] }[]; clips?: ClipSpan[] };
function asTranscript(raw: unknown): Transcriptish | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Transcriptish;
  if (!Array.isArray(t.segments)) return null;
  // Several main clips: only well-formed spans, back to back in order, else the footage is read as one video.
  const { clips, ...rest } = t;
  const ok =
    Array.isArray(clips) && clips.length >= 2 && clips.length <= MAX_MAIN_CLIPS &&
    clips.every((c, i) => Number.isFinite(c?.start) && Number.isFinite(c?.end) && c.end > c.start && (i === 0 || c.start >= clips[i - 1].end - 0.05));
  return ok ? { ...rest, clips: clips.map((c) => ({ start: c.start, end: c.end })) } : rest;
}

/**
 * Gives a render its voiceover in Era's own voices where the renderer would otherwise use its built-in one. `ahead`:
 * a render made ahead in the background, which mustn't wait for speech; null then means "not yet, render on request".
 */
export type VoiceFinder = (spec: RenderSpec, userId: string, ahead: boolean) => Promise<RenderSpec | null>;

/** Retry once by itself: only a first attempt that failed. */
export function shouldAutoRetry(render: Pick<RenderRow, "status" | "attempt">): boolean {
  return render.status === "failed" && render.attempt === 1;
}

export function createRenderService(deps: { allowed?: (userId: string) => Promise<boolean>; store: RenderStore; runner: RenderRunner; media?: MediaFinder; voice?: VoiceFinder }) {
  const { store } = deps;

  /** The spec and footage for a plan job, or why it can't be rendered. */
  async function prepare(userId: string, jobId: string, depth = 0): Promise<{ ok: true; job: JobRow; exportJob: JobRow; spec: RenderSpec; mediaKey: string | null; brollJobId: string } | RenderRefusal> {
    const job = await store.getJob(jobId, userId);
    // A hand edit (the manual editor): its timeline, made safe against the server's spec of the plan it was edited from.
    const manual = job?.input.manual;
    if (job && manual && job.job_type === "revision") {
      if (job.status !== "succeeded") return { ok: false, code: "not_ready", reason: "This edit isn't saved yet." };
      if (depth > 8 || typeof manual.from !== "string" || manual.from === job.id) return { ok: false, code: "invalid_plan", reason: "This edit can't be rendered." };
      const base = await prepare(userId, manual.from, depth + 1);
      if (!base.ok) return base;
      if (base.exportJob.id !== (job.parent_job_id ?? job.id)) return { ok: false, code: "not_found", reason: "That plan was not found." };
      try {
        const sfxBase = process.env.ERA_SFX_LIBRARY === "off" ? undefined : process.env.EPOCH_API_URL?.trim() || undefined;
        const spec = buildManualSpec(manual.spec, base.spec, { userId, sfxBase }, base.brollJobId);
        return { ok: true, job, exportJob: base.exportJob, spec, mediaKey: base.mediaKey, brollJobId: job.input.broll?.length ? job.id : base.brollJobId };
      } catch (err) {
        if (err instanceof ManualSpecError) return { ok: false, code: "invalid_plan", reason: err.message };
        throw err;
      }
    }
    if (!job || job.job_type === "analysis") return { ok: false, code: "not_found", reason: "That plan was not found." };
    if (job.status !== "succeeded") return { ok: false, code: "not_ready", reason: "This plan isn't finished yet." };
    const exportJob = job.parent_job_id ? await store.getJob(job.parent_job_id, userId) : job;
    if (!exportJob) return { ok: false, code: "not_found", reason: "That plan was not found." };
    const plan = parsePlan(job.output);
    if (!plan.ok) return { ok: false, code: "invalid_plan", reason: plan.reason };
    const mediaKey = exportJob.input.media?.key ?? null;
    if (mediaKey && !mediaKey.startsWith(`uploads/${userId}/`)) return { ok: false, code: "not_found", reason: "The footage for this plan was not found." };
    const rawKind = (KINDS as readonly string[]).includes(job.kind) ? (job.kind as RenderKind) : "other";
    const kind: RenderKind = !mediaKey && job.id !== "nofoot" ? "full_motion" : rawKind;
    const transcript = mediaKey ? asTranscript(await store.getTranscript(exportJob.id, userId).catch(() => null)) : null;
    try {
      const brollAllowed = job.input.brollAllowed ?? exportJob.input.brollAllowed;
      const combinedPrompt = job.id === exportJob.id ? exportJob.input.prompt : `${exportJob.input.prompt}\n${job.input.prompt}`;
      // "no sfx" in the customer's words wins over the pack the chat sends by itself (a revision has the answer for the
      // whole chat, from when it was asked for; one from before that has the export's words and its own).
      const quiet = job.input.noSfx ?? withoutSfx(job.id === exportJob.id ? [job.input] : [exportJob.input, job.input]);
      const sfxPack = quiet ? "none" : job.input.sfxPack ?? exportJob.input.sfxPack;
      const spec = buildRenderSpec({
        plan: plan.plan,
        kind,
        aspect: aspectFromPrompt(exportJob.input.prompt),
        hasFootage: Boolean(mediaKey),
        transcript,
        brollAllowed,
        prompt: combinedPrompt,
        sfxPack,
        // Real recordings from Era's SFX library (stored and served by Epoch); ERA_SFX_LIBRARY=off keeps the synthesized ones.
        sfxBase: process.env.ERA_SFX_LIBRARY === "off" ? undefined : process.env.EPOCH_API_URL?.trim() || undefined,
      });
      // AI clips and a voiceover made for this edit from the same prompt (lib/studio): only the customer's own keys.
      // The customer's own b-roll goes in only with their footage (the sandbox fetches it with the render's token).
      const broll = mediaKey ? job.input.broll ?? exportJob.input.broll : undefined;
      const withStudio = applyStudioMedia(spec, { userId, attachments: job.input.attachments ?? exportJob.input.attachments, voiceover: exportJob.input.voiceover, broll });
      return { ok: true, job, exportJob, spec: withStudio, mediaKey, brollJobId: job.input.broll?.length ? job.id : exportJob.id };
    } catch (err) {
      if (err instanceof RenderSpecError) return { ok: false, code: kind === "full_motion" || mediaKey ? "invalid_plan" : "no_footage", reason: err.message };
      throw err;
    }
  }

  const api = {
    prepare,

    /**
     * What the render will draw, for the chat's player: the same spec (and media) a render would use, without
     * recording or starting anything. Searching for media is free (stock APIs and the zero-cost image generator).
     */
    async preview(userId: string, jobId: string): Promise<{ ok: true; spec: RenderSpec; exportId: string; mediaKey: string | null; brollJobId: string; droppedLayers: DroppedLayer[] } | RenderRefusal> {
      const prep = await prepare(userId, jobId);
      if (!prep.ok) return prep;
      const spec = await withMedia(deps.media, prep.spec, userId);
      return { ok: true, spec, exportId: prep.exportJob.id, mediaKey: prep.mediaKey, brollJobId: prep.brollJobId, droppedLayers: (spec.droppedLayers ?? []) as DroppedLayer[] };
    },

    /** Starts (or returns) the render of one plan. Idempotent: repeat clicks get the same render. */
    async start(userId: string, jobId: string, opts: { ahead?: boolean } = {}): Promise<{ ok: true; render: RenderRow; started: boolean; droppedLayers?: DroppedLayer[] } | RenderRefusal> {
      // Cheap check first, so a repeat click doesn't rebuild the spec.
      const existing = await store.forJob(jobId, userId);
      const decision = startDecision(existing);
      if (existing && decision.action === "reuse") return { ok: true, render: existing, started: false };
      if (deps.allowed && !(await deps.allowed(userId))) return { ok: false, code: "invited_only", reason: INVITED_ONLY };
      if (decision.action === "refuse") return { ok: false, code: "attempts", reason: decision.reason };

      const prep = await prepare(userId, jobId);
      if (!prep.ok) return prep;
      // Searching for media happens once, before the render is recorded, so a retry renders the same video.
      const searched = await withMedia(deps.media, prep.spec, userId);
      // The six-bus master (Rushes 7.3), only where the owner switched it on (ERA_ENGINES); the render falls back to
      // its single-pass level by itself if the six-bus graph fails.
      // An editing archetype the customer picked in the editor (Rushes 6.0): its punch-in ceiling, banned transitions
      // and effect budget. A spec without one is left as it is.
      const shaped = searched.archetype ? applyArchetype(searched, searched.archetype) : searched;
      const found: RenderSpec = {
        ...shaped,
        ...(engineOn("sixbus") ? { audioMaster: "six_bus" as const } : {}),
        ...(engineOn("qa") ? { qa: true } : {}),
      };
      // A launch film's lines in Era's own voices (render/launch-voice.ts); on any failure the render speaks them itself,
      // and that downgrade is recorded on the spec.
      const voiced = deps.voice
        ? await deps.voice(found, userId, Boolean(opts.ahead)).catch((err) => {
            console.error("[render] Era's voices failed; the render speaks the lines itself:", why(err));
            return noteDropped(found, { layer: "voiceover", reason: `Era's voiceover couldn't be made (${why(err)}), so the lines use the renderer's fallback voice.` });
          })
        : found;
      if (!voiced) return { ok: false, code: "not_ready", reason: "The voiceover is made when the video is asked for." };
      const spec = voiced;
      const token = randomBytes(32).toString("base64url");
      const begun = await store.begin({
        userId, planJobId: prep.job.id, exportId: prep.exportJob.id, mediaKey: prep.mediaKey, aspect: spec.aspect, spec, tokenHash: hashRenderToken(token),
      });
      if (!begun.ok || !begun.started) return begun;
      const droppedLayers = (spec.droppedLayers ?? []) as DroppedLayer[];

      let run;
      try {
        run = await deps.runner(begun.render, token, spec, prep.mediaKey);
      } catch {
        const failed = await store.finish(begun.render.id, hashRenderToken(token), { ok: false, error: "Era's renderer is offline right now, so this video couldn't start. You haven't been charged — rendering is part of the export you already paid for, and you can start it again for free once the renderer is back (see /status)." });
        // A first try that couldn't start is retried once, at once (free, like every retry).
        if (shouldAutoRetry(failed?.render ?? begun.render)) return api.start(userId, jobId, opts);
        return { ok: true, render: failed?.render ?? { ...begun.render, status: "failed" }, started: true, droppedLayers };
      }
      if (run.result) {
        const done = await store.finish(begun.render.id, hashRenderToken(token), run.result);
        return { ok: true, render: done?.render ?? begun.render, started: true, droppedLayers };
      }
      await store.setSandbox(begun.render.id, run.sandbox).catch(() => undefined);
      return { ok: true, render: { ...begun.render, status: "rendering" }, started: true, droppedLayers };
    },

    /**
     * Renders ahead: called when a plan (an export or a revision) has just finished, so the video is usually ready
     * (or nearly) by the time the customer asks for it, and asking is instant. The render is keyed on the plan job:
     * a plan never changes after it finishes (every change is a new revision job, with a render of its own), so the
     * render made ahead is reused exactly when the timeline is unchanged (start() returns it). Costs no credits
     * (rendering is part of the export credit) and goes through the same limits and Era Box cost guard as any render.
     * One render ahead per project at a time: skipped while the revision's parent plan is still rendering, so a burst
     * of revisions doesn't fill the customer's two render slots. Never throws.
     */
    async prerender(userId: string, job: Pick<JobRow, "id" | "status" | "job_type" | "parent_job_id">): Promise<{ started: boolean; reason: string }> {
      try {
        if (job.status !== "succeeded" || job.job_type === "analysis") return { started: false, reason: "not a finished plan" };
        if (job.parent_job_id) {
          const parent = await store.forJob(job.parent_job_id, userId).catch(() => null);
          if (parent && (parent.status === "queued" || parent.status === "rendering")) return { started: false, reason: "the project is already rendering" };
        }
        const r = await api.start(userId, job.id, { ahead: true });
        return r.ok ? { started: r.started, reason: r.started ? "started" : "already rendered" } : { started: false, reason: r.code };
      } catch (err) {
        return { started: false, reason: `error: ${(err as Error).message}` };
      }
    },

    /** The sandbox's progress report (0–1). */
    progress(id: string, token: string, progress: number) {
      return store.progress(id, hashRenderToken(token), Math.max(0, Math.min(1, progress)));
    },

    /** The sandbox's result. Returns null when the token doesn't match a running render. */
    complete(id: string, token: string, result: FinishResult) {
      return store.finish(id, hashRenderToken(token), result);
    },

    /**
     * A first try that failed starts again once by itself, free: most failures are a container or network hiccup.
     * Never throws; false when nothing was started.
     */
    async autoRetry(render: Pick<RenderRow, "status" | "attempt" | "user_id" | "plan_job_id">): Promise<boolean> {
      if (!shouldAutoRetry(render)) return false;
      try {
        const again = await api.start(render.user_id, render.plan_job_id);
        return again.ok && again.started;
      } catch (err) {
        console.error("[render] automatic retry couldn't start:", (err as Error).message);
        return false;
      }
    },
  };
  return api;
}

export type RenderService = ReturnType<typeof createRenderService>;
