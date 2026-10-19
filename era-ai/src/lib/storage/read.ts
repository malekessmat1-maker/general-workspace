import "server-only";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { get } from "@vercel/blob";
import { resolveKey } from "./local";

/** Opens a stored upload for streaming, from Vercel Blob or local disk. */
export async function openStoredFile(key: string): Promise<{ stream: ReadableStream; contentType: string } | null> {
  if (process.env.BLOB_READ_WRITE_TOKEN && !key.startsWith("uploads/local/")) {
    const res = await get(key, { access: "private" }).catch(() => null);
    if (!res || res.statusCode !== 200) return null;
    return { stream: res.stream, contentType: res.blob.contentType };
  }
  try {
    const path = resolveKey(key);
    await stat(path);
    return { stream: Readable.toWeb(createReadStream(path)) as ReadableStream, contentType: "application/octet-stream" };
  } catch {
    return null;
  }
}
