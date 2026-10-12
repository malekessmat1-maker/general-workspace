import "server-only";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { get, head, put } from "@vercel/blob";
import { resolveKey } from "./local";

/**
 * Finished videos, stored privately and unchanged (no re-encoding, so any
 * provenance metadata or watermark the provider embeds is preserved).
 */

const blobStore = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function saveResult(key: string, body: ReadableStream<Uint8Array>, contentType: string): Promise<number> {
  if (!/^results\/[\w-]+\/[\w-]+\.mp4$/.test(key)) throw new Error("Invalid result key");
  if (blobStore()) {
    await put(key, body, { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true, multipart: true });
    return (await head(key)).size;
  }
  const full = resolveKey(key);
  await mkdir(path.dirname(full), { recursive: true });
  await pipeline(Readable.fromWeb(body as import("node:stream/web").ReadableStream), createWriteStream(full));
  return (await stat(full)).size;
}

export type StoredResult = { stream: ReadableStream; size: number; contentType: string; range: { start: number; end: number } | null };

/** Opens a stored result, honouring a single "bytes=a-b" range for video seeking. */
export async function openResult(key: string, rangeHeader: string | null): Promise<StoredResult | "unsatisfiable" | null> {
  if (blobStore()) {
    const meta = await head(key).catch(() => null);
    if (!meta) return null;
    const range = parseRange(rangeHeader, meta.size);
    if (range === "unsatisfiable") return range;
    const res = await get(key, { access: "private", ...(range ? { headers: { Range: `bytes=${range.start}-${range.end}` } } : {}) }).catch(() => null);
    if (!res || !res.stream) return null;
    // Only report a partial response if storage actually honoured the range.
    const honoured = range && res.headers.get("content-range") ? range : null;
    return { stream: res.stream, size: meta.size, contentType: "video/mp4", range: honoured };
  }
  try {
    const full = resolveKey(key);
    const { size } = await stat(full);
    const range = parseRange(rangeHeader, size);
    if (range === "unsatisfiable") return range;
    const node = createReadStream(full, range ? { start: range.start, end: range.end } : {});
    return { stream: Readable.toWeb(node) as ReadableStream, size, contentType: "video/mp4", range };
  } catch {
    return null;
  }
}

export function parseRange(header: string | null, size: number): { start: number; end: number } | "unsatisfiable" | null {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  let start: number, end: number;
  if (!m[1]) {
    const n = Number(m[2]);
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  if (start >= size || start > end) return "unsatisfiable";
  return { start, end };
}

/** Opens a private upload for the provider's signed link (images only). */
export async function openUpload(key: string): Promise<{ stream: ReadableStream; size: number; contentType: string } | null> {
  if (blobStore() && !key.startsWith("uploads/local/")) {
    const res = await get(key, { access: "private" }).catch(() => null);
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, size: res.blob.size, contentType: res.blob.contentType };
  }
  try {
    const full = resolveKey(key);
    const { size } = await stat(full);
    return { stream: Readable.toWeb(createReadStream(full)) as ReadableStream, size, contentType: "application/octet-stream" };
  } catch {
    return null;
  }
}

/**
 * Permanently removes a customer's stored files (used when they delete a
 * project). Only keys inside that customer's own folders are touched.
 */
export async function removeStored(userId: string, keys: readonly string[]): Promise<number> {
  const own = keys.filter((k) => (k.startsWith(`uploads/${userId}/`) || k.startsWith(`results/${userId}/`)) && !k.includes(".."));
  if (!own.length) return 0;
  if (blobStore()) {
    const { del } = await import("@vercel/blob");
    await del(own).catch((err) => console.error("[storage] delete failed:", (err as Error).message));
    return own.length;
  }
  const { rm } = await import("node:fs/promises");
  await Promise.all(own.map((k) => rm(resolveKey(k), { force: true }).catch(() => undefined)));
  return own.length;
}
