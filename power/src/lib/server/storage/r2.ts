import "server-only";
import type { StorageAdapter } from "./types";
import { partPlan } from "./index";
import { cloudflareRequestContext } from "../runtime";

// Cloudflare R2 through the Worker's bucket binding (wrangler.jsonc → r2_buckets → POWER_FILES). No API keys: the
// browser sends each part to this site, the Worker writes it to the private bucket, and downloads stream back
// through the site (with byte ranges, so videos play and seek). Parts stay well under the Workers request limit.

interface R2Object {
  size: number;
  body: ReadableStream<Uint8Array>;
  range?: { offset?: number; length?: number };
}
interface R2UploadedPart {
  partNumber: number;
  etag: string;
}
interface R2MultipartUpload {
  uploadId: string;
  uploadPart(partNumber: number, value: ArrayBuffer | Uint8Array | ReadableStream<Uint8Array>): Promise<R2UploadedPart>;
  complete(parts: R2UploadedPart[]): Promise<unknown>;
  abort(): Promise<void>;
}
export interface R2Bucket {
  createMultipartUpload(key: string, options?: { httpMetadata?: { contentType?: string } }): Promise<R2MultipartUpload>;
  resumeMultipartUpload(key: string, uploadId: string): R2MultipartUpload;
  get(key: string, options?: { range?: { offset: number; length?: number } }): Promise<R2Object | null>;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
}

/** The bound bucket for this request, or undefined when the Worker has no POWER_FILES binding. */
export function r2Bucket(): R2Bucket | undefined {
  const env = (cloudflareRequestContext() as { env?: Record<string, unknown> } | undefined)?.env;
  return env?.POWER_FILES as R2Bucket | undefined;
}

function bucket(): R2Bucket {
  const b = r2Bucket();
  if (!b) throw new Error("The POWER_FILES storage bucket isn't bound to this Worker.");
  return b;
}

export function createR2Adapter(): StorageAdapter {
  return {
    mode: "r2",
    async createMultipart({ assetId, storageKey, mime, size }) {
      const { partSize, partCount } = partPlan(size);
      const up = await bucket().createMultipartUpload(storageKey, { httpMetadata: { contentType: mime || "application/octet-stream" } });
      const partUrls = Array.from({ length: partCount }, (_, i) => `/api/uploads/${assetId}/parts/${i + 1}`);
      return { uploadId: up.uploadId, storageKey, partSize, partCount, partUrls, mode: "r2" };
    },
    async writePart(storageKey, partNumber, data, uploadId, size) {
      // Stream the part straight into R2 (no copy in Worker memory, little CPU). R2 needs the length up front.
      let body = data;
      if (!(data instanceof Uint8Array)) {
        const FLS = (globalThis as unknown as { FixedLengthStream?: new (n: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;
        body = FLS ? data.pipeThrough(new FLS(size)) : new Uint8Array(await new Response(data).arrayBuffer());
      }
      const part = await bucket().resumeMultipartUpload(storageKey, uploadId).uploadPart(partNumber, body);
      return part.etag;
    },
    async completeMultipart({ storageKey, uploadId, parts, partCount }) {
      const done = parts.filter((p) => p.etag).map((p) => ({ partNumber: p.partNumber, etag: p.etag! }));
      if (done.length !== partCount) throw new Error(`Expected ${partCount} parts, received ${done.length}`);
      await bucket().resumeMultipartUpload(storageKey, uploadId).complete(done.sort((a, b) => a.partNumber - b.partNumber));
    },
    async abortMultipart({ storageKey, uploadId }) {
      await bucket().resumeMultipartUpload(storageKey, uploadId).abort().catch(() => null);
      await bucket().delete(storageKey).catch(() => null);
    },
    async downloadUrl() {
      return null;
    },
    async readStream(storageKey, range) {
      const b = bucket();
      const head = await b.head(storageKey);
      if (!head) throw new Error("File not found in storage");
      const size = head.size;
      const start = Math.min(range?.start ?? 0, Math.max(0, size - 1));
      const end = Math.min(range?.end ?? size - 1, size - 1);
      const obj = await b.get(storageKey, range ? { range: { offset: start, length: end - start + 1 } } : undefined);
      if (!obj) throw new Error("File not found in storage");
      return { stream: obj.body, size, start, end };
    },
  };
}
