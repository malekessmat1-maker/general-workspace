import { epochAuthHeaders } from "../epoch/auth.ts";
import { FalError, type FalClient, type FalCode, type FalStatus, type FalSubmitted, type FalVideo } from "./fal.ts";

/**
 * SERVER ONLY. Premium AI video shots made by Epoch, Era's own engine (POST /v1/generate/video, Wan 2.2 on Modal), in
 * place of fal: the same interface as the fal client (submit / status / result / download), so the shot jobs, credits,
 * caps, refunds and storage (jobs.ts) don't change.
 *
 *   submit   POST {epoch}/v1/generate/video   → { job_id }          status/result URLs: {epoch}/v1/jobs/<id>
 *   status   GET  {epoch}/v1/jobs/<id>         → queued | running | succeeded | failed | cancelled
 *   result   GET  {epoch}/v1/assets/<asset_id> → a signed download link (about 15 minutes)
 *
 * Every shot is made as one service user (Era stores the result itself and bills its own customers; Epoch doesn't bill
 * Era's service calls). Text to video only: a start image would need an upload and its analysis first, so a shot with
 * one is refunded with a clear message. Errors become FalError codes, so customers see the same friendly wording.
 */

export const EPOCH_SHOT_USER = "era-premium-shots";
/**
 * The model ids premium shots use with Epoch. Both use Epoch's quality tier (its large video model, fast mode) at 720p,
 * upscaled to 1080p; Ultra differs by its longer lengths.
 */
export const EPOCH_MODELS = { premium: "epoch/video/premium", ultra: "epoch/video/ultra" } as const;
const RESOLUTION: Record<string, "480p" | "720p"> = { [EPOCH_MODELS.premium]: "720p", [EPOCH_MODELS.ultra]: "720p" };

export type EpochShotConfig = { url: string; token: string; timeoutMs?: number; env?: Record<string, string | undefined> };

function codeFor(status: number, code: string): FalCode {
  if (/moderat|safety|refus|content|likeness/i.test(code)) return "content_refused";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 400 || status === 409 || status === 422) return "invalid_input";
  return "unavailable";
}

export function createEpochShotClient(cfg: EpochShotConfig, doFetch: typeof fetch = globalThis.fetch): FalClient {
  const base = cfg.url.replace(/\/+$/, "");
  const timeoutMs = cfg.timeoutMs ?? 30_000;

  async function call<T>(path: string, body?: unknown): Promise<T> {
    let res: Response;
    try {
      const auth = await epochAuthHeaders(EPOCH_SHOT_USER, { token: cfg.token, env: cfg.env });
      res = await doFetch(`${base}${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          ...auth,
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (e) {
      const name = (e as Error)?.name;
      throw new FalError(0, name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable", "Epoch request failed");
    }
    const text = await res.text().catch(() => "");
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const code = String((json as { code?: unknown } | null)?.code ?? "");
      throw new FalError(res.status, codeFor(res.status, code), `Epoch ${res.status}${code ? `: ${code}` : ""}`);
    }
    if (json === null || typeof json !== "object") throw new FalError(res.status, "bad_response", "Epoch answered without JSON");
    return json as T;
  }

  /** The job id in one of our own job URLs ({epoch}/v1/jobs/<id>); anything else is refused. */
  function jobId(ref: string): string {
    const prefix = `${base}/v1/jobs/`;
    const id = ref.startsWith(prefix) ? ref.slice(prefix.length) : "";
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new FalError(0, "bad_response", "not an Epoch job URL");
    return id;
  }

  type Job = { state?: unknown; error?: unknown; result?: { asset_id?: unknown } | null };

  return {
    async submit(model: string, input: Record<string, unknown>): Promise<FalSubmitted> {
      const resolution = RESOLUTION[model];
      if (!resolution) throw new FalError(0, "invalid_input", "not an Epoch video model");
      if (input.start_image_url) throw new FalError(422, "invalid_input", "Epoch shots start from a prompt only");
      const r = await call<{ job_id?: unknown }>("/v1/generate/video", {
        prompt: String(input.prompt ?? ""),
        seconds: Number(input.duration),
        aspect: input.aspect_ratio,
        resolution,
        quality: "high",
      });
      if (typeof r.job_id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(r.job_id)) throw new FalError(200, "bad_response", "Epoch answered without a job id");
      const ref = `${base}/v1/jobs/${r.job_id}`; // https, as Era's shot records require
      return { requestId: r.job_id, statusUrl: ref, responseUrl: ref };
    },

    async status(statusUrl: string): Promise<FalStatus> {
      const j = await call<Job>(`/v1/jobs/${encodeURIComponent(jobId(statusUrl))}`);
      if (j.state === "succeeded") return { status: "COMPLETED", queuePosition: null };
      if (j.state === "failed" || j.state === "cancelled") {
        const why = typeof j.error === "string" ? j.error : String(j.state);
        throw new FalError(422, codeFor(422, why), `Epoch job ${String(j.state)}: ${why.slice(0, 200)}`);
      }
      return { status: j.state === "queued" ? "IN_QUEUE" : "IN_PROGRESS", queuePosition: null };
    },

    async result(responseUrl: string): Promise<FalVideo> {
      const j = await call<Job>(`/v1/jobs/${encodeURIComponent(jobId(responseUrl))}`);
      const assetId = j.result?.asset_id;
      if (typeof assetId !== "string" || !assetId) throw new FalError(200, "bad_response", "Epoch job without a video");
      const a = await call<{ status?: unknown; download_url?: unknown; size?: unknown }>(`/v1/assets/${encodeURIComponent(assetId)}`);
      // the link appears once the clip is stored (while its analysis may still run); until then, ask again later
      if (a.status === "failed") throw new FalError(200, "bad_response", "Epoch asset failed");
      if (typeof a.download_url !== "string") throw new FalError(503, "unavailable", `Epoch asset ${String(a.status)}, no link yet`);
      if (!/^https:\/\//.test(a.download_url)) throw new FalError(200, "bad_response", "Epoch asset link isn't https");
      return { url: a.download_url, contentType: "video/mp4", fileSize: typeof a.size === "number" ? a.size : null };
    },

    /** Downloads the video from Epoch's signed link (no token sent), refusing anything over maxBytes. */
    async download(url: string, maxBytes: number, timeout = 120_000): Promise<Uint8Array> {
      if (!/^https:\/\//.test(url)) throw new FalError(0, "bad_response", "refusing a non-https download");
      let res: Response;
      try {
        res = await doFetch(url, { method: "GET", signal: AbortSignal.timeout(timeout), cache: "no-store" });
      } catch (e) {
        const name = (e as Error)?.name;
        throw new FalError(0, name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable", "video download failed");
      }
      if (!res.ok) throw new FalError(res.status, res.status === 404 ? "not_found" : "unavailable", `video download ${res.status}`);
      if (Number(res.headers.get("content-length") ?? "0") > maxBytes) throw new FalError(413, "too_large", "video too large");
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (bytes.byteLength > maxBytes) throw new FalError(413, "too_large", "video too large");
      if (bytes.byteLength === 0) throw new FalError(200, "bad_response", "empty video");
      return bytes;
    },
  } as FalClient;
}
