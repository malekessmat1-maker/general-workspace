import { genesisOwnerId, signServiceToken } from "./token.ts";
import type { GenesisConfig } from "./config.ts";

/**
 * Everything the editor pages ask Genesis for goes through one door: /api/genesis/engine/<path>. Only the calls listed
 * here pass, always as the signed-in account (Genesis checks ownership again), and the engine itself is never reachable
 * from the browser. Uploads and videos are streamed, not held in memory.
 */
type Rule = { method: string; path: RegExp; bucket: string; perMinute: number; query?: Record<string, RegExp> };
const ID = "[A-Za-z0-9_-]{1,80}";
const rule = (method: string, path: string, bucket: string, perMinute: number, query?: Rule["query"]): Rule => ({
  method, path: new RegExp(`^${path.replaceAll(":id", ID)}$`), bucket, perMinute, query,
});

export const RULES: readonly Rule[] = [
  rule("GET", "status", "read", 600),
  rule("POST", "uploads", "upload", 20),
  // the same file in pieces: this site's network refuses a request above 100 MB
  rule("POST", "uploads/pieces", "upload", 120),
  rule("GET", "uploads/pieces/pc_[0-9a-f]{24}", "read", 600),
  rule("PUT", "uploads/pieces/pc_[0-9a-f]{24}/\\d{1,12}", "piece", 600),
  rule("POST", "uploads/pieces/pc_[0-9a-f]{24}/finish", "finish", 120),
  rule("DELETE", "uploads/pieces/pc_[0-9a-f]{24}", "change", 60),
  rule("GET", "projects", "read", 600, { deleted: /^true$/ }),
  rule("POST", "projects", "start", 10),
  rule("GET", "projects/:id", "read", 600),
  rule("DELETE", "projects/:id", "change", 60, { purge: /^true$/ }),
  rule("GET", "projects/:id/(timeline|versions)", "read", 600),
  rule("GET", "projects/:id/poster", "read", 600, { v: /^\d{1,4}$/ }),
  rule("GET", "projects/:id/media/(early|preview|export)_v\\d{1,4}\\.mp4", "read", 600, { download: /^1$/ }),
  rule("POST", "projects/:id/(run|cancel|revise|approve|restore)", "change", 60),
  rule("POST", "projects/:id/versions/\\d{1,4}/use", "change", 60),
  // may typed messages go to Claude, and the yes to a change that costs computer time. `projects/:id/reading` is for this server alone (claude/relay.ts)
  rule("GET", "chat/consent", "read", 600),
  rule("PUT", "chat/consent", "change", 60),
  rule("POST", "projects/:id/confirm", "change", 60),
  rule("GET", "projects/:id/angles", "read", 600),
  rule("POST", "projects/:id/angles", "change", 60),
  rule("GET", "projects/:id/angles/[1-9]/opening", "read", 600, { v: /^[\w-]{1,24}$/ }),
  rule("POST", "projects/:id/angles/([1-9]/use|mix)", "change", 60),
  rule("GET", "projects/:id/names", "read", 600),
  rule("POST", "projects/:id/names", "change", 60),
  rule("GET", "words", "read", 600),
  rule("POST", "words", "change", 60),
  rule("PUT", "words/w[0-9a-f]{10}", "change", 60),
  rule("DELETE", "words/w[0-9a-f]{10}", "change", 60),
  rule("GET", "styles", "read", 600),
  rule("POST", "styles", "start", 10),
  rule("POST", "styles/from-edit", "change", 60),
  rule("GET", "styles/:id", "read", 600),
  rule("PATCH", "styles/:id", "change", 60),
  rule("DELETE", "styles/:id", "change", 60),
  rule("GET", "styles/:id/next", "read", 600),
  rule("GET", "styles/:id/clips/[a-z]{1,20}/(left|right)", "read", 600),
  rule("POST", "styles/:id/(test|answer|back|suggestion|reset|copy|main|before|forget)", "change", 60),
  rule("GET", "references", "read", 600),
  rule("POST", "references", "start", 10),
  rule("DELETE", "references/ref_[0-9a-f]{6,32}", "change", 60),
  rule("GET", "media", "read", 600),
  rule("POST", "media", "upload", 60, { rights: /^true$/ }),
  rule("GET", "media/:id/(small|full)", "read", 600),
  rule("PATCH", "media/:id", "change", 120),
  rule("DELETE", "media/:id", "change", 120),
  // two edits side by side, for the reviewers the engine knows; "not found" for everybody else
  rule("GET", "blind", "read", 600),
  rule("GET", "blind/:id", "read", 600),
  rule("GET", "blind/:id/films/\\d{2,3}-[AB]\\.mp4", "read", 600),
  rule("POST", "blind/:id/votes", "change", 120),
  rule("GET", "voices", "read", 600),
  rule("POST", "voices", "change", 60),
  rule("POST", "voices/:id/complete", "change", 60),
  rule("DELETE", "voices/:id", "change", 60, { purge: /^true$/ }),
];

const FOOTAGE = ["video/mp4", "video/quicktime", "video/webm"];
/** What may be sent as a file, and what to say to anything else. `media` is the customer's own photos and clips. */
const FILES: Record<string, { types: ReadonlySet<string>; refusal: string }> = {
  uploads: { types: new Set([...FOOTAGE, "audio/wav", "audio/x-wav", "audio/mpeg", "audio/mp4"]), refusal: "The editor takes MP4, MOV and WebM videos." },
  media: { types: new Set([...FOOTAGE, "image/jpeg", "image/png", "image/webp"]), refusal: "Add a photo (JPEG, PNG or WebP) or a clip (MP4, MOV or WebM)." },
};
const MAX_JSON = 32_000;
const PIECE = /^uploads\/pieces\/[^/]+\/\d+$/;
/** The whole file is looked at before this answers, which takes longer than other calls for a long recording. */
const FINISH = /^uploads\/pieces\/[^/]+\/finish$/;

export type Allowed = { rule: Rule; path: string; search: string };

/** The rule for this call, or null when nothing here allows it (unknown paths and unknown query values do not pass). */
export function allow(method: string, segments: readonly string[], query: URLSearchParams): Allowed | null {
  if (segments.some((s) => !s || s === "." || s === ".." || /[/\\%]/.test(s))) return null;
  const path = segments.join("/");
  const found = RULES.find((r) => r.method === method && r.path.test(path));
  if (!found) return null;
  const kept = new URLSearchParams();
  for (const [k, v] of query) {
    if (!found.query?.[k]?.test(v)) return null;
    if (k !== "download" && k !== "v") kept.set(k, v); // these two are for the browser: a file name, a fresh copy
  }
  return { rule: found, path, search: kept.size ? `?${kept}` : "" };
}

/** Genesis' refusals in words the customer can act on; its own 4xx texts are already written for them. */
export function plainError(status: number, detail: unknown): { status: number; error: string } {
  const said = typeof detail === "string" ? detail : Array.isArray(detail) && detail.every((d) => typeof d === "string") ? detail.join(" ") : "";
  if (status === 404) return { status, error: "Not found." };
  if (status === 413) return { status, error: "This file is too big for the editor." };
  if (status === 415) return { status, error: "The editor takes MP4, MOV and WebM videos." };
  // the engine's own refusal before a start, when the cost of a change cannot be told; anything else it cannot do stays general
  if (status === 503 && said.length > 0 && said.length <= 400) return { status, error: said };
  if ([400, 403, 409, 422, 429, 507].includes(status)) return { status, error: (said || "The editor could not take this request.").slice(0, 400) };
  return { status: 502, error: "The editor is not reachable right now. Try again in a minute." };
}

type Doc = Record<string, unknown>;

/** What the pages need of a project. Internal bookkeeping (checkpoints, file paths, traces) stays on the server. */
export function publicProject(p: Doc): Doc {
  const brief = (p.creative_brief ?? {}) as Doc;
  const assets = Array.isArray(p.source_assets) ? (p.source_assets as Doc[]) : [];
  return {
    project_id: p.project_id, state: p.state, version: p.version, instruction: p.instruction, aspect_ratio: p.aspect_ratio, aspect_chosen: brief.aspect_chosen === true,
    updated_at: p.updated_at, deleted_at: p.deleted_at ?? null, dna_profile_id: p.dna_profile_id ?? null,
    brief: { story_form: brief.story_form ?? null, caption_direction: brief.caption_direction ?? null, style: brief.style ?? null },
    sources: assets.map((a) => ({ seconds: a.duration ?? null, width: a.width ?? null, height: a.height ?? null })),
  };
}

function trim(body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) return body;
  const b = { ...(body as Doc) };
  if (b.project && typeof b.project === "object") b.project = publicProject(b.project as Doc);
  if (b.job && typeof b.job === "object") {
    const j = b.job as Doc;
    b.job = { kind: j.kind, status: j.status, ...(j.angle ? { angle: true } : {}), ...(j.status === "queued" && typeof j.queued_at === "number" ? { queued_at: j.queued_at } : {}) };
  }
  return b;
}

const refuse = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Carries one allowed call to Genesis and its answer back. */
export async function forward(req: Request, ok: Allowed, cfg: GenesisConfig, accountId: string, fetcher: typeof fetch = fetch): Promise<Response> {
  const headers: Record<string, string> = { Authorization: `Bearer ${signServiceToken(cfg.key, genesisOwnerId(accountId))}` };
  const files = ok.rule.method === "POST" ? FILES[ok.path] : undefined;
  const piece = ok.rule.method === "PUT" && PIECE.test(ok.path);
  const uploading = Boolean(files) || piece || FINISH.test(ok.path);
  const file = ok.rule.method === "GET" && (/\/(media|clips|films)\//.test(ok.path) || /^media\/.+\/(small|full)$/.test(ok.path) || /\/(poster|opening)$/.test(ok.path));
  const init: RequestInit & { duplex?: "half" } = { method: ok.rule.method, headers, cache: "no-store" };
  if (files) {
    const type = (req.headers.get("content-type") ?? "").split(";")[0].trim();
    if (!files.types.has(type)) return refuse(415, files.refusal);
    if (!req.body) return refuse(400, "The file is empty.");
    headers["Content-Type"] = type;
    const length = req.headers.get("content-length");
    if (length) headers["Content-Length"] = length;
    init.body = req.body;
    init.duplex = "half";
  } else if (piece) {
    if (!req.body) return refuse(400, "The file is empty.");
    headers["Content-Type"] = "application/octet-stream";
    const length = req.headers.get("content-length");
    if (length) headers["Content-Length"] = length;
    init.body = req.body;
    init.duplex = "half";
  } else if (["POST", "PUT", "PATCH"].includes(ok.rule.method)) {
    const text = await req.text();
    if (text.length > MAX_JSON) return refuse(413, "That is too long.");
    headers["Content-Type"] = "application/json";
    init.body = text || "{}";
  }
  const range = req.headers.get("range");
  if (file && range && /^bytes=\d*-\d*$/.test(range)) headers.Range = range;
  // a closed page stops its upload; other calls answer within the usual time
  init.signal = uploading || file ? req.signal : AbortSignal.any([req.signal, AbortSignal.timeout(cfg.timeoutMs)]);

  let res: Response;
  try {
    res = await fetcher(`${cfg.url}/v1/${ok.path}${ok.search}`, init);
  } catch {
    return refuse(502, "The editor is not reachable right now. Try again in a minute.");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { detail?: unknown; at?: unknown } | null;
    const e = plainError(res.status, body?.detail);
    if (ok.path.startsWith("uploads/pieces/") && Number.isSafeInteger(body?.at))
      return Response.json({ error: e.error, at: body!.at }, { status: e.status, headers: { "Cache-Control": "no-store" } });
    return refuse(e.status, e.error);
  }
  if (file) {
    const out = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    for (const k of ["content-type", "content-length", "content-range", "accept-ranges"]) if (res.headers.get(k)) out.set(k, res.headers.get(k)!);
    if (new URL(req.url).searchParams.get("download") === "1") {
      const v = /_v(\d+)\./.exec(ok.path)?.[1] ?? "1";
      out.set("Content-Disposition", `attachment; filename="era-edit-v${v}.mp4"`);
    }
    return new Response(res.body, { status: res.status, headers: out });
  }
  return Response.json(trim(await res.json().catch(() => null)), { status: res.status, headers: { "Cache-Control": "no-store" } });
}
