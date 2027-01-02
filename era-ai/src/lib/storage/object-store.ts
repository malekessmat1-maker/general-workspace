import { AwsClient } from "aws4fetch";
import type { S3Settings } from "./s3-settings.ts";

/**
 * A small object-store interface with two implementations, both light enough for a Cloudflare Worker:
 *   - s3ObjectStore: any S3-compatible API (Cloudflare R2, AWS, MinIO) over fetch, signed with aws4fetch (SigV4),
 *     including presigned GET / PUT URLs for browsers and outside services;
 *   - r2BindingStore: a Workers R2 binding (env.ERA_UPLOADS) for server reads and writes, with presigning delegated
 *     to an s3ObjectStore when the bucket's S3 keys are set.
 * Isomorphic (no server-only import): tests drive both with fakes.
 */

export type StoredObject = { stream: ReadableStream; contentType: string; size: number | null; contentRange: string | null };
export type ListedObject = { key: string; at: number; size: number };
export type Body = string | Uint8Array | ArrayBuffer | ReadableStream;

export interface ObjectStore {
  put(key: string, body: Body, contentType: string, size?: number): Promise<void>;
  /** The object (or the requested part, for a "bytes=a-b" range), or null when it doesn't exist. */
  get(key: string, range?: string): Promise<StoredObject | null>;
  size(key: string): Promise<number | null>;
  list(prefix: string): Promise<ListedObject[]>;
  remove(keys: readonly string[]): Promise<void>;
  /** A presigned URL, or null when this store can't make one (an R2 binding without S3 keys). */
  presign(method: "GET" | "PUT", key: string, expiresInSeconds: number, contentType?: string): Promise<string | null>;
  /** S3 multipart uploads (resumable browser uploads of very large files), when the store speaks the S3 API. */
  multipart?: Multipart;
}

/** One uploaded part of a multipart upload. */
export type UploadedPart = { number: number; etag: string; size: number };

/**
 * S3 multipart uploads: the browser PUTs each part straight to the bucket with a presigned link and can resume after a
 * dropped connection (the parts already stored are listed from the bucket itself, so it needn't read ETag headers).
 */
export interface Multipart {
  create(key: string, contentType: string): Promise<string>;
  partUrl(key: string, uploadId: string, part: number, expiresInSeconds: number): Promise<string>;
  listParts(key: string, uploadId: string): Promise<UploadedPart[]>;
  complete(key: string, uploadId: string, parts: readonly { number: number; etag: string }[]): Promise<void>;
  abort(key: string, uploadId: string): Promise<void>;
}

/** Parses a ListParts response. */
export function parseListParts(xml: string): { parts: UploadedPart[]; next: number | null } {
  const parts: UploadedPart[] = [];
  for (const m of xml.matchAll(/<Part>([\s\S]*?)<\/Part>/g)) {
    const body = m[1];
    const number = Number(body.match(/<PartNumber>(\d+)<\/PartNumber>/)?.[1] ?? 0);
    const etag = xmlText(body.match(/<ETag>([\s\S]*?)<\/ETag>/)?.[1] ?? "").replace(/"/g, "");
    if (number && etag) parts.push({ number, etag, size: Number(body.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0) });
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = truncated ? Number(xml.match(/<NextPartNumberMarker>(\d+)<\/NextPartNumberMarker>/)?.[1] ?? 0) || null : null;
  return { parts, next };
}

type Fetch = (input: Request | string, init?: RequestInit) => Promise<Response>;

const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");
const xmlText = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Parses a ListObjectsV2 response (only the fields the store needs). */
export function parseListObjects(xml: string): { objects: ListedObject[]; next: string | null } {
  const objects: ListedObject[] = [];
  for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const body = m[1];
    const key = body.match(/<Key>([\s\S]*?)<\/Key>/)?.[1];
    if (!key) continue;
    const at = Date.parse(body.match(/<LastModified>([\s\S]*?)<\/LastModified>/)?.[1] ?? "");
    objects.push({ key: xmlText(key), at: Number.isFinite(at) ? at : 0, size: Number(body.match(/<Size>(\d+)<\/Size>/)?.[1] ?? 0) });
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = truncated ? xml.match(/<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/)?.[1] ?? null : null;
  return { objects, next: next ? xmlText(next) : null };
}

/** Runs `fn` over `items`, at most `limit` at a time. */
async function eachLimited<T>(items: readonly T[], limit: number, fn: (x: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  });
  await Promise.all(workers);
}

export function s3ObjectStore(c: S3Settings, fetchImpl: Fetch = (i, init) => fetch(i, init)): ObjectStore {
  const aws = new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: "s3", region: c.region || "auto" });
  // Virtual-hosted style (bucket in the host name), like the AWS SDK, unless forcePathStyle (MinIO and other self-hosted
  // endpoints): https://<bucket>.<endpoint host>/<key> or <endpoint>/<bucket>/<key>; AWS itself without an endpoint.
  const base = (() => {
    if (!c.endpoint) return `https://${c.bucket}.s3.${c.region && c.region !== "auto" ? c.region : "us-east-1"}.amazonaws.com`;
    const e = new URL(c.endpoint);
    if (c.forcePathStyle) return `${e.origin}${e.pathname.replace(/\/+$/, "")}/${encodeURIComponent(c.bucket)}`;
    return `${e.protocol}//${c.bucket}.${e.host}${e.pathname.replace(/\/+$/, "")}`;
  })();
  const url = (key: string) => `${base}/${encodeKey(key)}`;
  const send = async (input: string, init: RequestInit = {}) => fetchImpl(await aws.sign(input, init));

  return {
    async put(key, body, contentType, size) {
      const headers: Record<string, string> = { "content-type": contentType };
      if (size !== undefined) headers["content-length"] = String(size);
      const res = await send(url(key), { method: "PUT", body: body as BodyInit, headers });
      if (!res.ok) throw new Error(`storage PUT answered ${res.status}`);
      await res.body?.cancel();
    },
    async get(key, range) {
      const res = await send(url(key), range ? { headers: { range } } : {});
      if (res.status === 404 || res.status === 416) return (await res.body?.cancel(), null);
      if (!res.ok || !res.body) throw new Error(`storage GET answered ${res.status}`);
      const len = Number(res.headers.get("content-length"));
      return {
        stream: res.body,
        contentType: res.headers.get("content-type") ?? "application/octet-stream",
        size: Number.isFinite(len) && res.headers.has("content-length") ? len : null,
        contentRange: res.status === 206 ? res.headers.get("content-range") : null,
      };
    },
    async size(key) {
      const res = await send(url(key), { method: "HEAD" });
      if (!res.ok) return null;
      const len = Number(res.headers.get("content-length"));
      return Number.isFinite(len) ? len : 0;
    },
    async list(prefix) {
      const out: ListedObject[] = [];
      let token: string | null = null;
      do {
        const q = new URLSearchParams({ "list-type": "2", prefix, "max-keys": "1000" });
        if (token) q.set("continuation-token", token);
        const res = await send(`${base}/?${q}`);
        if (!res.ok) throw new Error(`storage LIST answered ${res.status}`);
        const page = parseListObjects(await res.text());
        out.push(...page.objects);
        token = page.next;
      } while (token);
      return out;
    },
    async remove(keys) {
      await eachLimited(keys, 6, async (key) => {
        const res = await send(url(key), { method: "DELETE" });
        if (!res.ok && res.status !== 404) throw new Error(`storage DELETE answered ${res.status}`);
      });
    },
    async presign(method, key, expiresInSeconds, contentType) {
      const u = new URL(url(key));
      u.searchParams.set("X-Amz-Expires", String(Math.min(Math.max(Math.floor(expiresInSeconds), 60), 7 * 24 * 3600)));
      const signed = await aws.sign(u.toString(), {
        method,
        headers: method === "PUT" && contentType ? { "content-type": contentType } : {},
        // allHeaders: sign content-type too, so the browser must upload with the type the server accepted.
        aws: { signQuery: true, allHeaders: true },
      });
      return signed.url;
    },
    multipart: {
      async create(key, contentType) {
        const res = await send(`${url(key)}?uploads`, { method: "POST", headers: { "content-type": contentType } });
        const xml = await res.text();
        const id = xml.match(/<UploadId>([\s\S]*?)<\/UploadId>/)?.[1];
        if (!res.ok || !id) throw new Error(`storage multipart start answered ${res.status}`);
        return xmlText(id);
      },
      async partUrl(key, uploadId, part, expiresInSeconds) {
        const u = new URL(url(key));
        u.searchParams.set("partNumber", String(part));
        u.searchParams.set("uploadId", uploadId);
        u.searchParams.set("X-Amz-Expires", String(Math.min(Math.max(Math.floor(expiresInSeconds), 60), 7 * 24 * 3600)));
        const signed = await aws.sign(u.toString(), { method: "PUT", aws: { signQuery: true } });
        return signed.url;
      },
      async listParts(key, uploadId) {
        const out: UploadedPart[] = [];
        let marker: number | null = 0;
        while (marker !== null) {
          const q = new URLSearchParams({ uploadId, "max-parts": "1000", ...(marker ? { "part-number-marker": String(marker) } : {}) });
          const res = await send(`${url(key)}?${q}`);
          if (res.status === 404) return (await res.body?.cancel(), []);
          if (!res.ok) throw new Error(`storage list parts answered ${res.status}`);
          const page = parseListParts(await res.text());
          out.push(...page.parts);
          marker = page.next;
        }
        return out.sort((a, b) => a.number - b.number);
      },
      async complete(key, uploadId, parts) {
        const body = `<CompleteMultipartUpload>${[...parts]
          .sort((a, b) => a.number - b.number)
          .map((p) => `<Part><PartNumber>${p.number}</PartNumber><ETag>"${p.etag.replace(/"/g, "")}"</ETag></Part>`)
          .join("")}</CompleteMultipartUpload>`;
        const res = await send(`${url(key)}?uploadId=${encodeURIComponent(uploadId)}`, { method: "POST", body, headers: { "content-type": "application/xml" } });
        const text = await res.text();
        if (!res.ok || /<Error>/.test(text)) throw new Error(`storage multipart finish answered ${res.status}`);
      },
      async abort(key, uploadId) {
        const res = await send(`${url(key)}?uploadId=${encodeURIComponent(uploadId)}`, { method: "DELETE" });
        await res.body?.cancel();
      },
    },
  };
}

/** The parts of a Workers R2 binding (R2Bucket) the store uses. */
export interface R2BucketLike {
  put(key: string, value: unknown, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string, options?: { range?: Headers }): Promise<R2ObjectLike | null>;
  head(key: string): Promise<{ size: number } | null>;
  list(options: { prefix?: string; cursor?: string; limit?: number }): Promise<{ objects: { key: string; size: number; uploaded: Date }[]; truncated: boolean; cursor?: string }>;
  delete(keys: string | string[]): Promise<void>;
}
type R2ObjectLike = { body?: ReadableStream; size: number; range?: { offset?: number; length?: number }; httpMetadata?: { contentType?: string } };

declare const FixedLengthStream: (new (length: number) => TransformStream) | undefined;

export function r2BindingStore(bucket: R2BucketLike, presigner: ObjectStore | null): ObjectStore {
  return {
    async put(key, body, contentType, size) {
      let value: unknown = body;
      // A stream needs a known length for the binding.
      if (body instanceof ReadableStream && size !== undefined && typeof FixedLengthStream === "function") {
        const fixed = new FixedLengthStream(size);
        void body.pipeTo(fixed.writable);
        value = fixed.readable;
      }
      await bucket.put(key, value, { httpMetadata: { contentType } });
    },
    async get(key, range) {
      const obj = await bucket.get(key, range ? { range: new Headers({ range }) } : undefined);
      if (!obj?.body) return null;
      const contentType = obj.httpMetadata?.contentType ?? "application/octet-stream";
      if (range && obj.range && typeof obj.range.offset === "number") {
        const length = obj.range.length ?? obj.size - obj.range.offset;
        return { stream: obj.body, contentType, size: length, contentRange: `bytes ${obj.range.offset}-${obj.range.offset + length - 1}/${obj.size}` };
      }
      return { stream: obj.body, contentType, size: obj.size, contentRange: null };
    },
    async size(key) {
      return (await bucket.head(key))?.size ?? null;
    },
    async list(prefix) {
      const out: ListedObject[] = [];
      let cursor: string | undefined;
      do {
        const page = await bucket.list({ prefix, cursor, limit: 1000 });
        for (const o of page.objects) out.push({ key: o.key, at: new Date(o.uploaded).getTime(), size: o.size });
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor);
      return out;
    },
    async remove(keys) {
      for (let i = 0; i < keys.length; i += 1000) await bucket.delete(keys.slice(i, i + 1000));
    },
    async presign(method, key, expiresInSeconds, contentType) {
      return presigner ? presigner.presign(method, key, expiresInSeconds, contentType) : null;
    },
    // Browser multipart uploads go through the bucket's S3 API (same bucket as the binding).
    ...(presigner?.multipart ? { multipart: presigner.multipart } : {}),
  };
}

/** The Workers R2 binding of this request (OpenNext's request context), or null outside Cloudflare. */
export function r2Binding(name = "ERA_UPLOADS"): R2BucketLike | null {
  const ctx = (globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>)[Symbol.for("__cloudflare-context__")];
  const b = ctx?.env?.[name] as R2BucketLike | undefined;
  return b && typeof b.get === "function" && typeof b.put === "function" ? b : null;
}
