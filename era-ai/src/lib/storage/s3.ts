import "server-only";
import { r2Binding, r2BindingStore, s3ObjectStore, type ObjectStore } from "./object-store";
import { r2Settings, s3Settings } from "./s3-settings";
import type { StorageDriver } from "./types";

/**
 * S3-compatible drivers. The browser uploads directly to the bucket with a short-lived presigned URL, so large video
 * files never pass through the web server. The bucket needs a CORS rule allowing PUT from the site origin
 * (docs/storage.md). Requests are signed with aws4fetch (no AWS SDK: it is too big for a Cloudflare Worker).
 *
 *   Cloudflare R2   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (optional R2_ENDPOINT); on Cloudflare
 *                   Workers the ERA_UPLOADS binding serves the server's reads and writes, and the keys only presign
 *   any S3          S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY (optional S3_REGION, S3_ENDPOINT, S3_FORCE_PATH_STYLE)
 * (settings: s3-settings.ts, implementation: object-store.ts)
 */

export { r2Settings, s3Settings };

export const r2Configured = () => Boolean(r2Settings() || r2Binding());
export const s3Configured = () => Boolean(s3Settings());

let r2Keys: { sig: string; store: ObjectStore } | null = null;
let s3Keys: { sig: string; store: ObjectStore } | null = null;

/** R2 for this request: the Workers binding when there is one (presigning with the S3 keys), else the S3 API. */
export function r2Store(): ObjectStore | null {
  const c = r2Settings();
  const sig = c ? `${c.endpoint}|${c.bucket}|${c.accessKeyId}` : "";
  if (c && r2Keys?.sig !== sig) r2Keys = { sig, store: s3ObjectStore(c) };
  const api = c ? r2Keys!.store : null;
  const binding = r2Binding();
  return binding ? r2BindingStore(binding, api) : api;
}

export function s3Store(): ObjectStore | null {
  const c = s3Settings();
  if (!c) return null;
  const sig = `${c.endpoint}|${c.bucket}|${c.accessKeyId}`;
  if (s3Keys?.sig !== sig) s3Keys = { sig, store: s3ObjectStore(c) };
  return s3Keys.store;
}

function createS3Driver(name: "r2" | "s3", store: () => ObjectStore | null): StorageDriver {
  const s = () => {
    const x = store();
    if (!x) throw new Error(`${name} storage isn't configured`);
    return x;
  };
  return {
    name,
    async createUploadTarget({ key, contentType, size }) {
      // SECURITY (part-C finding C-3): sign the declared size into the presigned PUT (see presign's
      // SECURITY note in object-store.ts) so the "25 MB" / "5 GiB" limits checked in the route are
      // actually enforced by the store, not just advisory.
      const url = await s().presign("PUT", key, 60 * 60 * 6, contentType, size);
      if (!url) throw new Error("Uploads need the bucket's S3 API keys (R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY)");
      return { method: "PUT", url, headers: { "Content-Type": contentType, "Content-Length": String(size) } };
    },
    async objectSize(key) {
      return s().size(key).catch(() => null);
    },
    async putRecord(key, data) {
      await s().put(key, JSON.stringify(data, null, 2), "application/json");
    },
    async put(key, body, contentType) {
      await s().put(key, body, contentType, body.byteLength);
    },
    async open(key) {
      const obj = await s().get(key).catch(() => null);
      return obj ? { stream: obj.stream, contentType: obj.contentType } : null;
    },
    async openRange(key, range) {
      return s().get(key, range).catch(() => null);
    },
    async readUrl(key, expiresInSeconds) {
      const url = await s().presign("GET", key, Math.min(Math.max(Math.floor(expiresInSeconds), 60), 60 * 60 * 6));
      if (!url) throw new Error("Signed links need the bucket's S3 API keys");
      return url;
    },
    async remove(keys) {
      await s().remove(keys);
    },
    get multipart() {
      return store()?.multipart;
    },
  };
}

export const r2Driver = createS3Driver("r2", r2Store);
export const s3Driver = createS3Driver("s3", s3Store);
