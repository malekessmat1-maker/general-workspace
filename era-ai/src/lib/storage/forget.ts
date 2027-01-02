import type { StorageDriver } from "./types.ts";

/** The folders a customer's own files lie in, on every backend. */
const FOLDERS = ["uploads", "results", "reviews", "records"] as const;
const USER = /^[A-Za-z0-9_-]{1,80}$/;

/**
 * Permanently removes every stored file of a customer who deleted their account. Their folders are listed instead of
 * trusting the records, so an upload that was never used goes as well. Resolves to what could not be removed.
 */
export async function forgetFiles(userId: string, drivers: readonly StorageDriver[]): Promise<string[]> {
  if (!USER.test(userId)) throw new Error("not an account id");
  const failed: string[] = [];
  for (const d of drivers) {
    for (const folder of FOLDERS) {
      const own = `${folder}/${userId}/`;
      try {
        const keys = (await d.list?.(own)) ?? [];
        await d.remove(keys.filter((k) => k.startsWith(own) && !k.includes("..")));
      } catch (err) {
        console.error(`[storage] ${d.name} could not clear ${folder}:`, (err as Error).message);
        failed.push(`${d.name}/${folder}`);
      }
    }
  }
  return failed;
}
