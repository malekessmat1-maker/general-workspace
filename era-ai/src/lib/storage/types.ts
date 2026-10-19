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
  /** Deletes objects; missing ones are ignored. */
  remove(keys: readonly string[]): Promise<void>;
}
