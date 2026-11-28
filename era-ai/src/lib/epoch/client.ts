import type { EpochPlatform, EpochStyle, EpochTranscript, EtsTimeline } from "./convert.ts";
import { MY_STYLE_ID, MY_STYLE_NAME, type EpochBrand, type LibraryStyle, type MusicChoice, type StyleFamily } from "./editing.ts";

/**
 * Era's server talking to Epoch's control plane. It acts for one user at a time with Epoch's service token
 * (EPOCH_SERVICE_TOKEN + X-Epoch-User), because background jobs (the transcript callback, retries) have no
 * browser session to forward. That token gets ordinary user scopes plus review:submit, nothing more.
 */

export type EpochConfig = { url: string; token: string; timeoutMs?: number };

export class EpochError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type EpochEditRequest = {
  assetId: string;
  /** A base pack or a style-library id (`cap-0042`, `hyb-0398` …). */
  style: EpochStyle | string;
  platform: EpochPlatform;
  prompt: string;
  transcript?: EpochTranscript;
  idempotencyKey: string;
  targetSeconds?: number;
  brand?: EpochBrand;
  title?: string;
  music?: MusicChoice;
  editorial?: boolean;
  /** Joined takes stay in their joined order (left out: what the join said). */
  keepOrder?: boolean;
  /** The customer's own b-roll: asset ids of their uploaded videos, ready on Epoch (cutaways). */
  broll?: string[];
  /** Stock b-roll cutaways from Epoch's library; left out, Epoch's default (on unless `broll` is given). */
  stockBroll?: boolean;
};
export type EpochStyleLibraryPage = { styles: LibraryStyle[]; total: number; next_cursor: string | null };
/** The learned style's sliders (Epoch my_style.TWEAKS): each optional, 1.0 / the measured value = as learned. */
export type EpochStyleTweaks = { pace?: number; caption_size?: number; zooms?: number; music_db?: number; sfx?: "learned" | "off" | "cuts" | "pops" | "both" };
/** A saved style on Epoch; `learned` is set once the creator taught it from their videos. */
export type EpochMyStyle = {
  name: string;
  learned?: {
    status: "queued" | "measuring" | "ready" | "failed";
    videos: string[];
    measured: number;
    progress: number;
    error?: string | null;
    notes?: string[];
    card: string[];
    tweaks: EpochStyleTweaks;
    profile?: Record<string, unknown> | null;
    pack?: { id: string; music?: { gain_db?: number } } & Record<string, unknown> | null;
  } | null;
};

export type EpochEdit = { id: string; timeline: EtsTimeline; critique: { score: number; summary?: string }; valid: boolean };
type Asset = { id: string; status: string; error?: string | null };
type UploadInit = { asset_id: string; upload_id: string; part_size: number; part_count: number; parts: { number: number; url: string }[] };

export type EpochLanguage = { code: string; name: string; script?: string; rtl?: boolean; transcribe?: boolean; captions?: boolean; edit?: boolean; voice_clone?: boolean; dub?: boolean; lip_sync?: boolean };
export type EpochConsentScript = { voice_name: string; language: string; script: string; challenge: string; expires_at: string | number; tips?: string };
export type EpochVoice = { id: number; voice_name: string; language: string; status: string; verified: boolean; reason?: string | null; sample_seconds?: number | null; created_at: string; revoked_at?: string | null };
export type EpochGenJob = { job_id: string; status_url: string; credits: number };
/** Era's designed voices (GET /v1/voices/library): none is a clone of anyone. */
export type EpochLibraryVoice = { id: string; name: string; gender: string; age: string; accent: string; language: string; tags: string[]; default_style: string; sample_url: string | null };
export type EpochVoiceLibrary = { voices: EpochLibraryVoice[]; styles: { id: string; label: string }[] };
export type EpochVoiceoverRequest = { text: string; voice?: string; voiceId?: number; language?: string; style?: string; speed?: number; idempotencyKey?: string };
export type EpochJobState = "queued" | "running" | "succeeded" | "failed" | "cancelled";
export type EpochJob = { id: string; kind: string; state: EpochJobState | string; progress: number; error: string | null; resumed?: boolean; result: Record<string, unknown> | null };
export type EpochExport = { id: string; timeline_id: string; state: EpochJobState | string; progress: number; error: string | null; resumed?: boolean; download_url?: string; download_expires_in?: number };
/** `download_url`: generated speech and dubs only, once ready (presigned, 15 minutes; never stored by Era). */
/** One clip POST /v1/clips cut from a long video: a timeline to export, with why it was picked. */
export type EpochClipPick = {
  rank: number;
  id: string;
  seconds: number;
  title: string | null;
  hook?: string;
  score?: number;
  reasons?: string[];
  relevance?: number;
  /** 1–99: how the clip's sentences rank against every sentence of the video. */
  virality?: number;
  source?: { start: number; end: number };
  critique?: { score: number; summary?: string };
};
/** Clip layouts: follow the speaker, two speakers stacked, or a stream's facecam over its gameplay. */
export type ClipLayout = "auto" | "speaker" | "split" | "stream";
export type EpochClipsRequest = {
  assetId: string; count: number; targetSeconds: number; aspect: "9:16" | "4:5" | "1:1" | "16:9"; style: string;
  focus?: string; music?: "none" | "auto"; brand?: unknown; idempotencyKey: string;
  /** Stock b-roll cutaways in each clip (Epoch's default: on). */
  stockBroll?: boolean;
  layout?: ClipLayout;
  /** A stream's chat replay, counted per second of the video: its spikes lift those moments. */
  chat?: { perSecond: number[]; hypePerSecond: number[] };
  /** Re-cut one clip to exactly this source range (seconds). */
  trim?: { start: number; end: number };
};
export type EpochAsset = Asset & { kind?: string | null; probe?: { duration?: { seconds?: number } } | null; derived?: Record<string, string>; download_url?: string };

// ── Motion: explainers, scenes, camera moves, stills, sketches, VFX (Epoch explainer_routes.py, ADR-0028) ──
export type EpochExplainerCatalogue = {
  templates: { id: string; label: string; about: string }[];
  styles: { id: string; label: string; about: string; light: boolean; brand?: Record<string, unknown> }[];
};
export type EpochExplainerRequest = {
  prompt: string; template?: string; style?: string; aspect?: "9:16" | "16:9" | "1:1" | "4:5"; seconds?: number;
  language?: string; brand?: EpochBrand; captions?: boolean;
}; // prettier-ignore
export type EpochExplainer = { id: string | null; script: string; seconds: number; notes: string[]; voiceover_slots: { scene: number; start: number; seconds: number; text: string }[]; plan: Record<string, unknown> };
/** One scene as `GET /v1/timelines/{id}/scenes` lists it (explainer/scenes.py Scene.view). */
export type EpochScene = {
  index: number; id: string; kind: string; label: string; template: string; params: Record<string, unknown>;
  start: number; seconds: number; narration: string;
  voiceover?: { text: string; estimated_seconds: number; asset_id: string | null };
}; // prettier-ignore
export type EpochSceneList = { id: string; seconds: number; scenes: EpochScene[] };
export type EpochScenePatch = { seconds?: number; params?: Record<string, unknown>; narration?: string; label?: string; title_scale?: number };
export type EpochCameraPreset = { id: string; label: string; description: string; layered: boolean; fallback: string | null; default_seconds: number; tags: string[]; works_on: string[] };
export type EpochVfxPreset = { id: string; label: string; description: string; effects: string[] };
export type EpochTimelineDoc = { id: string; timeline: Record<string, unknown>; critique?: unknown; revisions?: number };
export type EpochAnimateImageRequest = { assetId: string; preset: string; seconds?: number; aspect?: "9:16" | "16:9" | "1:1" | "4:5"; focusX?: number; focusY?: number; intensity?: number };
export type EpochAnimateSketchRequest = { assetId: string; seconds?: number; aspect?: "9:16" | "16:9" | "1:1" | "4:5"; ink?: string; paper?: string };

/**
 * Epoch's problem+json errors in words for Era's customers. Epoch's own wording is written for developers and can
 * mention credits Era's customers don't have (Era bills them itself), so only known codes get through.
 */
export function friendlyEpochError(err: unknown): string {
  if (!(err instanceof EpochError)) return "Era's engine is unavailable right now. Please try again in a moment.";
  const byCode: Record<string, string> = {
    voice_not_found: "That voice doesn't exist (or was deleted).",
    voice_not_ready: "That voice isn't verified yet, or it was deleted.",
    bad_challenge: "The script expired or doesn't match. Get a new script and record it again.",
    recording_not_ready: "The recording couldn't be read. Please record it again.",
    voice_consent_required: "Only a voice you've recorded the consent script for can be used.",
    voice_consent_unverified: "That voice hasn't passed verification.",
    language_not_supported: "That language isn't available for your voice yet.",
    confirm_own_face: "Lip sync is only for footage of yourself, or of someone whose written consent you have. Tick the box to confirm.",
    too_long: "Dub up to 10 minutes at a time. Cut the video first.",
    needs_brain: "Translating this footage isn't available yet. Try a language the video is already in.",
    no_transcript: "This video has no transcript yet, so it can't be dubbed.",
    asset_not_ready: "The video is still being processed. Try again in a minute.",
    asset_failed: "Era's engine couldn't read this video.",
    asset_timeout: "Processing the video took too long. Please try again.",
    not_video: "Dubbing works on videos only.",
    content_refused: "This can't be made: it goes against our content rules.",
    moderation_unavailable: "Our content check is unavailable right now. Please try again shortly.",
    rate_limited: "Too many requests. Please wait a moment and try again.",
    daily_export_limit: "You've reached today's export limit. More tomorrow.",
    exports_paused: "Exports are paused for now. Your edit is saved; try again later.",
    file_too_large: "That file is too large.",
    insufficient_credits: "Era's engine couldn't take this job right now. Your credits were not used.",
    job_not_found: "That job doesn't exist.",
    export_not_found: "That export doesn't exist.",
    timeline_not_found: "That edit isn't available on Era's engine.",
    platform_page: "That's a page, not a video file. Upload the file, or paste a direct link to it.",
    bad_import_url: "Video links must be https links to the file itself.",
    import_host_not_allowed: "That link can't be reached. Upload the file instead.",
    bad_trim: "A trim needs a start before its end, at most 5 minutes, inside the video.",
  };
  if (byCode[err.code]) return byCode[err.code];
  if (err.status === 401 || err.status === 403) return "Era's engine isn't available right now.";
  if (err.status === 404) return "That isn't available any more.";
  if (err.status === 429) return byCode.rate_limited;
  if (err.status >= 500) return "Era's engine is unavailable right now. Please try again in a moment.";
  return "Era's engine couldn't do that. Please check and try again.";
}

export function createEpochClient(cfg: EpochConfig, doFetch: typeof fetch = globalThis.fetch) {
  const base = cfg.url.replace(/\/+$/, "");

  async function call<T>(userId: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const res = await doFetch(`${base}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "X-Epoch-User": userId,
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(cfg.timeoutMs ?? 60_000),
    });
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const p = (json ?? {}) as { code?: string; detail?: string; title?: string };
      throw new EpochError(res.status, p.code ?? "epoch_error", p.detail ?? p.title ?? `Epoch answered ${res.status}.`);
    }
    return json as T;
  }

  return {
    health: () => doFetch(`${base}/v1/health`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.ok).catch(() => false),

    /**
     * Uploads footage in parts straight from Era's storage to Epoch's presigned URLs (nothing is held in memory
     * beyond one part), then completes it with Era's transcript so Epoch doesn't transcribe it again.
     */
    async upload(
      userId: string,
      file: { name: string; size: number; contentType: string; read: (start: number, end: number) => Promise<Uint8Array> },
      transcript?: EpochTranscript,
      /** `analyze: false`: Epoch only probes it (a take to be joined); `preview: false`: no preview proxy (faster). */
      opts: { analyze?: boolean; preview?: boolean } = {},
    ): Promise<Asset> {
      const init = await call<UploadInit>(userId, "/v1/assets/uploads", { body: { filename: file.name.slice(0, 500) || "footage.mp4", size: file.size, content_type: file.contentType } });
      const urls = new Map(init.parts.map((p) => [p.number, p.url]));
      const done: { number: number; etag: string }[] = [];
      for (let n = 1; n <= init.part_count; n++) {
        if (!urls.has(n)) {
          const more = Array.from({ length: Math.min(50, init.part_count - n + 1) }, (_, i) => n + i).join(",");
          const r = await call<{ parts: { number: number; url: string }[] }>(userId, `/v1/assets/${init.asset_id}/parts?numbers=${more}`);
          for (const p of r.parts) urls.set(p.number, p.url);
        }
        const start = (n - 1) * init.part_size;
        const body = await file.read(start, Math.min(file.size, start + init.part_size));
        const put = await doFetch(urls.get(n)!, { method: "PUT", body: body as unknown as BodyInit, signal: AbortSignal.timeout(300_000) });
        if (!put.ok) throw new EpochError(put.status, "part_upload_failed", `Part ${n} of the footage didn't upload.`);
        done.push({ number: n, etag: (put.headers.get("etag") ?? "").replace(/"/g, "") || `part-${n}` });
      }
      return call<Asset>(userId, `/v1/assets/${init.asset_id}/complete`, {
        body: {
          upload_id: init.upload_id,
          parts: done,
          ...(transcript ? { transcript } : {}),
          ...(opts.analyze === false ? { analyze: false } : {}),
          ...(opts.preview === false ? { preview: false } : {}),
        },
      });
    },

    /**
     * Takes already uploaded to Epoch (ready), joined in order into one new video asset (each take a chapter, so
     * the editor can cut across them). The join runs in Epoch's ingest job: wait for the returned asset. `ordered`:
     * edits keep this order; otherwise Epoch's editor puts the takes in story order.
     */
    join: (
      userId: string,
      assetIds: readonly string[],
      /** `transcript`: the joined timeline's (Era's), so Epoch doesn't transcribe the join; `preview: false`: no proxy. */
      opts: { filename?: string; ordered?: boolean; transcript?: EpochTranscript; preview?: boolean; transcribe?: boolean } = {},
    ) =>
      call<Asset>(userId, "/v1/assets/join", {
        body: {
          asset_ids: [...assetIds],
          filename: (opts.filename ?? "").slice(0, 500) || "takes.mp4",
          ordered: opts.ordered === true,
          ...(opts.transcript ? { transcript: opts.transcript } : {}),
          ...(opts.preview === false ? { preview: false } : {}),
          // no transcript yet (Era is still making it): Epoch doesn't make one; Era's goes with the edit
          ...(opts.transcribe === false ? { transcribe: false } : {}),
        },
      }),

    /**
     * A long video Epoch downloads itself from a presigned storage link (POST /v1/assets/import): nothing passes
     * through Era. Poll the returned asset (waitReady / asset) until it's ready: transcript, faces and scenes done.
     */
    importUrl: (
      userId: string,
      p: { url: string; filename: string; contentType: string; size?: number; publicLink?: boolean },
      /** `transcribe: false`: Epoch makes no transcript (Era sends its own with the edit); `analyze: false`: probe only. */
      opts: { analyze?: boolean; transcribe?: boolean } = {},
    ) =>
      call<Asset>(userId, "/v1/assets/import", {
        body: {
          url: p.url, filename: p.filename.slice(0, 500) || "video.mp4", content_type: p.contentType, ...(p.size ? { size: p.size } : {}),
          ...(p.publicLink ? { public_link: true } : {}),
          ...(opts.analyze === false ? { analyze: false } : {}), ...(opts.transcribe === false ? { transcribe: false } : {}),
        },
      }),

    /** The video's best clips (POST /v1/clips): each a timeline to export, strongest first. Same key, same clips. */
    clips: (userId: string, r: EpochClipsRequest) =>
      call<{ clips: EpochClipPick[]; found?: number; replayed?: boolean; layout?: ClipLayout }>(userId, "/v1/clips", {
        body: {
          asset_id: r.assetId, count: r.count, target_seconds: r.targetSeconds, aspect: r.aspect, style: r.style === MY_STYLE_ID ? "dynamic_captions" : r.style,
          focus: (r.focus ?? "").slice(0, 2000), music: r.music ?? "auto", idempotency_key: r.idempotencyKey.slice(0, 120),
          ...(r.brand ? { brand: r.brand } : {}),
          ...(typeof r.stockBroll === "boolean" ? { stock_broll: r.stockBroll } : {}),
          ...(r.layout && r.layout !== "auto" ? { layout: r.layout } : {}),
          ...(r.chat && r.chat.perSecond.length ? { chat: { per_second: r.chat.perSecond, hype_per_second: r.chat.hypePerSecond } } : {}),
          ...(r.trim ? { trim: { start: r.trim.start, end: r.trim.end } } : {}),
        },
      }),

    /** One page of Epoch's style library (1,000 styles a family); pass `next_cursor` back as `cursor`. */
    styleLibrary: (userId: string, q: { family?: StyleFamily; q?: string; cursor?: string; limit?: number } = {}) => {
      const params = new URLSearchParams();
      if (q.family) params.set("family", q.family);
      if (q.q) params.set("q", q.q.slice(0, 100));
      if (q.cursor) params.set("cursor", q.cursor.slice(0, 20));
      if (q.limit) params.set("limit", String(Math.max(1, Math.min(200, Math.trunc(q.limit)))));
      const qs = params.toString();
      return call<EpochStyleLibraryPage>(userId, `/v1/styles/library${qs ? `?${qs}` : ""}`);
    },

    /** Waits until Epoch has probed the footage (its own analysis keeps running in the background). */
    async waitReady(userId: string, assetId: string, { timeoutMs = 240_000, everyMs = 1_000 } = {}): Promise<Asset> {
      const until = Date.now() + timeoutMs;
      for (;;) {
        let a: Asset;
        try {
          a = await call<Asset>(userId, `/v1/assets/${assetId}`);
        } catch (err) {
          // polling too fast for the rate limit is no reason to give up on the footage: wait a moment and ask again
          if (err instanceof EpochError && err.status === 429 && Date.now() < until) {
            await new Promise((r) => setTimeout(r, 1_000));
            continue;
          }
          throw err;
        }
        if (a.status === "ready") return a;
        if (a.status === "failed" || a.status === "deleted" || a.status === "rejected") throw new EpochError(422, "asset_failed", a.error ?? "Epoch couldn't process the footage.");
        if (Date.now() > until) throw new EpochError(504, "asset_timeout", "Epoch took too long to process the footage.");
        await new Promise((r) => setTimeout(r, everyMs));
      }
    },

    /**
     * One edit (POST /v1/edits). `style` is a base pack or a style-library id; `transcript` left out, Epoch uses the
     * one it made (joined takes); `brand`, `title`, `music` and `editorial` are only sent when given, so Epoch's own
     * defaults apply otherwise.
     */
    async edit(userId: string, req: EpochEditRequest): Promise<EpochEdit> {
      const r = await call<{ edits: EpochEdit[] }>(userId, "/v1/edits", {
        body: {
          // the creator's learned style: Epoch fills the pack (and its other saved settings) from it
          asset_id: req.assetId, ...(req.style === MY_STYLE_ID ? { my_style: MY_STYLE_NAME } : { style: req.style }), platform: req.platform, prompt: req.prompt.slice(0, 20_000),
          ...(req.transcript ? { transcript: req.transcript } : {}),
          idempotency_key: req.idempotencyKey.slice(0, 120), ...(req.targetSeconds ? { target_seconds: req.targetSeconds } : {}),
          ...(req.brand ? { brand: req.brand } : {}),
          ...(req.title ? { title: req.title.slice(0, 300) } : {}),
          ...(req.music ? { music: req.music } : {}),
          ...(typeof req.editorial === "boolean" ? { editorial: req.editorial } : {}),
          ...(typeof req.keepOrder === "boolean" ? { keep_order: req.keepOrder } : {}),
          ...(req.broll?.length ? { broll: req.broll.slice(0, 20) } : {}),
          ...(typeof req.stockBroll === "boolean" ? { stock_broll: req.stockBroll } : {}),
        },
      });
      if (!r.edits?.[0]) throw new EpochError(502, "no_edit", "Epoch returned no edit.");
      return r.edits[0];
    },

    // ── the creator's learned style (Epoch's my-styles: learned from their own finished videos) ──

    /** The saved style `name` (with `learned`: status, card, sliders), or null when there is none. */
    async myStyle(userId: string, name: string = MY_STYLE_NAME): Promise<EpochMyStyle | null> {
      try {
        return await call<EpochMyStyle>(userId, `/v1/my-styles/${encodeURIComponent(name)}`);
      } catch (e) {
        if (e instanceof EpochError && e.status === 404) return null;
        throw e;
      }
    },

    /** Learn `name` from these of the creator's videos (Epoch assets): runs in the background, poll myStyle. */
    learnStyle: (userId: string, assetIds: readonly string[], tweaks: EpochStyleTweaks = {}, name: string = MY_STYLE_NAME) =>
      call<EpochMyStyle>(userId, `/v1/my-styles/${encodeURIComponent(name)}/learn`, { body: { asset_ids: [...assetIds].slice(0, 20), tweaks } }),

    /** Move the learned style's sliders. */
    tweakStyle: (userId: string, tweaks: EpochStyleTweaks, name: string = MY_STYLE_NAME) =>
      call<EpochMyStyle>(userId, `/v1/my-styles/${encodeURIComponent(name)}/tweaks`, { method: "PATCH", body: tweaks }),

    deleteMyStyle: (userId: string, name: string = MY_STYLE_NAME) =>
      call<{ deleted: boolean }>(userId, `/v1/my-styles/${encodeURIComponent(name)}`, { method: "DELETE" }),

    /** A launch film's plan (Era render plan JSON with `launch`) from a prompt: Epoch's own rules, nothing charged. */
    async launchPlan(userId: string, req: { prompt: string; style?: string; seconds?: number; aspect?: string; brand?: Record<string, unknown> }): Promise<Record<string, unknown>> {
      return call<Record<string, unknown>>(userId, "/v1/launch/plan", { body: { prompt: req.prompt.slice(0, 4000), ...(req.style ? { style: req.style } : {}),
        ...(req.seconds ? { seconds: req.seconds } : {}), ...(req.aspect ? { aspect: req.aspect } : {}), ...(req.brand ? { brand: req.brand } : {}) } }); // prettier-ignore
    },

    async revise(userId: string, timelineId: string, request: string): Promise<{ timeline: EtsTimeline; explanation: string }> {
      const r = await call<{ explanation: string }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/revise`, { body: { request: request.slice(0, 20_000) } });
      const tl = await call<{ timeline: EtsTimeline }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}`);
      return { timeline: tl.timeline, explanation: r.explanation };
    },

    /** The customer exported this Epoch edit; Epoch keeps it as a learning example only if they opted in. */
    final: (userId: string, timelineId: string) =>
      call<{ recorded: boolean; reason?: string }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/final`, { body: { outcome: "exported" } }),

    /** A blind-review pair: Claude's plan and the Epoch timeline for the same request. Comparison only, never training. */
    reviewPair: (userId: string, p: { timelineId: string; claudePlan: unknown; model: string; prompt: string; platform: EpochPlatform; style: EpochStyle | string }) =>
      call<{ id: string }>(userId, "/v1/review/pairs", {
        body: { candidates: [{ system: "claude", model_version: p.model, plan: p.claudePlan }], epoch_timeline_id: p.timelineId, prompt: p.prompt.slice(0, 20_000), platform: p.platform, style: p.style },
      }),

    // ── Motion (explainer_routes.py): all on Epoch's CPU, nothing charged by Epoch ──

    explainerStyles: (userId: string) => call<EpochExplainerCatalogue>(userId, "/v1/explainers/styles"),
    createExplainer: (userId: string, r: EpochExplainerRequest) =>
      call<EpochExplainer>(userId, "/v1/explainers", {
        body: {
          prompt: r.prompt.slice(0, 4000), aspect: r.aspect ?? "9:16", captions: r.captions ?? true,
          ...(r.template ? { template: r.template } : {}), ...(r.style ? { style: r.style } : {}),
          ...(r.seconds ? { seconds: r.seconds } : {}), ...(r.language ? { language: r.language.slice(0, 16) } : {}),
          ...(r.brand ? { brand: r.brand } : {}),
        },
      }), // prettier-ignore
    timeline: (userId: string, timelineId: string) => call<EpochTimelineDoc>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}`),
    scenes: (userId: string, timelineId: string) => call<EpochSceneList>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/scenes`),
    addScene: (userId: string, timelineId: string, s: { after: number; headline: string; body?: string; narration?: string; seconds?: number }) =>
      call<EpochSceneList>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/scenes`, {
        body: { after: s.after, headline: s.headline, body: s.body ?? "", ...(s.narration !== undefined ? { narration: s.narration } : {}), ...(s.seconds ? { seconds: s.seconds } : {}) },
      }),
    patchScene: (userId: string, timelineId: string, n: number, patch: EpochScenePatch) =>
      call<EpochSceneList>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/scenes/${n}`, { method: "PATCH", body: patch }),
    deleteScene: (userId: string, timelineId: string, n: number) =>
      call<EpochSceneList>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/scenes/${n}`, { method: "DELETE" }),
    sceneVoiceover: (userId: string, timelineId: string, n: number, assetId: string) =>
      call<EpochSceneList>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/scenes/${n}/voiceover`, { body: { asset_id: assetId } }),
    /** A chat edit through Epoch's revise path (scene commands run first there). Answers the explanation only. */
    reviseText: (userId: string, timelineId: string, request: string) =>
      call<{ id: string; explanation: string }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/revise`, { body: { request: request.slice(0, 20_000) } }),
    undo: (userId: string, timelineId: string) => call<{ id: string; revisions: number }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/undo`, { body: {} }),
    cameraPresets: (userId: string) => call<{ presets: EpochCameraPreset[] }>(userId, "/v1/camera/presets").then((r) => r.presets ?? []),
    applyCamera: (userId: string, timelineId: string, c: { itemId: string; preset: string; focusX?: number; focusY?: number; intensity?: number }) =>
      call<{ id: string; preset: string }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/camera`, {
        body: { item_id: c.itemId, preset: c.preset, focus_x: c.focusX ?? 0.5, focus_y: c.focusY ?? 0.45, intensity: c.intensity ?? 1 },
      }),
    vfxPresets: (userId: string) => call<{ presets: EpochVfxPreset[] }>(userId, "/v1/vfx/presets").then((r) => r.presets ?? []),
    applyVfx: (userId: string, timelineId: string, v: { preset: string; itemId?: string; start?: number; duration?: number }) =>
      call<{ id: string; preset: string }>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/vfx`, {
        body: { preset: v.preset, ...(v.itemId ? { item_id: v.itemId } : {}), ...(v.start ? { start: v.start } : {}), ...(v.duration ? { duration: v.duration } : {}) },
      }),
    animateImage: (userId: string, r: EpochAnimateImageRequest) =>
      call<{ id: string; preset: string; method: string; notes: string[]; assets: string[]; seconds: number }>(userId, "/v1/animate/image", {
        body: {
          asset_id: r.assetId, preset: r.preset, seconds: r.seconds ?? 5, ...(r.aspect ? { aspect: r.aspect } : {}),
          focus_x: r.focusX ?? 0.5, focus_y: r.focusY ?? 0.45, intensity: r.intensity ?? 1,
        },
      }), // prettier-ignore
    animateSketch: (userId: string, r: EpochAnimateSketchRequest) =>
      call<{ id: string; asset_id: string; strokes: number; seconds: number; notes: string[] }>(userId, "/v1/animate/sketch", {
        body: { asset_id: r.assetId, seconds: r.seconds ?? 6, ...(r.aspect ? { aspect: r.aspect } : {}), ...(r.ink ? { ink: r.ink } : {}), ...(r.paper ? { paper: r.paper } : {}) },
      }),

    // ── voices, speech, dubs, languages, exports, jobs (Epoch gen_routes / app.py) ──

    /** The languages Epoch can transcribe, caption, clone and dub (no user scope needed, sent as the user anyway). */
    languages: (userId: string) => call<{ languages: EpochLanguage[] }>(userId, "/v1/languages").then((r) => r.languages ?? []),

    /** Step 1 of cloning: the script to read aloud (~10 s) and the signed challenge that proves the recording is fresh. */
    consentScript: (userId: string, p: { voiceName: string; language?: string }) =>
      call<EpochConsentScript>(userId, `/v1/voices/consent-script?${new URLSearchParams({ voice_name: p.voiceName.slice(0, 80), language: (p.language ?? "en").slice(0, 16) })}`),

    asset: (userId: string, assetId: string) => call<EpochAsset>(userId, `/v1/assets/${encodeURIComponent(assetId)}`),

    /** A one-hour download link to a video or image an edit's timeline uses (a stock or library cutaway). */
    timelineAssetUrl: (userId: string, timelineId: string, assetId: string) =>
      call<{ id: string; kind: string; url: string; expires_in: number; license?: string | null; credit?: string | null }>(
        userId,
        `/v1/timelines/${encodeURIComponent(timelineId)}/assets/${encodeURIComponent(assetId)}/url`,
      ),

    /** Step 2: the uploaded recording becomes the consent and the voice sample once verification passes. */
    createVoice: (userId: string, p: { challenge: string; recordingAssetId: string }) =>
      call<EpochVoice & { job_id: string }>(userId, "/v1/voices", { body: { challenge: p.challenge, recording_asset_id: p.recordingAssetId } }),
    voices: (userId: string) => call<{ voices: EpochVoice[] }>(userId, "/v1/voices").then((r) => r.voices ?? []),
    voice: (userId: string, voiceId: number) => call<EpochVoice>(userId, `/v1/voices/${voiceId}`),
    /** Withdraws consent: the voice can't be used again and its sample is deleted. */
    deleteVoice: (userId: string, voiceId: number) => call<void>(userId, `/v1/voices/${voiceId}`, { method: "DELETE" }),

    speech: (userId: string, voiceId: number, p: { text: string; language: string; idempotencyKey?: string }) =>
      call<EpochGenJob>(userId, `/v1/voices/${voiceId}/speech`, { body: { text: p.text, language: p.language, ...(p.idempotencyKey ? { idempotency_key: p.idempotencyKey.slice(0, 120) } : {}) } }),

    voiceLibrary: (userId: string) => call<EpochVoiceLibrary>(userId, "/v1/voices/library"),
    /** Starts a speech worker ahead of a voiceover (a cold one takes a minute or more to load its model). */
    voiceWarm: (userId: string, language?: string) =>
      call<{ warming: boolean }>(userId, `/v1/voices/warm${language ? `?language=${encodeURIComponent(language)}` : ""}`, { body: {} }),
    /** A voiceover of any length in a library voice (or the user's own verified voice), in a delivery style. */
    voiceover: (userId: string, p: EpochVoiceoverRequest) =>
      call<EpochGenJob>(userId, "/v1/voiceover", {
        body: {
          text: p.text,
          ...(p.voice ? { voice: p.voice } : {}),
          ...(p.voiceId !== undefined ? { voice_id: p.voiceId } : {}),
          language: (p.language ?? "en").slice(0, 16),
          ...(p.style ? { style: p.style } : {}),
          ...(p.speed ? { speed: p.speed } : {}),
          ...(p.idempotencyKey ? { idempotency_key: p.idempotencyKey.slice(0, 120) } : {}),
        },
      }),

    dub: (userId: string, assetId: string, p: { voiceId: number; language: string; lipsync: boolean; confirmOwnFace: boolean; keepBackground?: boolean; idempotencyKey?: string }) =>
      call<EpochGenJob>(userId, `/v1/assets/${encodeURIComponent(assetId)}/dubs`, {
        body: {
          voice_id: p.voiceId, language: p.language, lipsync: p.lipsync, confirm_own_face: p.confirmOwnFace, keep_background: p.keepBackground ?? true,
          ...(p.idempotencyKey ? { idempotency_key: p.idempotencyKey.slice(0, 120) } : {}),
        },
      }),

    createExport: (userId: string, timelineId: string, p: { idempotencyKey?: string } = {}) =>
      call<EpochExport>(userId, `/v1/timelines/${encodeURIComponent(timelineId)}/exports`, { body: p.idempotencyKey ? { idempotency_key: p.idempotencyKey.slice(0, 120) } : {} }),
    getExport: (userId: string, exportId: string) => call<EpochExport>(userId, `/v1/exports/${encodeURIComponent(exportId)}`),
    /** A fresh signed link to the exported MP4 (valid about an hour), or null while it isn't done. */
    async exportDownloadUrl(userId: string, exportId: string): Promise<string | null> {
      const e = await call<EpochExport>(userId, `/v1/exports/${encodeURIComponent(exportId)}`);
      return e.state === "succeeded" && typeof e.download_url === "string" ? e.download_url : null;
    },

    job: (userId: string, jobId: string) => call<EpochJob>(userId, `/v1/jobs/${encodeURIComponent(jobId)}`),

    training: (userId: string) => call<{ allowed: boolean; terms_version: string | null }>(userId, "/v1/me/training"),
    /** One edit signal for Era's own editing engine (kept only for customers who allow it; lib/training). */
    trainingEvent: (userId: string, event: unknown) => call<{ recorded: boolean }>(userId, "/v1/me/training/events", { body: event }),
    /** Counts of what Era's editing engine has kept to learn from (service token; no content). */
    trainingStats: () =>
      call<{ examples: number; era?: { training_examples: number; usable_exports: number; claude_exports: number; users: number; outcomes: Record<string, number> } }>(
        "era-admin", "/v1/admin/customer/stats"),
    /** The customer deleted this export: what was kept of it goes too. */
    forgetExport: (userId: string, exportId: string) =>
      call<{ deleted: number }>(userId, `/v1/me/training/exports/${encodeURIComponent(exportId)}`, { method: "DELETE" }),
    /** The customer deleted their account: every signal, example and the choice itself go. */
    forgetAccount: (userId: string) => call<{ deleted: number }>(userId, "/v1/me/training", { method: "DELETE" }),
    setTraining: (userId: string, allowed: boolean, termsVersion: string) =>
      call<{ allowed: boolean; deleted: number }>(userId, "/v1/me/training", { method: "PUT", body: { allowed, terms_version: termsVersion } }),
  };
}

export type EpochClient = ReturnType<typeof createEpochClient>;
