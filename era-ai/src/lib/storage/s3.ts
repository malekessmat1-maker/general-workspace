import "server-only";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageDriver } from "./types";

/**
 * S3-compatible driver (AWS S3, Cloudflare R2, Backblaze B2, MinIO…). The
 * browser uploads directly to the bucket with a short-lived presigned URL, so
 * large video files never pass through the web server. The bucket needs a
 * CORS rule allowing PUT from the site origin — see HANDOVER.md.
 */
export function s3Configured(): boolean {
  return Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
}

let client: S3Client | null = null;
function s3(): S3Client {
  client ??= new S3Client({
    region: process.env.S3_REGION || "auto",
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
  });
  return client;
}

const Bucket = () => process.env.S3_BUCKET!;

export const s3Driver: StorageDriver = {
  name: "s3",
  async createUploadTarget({ key, contentType, size }) {
    const url = await getSignedUrl(
      s3(),
      new PutObjectCommand({ Bucket: Bucket(), Key: key, ContentType: contentType, ContentLength: size }),
      { expiresIn: 60 * 60 * 6 },
    );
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
    await s3().send(
      new PutObjectCommand({ Bucket: Bucket(), Key: key, Body: JSON.stringify(data, null, 2), ContentType: "application/json" }),
    );
  },
};
