export interface CreatedUpload {
  uploadId: string;
  storageKey: string;
  partSize: number;
  partCount: number;
  /** For S3: presigned PUT URL per part (1-indexed order). For local: same-origin API endpoints. */
  partUrls: string[];
  mode: "s3" | "local" | "r2";
}

export interface CompletedPart {
  partNumber: number;
  etag?: string;
}

export interface StorageAdapter {
  mode: "s3" | "local" | "r2";
  createMultipart(args: { assetId: string; storageKey: string; mime: string; size: number }): Promise<CreatedUpload>;
  /** Local disk and R2 binding: parts come through the site. S3 parts go straight to the bucket. Returns the part's ETag. */
  writePart?(storageKey: string, partNumber: number, data: Uint8Array | ReadableStream<Uint8Array>, uploadId: string, size: number): Promise<string>;
  completeMultipart(args: { storageKey: string; uploadId: string; parts: CompletedPart[]; partCount: number }): Promise<void>;
  abortMultipart(args: { storageKey: string; uploadId: string }): Promise<void>;
  /** S3: presigned redirect. Local: null (stream via readStream). */
  downloadUrl(storageKey: string, filename: string): Promise<string | null>;
  readStream?(storageKey: string, range?: { start: number; end?: number }): Promise<{ stream: ReadableStream<Uint8Array>; size: number; start: number; end: number }>;
}

export class StorageNotConfiguredError extends Error {
  constructor() {
    super("Storage not configured: bind an R2 bucket as POWER_FILES (wrangler.jsonc) or set S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY.");
  }
}
