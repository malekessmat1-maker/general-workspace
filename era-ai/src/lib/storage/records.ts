import "server-only";
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { del, get, list, put } from "@vercel/blob";
import { resolveKey } from "./local";

/**
 * Small JSON records that belong to one account (saved Era DNA profiles, saved timeline edits),
 * kept in the same private file store as uploads — Vercel Blob in production, local disk in
 * development — under records/<user id>/<collection>/. No database tables involved.
 */

export type Collection = "dna" | "edits";
const NAME = /^[\w-]{1,100}$/;
const blobStore = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const localAllowed = () => process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_STORAGE === "true";

export const recordsAvailable = () => blobStore() || localAllowed();

function keyFor(userId: string, collection: Collection, name: string): string {
  if (!/^[\w-]{1,64}$/.test(userId) || !NAME.test(name)) throw new Error("Invalid record key");
  return `records/${userId}/${collection}/${name}.json`;
}

export async function saveRecord(userId: string, collection: Collection, name: string, data: unknown): Promise<void> {
  const key = keyFor(userId, collection, name);
  const body = JSON.stringify(data);
  if (blobStore()) {
    await put(key, body, { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
    return;
  }
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, body);
}

export async function readRecord<T = unknown>(userId: string, collection: Collection, name: string): Promise<T | null> {
  const key = keyFor(userId, collection, name);
  try {
    if (blobStore()) {
      const res = await get(key, { access: "private", useCache: false });
      if (!res || res.statusCode !== 200 || !res.stream) return null;
      return JSON.parse(await new Response(res.stream).text()) as T;
    }
    return JSON.parse(await readFile(resolveKey(key), "utf8")) as T;
  } catch {
    return null;
  }
}

/** Names of the records in a collection, newest first where the store knows. */
export async function listRecords(userId: string, collection: Collection, prefix = ""): Promise<string[]> {
  const base = `records/${userId}/${collection}/`;
  if (!/^[\w-]{1,64}$/.test(userId) || (prefix && !NAME.test(prefix))) return [];
  if (blobStore()) {
    const names: { name: string; at: number }[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: base + prefix, cursor, limit: 1000 });
      for (const b of page.blobs) names.push({ name: b.pathname.slice(base.length).replace(/\.json$/, ""), at: b.uploadedAt.getTime() });
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    return names.sort((a, b) => b.at - a.at).map((n) => n.name);
  }
  try {
    const dir = resolveKey(base.slice(0, -1));
    return (await readdir(dir)).filter((f) => f.endsWith(".json") && f.startsWith(prefix)).map((f) => f.slice(0, -5)).reverse();
  } catch {
    return [];
  }
}

export async function removeRecords(userId: string, collection: Collection, names: readonly string[]): Promise<void> {
  const keys = names.filter((n) => NAME.test(n)).map((n) => keyFor(userId, collection, n));
  if (!keys.length) return;
  if (blobStore()) {
    await del(keys).catch((err) => console.error("[records] delete failed:", (err as Error).message));
    return;
  }
  await Promise.all(keys.map((k) => rm(resolveKey(k), { force: true }).catch(() => undefined)));
}
