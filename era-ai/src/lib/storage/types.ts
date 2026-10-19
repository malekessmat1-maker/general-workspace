export type UploadTarget = {
  method: "PUT";
  url: string;
  headers: Record<string, string>;
};

export interface StorageDriver {
  readonly name: "s3" | "local" | "blob";
  /** Returns where the browser should PUT the file bytes. */
  createUploadTarget(input: { key: string; contentType: string; size: number }): Promise<UploadTarget>;
  /** Size in bytes of a stored object, or null if it does not exist. */
  objectSize(key: string): Promise<number | null>;
  /** Writes a small JSON record (projects, orders). */
  putRecord(key: string, data: unknown): Promise<void>;
}
