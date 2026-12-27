import "server-only";
import { forgetFiles } from "./forget";
import { storageFor } from "./index";

/**
 * Permanently removes a customer's stored files (a deleted project, footage after its render, an
 * expired export). Only keys inside that customer's own folders are touched; every backend that may
 * hold them is asked.
 */
export async function removeStored(userId: string, keys: readonly string[]): Promise<number> {
  const own = keys.filter((k) => (k.startsWith(`uploads/${userId}/`) || k.startsWith(`results/${userId}/`)) && !k.includes(".."));
  if (!own.length) return 0;
  await Promise.all(storageFor().map((d) => d.remove(own).catch((err) => console.error(`[storage] ${d.name} delete failed:`, (err as Error).message))));
  return own.length;
}

/** Every stored file of a customer who deleted their account; false when something could not be removed (logged). */
export async function removeAllStored(userId: string): Promise<boolean> {
  return (await forgetFiles(userId, storageFor())).length === 0;
}
