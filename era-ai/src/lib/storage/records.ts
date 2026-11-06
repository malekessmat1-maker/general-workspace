import "server-only";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, list, put } from "@vercel/blob";
import { resolveKey } from "./local";
import {
  RECORD_NAME,
  createS3RecordStore,
  namesNewestFirst,
  recordKey,
  recordsBackend,
  recordsPrefix,
  s3ClientFor,
  validUserId,
  type Collection,
  type RecordStore,
} from "./records-core";
import { r2Settings, s3Settings } from "./s3-settings";

/**
 * Small JSON records that belong to one account (saved Era DNA profiles, saved timeline edits), kept in the same
 * private file store as uploads under records/<user id>/<collection>/<name>.json. No database tables involved.
 * Backend order matches the file storage: Cloudflare R2, Vercel Blob, any S3 bucket, then local disk (development, or
 * a single server with ALLOW_LOCAL_STORAGE=true). On R2 / S3, a record not found there is still read from Vercel Blob
 * while BLOB_READ_WRITE_TOKEN is set (records written before the switch; deploy/oracle copies them over).
 */

export type { Collection };

export const recordsAvailable = () => recordsBackend() !== null;

const blobStore: RecordStore = {
  async save(key, body) {
    await put(key, body, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
  },
  async read(key) {
    const res = await get(key, { access: "private", useCache: false }).catch(() => null);
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    return new Response(res.stream).text();
  },
  async list(prefix) {
    const out: { key: string; at: number }[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const b of page.blobs) out.push({ key: b.pathname, at: b.uploadedAt.getTime() });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return out;
  },
  async remove(keys) {
    if (keys.length) await del([...keys]);
  },
};

const localStore: RecordStore = {
  async save(key, body) {
    const full = resolveKey(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
  },
  async read(key) {
    return readFile(resolveKey(key), "utf8").catch(() => null);
  },
  async list(prefix) {
    const dir = resolveKey(prefix.replace(/\/+$/, ""));
    const files = await readdir(dir).catch(() => [] as string[]);
    return Promise.all(
      files.map(async (f) => ({ key: prefix + f, at: (await stat(path.join(dir, f)).catch(() => null))?.mtimeMs ?? 0 })),
    );
  },
  async remove(keys) {
    await Promise.all(keys.map((k) => rm(resolveKey(k), { force: true }).catch(() => undefined)));
  },
};

let r2: RecordStore | null = null;
let s3: RecordStore | null = null;

function store(): RecordStore | null {
  switch (recordsBackend()) {
    case "r2": {
      const c = r2Settings()!;
      return (r2 ??= createS3RecordStore(s3ClientFor(c), c.bucket));
    }
    case "s3": {
      const c = s3Settings()!;
      return (s3 ??= createS3RecordStore(s3ClientFor(c), c.bucket));
    }
    case "blob":
      return blobStore;
    case "local":
      return localStore;
    default:
      return null;
  }
}

/** Vercel Blob as a read-only fallback behind R2 / S3, while its token is still set. */
const blobFallback = (primary: RecordStore) => (primary !== blobStore && process.env.BLOB_READ_WRITE_TOKEN ? blobStore : null);

export async function saveRecord(userId: string, collection: Collection, name: string, data: unknown): Promise<void> {
  const key = recordKey(userId, collection, name);
  const s = store();
  if (!s) throw new Error("Record storage isn't configured");
  await s.save(key, JSON.stringify(data));
}

export async function readRecord<T = unknown>(userId: string, collection: Collection, name: string): Promise<T | null> {
  const key = recordKey(userId, collection, name);
  const s = store();
  if (!s) return null;
  try {
    const text = (await s.read(key)) ?? (await blobFallback(s)?.read(key)) ?? null;
    return text === null ? null : (JSON.parse(text) as T);
  } catch {
    return null;
  }
}

/** Names of the records in a collection, newest first. */
export async function listRecords(userId: string, collection: Collection, prefix = ""): Promise<string[]> {
  if (!validUserId(userId) || (prefix && !RECORD_NAME.test(prefix))) return [];
  const s = store();
  if (!s) return [];
  const base = recordsPrefix(userId, collection);
  try {
    return namesNewestFirst(base, await s.list(base + prefix));
  } catch (err) {
    console.error("[records] list failed:", (err as Error).message);
    return [];
  }
}

export async function removeRecords(userId: string, collection: Collection, names: readonly string[]): Promise<void> {
  const keys = names.filter((n) => RECORD_NAME.test(n)).map((n) => recordKey(userId, collection, n));
  const s = store();
  if (!keys.length || !s) return;
  await Promise.all(
    [s, blobFallback(s)].map((x) => x?.remove(keys).catch((err) => console.error("[records] delete failed:", (err as Error).message))),
  );
}
