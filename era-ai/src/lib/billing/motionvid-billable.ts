import { buildCreateBody, buildEditBody, failure, MOTIONVID_DEFAULT_BASE_URL, type MotionvidResolution } from "../video/motionvid.ts";
import { ProviderRejected, ProviderUncertain, type ProviderImage } from "../video/provider.ts";
import type { JobOptions, ReferenceImage } from "../video/types.ts";
import { withMargin, type BillableOperation } from "./capabilities.ts";
import type { BillableProvider, MaxCost, ProviderJobStatus } from "./provider.ts";

/**
 * Motionvid for the billing engine, under the owner-approved capped-risk policy
 * (estimate_margin, capabilities.ts). Written strictly from motionvid.ai/api-docs:
 *   POST /v1/videos              202 → { id, estimated_credits, estimated_export_minutes, credits_remaining }
 *   POST /v1/videos/{id}/edit    a new job that edits a finished one (multi-scene only)
 *   GET  /v1/videos/{id}         status; when completed: credits_cost, credits_remaining, download_url, scenes
 *   POST /v1/videos/{id}/cancel  queued jobs cancel instantly, running ones cooperatively
 *
 * What Motionvid does NOT document, and how this adapter handles it:
 *  - No cap and no maximum: Era sets aside a floor from the documented minimums
 *    before sending, then the estimate plus the margin as soon as the 202 arrives
 *    (the orchestrator cancels the still-queued job if the customer can't cover it).
 *  - No usage while a job runs: usage is reported once, from `credits_cost`, when it completes.
 *  - No cost for failed or canceled jobs: nothing is reported; the ledger charges the
 *    customer nothing and the balance cross-check shows any cost.
 *  - No per-job export usage: it is worked out from the finished video's length by the
 *    documented rule (a quarter-minute per started 15 seconds; 4K counts double).
 */

/** GET /v1/models: multi-scene models need at least 7 credits to start (min_credits_to_start). */
export const MOTIONVID_MIN_CREDITS_MULTI_SCENE = 7;
/** GET /v1/models: miltos-4 (Era's single-scene "graphic") has a flat_credit_estimate of 5. */
export const MOTIONVID_FLAT_ESTIMATE_GRAPHIC = 5;

export type BillableVideoRequest = {
  prompt: string;
  options: JobOptions;
  references: ReferenceImage[];
  /** Edits: the finished job to edit, and what it really cost (used when the edit's reply has no estimate). */
  parentProviderJobId?: string;
  parentUsedGeneration?: number;
  /** Edits: the export the finished job really used, in quarter-minutes. */
  parentUsedExport?: number;
};

type Fetch = typeof fetch;

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** Export allowance for a finished video, in quarter-minutes (documented: a quarter per 15 seconds; 4K and 60 fps count double). */
export function exportQuartersFor(seconds: number, resolution: MotionvidResolution): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.ceil(seconds / 15) * (resolution === "4K" ? 2 : 1);
}

function asRequest(r: Record<string, unknown>): BillableVideoRequest {
  return r as unknown as BillableVideoRequest;
}

export function createMotionvidBillable(config: {
  apiKey: string;
  marginPercent: number;
  imageUrl: (ref: ReferenceImage) => string;
  webhookUrl?: string | null;
  baseUrl?: string;
  resolution?: MotionvidResolution;
  fetch?: Fetch;
  timeoutMs?: number;
}): BillableProvider {
  const base = (config.baseUrl || MOTIONVID_DEFAULT_BASE_URL).replace(/\/+$/, "");
  const doFetch = config.fetch ?? fetch;
  const resolution = config.resolution ?? "1080p";
  const timeoutMs = config.timeoutMs ?? 25_000;
  const headers = { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", Accept: "application/json" };
  const enc = encodeURIComponent;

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

  /** Export for a request with no export estimate: an edit's parent's real use, else the requested length. */
  const exportFallback = (operation: BillableOperation, req: BillableVideoRequest) =>
    operation === "revise" && num(req.parentUsedExport) !== null
      ? Math.max(num(req.parentUsedExport)!, exportQuartersFor(req.options?.durationSeconds ?? 0, resolution))
      : exportQuartersFor(req.options?.durationSeconds ?? 0, resolution);

  const images = (req: BillableVideoRequest): ProviderImage[] =>
    (req.references ?? []).map((r) => ({ url: config.imageUrl(r), ...(r.note ? { context: r.note } : {}) }));

  return {
    name: "motionvid",
    resumesFromCheckpoint: false,

    /**
     * What is set aside before sending: the documented minimum to start plus the margin, and the
     * export the requested length needs plus the margin (an edit: what the video it edits used).
     * Raised once the estimate arrives.
     */
    maxCost(operation: BillableOperation, request: Record<string, unknown>): MaxCost | null {
      const req = asRequest(request);
      if (operation === "render" || typeof req.prompt !== "string" || !req.options) return null;
      if (operation === "revise" && (req.options.output !== "motion" || !req.parentProviderJobId)) return null;
      const floor = operation === "generate" && req.options.output === "graphic" ? MOTIONVID_FLAT_ESTIMATE_GRAPHIC : MOTIONVID_MIN_CREDITS_MULTI_SCENE;
      const exportFloor = Math.max(1, exportFallback(operation, req));
      return { generation: withMargin(floor, config.marginPercent), export: withMargin(exportFloor, config.marginPercent) };
    },

    async submit(operation, request) {
      const req = asRequest(request);
      const res =
        operation === "revise"
          ? await call("POST", `/v1/videos/${enc(String(req.parentProviderJobId))}/edit`, buildEditBody({ prompt: req.prompt, images: images(req), webhookUrl: config.webhookUrl ?? null }, resolution))
          : await call("POST", "/v1/videos", buildCreateBody({ prompt: req.prompt, options: req.options, images: images(req), webhookUrl: config.webhookUrl ?? null }, resolution));
      if (!res.ok) throw await failure(res);
      let json: Record<string, unknown>;
      try {
        json = (await res.json()) as Record<string, unknown>;
      } catch {
        throw new ProviderUncertain("unreadable reply");
      }
      if (typeof json.id !== "string" || !json.id) throw new ProviderUncertain("reply without id");
      // Motionvid's own quote. An edit's reply may not carry one: an edit costs at most what the video it edits cost.
      const credits = num(json.estimated_credits) ?? (operation === "revise" ? num(req.parentUsedGeneration) : null);
      const minutes = num(json.estimated_export_minutes);
      const estimate =
        credits === null
          ? null
          : { generation: Math.ceil(credits), export: minutes !== null ? Math.ceil(minutes * 4) : exportFallback(operation, req) };
      return { providerJobId: json.id, estimate, providerBalance: num(json.credits_remaining) };
    },

    async status(id, request): Promise<ProviderJobStatus> {
      const res = await call("GET", `/v1/videos/${enc(id)}`);
      if (!res.ok) throw await failure(res);
      let j: Record<string, unknown>;
      try {
        j = (await res.json()) as Record<string, unknown>;
      } catch {
        throw new ProviderUncertain("unreadable reply");
      }
      switch (j.status) {
        case "queued":
          return { state: "queued", usage: [] };
        case "processing":
        case "awaiting_approval":
        case "rendering":
          return { state: "running", usage: [] };
        case "failed":
          return { state: "failed", usage: [] };
        case "canceled":
          return { state: "canceled", usage: [] };
        case "completed": {
          const url = typeof j.download_url === "string" && /^https:\/\//.test(j.download_url) ? j.download_url : null;
          const cost = num(j.credits_cost);
          const scenes = Array.isArray(j.scenes) ? (j.scenes as { duration_seconds?: unknown }[]).map((s) => num(s?.duration_seconds)) : [];
          // Summed in whole milliseconds: 2.3 + 12.3 + 0.4 must be 15, not 15.000000000000002.
          const seconds =
            scenes.length && scenes.every((s) => s !== null)
              ? (scenes as number[]).reduce((a, b) => a + Math.round(b * 1000), 0) / 1000
              : asRequest(request ?? {}).options?.durationSeconds ?? 0;
          return {
            state: "completed",
            usage:
              cost === null
                ? []
                : [
                    { unit: "generation", mode: "cumulative", quantity: cost, final: true, ref: "credits_cost" },
                    { unit: "export", mode: "cumulative", quantity: exportQuartersFor(seconds, resolution), final: true, ref: "finished_length" },
                  ],
            providerBalance: num(j.credits_remaining),
            result: url ? { url, contentType: "video/mp4", seconds } : null,
          };
        }
        default:
          return { state: "unknown", usage: [] };
      }
    },

    async cancel(id) {
      const res = await call("POST", `/v1/videos/${enc(id)}/cancel`, {});
      if (res.ok) return;
      const err = await failure(res);
      // 409 not_cancelable: it already completed, failed or was canceled — nothing left to stop.
      if (err instanceof ProviderRejected && err.status === 409 && err.code === "not_cancelable") return;
      throw err;
    },
  };
}
