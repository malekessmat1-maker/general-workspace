import "server-only";
import { resolveKey } from "./local";

const blobStore = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/**
 * Permanently removes a customer's stored files (used when they delete a
 * project). Only keys inside that customer's own folders are touched.
 */
export async function removeStored(userId: string, keys: readonly string[]): Promise<number> {
  const own = keys.filter((k) => (k.startsWith(`uploads/${userId}/`) || k.startsWith(`results/${userId}/`)) && !k.includes(".."));
  if (!own.length) return 0;
  if (blobStore()) {
    const { del } = await import("@vercel/blob");
    await del(own).catch((err) => console.error("[storage] delete failed:", (err as Error).message));
    return own.length;
  }
  const { rm } = await import("node:fs/promises");
  await Promise.all(own.map((k) => rm(resolveKey(k), { force: true }).catch(() => undefined)));
  return own.length;
}
