import { ProviderRejected, ProviderUncertain, type Capabilities, type CreateRequest, type ProviderSnapshot, type ReviseRequest, type VideoProvider } from "./provider.ts";
import type { JobOptions, JobStage } from "./types.ts";

/**
 * Server-side adapter for the Motionvid REST API (v1), written strictly from
 * the public documentation at motionvid.ai/api-docs:
 *   POST /v1/videos            create a job (202 → { id, status, … })
 *   GET  /v1/videos/{id}       poll a job (status, phase, progress, download_url)
 *   POST /v1/videos/{id}/edit  new job that edits a finished one (multi-scene only)
 * Nothing else is called. The API key is read by the caller from the server
 * environment and is only ever sent in the Authorization header.
 */

export const MOTIONVID_DEFAULT_BASE_URL = "https://us-central1-motionvid-ai.cloudfunctions.net/api";

/** Documented render resolutions we allow ops to choose with MOTIONVID_RESOLUTION. */
export const MOTIONVID_RESOLUTIONS = ["720p", "1080p", "4K"] as const;
export type MotionvidResolution = (typeof MOTIONVID_RESOLUTIONS)[number];

type Fetch = typeof fetch;

export type MotionvidConfig = {
  apiKey: string;
  baseUrl?: string;
  resolution?: MotionvidResolution;
  fetch?: Fetch;
  timeoutMs?: number;
};

/** Era output → documented model. Customers only ever see Era's names. */
const MODEL_FOR_OUTPUT: Record<JobOptions["output"], string> = {
  motion: "miltos-6-fast", // documented default, full multi-scene path
  graphic: "miltos-4", // documented code-only single scene (no audio, no AI footage)
};

export const motionvidCapabilities: Capabilities = {
  // The docs describe no way to start a job from a customer's own video file
  // (POST /v1/videos takes images, documents and audio only). Kept off until
  // Motionvid documents one — see HANDOVER.md.
  footageEdit: false,
  // POST /v1/videos/{id}/edit is documented for multi-scene jobs only.
  revise: (options) => options.output === "motion",
  maxReferenceImages: 8, // docs allow 20; Era keeps it smaller
  maxReferenceBytes: 25 * 1024 * 1024, // docs: 25MB max per image
  referenceTypes: ["image/png", "image/jpeg", "image/webp"], // docs also allow SVG; not accepted from customers
};

export function buildCreateBody(req: CreateRequest, resolution: MotionvidResolution): Record<string, unknown> {
  const o = req.options;
  const multiScene = o.output === "motion";
  const body: Record<string, unknown> = {
    prompt: req.prompt,
    model: MODEL_FOR_OUTPUT[o.output],
    aspect_ratio: o.aspect,
    duration: o.durationSeconds,
    render: true,
    resolution,
  };
  // Audio and AI footage are documented as multi-scene only (400 on single-scene models).
  if (multiScene) {
    if (o.visuals) body.ai_video = o.visuals === "graphics" ? "off" : "auto";
    if (typeof o.narration === "boolean") body.narration = o.narration;
    if (typeof o.music === "boolean") body.music = o.music;
    if (typeof o.sfx === "boolean") body.sfx = o.sfx;
    if (o.narration !== false && o.narrationLanguage) body.narration_language = o.narrationLanguage;
  }
  const brand: Record<string, string> = {};
  if (o.brand?.name) brand.brand_name = o.brand.name;
  if (o.brand?.primaryColor) brand.primary_color = o.brand.primaryColor;
  if (o.brand?.secondaryColor) brand.secondary_color = o.brand.secondaryColor;
  if (o.brand?.accentColor) brand.accent_color = o.brand.accentColor;
  if (o.brand?.visualStyle) brand.visual_style = o.brand.visualStyle;
  if (Object.keys(brand).length) body.brand_settings = brand;
  if (req.images.length) body.images = req.images.map((i) => (i.context ? { url: i.url, context: i.context } : { url: i.url }));
  if (req.webhookUrl) body.webhook_url = req.webhookUrl;
  return body;
}

export function buildEditBody(req: ReviseRequest, resolution: MotionvidResolution): Record<string, unknown> {
  const body: Record<string, unknown> = { prompt: req.prompt, render: true, resolution };
  // role "reference": the docs say the model decides how to use it.
  if (req.images.length) body.images = req.images.map((i) => ({ url: i.url, role: "reference", ...(i.context ? { context: i.context } : {}) }));
  if (req.webhookUrl) body.webhook_url = req.webhookUrl;
  return body;
}

const PHASE_STAGE: Record<string, JobStage> = { planning: "planning", generating: "generating", finishing: "finishing" };
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

export function parseSnapshot(json: unknown): ProviderSnapshot {
  const j = (json ?? {}) as Record<string, unknown>;
  const progress = (j.progress ?? {}) as Record<string, unknown>;
  const base = {
    progressDone: num(progress.scenes_committed),
    progressTotal: num(progress.scenes_planned),
    pollAfterSeconds: num(j.poll_after_seconds),
    downloadUrl: null as string | null,
  };
  switch (j.status) {
    case "queued":
      return { ...base, state: "queued", stage: null };
    case "processing":
      return { ...base, state: "in_progress", stage: PHASE_STAGE[String(j.phase)] ?? null };
    case "awaiting_approval": // only with storyboard review, which Era never turns on
      return { ...base, state: "in_progress", stage: null };
    case "rendering":
      return { ...base, state: "in_progress", stage: "rendering" };
    case "completed": {
      const url = typeof j.download_url === "string" && /^https:\/\//.test(j.download_url) ? j.download_url : null;
      return { ...base, state: "completed", stage: null, downloadUrl: url };
    }
    case "failed":
      return { ...base, state: "failed", stage: null };
    case "canceled":
      return { ...base, state: "canceled", stage: null };
    default:
      return { ...base, state: "unknown", stage: null };
  }
}

function retryAfter(res: Response): number | null {
  const raw = res.headers.get("retry-after") ?? res.headers.get("ratelimit-reset");
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.min(n, 3600) : null;
}

/** Maps a non-2xx reply to a rejection we can act on, or "uncertain" for server errors. */
export async function failure(res: Response): Promise<Error> {
  let code = "unknown";
  try {
    const body = (await res.json()) as { error?: { code?: unknown } };
    if (typeof body?.error?.code === "string") code = body.error.code.slice(0, 60);
  } catch {
    // not JSON
  }
  if (res.status === 409 && code === "too_many_in_flight") return new ProviderRejected(code, 409, true, retryAfter(res));
  if (res.status === 429) return new ProviderRejected(code, 429, true, retryAfter(res));
  if (res.status === 503 && code === "voices_unavailable") return new ProviderRejected(code, 503, true, retryAfter(res));
  if (res.status >= 500) return new ProviderUncertain(`http ${res.status}`);
  return new ProviderRejected(code, res.status, false);
}

export function createMotionvidProvider(config: MotionvidConfig): VideoProvider {
  const base = (config.baseUrl || MOTIONVID_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const doFetch = config.fetch ?? fetch;
  const resolution = config.resolution ?? "1080p";
  const timeoutMs = config.timeoutMs ?? 25_000;
  const headers = { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", Accept: "application/json" };

  async function call(method: "GET" | "POST", path: string, body?: unknown): Promise<Response> {
    try {
      return await doFetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
        redirect: "error",
      });
    } catch (err) {
      throw new ProviderUncertain((err as Error).name === "TimeoutError" ? "timeout" : "network");
    }
  }

  async function accepted(res: Response) {
    if (!res.ok) throw await failure(res);
    let json: Record<string, unknown>;
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      throw new ProviderUncertain("unreadable reply");
    }
    if (typeof json.id !== "string" || !json.id) throw new ProviderUncertain("reply without id");
    return { providerJobId: json.id, pollAfterSeconds: num(json.poll_after_seconds) };
  }

  const enc = encodeURIComponent;
  return {
    name: "motionvid",
    capabilities: motionvidCapabilities,
    async create(req) {
      return accepted(await call("POST", "/v1/videos", buildCreateBody(req, resolution)));
    },
    async revise(parentId, req) {
      return accepted(await call("POST", `/v1/videos/${enc(parentId)}/edit`, buildEditBody(req, resolution)));
    },
    async get(id) {
      const res = await call("GET", `/v1/videos/${enc(id)}`);
      if (!res.ok) throw await failure(res);
      try {
        return parseSnapshot(await res.json());
      } catch {
        throw new ProviderUncertain("unreadable reply");
      }
    },
  };
}
