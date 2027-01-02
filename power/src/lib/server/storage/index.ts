import "server-only";
import { StorageNotConfiguredError, type StorageAdapter } from "./types";
import { onHostedPlatform } from "../runtime";
import { r2Bucket } from "./r2";

export const MIN_PART = 8 * 1024 * 1024;

export function partPlan(size: number) {
  // S3 allows max 10,000 parts — grow parts for very large files.
  const partSize = Math.max(MIN_PART, Math.ceil(size / 9000 / (1024 * 1024)) * 1024 * 1024);
  return { partSize, partCount: Math.max(1, Math.ceil(size / partSize)) };
}

export const s3Configured = () =>
  !!(process.env.S3_BUCKET && process.env.S3_REGION && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);

export const maxUploadBytes = () => Number(process.env.POWER_MAX_UPLOAD_GB || 20) * 1024 ** 3;

let cached: StorageAdapter | null = null;

export async function storage(): Promise<StorageAdapter> {
  // Cloudflare: the bound R2 bucket (POWER_FILES) wins — no keys needed. Looked up per request.
  if (r2Bucket()) {
    const { createR2Adapter } = await import("./r2");
    return createR2Adapter();
  }
  if (cached) return cached;
  if (s3Configured()) {
    const { createS3Adapter } = await import("./s3");
    cached = createS3Adapter();
  } else {
    if (onHostedPlatform()) throw new StorageNotConfiguredError();
    const { createLocalAdapter } = await import("./local");
    cached = createLocalAdapter();
  }
  return cached;
}

export const storageMode = () => (r2Bucket() ? "r2" : s3Configured() ? "s3" : onHostedPlatform() ? "unconfigured" : "local");

export { StorageNotConfiguredError };
