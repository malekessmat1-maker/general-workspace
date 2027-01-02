import { GenesisError, type GenesisClient } from "./client.ts";
import { MAX_FILES_PER_PROJECT, MULTIPART_ABOVE_BYTES, resolveVideoType } from "../storage/config.ts";
import type { ManageResult } from "./manage.ts";

/**
 * A customer starts a Genesis edit from Era: 1-10 videos, a few words of direction, a frame shape. Era's server reads
 * the files, sends each to Genesis (POST /v1/uploads), then creates the project and starts it (POST /v1/projects,
 * run: true). Who may start one follows manage.ts: nobody while GENESIS_MODE is off, admins only in shadow mode,
 * everyone once it is "on". Callers pass the client from genesisFor(account); null means 404.
 *
 * Size caps. Era's own uploads go straight from the browser to storage (MAX_UPLOAD_BYTES, 5 GiB), but these files pass
 * through Era's server in memory on their way to Genesis, so they are held to the single-PUT size Era already uses
 * (MULTIPART_ABOVE_BYTES, 200 MiB a file) and 600 MiB for the whole request. Longer footage belongs in the main
 * upload flow until Genesis can read from Era's storage.
 */
export const START_MAX_FILES = MAX_FILES_PER_PROJECT; // 10, same as an Era project
export const START_MAX_FILE_BYTES = MULTIPART_ABOVE_BYTES; // 200 MiB
export const START_MAX_TOTAL_BYTES = 600 * 1024 ** 2;
export const START_MAX_INSTRUCTION = 500;
export const START_ASPECTS = ["9:16", "16:9", "1:1"] as const;
export type StartAspect = (typeof START_ASPECTS)[number];
/** The video types Genesis accepts (its /v1/uploads refuses anything else, e.g. .mkv). */
const GENESIS_VIDEO_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm"]);

/** What a file in the form looks like to this module (a web File fits; tests pass plain objects). */
export type StartFile = { name: string; type: string; size: number; arrayBuffer(): Promise<ArrayBuffer> };
export type StartRequest = { files: StartFile[]; instruction: string; aspect: StartAspect; aspectChosen?: boolean; dnaProfileId?: string };
type Invalid = { ok: false; status: number; error: string };

/** The whole request body may not be larger than this (checked from Content-Length before the form is read). */
export function bodyTooLarge(contentLength: string | null): boolean {
  const n = Number(contentLength ?? "0");
  return Number.isFinite(n) && n > START_MAX_TOTAL_BYTES + 64 * 1024; // room for the form's own boundaries and fields
}

/** Checks the form before anything reaches Genesis. Errors are short, plain sentences shown to the customer. */
export function parseStart(form: { getAll(name: string): unknown[]; get(name: string): unknown }): { ok: true; value: StartRequest } | Invalid {
  const files = form.getAll("files").filter((f): f is StartFile => isFile(f) && f.size > 0);
  if (!files.length) return bad(400, "Choose at least one video.");
  if (files.length > START_MAX_FILES) return bad(400, `Choose ${START_MAX_FILES} videos at most.`);
  let total = 0;
  for (const f of files) {
    const type = resolveVideoType(f.name, f.type);
    if (!type || !GENESIS_VIDEO_TYPES.has(type)) return bad(415, `${short(f.name)} is not a video we can edit. Use MP4, MOV or WebM.`);
    if (f.size > START_MAX_FILE_BYTES) return bad(413, `${short(f.name)} is too big. Each video can be up to 200 MB.`);
    total += f.size;
  }
  if (total > START_MAX_TOTAL_BYTES) return bad(413, "These videos are too big together. Keep them under 600 MB in total.");

  const rawText = form.get("instruction");
  if (rawText !== null && typeof rawText !== "string") return bad(400, "Write your direction as text.");
  const instruction = (rawText ?? "").trim();
  if (instruction.length > START_MAX_INSTRUCTION) return bad(400, `Keep your direction under ${START_MAX_INSTRUCTION} characters.`);

  const rawAspect = form.get("aspect");
  const aspect = rawAspect === null || rawAspect === "" ? "9:16" : rawAspect;
  if (typeof aspect !== "string" || !(START_ASPECTS as readonly string[]).includes(aspect)) return bad(400, "Pick 9:16, 16:9 or 1:1.");

  const rawDna = form.get("dna");
  if (rawDna !== null && rawDna !== "" && (typeof rawDna !== "string" || !/^dna_[A-Za-z0-9_-]{1,70}$/.test(rawDna))) return bad(400, "Pick one of your style profiles.");
  const dnaProfileId = typeof rawDna === "string" && rawDna ? rawDna : undefined;

  return { ok: true, value: { files, instruction, aspect: aspect as StartAspect, ...(form.get("aspect_chosen") === "true" ? { aspectChosen: true } : {}), ...(dnaProfileId ? { dnaProfileId } : {}) } };
}

/** Uploads every file, then creates and starts the project. 201 {projectId}, or a plain {error}, never a stack trace. */
export async function startEdit(client: GenesisClient | null, req: StartRequest): Promise<ManageResult> {
  if (!client) return { status: 404, body: { error: "Not found." } };
  try {
    const uploadIds: string[] = [];
    for (const f of req.files) {
      const type = resolveVideoType(f.name, f.type)!;
      uploadIds.push((await client.upload(new Uint8Array(await f.arrayBuffer()), type)).upload_id);
    }
    // Uploads left behind when this fails are swept by Genesis (they expire after a day).
    const created = await client.createProject({ uploadIds, instruction: req.instruction, aspectRatio: req.aspect, aspectChosen: req.aspectChosen, dnaProfileId: req.dnaProfileId, run: true });
    return { status: 201, body: { projectId: created.project.project_id } };
  } catch (e) {
    return genesisFailure(e);
  }
}

/** The customer's Genesis projects, for a list page. */
export async function listEdits(client: GenesisClient | null): Promise<ManageResult> {
  if (!client) return { status: 404, body: { error: "Not found." } };
  try {
    return { status: 200, body: { projects: await client.list() } };
  } catch (e) {
    return genesisFailure(e);
  }
}

/**
 * Genesis' answer in words a customer can act on. Its own messages for 400/409/413/415/422/429 are short plain reasons
 * (e.g. "too many unused uploads"); everything else, including 5xx text and timeouts, becomes one generic sentence.
 */
export function genesisFailure(e: unknown): ManageResult {
  if (!(e instanceof GenesisError)) return { status: 500, body: { error: "Something went wrong." } };
  switch (e.status) {
    case 413:
      return { status: 413, body: { error: "A video is too big for the editor." } };
    case 415:
      return { status: 415, body: { error: "The editor can only take MP4, MOV or WebM videos." } };
    case 429:
      return { status: 429, body: { error: "You have too many edits or uploads waiting. Wait for an edit to finish, then try again." } };
    case 400:
    case 404:
    case 409:
    case 422:
      return { status: e.status, body: { error: /^Genesis \d+$/.test(e.message) ? "The editor could not take this request." : e.message } };
    default:
      return { status: 502, body: { error: "The editor is not reachable right now. Try again in a minute." } };
  }
}

function isFile(v: unknown): v is StartFile {
  if (!v || typeof v !== "object") return false;
  const f = v as Partial<StartFile>;
  return typeof f.name === "string" && typeof f.type === "string" && typeof f.size === "number" && typeof f.arrayBuffer === "function";
}
function bad(status: number, error: string): Invalid {
  return { ok: false, status, error };
}
function short(name: string): string {
  const n = name.replace(/[\u0000-\u001f]/g, "");
  return `"${n.length > 40 ? `${n.slice(0, 37)}…` : n}"`;
}
