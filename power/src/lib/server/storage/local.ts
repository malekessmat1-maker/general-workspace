import "server-only";
import { mkdir, writeFile, rm, stat, readdir, open } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import type { StorageAdapter } from "./types";
import { partPlan } from "./index";

// Local-disk adapter for development. Same multipart protocol as S3 so the browser uploader is identical.
const ROOT = path.join(process.cwd(), ".data", "uploads");

function safeDir(storageKey: string) {
  const p = path.resolve(ROOT, storageKey);
  if (!p.startsWith(ROOT + path.sep)) throw new Error("Invalid storage key");
  return p;
}

export function createLocalAdapter(): StorageAdapter {
  return {
    mode: "local",
    async createMultipart({ assetId, storageKey, size }) {
      const { partSize, partCount } = partPlan(size);
      await mkdir(path.join(safeDir(storageKey), "parts"), { recursive: true });
      const partUrls = Array.from({ length: partCount }, (_, i) => `/api/uploads/${assetId}/parts/${i + 1}`);
      return { uploadId: `local-${assetId}`, storageKey, partSize, partCount, partUrls, mode: "local" };
    },
    async writePart(storageKey, partNumber, data) {
      const dir = path.join(safeDir(storageKey), "parts");
      await mkdir(dir, { recursive: true });
      const bytes = data instanceof Uint8Array ? data : new Uint8Array(await new Response(data).arrayBuffer());
      await writeFile(path.join(dir, String(partNumber).padStart(5, "0")), bytes);
      return `local-${partNumber}`;
    },
    async completeMultipart({ storageKey, partCount }) {
      const dir = safeDir(storageKey);
      const partsDir = path.join(dir, "parts");
      const files = (await readdir(partsDir)).sort();
      if (files.length !== partCount) throw new Error(`Expected ${partCount} parts, found ${files.length}`);
      const out = await open(path.join(dir, "file"), "w");
      try {
        for (const f of files) {
          const fh = await open(path.join(partsDir, f), "r");
          try {
            const buf = await fh.readFile();
            await out.write(buf);
          } finally {
            await fh.close();
          }
        }
      } finally {
        await out.close();
      }
      await rm(partsDir, { recursive: true, force: true });
    },
    async abortMultipart({ storageKey }) {
      await rm(safeDir(storageKey), { recursive: true, force: true });
    },
    async downloadUrl() {
      return null;
    },
    async readStream(storageKey, range) {
      const file = path.join(safeDir(storageKey), "file");
      const s = await stat(file);
      const start = Math.min(range?.start ?? 0, Math.max(0, s.size - 1));
      const end = Math.min(range?.end ?? s.size - 1, s.size - 1);
      return { stream: Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream<Uint8Array>, size: s.size, start, end };
    },
  };
}
