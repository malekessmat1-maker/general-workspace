import { MAX_START_IMAGE_BYTES } from "./tiers.ts";

/**
 * SERVER ONLY. How a stored start image reaches the provider:
 *   - storage that can sign links (S3 / R2: `readUrl`) gives a short-lived link;
 *   - otherwise (Vercel Blob private store, local disk) the object is read here, checked to be a JPG / PNG / WebP by its
 *     first bytes and at most MAX_START_IMAGE_BYTES, and sent inline as a `data:<mime>;base64,…` URI.
 * The key's owner prefix is checked before this is reached (routes.ts and convex/rpc/premium.ts).
 *
 * Plain module (no "server-only" marker) so node:test can load it.
 */

export type StartImageMime = "image/jpeg" | "image/png" | "image/webp";

/** The image type from its magic bytes, or null when it isn't a JPG, PNG or WebP. */
export function sniffImageType(b: Uint8Array): StartImageMime | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((x, i) => b[i] === x)) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

/** Reads a stream to its end, or null as soon as it passes maxBytes (the rest is never read). */
export async function readCapped(stream: ReadableStream<Uint8Array>, maxBytes: number): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.byteLength;
  }
  return out;
}

export type ImageDataUriResult = { ok: true; uri: string; mime: StartImageMime; bytes: number } | { ok: false; reason: "too_large" | "wrong_type" | "empty" };

/** A start image as a data URI, refusing anything over maxBytes or not a JPG / PNG / WebP by its bytes. */
export function imageDataUri(bytes: Uint8Array, maxBytes = MAX_START_IMAGE_BYTES): ImageDataUriResult {
  if (bytes.byteLength === 0) return { ok: false, reason: "empty" };
  if (bytes.byteLength > maxBytes) return { ok: false, reason: "too_large" };
  const mime = sniffImageType(bytes);
  if (!mime) return { ok: false, reason: "wrong_type" };
  return { ok: true, uri: `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`, mime, bytes: bytes.byteLength };
}

/** The parts of a storage driver (lib/storage/types.ts) a start image needs. */
export type ImageSource = {
  readUrl?: (key: string, expiresInSeconds: number) => Promise<string>;
  objectSize: (key: string) => Promise<number | null>;
  open: (key: string) => Promise<{ stream: ReadableStream; contentType: string } | null>;
};

/**
 * What the provider gets for a start image: a signed link when the storage can make one, else a data URI. Null when
 * the image is missing, too large or not a JPG / PNG / WebP (the shot then fails and is refunded).
 */
export async function startImageUrl(source: ImageSource, key: string, linkSeconds: number, maxBytes = MAX_START_IMAGE_BYTES): Promise<string | null> {
  if (source.readUrl) return source.readUrl(key, linkSeconds).catch(() => null);
  const size = await source.objectSize(key).catch(() => null);
  if (size === null || size <= 0 || size > maxBytes) return null;
  const file = await source.open(key).catch(() => null);
  if (!file) return null;
  const bytes = await readCapped(file.stream as ReadableStream<Uint8Array>, maxBytes).catch(() => null);
  if (!bytes) return null;
  const r = imageDataUri(bytes, maxBytes);
  return r.ok ? r.uri : null;
}
