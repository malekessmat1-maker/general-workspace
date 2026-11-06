import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { r2Settings, s3Settings, type S3Settings } from "./s3-settings.ts";

/**
 * The parts of the records store (records.ts) that don't depend on Next.js: which backend holds the records, the key
 * layout, and the S3 / R2 implementation. Isomorphic (no server-only import) so tests can drive it with a fake client.
 */

type Env = Record<string, string | undefined>;
export type Collection = "dna" | "edits";
export type RecordsBackend = "r2" | "blob" | "s3" | "local";

const USER = /^[\w-]{1,64}$/;
export const RECORD_NAME = /^[\w-]{1,100}$/;

/**
 * Same order as the file storage (storage/index.ts): Cloudflare R2, then Vercel Blob, then any S3 bucket, then local
 * disk (development, or production with ALLOW_LOCAL_STORAGE=true). null = nowhere to keep records.
 */
export function recordsBackend(env: Env = process.env): RecordsBackend | null {
  if (r2Settings(env)) return "r2";
  if (env.BLOB_READ_WRITE_TOKEN) return "blob";
  if (s3Settings(env)) return "s3";
  if (env.NODE_ENV !== "production" || env.ALLOW_LOCAL_STORAGE === "true") return "local";
  return null;
}

export const validUserId = (userId: string) => USER.test(userId);

/** records/<user id>/<collection>/<name>.json */
export function recordKey(userId: string, collection: Collection, name: string): string {
  if (!USER.test(userId) || !RECORD_NAME.test(name)) throw new Error("Invalid record key");
  return `records/${userId}/${collection}/${name}.json`;
}

export const recordsPrefix = (userId: string, collection: Collection) => `records/${userId}/${collection}/`;

/** A stored record as listed: its key and when it was last written (ms since epoch). */
export type ListedRecord = { key: string; at: number };

/** Record names (key minus prefix and ".json"), newest first. */
export function namesNewestFirst(base: string, listed: readonly ListedRecord[]): string[] {
  return [...listed]
    .filter((r) => r.key.startsWith(base) && r.key.endsWith(".json"))
    .sort((a, b) => b.at - a.at)
    .map((r) => r.key.slice(base.length, -".json".length));
}

/** What records.ts needs from a backend. */
export interface RecordStore {
  save(key: string, body: string): Promise<void>;
  /** The record's JSON text, or null when it doesn't exist. */
  read(key: string): Promise<string | null>;
  list(prefix: string): Promise<ListedRecord[]>;
  remove(keys: readonly string[]): Promise<void>;
}

/** The subset of S3Client the store uses (a fake in tests). */
export type S3Sender = { send(command: unknown): Promise<unknown> };

export function createS3RecordStore(client: S3Sender, bucket: string): RecordStore {
  return {
    async save(key, body) {
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: "application/json" }));
    },
    async read(key) {
      try {
        const res = (await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))) as { Body?: { transformToString(): Promise<string> } };
        return res.Body ? await res.Body.transformToString() : null;
      } catch (err) {
        const e = err as { name?: string; $metadata?: { httpStatusCode?: number } };
        if (e.name === "NoSuchKey" || e.name === "NotFound" || e.$metadata?.httpStatusCode === 404) return null;
        throw err;
      }
    },
    async list(prefix) {
      const out: ListedRecord[] = [];
      let token: string | undefined;
      do {
        const page = (await client.send(new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token, MaxKeys: 1000 }))) as {
          Contents?: { Key?: string; LastModified?: Date }[];
          IsTruncated?: boolean;
          NextContinuationToken?: string;
        };
        for (const o of page.Contents ?? []) if (o.Key) out.push({ key: o.Key, at: o.LastModified ? new Date(o.LastModified).getTime() : 0 });
        token = page.IsTruncated ? page.NextContinuationToken : undefined;
      } while (token);
      return out;
    },
    async remove(keys) {
      for (let i = 0; i < keys.length; i += 1000) {
        const batch = keys.slice(i, i + 1000);
        if (batch.length) await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true } }));
      }
    },
  };
}

/** A real S3 / R2 client for the given settings. */
export function s3ClientFor(c: S3Settings): S3Client {
  return new S3Client({ region: c.region, endpoint: c.endpoint, forcePathStyle: c.forcePathStyle, credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey } });
}
