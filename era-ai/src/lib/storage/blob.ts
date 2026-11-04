import "server-only";
import { del, get, head, put } from "@vercel/blob";
import type { StorageDriver } from "./types";

/** Vercel Blob (private store). Browsers upload directly via /api/uploads/blob client tokens. */
export function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export const blobDriver: StorageDriver = {
  name: "blob",
  async createUploadTarget() {
    throw new Error("Blob uploads use client tokens from /api/uploads/blob");
  },
  async objectSize(key) {
    try {
      return (await head(key)).size;
    } catch {
      return null;
    }
  },
  async putRecord() {
    throw new Error("Records are stored in the database");
  },
  async put(key, body, contentType) {
    await put(key, Buffer.from(body), { access: "private", contentType, addRandomSuffix: false, allowOverwrite: true });
  },
  async open(key) {
    const res = await get(key, { access: "private" }).catch(() => null);
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, contentType: res.blob.contentType };
  },
  async openRange(key, range) {
    const res = await get(key, { access: "private", headers: { range } }).catch(() => null);
    if (!res || res.statusCode !== 200) return null;
    const size = Number(res.headers.get("content-length"));
    return { stream: res.stream, contentType: res.blob.contentType, size: Number.isFinite(size) && size > 0 ? size : null, contentRange: res.headers.get("content-range") };
  },
  async remove(keys) {
    if (keys.length) await del([...keys]);
  },
};
