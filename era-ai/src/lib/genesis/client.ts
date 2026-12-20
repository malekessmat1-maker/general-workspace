import { genesisOwnerId, signServiceToken } from "./token.ts";
import type { GenesisConfig } from "./config.ts";

/** Era's server talking to the Genesis API (Epoch repo, src/genesis/api.py), one customer per request. */
export class GenesisError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Mirrors genesis.contract.ProjectState. */
export type GenesisState = "created" | "analyzing" | "planning" | "generating" | "reviewing" | "rendering" | "completed" | "failed" | "cancelled";
export type GenesisProject = { project_id: string; owner_id: string; state: GenesisState; rev: number } & Record<string, unknown>;
export type GenesisJob = { kind: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; error?: string | null } & Record<string, unknown>;
export type GenesisCreate = {
  uploadIds: string[];
  instruction: string;
  dnaProfileId?: string;
  aspectRatio?: "9:16" | "16:9" | "1:1";
  language?: "auto" | "en" | "ar";
  run?: boolean;
};
type Fetch = typeof fetch;

export class GenesisClient {
  private readonly owner: string;
  private readonly cfg: GenesisConfig;
  private readonly fetcher: Fetch;
  constructor(cfg: GenesisConfig, accountId: string, fetcher: Fetch = fetch) {
    this.cfg = cfg;
    this.fetcher = fetcher;
    this.owner = genesisOwnerId(accountId);
  }

  private async call<T>(method: string, path: string, body?: unknown, raw?: { data: Uint8Array; type: string }): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${signServiceToken(this.cfg.key, this.owner)}` };
    let payload: BodyInit | undefined;
    if (raw) {
      headers["Content-Type"] = raw.type;
      payload = raw.data as unknown as BodyInit;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), this.cfg.timeoutMs);
    let res: Response;
    try {
      res = await this.fetcher(`${this.cfg.url}${path}`, { method, headers, body: payload, signal: ctl.signal, cache: "no-store" });
    } catch (e) {
      throw new GenesisError(503, ctl.signal.aborted ? "Genesis timed out" : `Genesis unreachable: ${(e as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = null;
    }
    if (!res.ok) {
      const detail = (data as { detail?: unknown } | null)?.detail;
      throw new GenesisError(res.status, typeof detail === "string" ? detail : `Genesis ${res.status}`);
    }
    return data as T;
  }

  async health() {
    return this.call<{ ok: boolean; jobs_running: number; jobs_queued: number; workers: number }>("GET", "/healthz");
  }
  async upload(data: Uint8Array, type: string) {
    return this.call<{ upload_id: string; bytes: number }>("POST", "/v1/uploads", undefined, { data, type });
  }
  async createProject(p: GenesisCreate) {
    return this.call<{ project: GenesisProject; job?: GenesisJob }>("POST", "/v1/projects", {
      upload_ids: p.uploadIds, instruction: p.instruction, dna_profile_id: p.dnaProfileId ?? null,
      aspect_ratio: p.aspectRatio ?? "9:16", language: p.language ?? "auto", run: p.run ?? true,
    });
  }
  async project(id: string) {
    return this.call<{ project: GenesisProject; job: GenesisJob | null }>("GET", `/v1/projects/${seg(id)}`);
  }
  async revise(id: string, request: string) {
    return this.call<GenesisJob>("POST", `/v1/projects/${seg(id)}/revise`, { request });
  }
  async cancel(id: string) {
    return this.call<{ project: GenesisProject }>("POST", `/v1/projects/${seg(id)}/cancel`, {});
  }
  async approve(id: string) {
    return this.call<GenesisJob>("POST", `/v1/projects/${seg(id)}/approve`, {});
  }
  async remove(id: string, purge = false) {
    return this.call<Record<string, unknown>>("DELETE", `/v1/projects/${seg(id)}${purge ? "?purge=true" : ""}`);
  }
}

/** Project ids are server-made (`gp_…`); anything else is refused before it reaches a URL. */
function seg(id: string): string {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new GenesisError(400, "bad Genesis id");
  return id;
}
