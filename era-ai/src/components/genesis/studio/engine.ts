/** The editor pages' calls to the engine (through /api/genesis/engine), and what it answers. */

import type { Credit } from "./credit";
import type { VoiceOver } from "./voices";
import { waker } from "./awake.ts";

export type Answer<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

const OFFLINE = "Could not reach Era. Check your connection and try again.";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export const awake = waker(async () => {
  const r = await call("status", "GET");
  return r.ok || (r.status !== 502 && r.status !== 504);
});

/** A call that only reads is made again once a sleeping editor is awake; one that changes something first makes sure it is. */
export async function engine<T>(path: string, method: Method = "GET", body?: unknown): Promise<Answer<T>> {
  const asleep = awake.mayBeAsleep();
  if (asleep && method !== "GET") await awake.ready();
  const r = await call<T>(path, method, body);
  if (r.ok || (r.status !== 502 && r.status !== 504 && r.status !== 0)) {
    awake.answered();
    return r;
  }
  if (!asleep || method !== "GET" || r.status === 0 || !(await awake.ready())) return r;
  return call<T>(path, method, body);
}

async function call<T>(path: string, method: Method, body?: unknown): Promise<Answer<T>> {
  try {
    const r = await fetch(`/api/genesis/engine/${path}`, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await r.json().catch(() => null);
    if (r.status === 401) return { ok: false, status: 401, error: "You were signed out. Log in again to continue." };
    if (!r.ok) return { ok: false, status: r.status, error: data?.error ?? "That did not work. Try again." };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: OFFLINE };
  }
}

export const fileUrl = (path: string) => `/api/genesis/engine/${path}`;
export const mediaUrl = (projectId: string, uri: string, download = false) =>
  fileUrl(`projects/${projectId}/${uri}${download ? "?download=1" : ""}`);

export type UploadResult = { upload_id: string; bytes: number; seconds?: number; width?: number; height?: number; /** Can anything be heard in it? */ sound?: boolean };

const TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", wav: "audio/wav", mp3: "audio/mpeg", m4a: "audio/mp4" };
export function typeOf(file: { name: string; type: string }): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (Object.values(TYPES).includes(file.type)) return file.type;
  return TYPES[ext] ?? null;
}

/** Sends one file. `onSent` gets the bytes really sent, so the bar is the upload itself. */
function send<T>(path: string, type: string, file: Blob, onSent: (bytes: number) => void, signal: AbortSignal): Promise<Answer<T>> {
  return new Promise((resolve) => {
    const x = new XMLHttpRequest();
    x.open("POST", `/api/genesis/engine/${path}`);
    x.setRequestHeader("Content-Type", type);
    x.upload.onprogress = (e) => onSent(e.loaded);
    x.upload.onload = () => onSent(file.size);
    x.onload = () => {
      let data: unknown = null;
      try {
        data = JSON.parse(x.responseText);
      } catch {
        // answered below
      }
      if (x.status === 201) resolve({ ok: true, data: data as T });
      else resolve({ ok: false, status: x.status, error: (data as { error?: string } | null)?.error ?? "The upload did not finish. Try again." });
    };
    x.onerror = () => resolve({ ok: false, status: 0, error: "The upload was interrupted. Check your connection and try again." });
    x.onabort = () => resolve({ ok: false, status: -1, error: "Stopped." });
    signal.addEventListener("abort", () => x.abort());
    x.send(file);
  });
}

type Pieces = { piece_id: string; at: number; size: number; most: number };
const PIECE = 16 * 1024 * 1024;
/** Waits between tries, in seconds; they start again whenever something has arrived. Together about five minutes. */
export const WAITS = [1, 2, 4, 8, 15, 30, 60, 90, 90];
const GONE_ON: Answer<never> = { ok: false, status: 0, error: "The upload was interrupted. Check your connection and try again: it goes on where it stopped." };
const STOPPED: Answer<never> = { ok: false, status: -1, error: "Stopped." };

/** The same file, chosen again after a refresh or a lost connection, has the same key and goes on where it stopped. */
async function keyOf(file: File): Promise<string> {
  const about = new TextEncoder().encode(`${file.name}\n${file.size}\n${file.lastModified}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", about));
  return Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

function pause(seconds: number, signal: AbortSignal): Promise<void> {
  return new Promise((done) => {
    if (signal.aborted) return done();
    const end = () => { clearTimeout(t); signal.removeEventListener("abort", end); done(); };
    const t = setTimeout(end, seconds * 1000);
    signal.addEventListener("abort", end);
  });
}

function put(path: string, piece: Blob, onSent: (bytes: number) => void, signal: AbortSignal): Promise<{ status: number; data: { at?: number; error?: string } | null }> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve({ status: -1, data: null });
    const x = new XMLHttpRequest();
    const stop = () => x.abort();
    const end = (status: number) => {
      signal.removeEventListener("abort", stop);
      let data = null;
      try {
        data = JSON.parse(x.responseText);
      } catch {
        // no answer of ours: the status says enough
      }
      resolve({ status, data });
    };
    x.open("PUT", `/api/genesis/engine/${path}`);
    x.upload.onprogress = (e) => onSent(e.loaded);
    x.onload = () => end(x.status);
    x.onerror = () => end(0);
    x.onabort = () => end(-1);
    signal.addEventListener("abort", stop);
    x.send(piece);
  });
}

/**
 * Sends a file in pieces, each onto the end of what the engine already has. A lost connection is waited out, and the
 * engine is asked how far it got, so at most one piece is sent twice. Refusals with a reason end it at once.
 */
export async function inPieces(file: File, type: string, onSent: (bytes: number) => void, signal: AbortSignal): Promise<Answer<UploadResult>> {
  const key = await keyOf(file);
  let tries = 0;
  let again = false; // the engine no longer had what it said it had: from the beginning, once
  const wait = async () => {
    if (tries >= WAITS.length) return false;
    await pause(WAITS[tries++], signal);
    return !signal.aborted;
  };
  const passing = (status: number) => status === 0 || status === 408 || status >= 500 && status !== 507;

  for (;;) {
    if (signal.aborted) return STOPPED;
    const begun = await engine<Pieces>("uploads/pieces", "POST", { size: file.size, type, key });
    if (!begun.ok) {
      if (passing(begun.status) && (await wait())) continue;
      return signal.aborted ? STOPPED : passing(begun.status) ? GONE_ON : begun;
    }
    const { piece_id: id, most } = begun.data;
    let { at } = begun.data;
    let lost = false;
    onSent(at);
    while (at < file.size && !lost) {
      const r = await put(`uploads/pieces/${id}/${at}`, file.slice(at, at + Math.min(PIECE, most)), (n) => onSent(Math.min(file.size - 1, at + n)), signal);
      if (r.status === -1 || signal.aborted) return STOPPED;
      if ((r.status === 200 || r.status === 409) && typeof r.data?.at === "number") {
        if (r.data.at > at) tries = 0;
        else if (!(await wait())) return signal.aborted ? STOPPED : GONE_ON;
        at = r.data.at;
        onSent(at);
      } else if (passing(r.status) || r.status === 404) {
        if (!(await wait())) return signal.aborted ? STOPPED : GONE_ON;
        lost = true; // ask how far it got
      } else {
        return { ok: false, status: r.status, error: r.status === 401 ? "You were signed out. Log in again to continue." : r.data?.error ?? "The upload did not finish. Try again." };
      }
    }
    if (lost) continue;
    onSent(file.size);
    // looking at a long recording can take longer than a connection stays open: asked again until there is an answer
    for (let asked = 0; asked < 200; asked++) {
      if (signal.aborted) return STOPPED;
      const done = await engine<UploadResult>(`uploads/pieces/${id}/finish`, "POST", {});
      if (done.ok) return done;
      if (done.status === 404 && !again) break;
      if (done.status !== 409 && !passing(done.status)) return done;
      if (done.status !== 409 && !(await wait())) return signal.aborted ? STOPPED : GONE_ON;
      if (done.status === 409) await pause(3, signal);
    }
    if (again) return GONE_ON;
    again = true;
  }
}

/** Footage for an edit, or a recording of a voice. */
export function upload(file: File, onSent: (bytes: number) => void, signal: AbortSignal): Promise<Answer<UploadResult>> {
  const type = typeOf(file);
  if (!type) return Promise.resolve({ ok: false, status: 415, error: "The editor takes MP4, MOV and WebM videos." });
  return inPieces(file, type, onSent, signal);
}

// ── the customer's own photos and clips ──
export type OwnItem = {
  media_id: string; kind: "image" | "video"; seconds: number | null; width: number; height: number; taken: string | null;
  description: string; shown_for: string[]; used_in: number; added_at: number | null;
};
export type OwnList = { items: OwnItem[]; most: number; rights_text: string };

const PHOTOS: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
const isHeic = (f: File) => /^image\/hei[cf]/.test(f.type) || ["heic", "heif"].includes(extension(f.name));
export const isPhoto = (f: File) => f.type.startsWith("image/") || extension(f.name) in PHOTOS || isHeic(f);

/** iPhone photos as JPEG, where this browser can read them (Safari can). */
async function asJpeg(file: File): Promise<Blob | null> {
  try {
    const picture = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = picture.width;
    canvas.height = picture.height;
    canvas.getContext("2d")!.drawImage(picture, 0, 0);
    return await new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.92));
  } catch {
    return null;
  }
}

export async function addOwn(file: File, onSent: (bytes: number) => void, signal: AbortSignal): Promise<Answer<OwnItem & { already_there: boolean }>> {
  if (isHeic(file)) {
    const jpeg = await asJpeg(file);
    if (!jpeg) return { ok: false, status: 415, error: "This browser cannot read Apple's HEIC photos. Open the page in Safari, or save the photo as JPEG and add that." };
    return send("media?rights=true", "image/jpeg", jpeg, onSent, signal);
  }
  const video = typeOf(file);
  const type = isPhoto(file) ? (Object.values(PHOTOS).includes(file.type) ? file.type : PHOTOS[extension(file.name)]) : video?.startsWith("video/") ? video : null;
  if (!type) return { ok: false, status: 415, error: "Add a photo (JPEG, PNG or WebP) or a clip (MP4, MOV or WebM)." };
  if (file.size > 95e6) return { ok: false, status: 413, error: "This is bigger than 95 MB. Add only the part you want to show, or a smaller copy." };
  return send("media?rights=true", type, file, onSent, signal);
}

/** A file name is the owner's own words about the picture, unless a camera or an app wrote it. */
export function wordsFromName(name: string): string {
  const said = name.replace(/\.[^.]+$/, "").replace(/[_\-.()[\]]+/g, " ").replace(/\b(img|image|photo|picture|pic|dsc|dscn|dscf|pxl|mvimg|vid|video|clip|screenshot|screen shot|whatsapp|copy|final|edited|untitled|scan|at|am|pm|heic|jpe?g|png)\b/gi, " ").replace(/\p{Emoji_Presentation}/gu, " ");
  const words = said.split(/\s+/).filter((w) => /^\p{L}[\p{L}'’]+$/u.test(w) || /^(19|20)\d\d$/.test(w));
  return words.some((w) => /\p{L}{3}/u.test(w)) ? words.join(" ") : "";
}

// ── what the engine answers ──
export type Project = {
  project_id: string;
  state: "created" | "analyzing" | "planning" | "generating" | "rendering" | "reviewing" | "completed" | "failed" | "cancelled";
  version: number;
  instruction: string;
  aspect_ratio: string;
  updated_at: number;
  deleted_at: number | null;
  dna_profile_id: string | null;
  brief: { story_form: string | null; caption_direction: string | null; style: UsedStyle | null };
  sources: { seconds: number | null; width: number | null; height: number | null }[];
};
export type UsedStyle = { name: string; profile_id: string; use: Record<string, { from: "style" | "words"; why: string }> };
export type Job = { kind: "run" | "revise" | "export"; status: "queued" | "running" | "done" | "failed" | "cancelled"; angle?: boolean } | null;
export type Progress = { step: string; label: string; since: number; at?: number; done: number | null; total: number | null } | null;
/** Why an edit stopped, and what to do. `kind`: nobody speaks in the recording, too little for a film, or a language the editor cannot write down (`language`: its code). */
export type Problem = { title: string; todo: string; kind?: "no_speech" | "little_speech" | "other_language"; language?: string };
/**
 * One request and what came of it. The first film opens the conversation when its request named single things
 * (`made`). `told` says it in a few short sentences, read from the finished film, and `stayed`
 * what was compared and found the same; `done` and `kept` are the record behind them. `answer` replies to a question or
 * to "keep this as my style", which needs no new film.
 */
export type Turn = {
  at: number; request: string; outcome: "made" | "changed" | "unchanged" | "undone" | "answered"; done: string[]; refused: string[]; kept: string[];
  version_from: number; version_to: number; seconds: number | null;
  look_at?: { t: number; code: string; text: string }[];
  told?: string; stayed?: string; answer?: string[]; style?: { profile_id: string; name: string };
};
/** Was the film looked at after it was made, and what was found? */
export type Checked = { state: "passed" | "failed" | "unchecked" | "looking"; found: { t: number | null; code?: string; text: string }[] };
export type ProjectView = {
  project: Project; job: Job; progress: Progress; ahead: number | null; problem: Problem | null;
  conversation: Turn[]; not_done?: string[]; checked?: Checked; undo_to: number | null; redo_to: number | null; shows: number;
  early?: string | null; // the film that was just drawn, while it is being checked
  credit?: Credit | null; // the musician to name when the film is posted
};
/** A name the editor may have misheard: asked about while the edit is made, and answered or left alone. */
export type NameAsked = { id: string; text: string; times: number; at: number; sentence: string; suggest: string[] };
export type Names = { state: "wait" | "ask" | "none" | "done"; ask: NameAsked[]; known: { text: string; times: number }[] };
export type NamesAnswered = Names & { changed: number; film: "not_made" | "needs_new_version" | "up_to_date" };
/** A word of the customer's own list: how it is written, how a voice says it, what it was once taken for. */
export type OwnWord = { id: string; text: string; say: string; heard: string[] };
export type Version = { version: number; current: boolean; made_by: string; restored_from: number | null; preview: string | null; export: string | null; at: number | null };
export type Timeline = {
  seconds: number; layers: { id: string; label: string; items: { start: number; end: number; label: string }[] }[];
  voice_over?: VoiceOver; // only where a ready-made voice may speak
  why?: Reason[]; // why this version is the way it is, one subject each
};
export type Reason = { about: string; text: string };
/** One film the recording supports. Its opening can be watched before the film is made. */
export type Angle = {
  n: number; title: string; sentence: string; mood: string; seconds: number; current: boolean; ready: boolean; problem: string | null;
  mixed: boolean; recommended: boolean;
};
export type Angles = {
  status: "none" | "drawing" | "done" | "failed"; films: Angle[]; why: string | null; because: string; by: "director" | "rules" | null;
  left_seconds: number | null;
};
export type Summary = { project_id: string; state: Project["state"]; version: number; updated_at: number; instruction: string; why?: string | null };
export type Deleted = { project_id: string; instruction: string; deleted_at: number; restorable_until: number };

export type StyleLine = { dim: string; plus: string; minus: string; value: number; says: string | null; sure: string; from: string | null };
export type StyleKind = "" | "personal" | "business" | "ads" | "podcast" | "youtube" | "social" | "client" | "custom";
/** One thing a style does, in words. It can be forgotten on its own. */
export type StyleTell = { line: string; says: string; says_ar: string };
/**
 * `lines` are the scales of the style test, `tells` the exact look of a film the style was kept from. `every_film` is the
 * customer's "always": it counts whatever style an edit starts from.
 */
export type Style = {
  profile_id: string; name: string; context: StyleKind; enabled: boolean; lines: StyleLine[]; answers: number;
  test_account: boolean; finished: boolean; suggestions: { id: string; edits: number; says: string }[];
  clips: { status: "none" | "preparing" | "drawing" | "done" | "failed"; ready: string[]; total: number }; min: number; max: number; consent_text: string;
  tells?: StyleTell[]; every_film?: boolean; for_new_films?: boolean; only_by_name?: boolean; from_edit?: boolean;
  kept_from?: { project_id: string; version: number } | null; can_go_back?: boolean; said?: string;
};
export type NextQuestion = {
  answered: number; min: number; max: number; clips: Style["clips"];
  state: "question" | "waiting" | "no_clips" | "finished"; question?: { id: string; prompt: string; listen: boolean };
};
export type Part = { state: "ready" | "limited" | "unavailable" | "busy"; detail: string };
export type Status = {
  ready: boolean; parts: Record<string, Part>; models: { name: string; for: string; installed: boolean; required: boolean }[];
  features: Record<string, { available: boolean; why: string | null }>; last_error: { at: number; title?: string; todo?: string } | null;
  compare?: boolean; // private comparisons wait for this person
};
export type Voice = { voice_id: string; status: string; created_at: number; uses: number; consent_script: string | null };

export const WORKING = new Set(["created", "analyzing", "planning", "generating", "rendering"]);
export const busy = (v: ProjectView) => v.job?.status === "queued" || v.job?.status === "running";

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The edit being set up, kept in this browser tab so a refresh or the style test does not lose it. */
export type Reference = {
  reference_id: string; name: string; status: "measuring" | "ready" | "failed"; problem?: string;
  style?: { why: { choice: string; value: unknown; measured: string }[]; cannot_follow: string[] };
};
export type References = { references: Reference[]; waiting: Reference[]; rights_text: string };
export type Draft = { files: { id: string; name: string; size: number; seconds?: number; tall?: boolean; sound?: boolean }[]; prompt: string; aspect: string; style: string };
const DRAFT = "era-genesis-draft";
export function readDraft(): Draft | null {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT) ?? "null") as Draft | null;
  } catch {
    return null;
  }
}
export function saveDraft(d: Draft | null) {
  try {
    if (d) sessionStorage.setItem(DRAFT, JSON.stringify(d));
    else sessionStorage.removeItem(DRAFT);
  } catch {
    // private windows may refuse storage: the form still works
  }
}
