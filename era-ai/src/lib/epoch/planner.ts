import type { JobRow } from "../claude/service.ts";
import type { EpochClient } from "./client.ts";
import { EpochError } from "./client.ts";
import { epochStyleFor, planFromTimeline, platformFor, transcriptFromText, type EpochTranscript } from "./convert.ts";
import { epochPrompt, musicFor, stockBrollFor, toEpochBrand, type BrandKit, type EpochBrand } from "./editing.ts";
import { MAX_BROLL } from "../claude/broll.ts";
import { aspectFromPrompt, parsePlan } from "../render/spec.ts";
import { isLaunchRequest, LAUNCH_STYLES } from "../render/launch.ts";
import type { EpochMyStyle } from "./client.ts";
import type { ReferenceOutcome, ReferenceStyle } from "../claude/reference.ts";
import { dnaEditFields, ownWords, withCaptionTemplate, type DnaEdit } from "./dna-map.ts";
import { wantsKinetic, withKineticType } from "../render/kinetic-plan.ts";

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

/** The footage Epoch started importing when the edit began (see `prepare`): the main clip, or every take. */
/** `joining`: the takes are in and `prepare` is joining them (`joined` follows); `joinFailed`: it gave up. */
export type PreparedFootage = {
  main?: string; takes?: string[]; joined?: string; joining?: boolean; joinFailed?: boolean;
  /** The style reference, imported and its learning started early: the Epoch asset and the job's style name. */
  reference?: { asset: string; style: string };
}; // prettier-ignore

export type EpochPlannerDeps = {
  client: EpochClient;
  defaultMode: EpochMode;
  userMode: (userId: string) => Promise<EpochMode | null>;
  footage: (key: string) => Promise<FootageFile | null>;
  record: (run: EpochRun) => Promise<void>;
  runFor: (jobId: string) => Promise<EpochRun | null>;
  /** The creator's brand kit (Settings → Brand kit), or null. Left out, edits carry no brand. */
  brandKit?: (userId: string) => Promise<BrandKit | null>;
  /** The brand kit's logo from Era's storage (an image), or null. */
  logo?: (key: string) => Promise<FootageFile | null>;
  /** How long to wait for joined takes to be ingested (default 15 minutes). */
  joinTimeoutMs?: number;
  /** How long the plan waits for an early join `prepare` already started, before joining the takes itself (30 s). */
  earlyJoinWaitMs?: number;
  /**
   * Early import (optional): a short-lived link Epoch can download a stored file from, and where the job's prepared
   * asset ids are kept until the plan (Era's storage). Without them the footage is uploaded when the plan starts.
   */
  readUrl?: (key: string, seconds: number) => Promise<string | null>;
  prepared?: { get: (jobId: string) => Promise<PreparedFootage | null>; set: (jobId: string, p: PreparedFootage) => Promise<void>; drop?: (jobId: string) => Promise<void> };
  now?: () => number;
  /** How long an edit waits for its reference video's style to be learned before going on without it (4 minutes). */
  referenceTimeoutMs?: number;
  /** How often the learning is checked (3 s). */
  referencePollMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

/** The saved-style name an edit's reference is learned under on Epoch (one per job, deleted after the edit). */
export const referenceStyleName = (jobId: string) => `ref-${jobId.replace(/[^\w-]/g, "").slice(0, 56)}`;

/** What Era's engine learned from a reference, for the job's output: its own summary lines and the numbers. */
export function referenceStyleSummary(learned: NonNullable<EpochMyStyle["learned"]>): ReferenceStyle {
  const prof = (learned.profile ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined);
  const caps = ((learned.pack ?? {}) as { captions?: Record<string, unknown> }).captions;
  const grade = (prof.grade ?? {}) as Record<string, unknown>;
  const zooms = (num(prof.punch_ins_per_min) ?? 0) + (num(prof.slow_zooms_per_min) ?? 0);
  return {
    summary: (learned.card ?? []).slice(0, 12),
    pace: { shotSeconds: num(prof.shot_median_s), editsPerMinute: num(prof.edits_per_min) },
    captions: caps
      ? {
          color: typeof caps.color === "string" ? caps.color : undefined,
          highlight: typeof caps.highlight_color === "string" ? caps.highlight_color : undefined,
          uppercase: typeof caps.uppercase === "boolean" ? caps.uppercase : undefined,
          size: num(caps.font_size),
        }
      : null,
    ...(prof.kinetic && typeof prof.kinetic === "object" ? { kinetic: { accent: typeof (prof.kinetic as Record<string, unknown>).accent === "string" ? String((prof.kinetic as Record<string, unknown>).accent) : null } } : {}),
    colours: { saturation: num(grade.saturation), warmth: num(grade.warmth) },
    zoomsPerMinute: Math.round(zooms * 100) / 100,
  };
}

const short = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 500);

export function createEpochPlanner(deps: EpochPlannerDeps) {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  /**
   * The job's style reference on Epoch: imported (Epoch downloads it from Era's storage, or Era uploads it) and its
   * style learning started under the job's own name (POST /v1/my-styles/{name}/learn). Returns at once: Epoch learns
   * in the background, once the video is processed.
   */
  async function startReference(job: JobRow): Promise<{ asset: string; style: string }> {
    const ref = job.input.reference;
    if (!ref) throw new EpochError(422, "no_reference", "There's no reference video.");
    const file = await deps.footage(ref.key);
    if (!file) throw new EpochError(422, "no_reference", "The reference video isn't in Era's storage any more.");
    const url = deps.readUrl ? await deps.readUrl(ref.key, 6 * 3600).catch(() => null) : null;
    const asset = url
      ? await deps.client.importUrl(job.user_id, { url, filename: ref.name.slice(0, 200) || file.name, contentType: file.contentType, size: file.size })
      : await deps.client.upload(job.user_id, { ...file, name: ref.name.slice(0, 200) || file.name }, undefined, { preview: false });
    const style = referenceStyleName(job.id);
    await deps.client.learnStyle(job.user_id, [asset.id], {}, style);
    return { asset: asset.id, style };
  }

  /**
   * Waits (bounded) for the reference's style to be learned. Never throws: a reference that can't be learned in time
   * is reported (`referenceUsed: false` and why) and the edit goes on without it.
   */
  async function learnedReference(job: JobRow, early?: { asset: string; style: string }): Promise<ReferenceOutcome & { style?: string }> {
    const until = now() + (deps.referenceTimeoutMs ?? 240_000);
    try {
      const started = early ?? (await startReference(job));
      for (;;) {
        const s = await deps.client.myStyle(job.user_id, started.style).catch((err) => {
          if (err instanceof EpochError && err.status === 429) return undefined; // asked too fast: ask again
          throw err;
        });
        if (s === null) return { referenceUsed: false, referenceReason: "Era's engine lost the reference while learning it, so this edit didn't use it." };
        const l = s?.learned;
        if (l?.status === "ready" && l.pack) {
          return { referenceUsed: true, referenceReason: "Era's engine learned the reference video's style and edited in it.", referenceStyle: referenceStyleSummary(l), style: started.style };
        }
        if (l?.status === "failed") {
          return { referenceUsed: false, referenceReason: `Era's engine couldn't learn the reference video's style (${(l.error ?? "it couldn't be measured").slice(0, 200)}), so this edit didn't use it.` };
        }
        if (now() >= until) {
          return { referenceUsed: false, referenceReason: "Learning the reference video's style took too long, so this edit went ahead without it.", style: started.style };
        }
        await sleep(deps.referencePollMs ?? 3_000);
      }
    } catch (err) {
      return { referenceUsed: false, referenceReason: `Era's engine couldn't read the reference video (${short(err).slice(0, 200)}), so this edit didn't use it.` };
    }
  }

  async function modeFor(userId: string): Promise<EpochMode> {
    try {
      return (await deps.userMode(userId)) ?? deps.defaultMode;
    } catch {
      return deps.defaultMode;
    }
  }

  /**
   * The footage on Epoch: one upload with Era's transcript, or, with extra takes, every take uploaded and then joined
   * into one video on Epoch (Epoch transcribes the joined video itself, so its words cover every take).
   */
  async function footageOnEpoch(job: JobRow, transcript: EpochTranscript): Promise<{ asset: { id: string }; transcript?: EpochTranscript }> {
    const takes = job.input.epoch?.takes ?? [];
    const early = await preparedAssets(job, takes.length);
    if (early) {
      try {
        // Imported (and the takes joined) while Era was transcribing: usually ready already, so this is one quick look.
        if (early.joined) return { asset: await deps.client.waitReady(job.user_id, early.joined, { everyMs: 500, timeoutMs: deps.joinTimeoutMs ?? 900_000 }), transcript };
        if (!takes.length) return { asset: await deps.client.waitReady(job.user_id, early.ids[0], { everyMs: 500 }), transcript };
        await Promise.all(early.ids.map((id) => deps.client.waitReady(job.user_id, id, { everyMs: 500 })));
        return await joinOnEpoch(job, early.ids, transcript);
      } catch {
        // the early import failed (or the link expired): upload the footage now, as before
      }
    }
    const file = job.input.media?.key ? await deps.footage(job.input.media.key) : null;
    if (!file) throw new EpochError(422, "no_footage", "The footage isn't available to Epoch.");
    if (!takes.length) {
      // Era's transcript goes with it (Epoch doesn't transcribe again); no preview proxy: an edit doesn't need one.
      const asset = await deps.client.upload(job.user_id, file, transcript, { preview: false });
      await deps.client.waitReady(job.user_id, asset.id);
      return { asset, transcript };
    }
    const files = [file];
    for (const t of takes) {
      const f = await deps.footage(t.key);
      if (!f) throw new EpochError(422, "no_footage", "One of the takes isn't available to Epoch.");
      files.push(f);
    }
    // The takes upload in parallel and are only probed; the joined video is analysed once, with Era's transcript of
    // the joined timeline (the clips end to end, in this order), so nothing is transcribed twice.
    const ids = await Promise.all(files.map(async (f) => (await deps.client.upload(job.user_id, f, undefined, { analyze: false, preview: false })).id));
    await Promise.all(ids.map((id) => deps.client.waitReady(job.user_id, id)));
    return joinOnEpoch(job, ids, transcript);
  }

  async function joinOnEpoch(job: JobRow, ids: string[], transcript: EpochTranscript) {
    const joined = await deps.client.join(job.user_id, ids, {
      filename: `${(job.input.media?.name ?? "takes").replace(/\.[^.]+$/, "").slice(0, 80)} (takes).mp4`,
      ordered: job.input.epoch?.ordered === true,
      transcript,
      preview: false,
    });
    const asset = await deps.client.waitReady(job.user_id, joined.id, { timeoutMs: deps.joinTimeoutMs ?? 900_000 });
    return { asset, transcript };
  }

  /** What `prepare` started for this job (the main clip, or one per take in order, and their join), or null. */
  async function preparedAssets(job: JobRow, takes: number): Promise<{ ids: string[]; joined?: string } | null> {
    let p = deps.prepared ? await deps.prepared.get(job.id).catch(() => null) : null;
    if (!p) return null;
    // `prepare` is still joining the takes (the transcript came back first): wait for its join instead of starting a
    // second one. Two joins of the same takes ran side by side live, each analysed in full, and slowed both.
    const waitUntil = Date.now() + (deps.earlyJoinWaitMs ?? 30_000);
    while (takes && p?.joining && !p.joined && !p.joinFailed && Date.now() < waitUntil) {
      await new Promise((r) => setTimeout(r, 300));
      p = (await deps.prepared!.get(job.id).catch(() => null)) ?? p;
    }
    void deps.prepared?.drop?.(job.id).catch(() => undefined);
    if (!takes) return p.main ? { ids: [p.main] } : null;
    return p.takes && p.takes.length === takes + 1 ? { ids: p.takes, ...(p.joined ? { joined: p.joined } : {}) } : null;
  }

  /**
   * As soon as an export starts (Era is about to transcribe it): Epoch downloads the footage itself and analyses it
   * (scenes, faces, beats; no transcript: Era's goes with the edit), so when the transcript is in, only the plan is
   * left. Best effort: on any trouble nothing is recorded and the plan uploads the footage as before.
   */
  async function prepare(job: JobRow): Promise<boolean> {
    if (job.job_type !== "export" || !job.input.media?.key || job.byok || !deps.readUrl || !deps.prepared) return false;
    if ((await modeFor(job.user_id)) !== "on") return false;
    const takes = job.input.epoch?.takes ?? [];
    const keys = [job.input.media.key, ...takes.map((t) => t.key)];
    const names = [job.input.media.name, ...takes.map((t) => t.name)];
    // The style reference starts learning now too (it takes a minute or more), so the edit rarely waits for it.
    const refStart = job.input.reference ? startReference(job).catch(() => null) : Promise.resolve(null);
    const [reference, ids] = await Promise.all([refStart, Promise.all(
      keys.map(async (key, i) => {
        const [url, file] = await Promise.all([deps.readUrl!(key, 6 * 3600), deps.footage(key)]);
        if (!url || !file) throw new EpochError(422, "no_footage", "The footage isn't available to Epoch.");
        const name = (names[i] || file.name).slice(0, 200);
        // one clip: analysed now; takes: probed now, the joined video is analysed once (at the plan)
        return (await deps.client.importUrl(job.user_id, { url, filename: name, contentType: file.contentType, size: file.size },
                                            { transcribe: false, analyze: takes.length === 0 })).id; // prettier-ignore
      }),
    )]);
    const ref = reference ? { reference } : {};
    if (!takes.length) {
      await deps.prepared.set(job.id, { main: ids[0], ...ref });
      return true;
    }
    await deps.prepared.set(job.id, { takes: ids, joining: true, ...ref });
    // The takes are probed in seconds; joining (and analysing the joined video) also starts now, without a
    // transcript (Era's goes with the edit), so it runs while Era is still transcribing.
    let joined: { id: string };
    try {
      await Promise.all(ids.map((id) => deps.client.waitReady(job.user_id, id, { everyMs: 500, timeoutMs: 120_000 })));
      joined = await deps.client.join(job.user_id, ids, {
        filename: `${(job.input.media.name ?? "takes").replace(/\.[^.]+$/, "").slice(0, 80)} (takes).mp4`,
        ordered: job.input.epoch?.ordered === true,
        preview: false,
        transcribe: false,
      });
    } catch (err) {
      await deps.prepared.set(job.id, { takes: ids, joinFailed: true, ...ref }).catch(() => undefined); // the plan joins them
      throw err;
    }
    await deps.prepared.set(job.id, { takes: ids, joined: joined.id, ...ref });
    return true;
  }

  /** The creator's brand kit for Epoch, its logo uploaded as an image asset. Any trouble: no logo, or no brand. */
  async function brandFor(userId: string, kit: BrandKit | null, dna?: DnaEdit | null): Promise<EpochBrand | undefined> {
    if (dna?.brand) {
      // The DNA's brand (its colours and fonts; its own logo, else the brand kit's).
      const logoKey = dna.logoKey ?? kit?.logoKey ?? null;
      const logoAsset = logoKey ? await logoOnEpoch(userId, logoKey) : null;
      return { ...dna.brand, ...(logoAsset ? { logo_asset: logoAsset } : {}) };
    }
    if (!kit) return undefined;
    return toEpochBrand(kit, kit.logoKey ? await logoOnEpoch(userId, kit.logoKey) : null);
  }

  /** A logo from Era's storage uploaded to Epoch as an image asset; null on any trouble (the colours still apply). */
  async function logoOnEpoch(userId: string, key: string): Promise<string | null> {
    let logoAsset: string | null = null;
    if (key && deps.logo) {
      try {
        const file = await deps.logo(key);
        if (file) {
          const a = await deps.client.upload(userId, file);
          await deps.client.waitReady(userId, a.id, { timeoutMs: 120_000 });
          logoAsset = a.id;
        }
      } catch {
        logoAsset = null; // the colours and fonts still apply
      }
    }
    return logoAsset;
  }

  /**
   * The customer's own b-roll on Epoch (uploaded and processed), for its cutaways. One that can't be read or processed
   * is left out: the edit still runs, with one cutaway fewer.
   */
  async function brollOnEpoch(job: JobRow): Promise<string[]> {
    const ids: string[] = [];
    for (const b of (job.input.broll ?? []).slice(0, MAX_BROLL)) {
      try {
        const file = await deps.footage(b.key);
        if (!file) continue;
        const a = await deps.client.upload(job.user_id, { ...file, name: b.name?.slice(0, 200) || file.name });
        await deps.client.waitReady(job.user_id, a.id, { timeoutMs: 300_000 });
        ids.push(a.id);
      } catch {
        // skipped: one cutaway fewer
      }
    }
    return ids;
  }

  /** Epoch's timeline for an export: footage uploaded with Era's transcript (takes joined), then planned. */
  async function planExport(job: JobRow) {
    const transcript = job.input.transcript ? transcriptFromText(job.input.transcript) : null;
    if (!transcript) throw new EpochError(422, "no_transcript", "There's no transcript for Epoch to cut from.");
    // The style reference learns while the footage uploads (or since `prepare` started it).
    const early = job.input.reference && deps.prepared ? (await deps.prepared.get(job.id).catch(() => null))?.reference : undefined;
    const learning = job.input.reference ? learnedReference(job, early) : Promise.resolve(null);
    const onEpoch = await footageOnEpoch(job, transcript);
    const broll = await brollOnEpoch(job);
    const ref = await learning;
    const kit = deps.brandKit ? await deps.brandKit(job.user_id).catch(() => null) : null;
    // The account's DNA as Epoch's own fields (style pack, brand, stock b-roll) and the plan's caption look.
    const dna = job.input.dna ? dnaEditFields(job.input.dna, { prompt: job.input.prompt, epoch: job.input.epoch, hasBrandKit: Boolean(kit), hasReference: Boolean(ref?.referenceUsed) }) : null;
    const brand = await brandFor(job.user_id, kit, dna);
    const stock = dna?.stockBroll ?? stockBrollFor(job.input);
    let edit;
    try {
      edit = await deps.client.edit(job.user_id, {
        assetId: onEpoch.asset.id, style: dna?.style ?? epochStyleFor({ kind: job.kind, epoch: job.input.epoch, prompt: job.input.prompt }), platform: platformFor(job.input.prompt), prompt: epochPrompt(job.input),
        ...(onEpoch.transcript ? { transcript: onEpoch.transcript } : {}), idempotencyKey: job.id,
        editorial: true, music: musicFor(job.input), ...(brand ? { brand } : {}), ...(job.input.epoch?.title ? { title: job.input.epoch.title } : {}),
        ...(broll.length ? { broll } : {}),
        ...(typeof stock === "boolean" ? { stockBroll: stock } : {}),
        ...(ref?.referenceUsed && ref.style ? { myStyle: ref.style } : {}),
      });
    } finally {
      // The job's reference style has done its work (Epoch keeps 50 saved styles a user): best effort.
      if (ref?.style) void deps.client.deleteMyStyle(job.user_id, ref.style).catch(() => undefined);
    }
    const reference: ReferenceOutcome | null = ref ? { referenceUsed: ref.referenceUsed, referenceReason: ref.referenceReason, ...(ref.referenceStyle ? { referenceStyle: ref.referenceStyle } : {}) } : null;
    return { asset: onEpoch.asset, edit, broll, reference, dna };
  }

  return {
    modeFor,
    prepare,

    /** "isLaunch": an export with no footage that asks for a launch / promo film (Epoch's launch planner makes it). */
    isLaunch(job: JobRow): boolean {
      return job.job_type === "export" && !job.input.media?.key && !job.input.clips?.length && isLaunchRequest(job.input.prompt);
    },

    /** A launch film's plan (Era plan JSON), or null to let Claude plan it. The creator's brand kit colours go in. */
    async launch(job: JobRow): Promise<string | null> {
      const started = now();
      try {
        const kit = deps.brandKit ? await deps.brandKit(job.user_id).catch(() => null) : null;
        const style = LAUNCH_STYLES.find((s) => new RegExp(`\\b(${s.id.replace("_", "[ _-]")}|${s.label})\\b`, "i").test(job.input.prompt))?.id;
        const plan = await deps.client.launchPlan(job.user_id, {
          prompt: job.input.prompt, aspect: aspectFromPrompt(job.input.prompt), ...(style ? { style } : {}),
          ...(kit ? { brand: { colors: [kit.primary, kit.accent].filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)) } } : {}),
        });
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "ok", used: true, created_by: "epoch-launch", latency_ms: now() - started }).catch(() => undefined);
        return JSON.stringify(plan);
      } catch (err) {
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "failed", used: false, error: short(err), latency_ms: now() - started }).catch(() => undefined);
        return null;
      }
    },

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
          const revised = JSON.stringify({
            ...planFromTimeline(r.timeline), notes: r.explanation,
            // A change keeps the timeline it changes; a reference shapes new edits.
            ...(job.input.reference ? { referenceUsed: false, referenceReason: "A change to an edit keeps its timeline: Era's engine learns a reference video's style for new edits." } : {}),
          }); // prettier-ignore
          if (!parsePlan(revised).ok) throw new EpochError(422, "unreadable_plan", "Epoch's revision isn't one Era's renderer can read.");
          return revised;
        } catch (err) {
          // 422 needs_brain: a change the rule-based editor can't make yet. Claude takes it from the current plan.
          await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "failed", used: false, error: short(err), latency_ms: now() - started }).catch(() => undefined);
          return null;
        }
      }
      try {
        const { asset, edit, broll, reference, dna } = await planExport(job);
        const made = planFromTimeline(edit.timeline, broll);
        // Placed, moving type: learned from the reference, or asked for in words. It wins over the DNA's caption look.
        const kinetic = reference?.referenceStyle?.kinetic;
        const plan = kinetic || wantsKinetic(ownWords(job.input.prompt))
          ? withKineticType(made, kinetic?.accent ?? dna?.brand?.accent, transcriptFromText(job.input.transcript ?? "")?.segments.flatMap((g) => g.words) ?? [])
          : withCaptionTemplate(made, dna?.captionTemplate);
        if (!plan.clips.length) throw new EpochError(422, "empty_plan", "Epoch's edit used none of the footage.");
        // Never store a plan Era's renderer can't read: the other planner takes the edit instead.
        if (!parsePlan(JSON.stringify(plan)).ok) throw new EpochError(422, "unreadable_plan", "Epoch's edit isn't one Era's renderer can read.");
        await deps.record({ job_id: job.id, user_id: job.user_id, mode: "on", status: "ok", used: true, epoch_asset_id: asset.id, epoch_timeline_id: edit.id,
                            created_by: edit.timeline.metadata?.created_by ?? null, critique_score: edit.critique?.score ?? null, latency_ms: now() - started }); // prettier-ignore
        return JSON.stringify({
          ...plan,
          ...(reference ?? {}),
          ...(job.input.dna ? { dnaId: job.input.dna.id, dnaName: job.input.dna.name, dnaApplied: dna?.applied ?? [], dnaSkipped: dna?.skipped ?? [] } : {}),
        });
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
                                                                platform: platformFor(job.input.prompt), style: epochStyleFor({ kind: job.kind, epoch: job.input.epoch, prompt: job.input.prompt }) })).id; // prettier-ignore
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
