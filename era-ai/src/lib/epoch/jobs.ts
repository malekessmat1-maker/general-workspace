import type { JobRow } from "../claude/service.ts";
import { displayCredits } from "../claude/credits.ts";
import { EpochError, friendlyEpochError, type EpochClient } from "./client.ts";
import { transcriptFromText } from "./convert.ts";
import type { EpochRun, FootageFile } from "./planner.ts";

/**
 * Era's record of the voice, speech, dub and export jobs it started on Epoch (public.epoch_jobs). Credits are charged
 * when the row is created (same wallet and ledger as VIVI jobs) and refunded once if the job fails. A job's state
 * comes from Epoch's signed webhooks (webhook.ts); when none has arrived for a while, reading the job asks Epoch
 * (polling is the fallback).
 */

export type GenKind = "voice" | "speech" | "dub" | "export";
export type GenStatus = "preparing" | "running" | "succeeded" | "failed";

export type GenJob = {
  id: string;
  user_id: string;
  kind: GenKind;
  status: GenStatus;
  epoch_job_id: string | null;
  source_job_id: string | null;
  voice_id: number | null;
  params: Record<string, unknown>;
  credits_tenths: number;
  refunded: boolean;
  result: Record<string, unknown> | null;
  error: string | null;
  progress: number | null;
  /** Read from Epoch, not stored: a deploy interrupted the job once and it picked up where it stopped. */
  resumed?: boolean;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
};

export type StartRefusal = { ok: false; error: "insufficient_credits" | "payment_past_due" | "not_found"; balance_tenths?: number; required_tenths?: number };
export type StartResult = { ok: true; job: GenJob; duplicate?: boolean } | StartRefusal;

export type GenStore = {
  start(a: { userId: string; kind: GenKind; credits: number; params: Record<string, unknown>; sourceJobId?: string | null; voiceId?: number | null; requestId?: string | null }): Promise<StartResult>;
  submitted(id: string, epochJobId: string): Promise<void>;
  /** Terminal state; a failed job's credits are refunded once. A job already finished is left as it is. */
  finish(id: string, status: "succeeded" | "failed", result: unknown, error: string | null): Promise<GenJob | null>;
  progress(id: string, progress: number | null): Promise<void>;
  /** Only the owner's job: another customer's id reads as null. */
  get(id: string, userId: string): Promise<GenJob | null>;
  list(userId: string, f: { sourceJobId?: string | null; kind?: GenKind | null }): Promise<GenJob[]>;
  /** A webhook event, applied once per event id (dedupe and update in one transaction). */
  /** `userId` is the event's user_id: only a cross-check (a mismatch applies nothing), never used to pick a user. */
  event(e: { eventId: string; type: string; epochJobId: string | null; status: "succeeded" | "failed" | null; result: unknown; error: string | null; progress: number | null; userId: string | null }): Promise<{ duplicate: boolean; matched: boolean; mismatch?: boolean }>;
};

/** After this long without news (webhook or poll), reading a job asks Epoch again. */
export const STALE_MS = 15_000;
/** A job that never reached Epoch (the background step died) is failed and refunded after this. */
export const PREPARING_TIMEOUT_MS = 15 * 60_000;

export function isTerminal(s: GenStatus): boolean {
  return s === "succeeded" || s === "failed";
}

export type GenDeps = {
  client: EpochClient;
  store: GenStore;
  footage: (key: string) => Promise<FootageFile | null>;
  now?: () => number;
};

export function createEpochGen(deps: GenDeps) {
  const now = deps.now ?? Date.now;
  const fail = (job: GenJob, err: unknown) => deps.store.finish(job.id, "failed", null, friendlyEpochError(err));

  /** The Epoch asset to dub: the one Epoch already planned from (if it's still there), else the footage uploaded now. */
  async function assetFor(userId: string, root: JobRow, run: EpochRun | null): Promise<string> {
    if (run && run.user_id === userId && run.status === "ok" && run.epoch_asset_id) {
      const a = await deps.client.asset(userId, run.epoch_asset_id).catch(() => null);
      if (a?.status === "ready") return a.id;
    }
    const transcript = root.input.transcript ? transcriptFromText(root.input.transcript) : null;
    if (!transcript) throw new EpochError(409, "no_transcript", "There's no transcript to dub from.");
    const file = root.input.media?.key ? await deps.footage(root.input.media.key) : null;
    if (!file) throw new EpochError(409, "no_footage", "The footage isn't stored any more.");
    const asset = await deps.client.upload(userId, file, transcript);
    return (await deps.client.waitReady(userId, asset.id)).id;
  }

  return {
    /** Background step of a dub: footage to Epoch (or reused), then the dub. Failures fail the job and refund it. */
    async runDub(job: GenJob, root: JobRow, run: EpochRun | null): Promise<void> {
      try {
        const assetId = await assetFor(job.user_id, root, run);
        const p = job.params as { voiceId: number; language: string; lipsync: boolean; confirmOwnFace: boolean };
        const r = await deps.client.dub(job.user_id, assetId, { voiceId: p.voiceId, language: p.language, lipsync: p.lipsync, confirmOwnFace: p.confirmOwnFace, idempotencyKey: job.id });
        await deps.store.submitted(job.id, r.job_id);
      } catch (err) {
        await fail(job, err);
      }
    },

    async runSpeech(job: GenJob): Promise<GenJob> {
      try {
        const p = job.params as { text: string; language: string };
        const r = await deps.client.speech(job.user_id, job.voice_id!, { text: p.text, language: p.language, idempotencyKey: job.id });
        await deps.store.submitted(job.id, r.job_id);
        return { ...job, status: "running", epoch_job_id: r.job_id };
      } catch (err) {
        return (await fail(job, err)) ?? { ...job, status: "failed", error: friendlyEpochError(err) };
      }
    },

    async runExport(job: GenJob, timelineId: string): Promise<GenJob> {
      try {
        const r = await deps.client.createExport(job.user_id, timelineId, { idempotencyKey: job.id });
        await deps.store.submitted(job.id, r.id);
        if (r.state === "succeeded") return (await deps.store.finish(job.id, "succeeded", { export_id: r.id }, null)) ?? job;
        return { ...job, status: "running", epoch_job_id: r.id };
      } catch (err) {
        return (await fail(job, err)) ?? { ...job, status: "failed", error: friendlyEpochError(err) };
      }
    },

    /**
     * The polling fallback: a job with no news for STALE_MS is read from Epoch. Never throws; on trouble the job is
     * returned as it was (the next read tries again), except a job Epoch no longer knows, which fails (and refunds).
     */
    async refresh(job: GenJob): Promise<GenJob> {
      if (isTerminal(job.status)) return job;
      const age = now() - Date.parse(job.updated_at);
      if (job.status === "preparing" || !job.epoch_job_id) {
        if (now() - Date.parse(job.created_at) > PREPARING_TIMEOUT_MS) {
          return (await deps.store.finish(job.id, "failed", null, "This didn't start. Your credits were returned.").catch(() => null)) ?? job;
        }
        return job;
      }
      if (age < STALE_MS) return job;
      try {
        if (job.kind === "export") {
          const e = await deps.client.getExport(job.user_id, job.epoch_job_id);
          if (e.state === "succeeded") return (await deps.store.finish(job.id, "succeeded", { export_id: e.id }, null)) ?? job;
          if (e.state === "failed" || e.state === "cancelled") return (await deps.store.finish(job.id, "failed", null, (e.error ?? "The export failed.").slice(0, 500))) ?? job;
          await deps.store.progress(job.id, e.progress ?? null);
          return { ...job, progress: e.progress ?? job.progress, resumed: e.resumed === true };
        }
        const j = await deps.client.job(job.user_id, job.epoch_job_id);
        if (j.state === "succeeded") return (await deps.store.finish(job.id, "succeeded", j.result ?? null, null)) ?? job;
        if (j.state === "failed" || j.state === "cancelled") return (await deps.store.finish(job.id, "failed", null, (j.error ?? "Era's engine couldn't finish this.").slice(0, 500))) ?? job;
        await deps.store.progress(job.id, j.progress ?? null);
        return { ...job, progress: j.progress ?? job.progress, resumed: j.resumed === true };
      } catch (err) {
        if (err instanceof EpochError && err.status === 404) {
          return (await deps.store.finish(job.id, "failed", null, "Era's engine lost this job. Your credits were returned.").catch(() => null)) ?? job;
        }
        return job;
      }
    },
  };
}

export type EpochGen = ReturnType<typeof createEpochGen>;

/** What a customer sees of one of these jobs (no Epoch ids beyond what the UI needs). */
export function publicGenJob(j: GenJob) {
  const result = j.result ?? {};
  return {
    id: j.id,
    kind: j.kind,
    status: j.status,
    progress: j.progress,
    /** The engine restarted mid-job and is carrying on: the UI says "Resuming…" instead of showing an error. */
    resumed: j.resumed === true && !isTerminal(j.status),
    sourceJobId: j.source_job_id,
    voiceId: j.voice_id,
    language: typeof j.params.language === "string" ? j.params.language : null,
    lipsync: j.params.lipsync === true,
    /** Display credits (lib/claude/credits.ts): 10 stored tenths = 40. */
    credits: displayCredits(j.credits_tenths),
    refunded: j.refunded,
    error: j.error,
    /** A preview or download is available through /api/epoch/jobs/<id>/download. */
    hasResult: j.status === "succeeded" && (j.kind === "export" || (j.kind === "dub" && typeof (result as { asset_id?: unknown }).asset_id === "string")),
    /** Speech to play: the audio is fetched fresh through /api/epoch/jobs/<id>/audio when the customer presses play. */
    playable: j.status === "succeeded" && j.kind === "speech" && typeof (result as { asset_id?: unknown }).asset_id === "string",
    verified: j.kind === "voice" ? (result as { verified?: unknown }).verified === true : undefined,
    createdAt: j.created_at,
    finishedAt: j.finished_at,
  };
}

export type PublicGenJob = ReturnType<typeof publicGenJob>;
