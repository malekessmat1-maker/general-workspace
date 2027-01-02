import { genesisOwnerId, signServiceToken } from "./token.ts";
import type { GenesisConfig } from "./config.ts";
import type { GenesisProjectContract } from "./contract.ts";

/** Era's server talking to the Genesis API (Epoch repo, src/genesis/api.py), one customer per request. */
export class GenesisError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type GenesisProject = GenesisProjectContract;
export type GenesisJob = { kind: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; error?: string | null } & Record<string, unknown>;
export type GenesisVersion = {
  version: number;
  current: boolean;
  made_by: string;
  restored_from: number | null;
  pack: string | null;
  preview: string | null;
  export: string | null;
  at: number | null;
};
export type GenesisCreate = {
  uploadIds: string[];
  instruction: string;
  dnaProfileId?: string;
  aspectRatio?: GenesisProjectContract["aspect_ratio"];
  /** The customer pressed that shape; without it the engine may choose a better one. */
  aspectChosen?: boolean;
  language?: GenesisProjectContract["language"];
  run?: boolean;
};
export type GenesisProjectSummary = {
  project_id: string;
  state: string;
  version: number;
  updated_at: number | null;
  instruction: string | null;
};
/** A creator's style DNA as Genesis returns it (genesis.dna.preferences). */
export type GenesisDna = {
  version: string;
  profile_id: string;
  name: string;
  source: string;
  enabled: boolean;
  temporary: boolean;
  expires_at: number | null;
  axes: Record<string, number>;
  answers: Record<string, string>;
  signals: number;
  brand: Record<string, unknown>;
  updated_at: number;
  note: string;
  history?: Record<string, unknown>[];
};
export type GenesisDnaSummary = { profile_id: string; name: string; enabled?: boolean; temporary?: boolean; expires_at?: number | null; source?: string };
export type GenesisDnaSide = { choice: "a" | "b"; label: string; sample?: string };
export type GenesisDnaPair = { id: string; prompt: string; left: GenesisDnaSide; right: GenesisDnaSide; choices: string[] };
export const DNA_CHOICES = ["a", "b", "both", "neither", "skip"] as const;
export type DnaChoice = (typeof DNA_CHOICES)[number];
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
      const text =
        typeof detail === "string"
          ? detail
          : Array.isArray(detail) && detail.every((d) => typeof d === "string")
            ? detail.join("; ")
            : `Genesis ${res.status}`;
      throw new GenesisError(res.status, text.slice(0, 300));
    }
    return data as T;
  }

  async health() {
    return this.call<{ ok: boolean; jobs_running: number; jobs_queued: number; workers: number }>("GET", "/healthz");
  }
  /** What works on this engine right now (404 on engines from before the customer features). */
  async status() {
    return this.call<{ ready: boolean; features?: Record<string, { available: boolean; why: string | null }> }>("GET", "/v1/status");
  }
  async upload(data: Uint8Array, type: string) {
    return this.call<{ upload_id: string; bytes: number }>("POST", "/v1/uploads", undefined, { data, type });
  }
  async createProject(p: GenesisCreate) {
    return this.call<{ project: GenesisProject; job?: GenesisJob }>("POST", "/v1/projects", {
      upload_ids: p.uploadIds, instruction: p.instruction, dna_profile_id: p.dnaProfileId ?? null,
      aspect_ratio: p.aspectRatio ?? "9:16", ...(p.aspectChosen ? { aspect_chosen: true } : {}), language: p.language ?? "auto", run: p.run ?? true,
    });
  }
  /** The account's projects that are not deleted: id, state, version, updated_at, instruction. */
  async list() {
    return this.call<GenesisProjectSummary[]>("GET", "/v1/projects");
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
  async versions(id: string) {
    return this.call<GenesisVersion[]>("GET", `/v1/projects/${seg(id)}/versions`);
  }
  async useVersion(id: string, version: number) {
    if (!Number.isInteger(version) || version < 1 || version > 9999) throw new GenesisError(400, "bad version");
    return this.call<{ version: number; restored_from: number; preview: string; project: GenesisProject }>(
      "POST",
      `/v1/projects/${seg(id)}/versions/${version}/use`,
      {},
    );
  }
  async restore(id: string) {
    return this.call<{ project: GenesisProject }>("POST", `/v1/projects/${seg(id)}/restore`, {});
  }
  /** A preview or export file, streamed through Era (the Genesis service is never exposed to the browser). */
  async media(id: string, name: string): Promise<Response> {
    if (!/^(early|preview|export)_v\d{1,4}\.mp4$/.test(name)) throw new GenesisError(400, "bad media name");
    const res = await this.fetcher(`${this.cfg.url}/v1/projects/${seg(id)}/media/${name}`, {
      headers: { Authorization: `Bearer ${signServiceToken(this.cfg.key, this.owner)}` },
      cache: "no-store",
    }).catch((e: Error) => {
      throw new GenesisError(503, `Genesis unreachable: ${e.message}`);
    });
    if (!res.ok) throw new GenesisError(res.status, `Genesis ${res.status}`);
    return res;
  }
  // ── style DNA (blind A/B onboarding) ──
  async dnaPairs() {
    return this.call<GenesisDnaPair[]>("GET", "/v1/dna/pairs");
  }
  async dnaList() {
    return this.call<GenesisDnaSummary[]>("GET", "/v1/dna");
  }
  async dnaCreate(name: string, temporary = false) {
    return this.call<GenesisDna>("POST", "/v1/dna", { name, temporary, answers: {} });
  }
  async dnaGet(id: string) {
    return this.call<GenesisDna>("GET", `/v1/dna/${seg(id)}`);
  }
  async dnaAnswer(id: string, questionId: string, choice: DnaChoice, shownLeft: "a" | "b" | null) {
    if (!/^q\d{1,2}$/.test(questionId)) throw new GenesisError(400, "bad question");
    return this.call<GenesisDna>("POST", `/v1/dna/${seg(id)}/answer`, { question_id: questionId, choice, shown_left: shownLeft });
  }
  async dnaPatch(id: string, patch: { name?: string; enabled?: boolean; axes?: Record<string, number> }) {
    return this.call<GenesisDna>("PATCH", `/v1/dna/${seg(id)}`, patch);
  }
  async dnaReset(id: string) {
    return this.call<GenesisDna>("POST", `/v1/dna/${seg(id)}/reset`, {});
  }
  async dnaDelete(id: string) {
    return this.call<{ deleted: string }>("DELETE", `/v1/dna/${seg(id)}`);
  }
  /** A style-test sample clip (q1_a.mp4 ...), streamed through Era like project media. */
  async dnaSample(name: string): Promise<Response> {
    if (!/^q\d{1,2}_[ab]\.mp4$/.test(name)) throw new GenesisError(400, "bad sample name");
    const res = await this.fetcher(`${this.cfg.url}/v1/dna/samples/${name}`, {
      headers: { Authorization: `Bearer ${signServiceToken(this.cfg.key, this.owner)}` },
      cache: "no-store",
    }).catch((e: Error) => {
      throw new GenesisError(503, `Genesis unreachable: ${e.message}`);
    });
    if (!res.ok) throw new GenesisError(res.status, `Genesis ${res.status}`);
    return res;
  }

  async remove(id: string, purge = false) {
    return this.call<Record<string, unknown>>("DELETE", `/v1/projects/${seg(id)}${purge ? "?purge=true" : ""}`);
  }

  /** The account is being deleted: from now on the editor takes nothing in its name. Nothing is erased yet. */
  async closeAccount() {
    return this.call<{ closed: boolean }>("POST", "/v1/account/close");
  }
  /** The account stays after all (a plan was still running, for example). */
  async reopenAccount() {
    return this.call<{ open: boolean }>("POST", "/v1/account/reopen");
  }
  /** Stops what is being made and erases everything the editor holds of this account. Cannot be undone. */
  async eraseAccount() {
    return this.call<{ verified_absent: boolean }>("DELETE", "/v1/account?confirm=delete-everything");
  }
}

/** Project ids are server-made (`gp_…`); anything else is refused before it reaches a URL. */
function seg(id: string): string {
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new GenesisError(400, "bad Genesis id");
  return id;
}
