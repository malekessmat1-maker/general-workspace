export type UploadTarget = {
  method: "PUT";
  url: string;
  headers: Record<string, string>;
};

export interface StorageDriver {
  readonly name: "r2" | "s3" | "local" | "blob";
  /** Returns where the browser should PUT the file bytes. */
  createUploadTarget(input: { key: string; contentType: string; size: number }): Promise<UploadTarget>;
  /** Size in bytes of a stored object, or null if it does not exist. */
  objectSize(key: string): Promise<number | null>;
  /** Writes a small JSON record (projects, orders). */
  putRecord(key: string, data: unknown): Promise<void>;
  /** Stores a small file written by the server (preview frames). */
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  /** Opens a stored object for streaming, or null when it doesn't exist. */
  open(key: string): Promise<{ stream: ReadableStream; contentType: string } | null>;
  /**
   * Opens part of a stored object for a player's Range request ("bytes=0-1023"). Drivers without it serve the whole
   * file with open(). `contentRange` is set when only part was returned (answer 206).
   */
  openRange?(key: string, range: string): Promise<{ stream: ReadableStream; contentType: string; size: number | null; contentRange: string | null } | null>;
  /**
   * A short-lived link anyone holding it can read the object from (an S3 / R2 presigned GET), for handing a stored file
   * to an outside service. Drivers that can't make one (Vercel Blob private store, local disk) don't have it.
   */
  readUrl?(key: string, expiresInSeconds: number): Promise<string>;
  /** Deletes objects; missing ones are ignored. */
  remove(keys: readonly string[]): Promise<void>;
  /** The keys of every object below a folder ("uploads/<user>/"), however deep. */
  list?(prefix: string): Promise<string[]>;
  /** Resumable multipart uploads straight from the browser (very large files), on S3-compatible stores. */
  multipart?: import("./object-store").Multipart;
}
