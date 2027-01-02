import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import type { StorageDriver } from "./types";

/**
 * Local-disk driver for development and single-server deployments. Files are
 * written under LOCAL_STORAGE_DIR (default ./.data). Upload URLs point at our
 * own route handler and carry an HMAC-signed, expiring token.
 */
const ROOT = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.LOCAL_STORAGE_DIR ?? ".data");
const SECRET = process.env.UPLOAD_SIGNING_SECRET || randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 6 * 60 * 60 * 1000;

export function resolveKey(key: string): string {
  const full = path.resolve(/*turbopackIgnore: true*/ ROOT, key);
  if (!full.startsWith(ROOT + path.sep)) throw new Error("Invalid storage key");
  return full;
}

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function createUploadToken(key: string, size: number, contentType: string): string {
  const payload = Buffer.from(JSON.stringify({ key, size, contentType, exp: Date.now() + TOKEN_TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifyUploadToken(token: string): { key: string; size: number; contentType: string } | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { key: String(data.key), size: Number(data.size), contentType: String(data.contentType) };
  } catch {
    return null;
  }
}

export const localDriver: StorageDriver = {
  name: "local",
  async createUploadTarget({ key, contentType, size }) {
    const token = createUploadToken(key, size, contentType);
    return { method: "PUT", url: `/api/uploads/local/${token}`, headers: { "Content-Type": contentType } };
  },
  async objectSize(key) {
    try {
      return (await stat(resolveKey(key))).size;
    } catch {
      return null;
    }
  },
  async putRecord(key, data) {
    const full = resolveKey(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, JSON.stringify(data, null, 2), { flag: "wx" });
  },
  async put(key, body) {
    const full = resolveKey(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, body);
  },
  async open(key) {
    try {
      const full = resolveKey(key);
      await stat(full);
      return { stream: Readable.toWeb(createReadStream(full)) as ReadableStream, contentType: key.endsWith(".jpg") ? "image/jpeg" : "application/octet-stream" };
    } catch {
      return null;
    }
  },
  async remove(keys) {
    await Promise.all(keys.map((k) => rm(resolveKey(k), { force: true }).catch(() => undefined)));
  },
  async list(prefix) {
    const found = await readdir(resolveKey(prefix), { recursive: true, withFileTypes: true }).catch(() => []);
    return found.filter((f) => f.isFile()).map((f) => path.relative(ROOT, path.join(f.parentPath, f.name)).split(path.sep).join("/"));
  },
};
