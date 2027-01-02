import type { ObjectStore } from "./object-store.ts";
import { r2Settings, s3Settings } from "./s3-settings.ts";

/**
 * The parts of the records store (records.ts) that don't depend on Next.js: which backend holds the records, the key
 * layout, and the implementation over an object store (R2 binding or S3 API). Isomorphic (no server-only import) so
 * tests can drive it with a fake store.
 */

type Env = Record<string, string | undefined>;
export type Collection = "dna" | "edits" | "clips" | "prefs";
export type RecordsBackend = "r2" | "blob" | "s3" | "local";

const USER = /^[\w-]{1,64}$/;
export const RECORD_NAME = /^[\w-]{1,100}$/;

/**
 * Same order as the file storage (storage/index.ts): Cloudflare R2, then Vercel Blob, then any S3 bucket, then local
 * disk (development, or production with ALLOW_LOCAL_STORAGE=true). null = nowhere to keep records.
 */
export function recordsBackend(env: Env = process.env, r2BindingPresent = false): RecordsBackend | null {
  if (r2BindingPresent || r2Settings(env)) return "r2";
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

/** Records kept as JSON objects in an object store (R2 binding or any S3 API). */
export function objectRecordStore(store: ObjectStore): RecordStore {
  return {
    async save(key, body) {
      await store.put(key, body, "application/json");
    },
    async read(key) {
      const obj = await store.get(key);
      return obj ? new Response(obj.stream).text() : null;
    },
    async list(prefix) {
      return (await store.list(prefix)).map(({ key, at }) => ({ key, at }));
    },
    async remove(keys) {
      if (keys.length) await store.remove(keys);
    },
  };
}
