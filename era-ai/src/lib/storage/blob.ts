import "server-only";
import { head } from "@vercel/blob";
import type { StorageDriver } from "./types";

/** Vercel Blob (private store). Browsers upload directly via /api/uploads/blob client tokens. */
export function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export const blobDriver: StorageDriver = {
  name: "blob",
  async createUploadTarget() {
    throw new Error("Blob uploads use client tokens from /api/uploads/blob");
  },
  async objectSize(key) {
    try {
      return (await head(key)).size;
    } catch {
      return null;
    }
  },
  async putRecord() {
    throw new Error("Records are stored in the database");
  },
};
