import type { EpochClient, EpochClipPick } from "../epoch/client.ts";
import { friendlyEpochError } from "../epoch/client.ts";
import type { GenStore } from "../epoch/jobs.ts";

/**
 * Clips: a long video cut into its best short clips, each edited and rendered by Era's engine.
 *
 *   1. The customer uploads the video to Era's storage (the usual presigned upload).
 *   2. create(): the engine downloads it itself from a short-lived storage link (POST /v1/assets/import), so a 2-hour
 *      file never passes through Era, and analyses it (transcript, faces, scenes, expressions).
 *   3. advance() (run on every status read, a little work each time): once the video is ready, the engine picks the
 *      clips (POST /v1/clips: whole passages that open on a hook and end on a finished sentence, strongest first),
 *      then each clip is charged one export credit (the same price as any export: an epoch_jobs row of kind
 *      "export", refunded if its render fails) and rendered (POST /v1/timelines/{id}/exports).
 *
 * The project is a JSON record (records/<user>/clips/<id>.json). Engine ids never reach the browser.
 */

/** One clip's charge, in tenths: the same export credit every edit costs (lib/credits.ts outputCreditsTenths). */
export const CLIP_TENTHS = 10;
export const MIN_CLIPS = 1;
export const MAX_CLIPS = 20;
export const MIN_SECONDS = 15;
export const MAX_SECONDS = 90;
export const ASPECTS = ["9:16", "1:1", "4:5", "16:9"] as const;
export type ClipAspect = (typeof ASPECTS)[number];
/** Long uploads take a while to analyse; a project still not ready after this is failed. */
export const ANALYSIS_TIMEOUT_MS = 3 * 60 * 60_000;

export type ClipState = "waiting" | "rendering" | "ready" | "failed" | "no_credits";
export type ClipItem = {
  rank: number;
  title: string;
  hook: string;
  score: number;
  reasons: string[];
  seconds: number;
  source: { start: number; end: number } | null;
  timelineId: string;
  state: ClipState;
  genJobId?: string | null;
  exportId?: string | null;
  progress?: number | null;
  error?: string | null;
};
/** `stockBroll`: library cutaways in each clip (absent on projects made before the switch existed: on). */
export type ClipOptions = { count: number; seconds: number; aspect: ClipAspect; style: string; focus: string; music: boolean; stockBroll?: boolean };
export type ClipStage = "analyzing" | "finding" | "rendering" | "done" | "failed";
export type ClipProject = {
  id: string;
  userId: string;
  name: string;
  key: string;
  size: number;
  opts: ClipOptions;
  assetId: string | null;
  stage: ClipStage;
  error: string | null;
  createdAt: number;
  updatedAt: number;
  clips: ClipItem[];
};

/** What the browser sees: no engine ids, no storage keys. */
export type ClipProjectView = {
  id: string;
  name: string;
  stage: ClipStage;
  error: string | null;
  createdAt: number;
  opts: ClipOptions;
  clips: (Omit<ClipItem, "timelineId" | "genJobId" | "exportId"> & { downloadable: boolean })[];
};

export type ClipsDeps = {
  client: Pick<EpochClient, "importUrl" | "asset" | "clips" | "createExport" | "getExport" | "exportDownloadUrl">;
  store: Pick<GenStore, "start" | "submitted" | "finish">;
  records: {
    save: (userId: string, name: string, data: ClipProject) => Promise<void>;
    read: (userId: string, name: string) => Promise<ClipProject | null>;
    list: (userId: string) => Promise<string[]>;
  };
  /** A short-lived link the engine can download the upload from (S3/R2 presigned GET). */
  readUrl: (key: string, seconds: number) => Promise<string>;
  objectSize: (key: string) => Promise<number | null>;
  now?: () => number;
  newId?: () => string;
};

export type CreateInput = {
  key: string;
  name: string;
  count?: number;
  seconds?: number;
  aspect?: string;
  style?: string;
  focus?: string;
  music?: boolean;
  stockBroll?: boolean;
};

export class ClipsError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, message: string, code = "clips_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));
const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska", m4v: "video/mp4" };

export function contentTypeFor(name: string): string {
  return VIDEO_TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "video/mp4";
}

export function normalizeOptions(i: Partial<CreateInput>): ClipOptions {
  const aspect = (ASPECTS as readonly string[]).includes(i.aspect ?? "") ? (i.aspect as ClipAspect) : "9:16";
  const style = typeof i.style === "string" && /^[\w-]{1,60}$/.test(i.style) ? i.style : "dynamic_captions";
  return {
    count: clamp(Number(i.count ?? 5) || 5, MIN_CLIPS, MAX_CLIPS),
    seconds: clamp(Number(i.seconds ?? 45) || 45, MIN_SECONDS, MAX_SECONDS),
    aspect,
    style,
    focus: (i.focus ?? "").toString().trim().slice(0, 500),
    music: i.music !== false,
    stockBroll: i.stockBroll !== false,
  };
}

export function view(p: ClipProject): ClipProjectView {
  return {
    id: p.id,
    name: p.name,
    stage: p.stage,
    error: p.error,
    createdAt: p.createdAt,
    opts: p.opts,
    clips: p.clips.map((c) => {
      const { rank, title, hook, score, reasons, seconds, source, state, progress, error } = c;
      return { rank, title, hook, score, reasons, seconds, source, state, progress, error, downloadable: state === "ready" };
    }),
  };
}

/** The engine's reasons ("hook words: why", "punchline after a build-up") in the customer's words. */
export function friendlyReason(r: string): string {
  const t = r.toLowerCase();
  if (t.startsWith("hook words")) return "Strong hook";
  if (t.startsWith("question")) return "Asks a question";
  if (t.startsWith("numbers")) return "Numbers people remember";
  if (t.startsWith("emotion")) return "Emotional";
  if (t.startsWith("punchline")) return "Punchline";
  if (t.startsWith("expression")) return "Big reaction";
  if (t.startsWith("on the topic")) return "On your topic";
  return "Strong moment";
}

function itemOf(c: EpochClipPick): ClipItem {
  return {
    rank: c.rank,
    title: (c.title ?? `Clip ${c.rank}`).slice(0, 120),
    hook: (c.hook ?? "").slice(0, 300),
    score: Math.round((c.score ?? 0) * 1000) / 1000,
    reasons: [...new Set((c.reasons ?? []).map((r) => friendlyReason(String(r))))].slice(0, 4),
    seconds: Math.round((c.seconds ?? 0) * 10) / 10,
    source: c.source ? { start: c.source.start, end: c.source.end } : null,
    timelineId: c.id,
    state: "waiting",
  };
}

export function createClipsService(d: ClipsDeps) {
  const now = d.now ?? (() => Date.now());
  const newId = d.newId ?? (() => crypto.randomUUID().replace(/-/g, "").slice(0, 20));

  async function save(p: ClipProject) {
    p.updatedAt = now();
    await d.records.save(p.userId, p.id, p);
  }

  async function create(userId: string, input: CreateInput): Promise<ClipProjectView> {
    if (!input.key.startsWith(`uploads/${userId}/`)) throw new ClipsError(403, "That video isn't yours.", "forbidden");
    const size = await d.objectSize(input.key);
    if (!size) throw new ClipsError(409, "The upload hasn't finished yet. Try again in a moment.", "not_uploaded");
    const name = (input.name || "video.mp4").slice(0, 200);
    const p: ClipProject = {
      id: newId(), userId, name, key: input.key, size, opts: normalizeOptions(input), assetId: null, stage: "analyzing",
      error: null, createdAt: now(), updatedAt: now(), clips: [],
    };
    try {
      const url = await d.readUrl(input.key, 6 * 3600);
      const asset = await d.client.importUrl(userId, { url, filename: name, contentType: contentTypeFor(name), size });
      p.assetId = asset.id;
    } catch (err) {
      throw new ClipsError(502, friendlyEpochError(err), "engine_unavailable");
    }
    await save(p);
    return view(p);
  }

  /** One step of work on a project; returns whether it changed. */
  async function advance(p: ClipProject): Promise<boolean> {
    if (p.stage === "done" || p.stage === "failed" || !p.assetId) return false;
    if (p.stage === "analyzing") {
      const a = await d.client.asset(p.userId, p.assetId);
      if (a.status === "failed" || a.status === "rejected" || a.status === "deleted") {
        p.stage = "failed";
        p.error = "We couldn't read this video. Try another file (MP4 or MOV with sound).";
        return true;
      }
      if (a.status !== "ready") {
        if (now() - p.createdAt > ANALYSIS_TIMEOUT_MS) {
          p.stage = "failed";
          p.error = "This video took too long to analyse. Try a shorter one.";
          return true;
        }
        return false;
      }
      p.stage = "finding";
    }
    if (p.stage === "finding") {
      const r = await d.client.clips(p.userId, {
        assetId: p.assetId, count: p.opts.count, targetSeconds: p.opts.seconds, aspect: p.opts.aspect, style: p.opts.style,
        focus: p.opts.focus, music: p.opts.music ? "auto" : "none", idempotencyKey: `clips-${p.id}`,
        stockBroll: p.opts.stockBroll !== false,
      });
      p.clips = (r.clips ?? []).map(itemOf).sort((a, b) => a.rank - b.rank);
      if (!p.clips.length) {
        p.stage = "failed";
        p.error = p.opts.focus
          ? "We couldn't find moments about that in this video. Try other words, or leave the focus empty."
          : "We couldn't find speech to cut clips from. Clips need a video where someone talks.";
        return true;
      }
      p.stage = "rendering";
    }
    let changed = p.stage === "rendering";
    let outOfCredits = false;
    for (const c of p.clips) {
      if (c.state === "waiting" && !outOfCredits) {
        const started = await d.store.start({
          userId: p.userId, kind: "export", credits: CLIP_TENTHS, requestId: `clip-${p.id}-${c.rank}`,
          params: { clips: p.id, rank: c.rank, timeline_id: c.timelineId },
        });
        if (!started.ok) {
          if (started.error === "insufficient_credits" || started.error === "payment_past_due") {
            outOfCredits = true;
            c.state = "no_credits";
            c.error = started.error === "payment_past_due" ? "Your last payment didn't go through." : "Not enough credits for this clip.";
          } else {
            c.state = "failed";
            c.error = "This clip couldn't start.";
          }
          changed = true;
          continue;
        }
        c.genJobId = started.job.id;
        try {
          const e = await d.client.createExport(p.userId, c.timelineId, { idempotencyKey: `clip-${p.id}-${c.rank}` });
          c.exportId = e.id;
          c.state = "rendering";
          c.progress = 0;
          await d.store.submitted(started.job.id, e.id);
        } catch (err) {
          c.state = "failed";
          c.error = friendlyEpochError(err);
          await d.store.finish(started.job.id, "failed", null, c.error);
        }
        changed = true;
      } else if (c.state === "rendering" && c.exportId) {
        const e = await d.client.getExport(p.userId, c.exportId);
        if (e.state === "succeeded") {
          c.state = "ready";
          c.progress = 1;
          if (c.genJobId) await d.store.finish(c.genJobId, "succeeded", { export_id: c.exportId }, null);
          changed = true;
        } else if (e.state === "failed" || e.state === "cancelled") {
          c.state = "failed";
          c.error = "This clip didn't render. Its credit was refunded.";
          if (c.genJobId) await d.store.finish(c.genJobId, "failed", null, e.error ?? "render failed");
          changed = true;
        } else if (typeof e.progress === "number" && e.progress !== c.progress) {
          c.progress = Math.round(e.progress * 100) / 100;
          changed = true;
        }
      }
    }
    if (p.clips.every((c) => c.state === "ready" || c.state === "failed" || c.state === "no_credits")) {
      p.stage = "done";
      changed = true;
    }
    return changed;
  }

  async function get(userId: string, id: string): Promise<ClipProjectView | null> {
    if (!/^[\w-]{1,100}$/.test(id)) return null;
    const p = await d.records.read(userId, id);
    if (!p || p.userId !== userId) return null;
    try {
      if (await advance(p)) await save(p);
    } catch (err) {
      // a hiccup talking to the engine: the next read tries again
      console.error("[clips] step failed:", (err as Error).message);
    }
    return view(p);
  }

  async function list(userId: string): Promise<ClipProjectView[]> {
    const names = (await d.records.list(userId)).slice(0, 20);
    const out = await Promise.all(names.map((n) => d.records.read(userId, n).catch(() => null)));
    return out.filter((p): p is ClipProject => !!p && p.userId === userId).map(view);
  }

  /** Charge and render a clip that was skipped for lack of credits (after a top-up). */
  async function retry(userId: string, id: string, rank: number): Promise<ClipProjectView | null> {
    const p = await d.records.read(userId, id);
    if (!p || p.userId !== userId) return null;
    const c = p.clips.find((x) => x.rank === rank);
    if (!c || c.state !== "no_credits") throw new ClipsError(409, "That clip doesn't need a retry.", "no_retry");
    c.state = "waiting";
    c.error = null;
    if (p.stage === "done") p.stage = "rendering";
    await advance(p);
    await save(p);
    return view(p);
  }

  /** A fresh link to a rendered clip's MP4 (about an hour), or null. */
  async function downloadUrl(userId: string, id: string, rank: number): Promise<string | null> {
    const p = await d.records.read(userId, id);
    const c = p && p.userId === userId ? p.clips.find((x) => x.rank === rank) : null;
    if (!c || c.state !== "ready" || !c.exportId) return null;
    return d.client.exportDownloadUrl(userId, c.exportId);
  }

  return { create, get, list, retry, downloadUrl, advance };
}

export type ClipsService = ReturnType<typeof createClipsService>;
