import "server-only";
import { blobConfigured, blobDriver } from "./blob";
import { localDriver } from "./local";
import { r2Configured, r2Driver, s3Configured, s3Driver } from "./s3";
import type { StorageDriver } from "./types";

/**
 * Chooses the storage backend for new files:
 *  - Cloudflare R2 when R2_* is set;
 *  - otherwise Vercel Blob when BLOB_READ_WRITE_TOKEN is present;
 *  - otherwise any S3 bucket when S3_* is set;
 *  - local disk in development, or in production when ALLOW_LOCAL_STORAGE=true;
 *  - otherwise null, and upload endpoints answer 503 rather than pretending.
 */
export function getStorage(): StorageDriver | null {
  if (r2Configured()) return r2Driver;
  if (blobConfigured()) return blobDriver;
  if (s3Configured()) return s3Driver;
  if (process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_STORAGE === "true") return localDriver;
  return null;
}

/**
 * Where an existing file may be: the current backend first, then Vercel Blob for files uploaded
 * before R2 was switched on (keys are the same shape on every backend).
 */
export function storageFor(): StorageDriver[] {
  const primary = getStorage();
  const all = [primary, blobConfigured() ? blobDriver : null].filter((d): d is StorageDriver => Boolean(d));
  return all.filter((d, i) => all.indexOf(d) === i);
}
