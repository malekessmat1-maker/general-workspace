import "server-only";
import { blobConfigured, blobDriver } from "./blob";
import { localDriver } from "./local";
import { s3Configured, s3Driver } from "./s3";
import type { StorageDriver } from "./types";

/**
 * Chooses the storage backend:
 *  - Vercel Blob when BLOB_READ_WRITE_TOKEN is present (production on Vercel);
 *  - S3 when its credentials are present;
 *  - local disk in development, or in production when ALLOW_LOCAL_STORAGE=true;
 *  - otherwise null, and upload endpoints answer 503 rather than pretending.
 */
export function getStorage(): StorageDriver | null {
  if (blobConfigured()) return blobDriver;
  if (s3Configured()) return s3Driver;
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_STORAGE === "true") return localDriver;
  return null;
}
