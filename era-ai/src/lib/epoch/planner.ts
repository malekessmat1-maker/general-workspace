import type { JobRow } from "../claude/service.ts";
import type { EpochClient } from "./client.ts";
import { EpochError } from "./client.ts";
import { STYLE_FOR_KIND, planFromTimeline, platformFor, transcriptFromText } from "./convert.ts";

/**
 * Who plans an export: Claude, or Epoch (Era's own engine).
 *
 *   off     Claude only (the default while Epoch isn't deployed).
 *   shadow  Claude plans and the customer gets Claude's plan; Epoch plans the same request in the background and
 *           both become a blind-review pair (comparison only, never training data).
 *   on      Epoch plans; when it can't (down, footage it can't read, a revision it can't do yet) Claude does,
 *           so a customer never gets nothing.
 *
 * EPOCH_MODE is the default; an admin can set a single user to another mode (profiles.epoch_mode) to try Epoch on
 * real accounts first. Only exports with uploaded, transcribed footage go to Epoch; everything else stays on Claude.
 */

export type EpochMode = "off" | "shadow" | "on";
/** The version of the "let Epoch learn from my edits" wording the customer agreed to (Settings and the privacy policy). */
export const EPOCH_TRAINING_TERMS = "2026-10";
export const EPOCH_MODES: readonly EpochMode[] = ["off", "shadow", "on"];

export type EpochRun = {
  job_id: string;
  user_id: string;
  mode: "shadow" | "on";
  status: "ok" | "failed";
  used: boolean;
  epoch_asset_id?: string | null;
  epoch_timeline_id?: string | null;
  created_by?: string | null;
  critique_score?: number | null;
  latency_ms?: number | null;
  review_pair_id?: string | null;
  error?: string | null;
};

export type FootageFile = { name: string; size: number; contentType: string; read: (start: number, end: number) => Promise<Uint8Array> };

export type EpochPlannerDeps = {
  client: EpochClient;
  defaultMode: EpochMode;
  userMode: (userId: string) => Promise<EpochMode | null>;
  footage: (key: string) => Promise<FootageFile | null>;
  record: (run: EpochRun) => Promise<void>;
  runFor: (jobId: string) => Promise<EpochRun | null>;
  now?: () => number;
};

const short = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 500);

export function createEpochPlanner(deps: EpochPlannerDeps) {
  const now = deps.now ?? Date.now;

  async function modeFor(userId: string): Promise<EpochMode> {
    try {
      return (await deps.userMode(userId)) ?? deps.defaultMode;
    } catch {
      return deps.defaultMode;
    }
  }

  /** Epoch's timeline for an export: footage uploaded with Era's transcript, then planned. */
  async function planExport(job: JobRow) {
    const transcript = job.input.transcript ? transcriptFromText(job.input.transcript) : null;
    if (!transcript) throw new EpochError(422, "no_transcript", "There's no transcript for Epoch to cut from.");
    const file = job.input.media?.key ? await deps.footage(job.input.media.key) : null;
    if (!file) throw new EpochError(422, "no_footage", "The footage isn't available to Epoch.");
    const asset = await deps.client.upload(job.user_id, file, transcript);
    await deps.client.waitReady(job.user_id, asset.id);
    const edit = await deps.client.edit(job.user_id, {
      assetId: asset.id, style: STYLE_FOR_KIND[job.kind], platform: platformFor(job.input.prompt), prompt: job.input.prompt,
      transcript, idempotencyKey: job.id,
    });
    return { asset, edit };
  }

  return {
    modeFor,

    /** "applies": the job is one Epoch can plan (an export or revision of uploaded footage). */
    applies(job: JobRow): boolean {
      return (job.job_type === "export" && Boolean(job.input.media?.key) && Boolean(job.input.transcript)) || job.job_type === "revision";
    },

    /**
     * Mode "on": Epoch's plan as Era plan JSON, or null to let Claude plan (the reason is recorded).
     * A revision goes to the Epoch timeline its export came from; without one it's Claude's.
     */
    async plan(job: JobRow): Promise<string | null> {
      const started = now();
      if (job.job_type === "revision") {
        const parent = job.parent_job_id ? await deps.runFor(job.parent_job_id).catch(() => null) : null;
        if (!parent?.used || !parent.epoch_timeline_id) return null;
        try {
          const r = await deps.client.revise(job.user_id, parent.epoch_timeline_id, job.input.prompt);
          await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "ok", used: true, epoch_timeline_id: parent.epoch_timeline_id,
                              created_by: r.timeline.metadata?.created_by ?? null, latency_ms: now() - started }).catch(() => undefined); // prettier-ignore
          return JSON.stringify({ ...planFromTimeline(r.timeline), notes: r.explanation });
        } catch (err) {
          // 422 needs_brain: a change the rule-based editor can't make yet. Claude takes it from the current plan.
          await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "failed", used: false, error: short(err), latency_ms: now() - started }).catch(() => undefined);
          return null;
        }
      }
      try {
        const { asset, edit } = await planExport(job);
        const plan = planFromTimeline(edit.timeline);
        if (!plan.clips.length) throw new EpochError(422, "empty_plan", "Epoch's edit used none of the footage.");
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "ok", used: true, epoch_asset_id: asset.id, epoch_timeline_id: edit.id,
                            created_by: edit.timeline.metadata?.created_by ?? null, critique_score: edit.critique?.score ?? null, latency_ms: now() - started }); // prettier-ignore
        return JSON.stringify(plan);
      } catch (err) {
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "failed", used: false, error: short(err), latency_ms: now() - started }).catch(() => undefined);
        return null;
      }
    },

    /** Mode "shadow", after Claude's plan is stored: Epoch plans the same export and the pair goes to blind review. */
    async shadow(job: JobRow): Promise<void> {
      if (job.job_type !== "export" || job.status !== "succeeded" || !job.output) return;
      const started = now();
      try {
        const { asset, edit } = await planExport(job);
        let pairId: string | null = null;
        try {
          const claudePlan = JSON.parse(job.output) as unknown;
          pairId = (await deps.client.reviewPair(job.user_id, { timelineId: edit.id, claudePlan, model: job.model, prompt: job.input.prompt,
                                                                platform: platformFor(job.input.prompt), style: STYLE_FOR_KIND[job.kind] })).id; // prettier-ignore
        } catch {
          pairId = null; // the run is still worth keeping for the scoreboard
        }
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "shadow", status: "ok", used: false, epoch_asset_id: asset.id, epoch_timeline_id: edit.id,
                            created_by: edit.timeline.metadata?.created_by ?? null, critique_score: edit.critique?.score ?? null,
                            latency_ms: now() - started, review_pair_id: pairId }); // prettier-ignore
      } catch (err) {
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "shadow", status: "failed", used: false, error: short(err), latency_ms: now() - started }).catch(() => undefined);
      }
    },

    /** The customer rendered an export Epoch planned: tell Epoch (it keeps it only if they opted in). */
    async exported(exportJobId: string, userId: string, markSent: () => Promise<boolean>): Promise<void> {
      const run = await deps.runFor(exportJobId).catch(() => null);
      if (!run?.used || !run.epoch_timeline_id || run.user_id !== userId) return;
      if (!(await markSent().catch(() => false))) return; // once per export
      await deps.client.final(userId, run.epoch_timeline_id).catch(() => undefined);
    },
  };
}

export type EpochPlanner = ReturnType<typeof createEpochPlanner>;

/** EPOCH_MODE, read leniently: anything unknown is "off". */
export function parseMode(raw: string | undefined | null): EpochMode {
  const v = (raw ?? "").trim().toLowerCase();
  return (EPOCH_MODES as readonly string[]).includes(v) ? (v as EpochMode) : "off";
}
