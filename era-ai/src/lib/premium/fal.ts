/**
 * SERVER ONLY. Era's server talking to fal.ai's queue API for premium AI video shots.
 *
 *   submit   POST https://queue.fal.run/{model}            → { request_id, status_url, response_url, cancel_url }
 *   status   GET  status_url                                → { status: IN_QUEUE | IN_PROGRESS | COMPLETED }
 *   result   GET  response_url                              → { video: { url, content_type?, file_size? } }
 *
 * The status and result URLs are always the ones fal returned (models with a sub-path keep status under the app root;
 * building them by hand answers 405). The key is only ever sent to fal's own hosts. Results are kept by fal for about
 * an hour, so a finished video is copied into Era's storage right away (jobs.ts). Errors carry a code from a short
 * list; fal's own wording never reaches customers (friendlyShotError).
 */

export type FalConfig = { key: string; baseUrl?: string; timeoutMs?: number };

export class FalError extends Error {
  readonly status: number;
  readonly code: FalCode;
  constructor(status: number, code: FalCode, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type FalCode = "content_refused" | "invalid_input" | "not_found" | "unauthorized" | "rate_limited" | "unavailable" | "timeout" | "bad_response" | "too_large";
export type FalSubmitted = { requestId: string; statusUrl: string; responseUrl: string };
export type FalStatus = { status: "IN_QUEUE" | "IN_PROGRESS" | "COMPLETED" | string; queuePosition: number | null };
export type FalVideo = { url: string; contentType: string | null; fileSize: number | null };

const FAL_HOST = /(^|\.)fal\.(run|ai|media)$/i;

/** Only https URLs on fal's hosts (queue.fal.run, rest.alpha.fal.ai, v3.fal.media …) are called. */
export function isFalUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || raw.length > 2000) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && FAL_HOST.test(u.hostname) && !u.username && !u.password;
  } catch {
    return false;
  }
}

const SAFETY = /safety|content[ _-]?polic|nsfw|moderat|flagged|inappropriate|prohibited|not allowed|sensitive/i;

/** fal's error body ({ detail }: a string, or validation items) as text, for logs and classification only. */
function detailText(body: unknown): string {
  const d = (body as { detail?: unknown } | null)?.detail;
  if (typeof d === "string") return d.slice(0, 500);
  if (Array.isArray(d)) return d.map((x) => (typeof x === "string" ? x : JSON.stringify((x as { msg?: unknown; type?: unknown })?.msg ?? (x as { type?: unknown })?.type ?? x))).join("; ").slice(0, 500);
  return "";
}

function classify(status: number, detail: string): FalCode {
  if (SAFETY.test(detail)) return "content_refused";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 400 || status === 422) return "invalid_input";
  return "unavailable";
}

/** The error in words for customers: only known codes, never the provider's own text. */
export function friendlyShotError(err: unknown): string {
  const code = err instanceof FalError ? err.code : null;
  switch (code) {
    case "content_refused":
      return "This video can't be made: it goes against our content rules. Your credits were returned.";
    case "invalid_input":
      return "This video couldn't be made from that prompt or image. Your credits were returned.";
    case "too_large":
      return "The video came out too large to keep. Your credits were returned.";
    case "not_found":
      return "This video was lost before it finished. Your credits were returned.";
    case "timeout":
      return "This took too long. Your credits were returned.";
    default:
      return "Premium video isn't available right now. Your credits were returned.";
  }
}

/** Whether a failure is worth asking again later (the provider may still be fine). */
export const transientFal = (err: unknown) => !(err instanceof FalError) || ["rate_limited", "unavailable", "timeout"].includes(err.code);

export function createFalClient(cfg: FalConfig, doFetch: typeof fetch = globalThis.fetch) {
  const base = (cfg.baseUrl ?? "https://queue.fal.run").replace(/\/+$/, "");
  const timeoutMs = cfg.timeoutMs ?? 30_000;

  async function call<T>(url: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<T> {
    if (!isFalUrl(url)) throw new FalError(0, "bad_response", "refusing to call a non-fal URL");
    let res: Response;
    try {
      res = await doFetch(url, {
        method: init.method,
        headers: { Authorization: `Key ${cfg.key}`, Accept: "application/json", ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}) },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch (e) {
      const name = (e as Error)?.name;
      throw new FalError(0, name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable", "fal request failed");
    }
    const text = await res.text().catch(() => "");
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!res.ok) {
      const detail = detailText(body);
      throw new FalError(res.status, classify(res.status, detail), `fal ${res.status}${detail ? `: ${detail}` : ""}`);
    }
    if (body === null || typeof body !== "object") throw new FalError(res.status, "bad_response", "fal answered without JSON");
    return body as T;
  }

  return {
    async submit(model: string, input: Record<string, unknown>): Promise<FalSubmitted> {
      if (!/^[a-z0-9][a-z0-9._-]*(\/[a-z0-9._-]+){1,6}$/i.test(model)) throw new FalError(0, "invalid_input", "invalid model id");
      const r = await call<{ request_id?: unknown; status_url?: unknown; response_url?: unknown }>(`${base}/${model}`, { method: "POST", body: input });
      if (typeof r.request_id !== "string" || !r.request_id || r.request_id.length > 120 || !isFalUrl(r.status_url) || !isFalUrl(r.response_url)) {
        throw new FalError(200, "bad_response", "fal submit answered without a request id or its status / result URLs");
      }
      return { requestId: r.request_id, statusUrl: r.status_url, responseUrl: r.response_url };
    },

    async status(statusUrl: string): Promise<FalStatus> {
      const r = await call<{ status?: unknown; queue_position?: unknown }>(statusUrl, { method: "GET" });
      if (typeof r.status !== "string") throw new FalError(200, "bad_response", "fal status without a status");
      return { status: r.status, queuePosition: typeof r.queue_position === "number" ? r.queue_position : null };
    },

    /** The finished video. A request that failed on fal's side answers here with an error (a FalError). */
    async result(responseUrl: string): Promise<FalVideo> {
      const r = await call<{ video?: { url?: unknown; content_type?: unknown; file_size?: unknown } }>(responseUrl, { method: "GET" });
      const v = r.video;
      if (!v || !isFalUrl(v.url)) throw new FalError(200, "bad_response", "fal result without a video URL");
      return { url: v.url, contentType: typeof v.content_type === "string" ? v.content_type : null, fileSize: typeof v.file_size === "number" ? v.file_size : null };
    },

    /** Downloads the video (no key sent: fal's media links are public), refusing anything over maxBytes. */
    async download(url: string, maxBytes: number, timeout = 120_000): Promise<Uint8Array> {
      if (!isFalUrl(url)) throw new FalError(0, "bad_response", "refusing to download from a non-fal URL");
      let res: Response;
      try {
        res = await doFetch(url, { method: "GET", signal: AbortSignal.timeout(timeout), cache: "no-store" });
      } catch (e) {
        const name = (e as Error)?.name;
        throw new FalError(0, name === "TimeoutError" || name === "AbortError" ? "timeout" : "unavailable", "video download failed");
      }
      if (!res.ok || !res.body) throw new FalError(res.status, res.status === 404 ? "not_found" : "unavailable", `video download ${res.status}`);
      const declared = Number(res.headers.get("content-length") ?? "0");
      if (declared > maxBytes) throw new FalError(413, "too_large", "video too large");
      const reader = res.body.getReader();
      const parts: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => undefined);
          throw new FalError(413, "too_large", "video too large");
        }
        parts.push(value);
      }
      if (total === 0) throw new FalError(200, "bad_response", "empty video");
      const out = new Uint8Array(total);
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.byteLength;
      }
      return out;
    },
  };
}

export type FalClient = ReturnType<typeof createFalClient>;
