import "server-only";
import { storageFor } from "./index";

/** Opens a stored file for streaming, from whichever backend holds it. */
export async function openStoredFile(key: string): Promise<{ stream: ReadableStream; contentType: string } | null> {
  for (const driver of storageFor()) {
    const file = await driver.open(key).catch(() => null);
    if (file) return file;
  }
  return null;
}
