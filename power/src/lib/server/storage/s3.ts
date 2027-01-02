import "server-only";
import {
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageAdapter } from "./types";
import { partPlan } from "./index";

// Works with AWS S3 and S3-compatible stores (Cloudflare R2 via S3_ENDPOINT).
// The bucket must be private and its CORS must allow PUT from the site origin and expose the ETag header.
export function createS3Adapter(): StorageAdapter {
  const bucket = process.env.S3_BUCKET!;
  const client = new S3Client({
    region: process.env.S3_REGION,
    endpoint: process.env.S3_ENDPOINT || undefined,
    forcePathStyle: !!process.env.S3_ENDPOINT,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID!, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY! },
  });

  return {
    mode: "s3",
    async createMultipart({ storageKey, mime, size }) {
      const { partSize, partCount } = partPlan(size);
      const res = await client.send(new CreateMultipartUploadCommand({ Bucket: bucket, Key: storageKey, ContentType: mime || "application/octet-stream" }));
      if (!res.UploadId) throw new Error("S3 did not return an UploadId");
      const partUrls = await Promise.all(
        Array.from({ length: partCount }, (_, i) =>
          getSignedUrl(client, new UploadPartCommand({ Bucket: bucket, Key: storageKey, UploadId: res.UploadId, PartNumber: i + 1 }), { expiresIn: 60 * 60 * 6 }),
        ),
      );
      return { uploadId: res.UploadId, storageKey, partSize, partCount, partUrls, mode: "s3" };
    },
    async completeMultipart({ storageKey, uploadId, parts, partCount }) {
      if (parts.length !== partCount || parts.some((p) => !p.etag)) throw new Error("Missing parts — cannot complete upload");
      await client.send(
        new CompleteMultipartUploadCommand({
          Bucket: bucket,
          Key: storageKey,
          UploadId: uploadId,
          MultipartUpload: { Parts: [...parts].sort((a, b) => a.partNumber - b.partNumber).map((p) => ({ PartNumber: p.partNumber, ETag: p.etag })) },
        }),
      );
    },
    async abortMultipart({ storageKey, uploadId }) {
      await client.send(new AbortMultipartUploadCommand({ Bucket: bucket, Key: storageKey, UploadId: uploadId }));
    },
    async downloadUrl(storageKey, filename) {
      return getSignedUrl(
        client,
        new GetObjectCommand({ Bucket: bucket, Key: storageKey, ResponseContentDisposition: `attachment; filename="${filename.replace(/"/g, "")}"` }),
        { expiresIn: 300 },
      );
    },
  };
}
