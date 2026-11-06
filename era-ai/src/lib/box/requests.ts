import "server-only";
import { MAX_FOOTAGE_SECONDS } from "@/lib/claude/transcript";
import { r2Settings, s3Settings } from "@/lib/storage/s3";
import { base64 } from "./encoding";
import { presignJobUpload, renderOutputKey, type BucketSettings } from "./presign";
import { withGeneratedImages } from "./render-inputs";
import { signedHeaders } from "./sign";
import type { RenderBoxJob, TranscribeBoxJob } from "./types";

/**
 * The job request the remote drivers (modal, docker) send: the job's name and kind, its input files, the only
 * environment it gets (callback URLs, its one-time token, and for renders one presigned PUT URL), and how long
 * it may live. Same shape for the Modal endpoint and the Docker runner. Nothing here needs Node-only APIs.
 */

/** A job's whole life, from being accepted (including any wait for a free slot). Under Era's 50-minute stuck sweep. */
export const JOB_SECONDS = 44 * 60;
/** Where a job's input files appear inside its container. */
export const JOB_DIR = "/job";
const MAX_REQUEST_BYTES = 64 * 1024 * 1024;

export type JobFile = { path: string; data: string };
export type JobRequest = { name: string; kind: "render" | "transcribe"; timeoutSeconds: number; files: JobFile[]; env: Record<string, string> };

const file = (path: string, content: Uint8Array | string): JobFile => ({ path, data: base64(typeof content === "string" ? new TextEncoder().encode(content) : content) });

/** R2 when it's configured, otherwise any S3 bucket (the same order as the storage driver). */
export const outputBucket = (): BucketSettings | null => r2Settings() ?? s3Settings();

export async function renderRequest(job: RenderBoxJob, base: string): Promise<JobRequest> {
  const target = outputBucket();
  if (!target) throw new Error("Era Box renders upload to R2/S3: set R2_* (or S3_*)");
  const key = renderOutputKey(job.userId, job.id, job.attempt);
  const upload = await presignJobUpload(target, { key, contentType: "video/mp4", expiresInSeconds: 50 * 60 });
  const { spec, files } = await withGeneratedImages(job.spec, "assets/", `${JOB_DIR}/assets`);
  return {
    name: `render-${job.id}-${job.attempt}`,
    kind: "render",
    timeoutSeconds: JOB_SECONDS,
    files: [file("spec.json", JSON.stringify(spec)), ...files.map((f) => file(f.path, f.content))],
    env: {
      ...(job.hasMedia ? { MEDIA_URL: `${base}/api/claude/renders/${job.id}/media` } : {}),
      CALLBACK_URL: `${base}/api/claude/renders/${job.id}/callback`,
      PROGRESS_URL: `${base}/api/claude/renders/${job.id}/progress`,
      JOB_TOKEN: job.token,
      UPLOAD_URL: upload.url,
      UPLOAD_KEY: upload.key,
      UPLOAD_CONTENT_TYPE: upload.contentType,
    },
  };
}

export function transcribeRequest(job: TranscribeBoxJob, base: string): JobRequest {
  return {
    name: `transcribe-${job.id}`,
    kind: "transcribe",
    timeoutSeconds: JOB_SECONDS,
    files: [],
    env: {
      MEDIA_URL: `${base}/api/claude/transcribe/${job.id}/media`,
      CALLBACK_URL: `${base}/api/claude/transcribe/${job.id}`,
      JOB_TOKEN: job.token,
      MAX_SECONDS: String(MAX_FOOTAGE_SECONDS),
    },
  };
}

export const JOB_NAME = /^(render|transcribe)-[A-Za-z0-9-]{1,100}$/;

/** One signed call to a remote box (Modal endpoint or Docker runner). */
export async function boxCall<T>(
  origin: string, secret: string, method: "GET" | "POST" | "DELETE", path: string, body?: unknown, timeoutMs = 30_000,
): Promise<{ status: number; data: T | null }> {
  const raw = body === undefined ? "" : JSON.stringify(body);
  if (raw.length > MAX_REQUEST_BYTES) throw new Error("Era Box: the job's input files are too large");
  const res = await fetch(`${origin}${path}`, {
    method,
    headers: { ...(await signedHeaders(secret, method, path, raw)), ...(raw ? { "Content-Type": "application/json" } : {}) },
    body: raw || undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = (await res.json().catch(() => null)) as T | null;
  return { status: res.status, data };
}
