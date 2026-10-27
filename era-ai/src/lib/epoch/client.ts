import type { EpochPlatform, EpochStyle, EpochTranscript, EtsTimeline } from "./convert.ts";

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

export type EpochEdit = { id: string; timeline: EtsTimeline; critique: { score: number; summary?: string }; valid: boolean };
type Asset = { id: string; status: string; error?: string | null };
type UploadInit = { asset_id: string; upload_id: string; part_size: number; part_count: number; parts: { number: number; url: string }[] };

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
    async upload(userId: string, file: { name: string; size: number; contentType: string; read: (start: number, end: number) => Promise<Uint8Array> }, transcript: EpochTranscript): Promise<Asset> {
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
      return call<Asset>(userId, `/v1/assets/${init.asset_id}/complete`, { body: { upload_id: init.upload_id, parts: done, transcript } });
    },

    /** Waits until Epoch has probed the footage (its own analysis keeps running in the background). */
    async waitReady(userId: string, assetId: string, { timeoutMs = 240_000, everyMs = 2_000 } = {}): Promise<Asset> {
      const until = Date.now() + timeoutMs;
      for (;;) {
        const a = await call<Asset>(userId, `/v1/assets/${assetId}`);
        if (a.status === "ready") return a;
        if (a.status === "failed" || a.status === "deleted") throw new EpochError(422, "asset_failed", a.error ?? "Epoch couldn't process the footage.");
        if (Date.now() > until) throw new EpochError(504, "asset_timeout", "Epoch took too long to process the footage.");
        await new Promise((r) => setTimeout(r, everyMs));
      }
    },

    async edit(userId: string, req: { assetId: string; style: EpochStyle; platform: EpochPlatform; prompt: string; transcript: EpochTranscript; idempotencyKey: string; targetSeconds?: number }): Promise<EpochEdit> {
      const r = await call<{ edits: EpochEdit[] }>(userId, "/v1/edits", {
        body: {
          asset_id: req.assetId, style: req.style, platform: req.platform, prompt: req.prompt.slice(0, 20_000), transcript: req.transcript,
          idempotency_key: req.idempotencyKey.slice(0, 120), ...(req.targetSeconds ? { target_seconds: req.targetSeconds } : {}),
        },
      });
      if (!r.edits?.[0]) throw new EpochError(502, "no_edit", "Epoch returned no edit.");
      return r.edits[0];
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
    reviewPair: (userId: string, p: { timelineId: string; claudePlan: unknown; model: string; prompt: string; platform: EpochPlatform; style: EpochStyle }) =>
      call<{ id: string }>(userId, "/v1/review/pairs", {
        body: { candidates: [{ system: "claude", model_version: p.model, plan: p.claudePlan }], epoch_timeline_id: p.timelineId, prompt: p.prompt.slice(0, 20_000), platform: p.platform, style: p.style },
      }),

    training: (userId: string) => call<{ allowed: boolean; terms_version: string | null }>(userId, "/v1/me/training"),
    setTraining: (userId: string, allowed: boolean, termsVersion: string) =>
      call<{ allowed: boolean; deleted: number }>(userId, "/v1/me/training", { method: "PUT", body: { allowed, terms_version: termsVersion } }),
  };
}

export type EpochClient = ReturnType<typeof createEpochClient>;
