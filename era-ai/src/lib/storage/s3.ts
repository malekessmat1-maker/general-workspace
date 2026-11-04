import "server-only";
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageDriver } from "./types";

/**
 * S3-compatible drivers. The browser uploads directly to the bucket with a short-lived presigned URL,
 * so large video files never pass through the web server. The bucket needs a CORS rule allowing PUT
 * from the site origin (docs/storage.md).
 *
 *   Cloudflare R2   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET (optional R2_ENDPOINT)
 *   any S3          S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY (optional S3_REGION, S3_ENDPOINT, S3_FORCE_PATH_STYLE)
 */

type S3Settings = { bucket: string; region: string; endpoint?: string; forcePathStyle: boolean; accessKeyId: string; secretAccessKey: string };

export function r2Settings(env = process.env): S3Settings | null {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_ENDPOINT } = env;
  if (!R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || (!R2_ACCOUNT_ID && !R2_ENDPOINT)) return null;
  return {
    bucket: R2_BUCKET,
    region: "auto",
    endpoint: R2_ENDPOINT || `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: false,
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  };
}

export function s3Settings(env = process.env): S3Settings | null {
  if (!env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) return null;
  return {
    bucket: env.S3_BUCKET,
    region: env.S3_REGION || "auto",
    endpoint: env.S3_ENDPOINT || undefined,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
  };
}

export const r2Configured = () => Boolean(r2Settings());
export const s3Configured = () => Boolean(s3Settings());

function createS3Driver(name: "r2" | "s3", settings: () => S3Settings): StorageDriver {
  let client: S3Client | null = null;
  const s3 = () => {
    const c = settings();
    client ??= new S3Client({ region: c.region, endpoint: c.endpoint, forcePathStyle: c.forcePathStyle, credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey } });
    return client;
  };
  const Bucket = () => settings().bucket;
  return {
    name,
    async createUploadTarget({ key, contentType, size }) {
      const url = await getSignedUrl(s3(), new PutObjectCommand({ Bucket: Bucket(), Key: key, ContentType: contentType, ContentLength: size }), { expiresIn: 60 * 60 * 6 });
      return { method: "PUT", url, headers: { "Content-Type": contentType } };
    },
    async objectSize(key) {
      try {
        const head = await s3().send(new HeadObjectCommand({ Bucket: Bucket(), Key: key }));
        return head.ContentLength ?? 0;
      } catch {
        return null;
      }
    },
    async putRecord(key, data) {
      await s3().send(new PutObjectCommand({ Bucket: Bucket(), Key: key, Body: JSON.stringify(data, null, 2), ContentType: "application/json" }));
    },
    async put(key, body, contentType) {
      await s3().send(new PutObjectCommand({ Bucket: Bucket(), Key: key, Body: body, ContentType: contentType }));
    },
    async open(key) {
      try {
        const res = await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key }));
        if (!res.Body) return null;
        return { stream: res.Body.transformToWebStream(), contentType: res.ContentType ?? "application/octet-stream" };
      } catch {
        return null;
      }
    },
    async openRange(key, range) {
      try {
        const res = await s3().send(new GetObjectCommand({ Bucket: Bucket(), Key: key, Range: range }));
        if (!res.Body) return null;
        return { stream: res.Body.transformToWebStream(), contentType: res.ContentType ?? "application/octet-stream", size: res.ContentLength ?? null, contentRange: res.ContentRange ?? null };
      } catch {
        return null;
      }
    },
    async readUrl(key, expiresInSeconds) {
      return getSignedUrl(s3(), new GetObjectCommand({ Bucket: Bucket(), Key: key }), { expiresIn: Math.min(Math.max(Math.floor(expiresInSeconds), 60), 60 * 60 * 6) });
    },
    async remove(keys) {
      for (let i = 0; i < keys.length; i += 1000) {
        const batch = keys.slice(i, i + 1000);
        if (batch.length) await s3().send(new DeleteObjectsCommand({ Bucket: Bucket(), Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true } }));
      }
    },
  };
}

export const r2Driver = createS3Driver("r2", () => r2Settings()!);
export const s3Driver = createS3Driver("s3", () => s3Settings()!);
