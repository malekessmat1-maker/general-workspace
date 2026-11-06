import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * A job's one upload: a presigned S3 PUT (Cloudflare R2 or any S3 bucket) for exactly one key, with the
 * content type signed in (a different Content-Type header breaks the signature) and an expiry of at most
 * 50 minutes. The job never gets the bucket's keys. No server-only imports, so tests can use it.
 */

export type BucketSettings = { bucket: string; region: string; endpoint?: string; forcePathStyle: boolean; accessKeyId: string; secretAccessKey: string };

export const MAX_UPLOAD_URL_SECONDS = 50 * 60;

/** Where a render's MP4 goes: results/<user>/renders/<render>-<attempt>.mp4 (the callback checks the key). */
export const renderOutputKey = (userId: string, renderId: string, attempt: number) => `results/${userId}/renders/${renderId}-${attempt}.mp4`;

const SAFE_KEY = /^results\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_\-/.]{1,200}$/;

export async function presignJobUpload(
  settings: BucketSettings,
  input: { key: string; contentType: string; expiresInSeconds?: number },
): Promise<{ url: string; key: string; contentType: string; expiresAt: number }> {
  const { key, contentType } = input;
  if (!SAFE_KEY.test(key) || key.includes("..") || key.includes("//")) throw new Error("refusing to presign an upload outside results/<user>/");
  if (!/^[a-z]+\/[a-z0-9.+-]+$/.test(contentType)) throw new Error("invalid content type");
  const expiresIn = Math.max(60, Math.min(MAX_UPLOAD_URL_SECONDS, Math.floor(input.expiresInSeconds ?? MAX_UPLOAD_URL_SECONDS)));
  const client = new S3Client({
    region: settings.region, endpoint: settings.endpoint, forcePathStyle: settings.forcePathStyle,
    credentials: { accessKeyId: settings.accessKeyId, secretAccessKey: settings.secretAccessKey },
  });
  const url = await getSignedUrl(client, new PutObjectCommand({ Bucket: settings.bucket, Key: key, ContentType: contentType }), {
    expiresIn,
    signableHeaders: new Set(["content-type"]),
  });
  return { url, key, contentType, expiresAt: Date.now() + expiresIn * 1000 };
}
