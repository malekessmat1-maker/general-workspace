#!/usr/bin/env node
/**
 * Uploads the heavy site media (public/{hero,looks,reel,samples,stock}) to an S3-compatible bucket (Cloudflare R2),
 * skipping files that are already there with the same size. Then set NEXT_PUBLIC_MEDIA_BASE to the bucket's public URL.
 *
 *   R2_ENDPOINT=https://<account>.r2.cloudflarestorage.com R2_BUCKET=era-media \
 *   R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... node scripts/upload-media-r2.mjs [--dry-run]
 */
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIRS = ["hero", "looks", "reel", "samples", "stock", "packs"];
const TYPES = { ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".svg": "image/svg+xml", ".json": "application/json", ".vtt": "text/vtt", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".hdr": "image/vnd.radiance" };
const dry = process.argv.includes("--dry-run");
const need = (k) => {
  const v = process.env[k];
  if (!v && !dry) throw new Error(`${k} is not set`);
  return v ?? "";
};
const client = new S3Client({ region: "auto", endpoint: need("R2_ENDPOINT"), credentials: { accessKeyId: need("R2_ACCESS_KEY_ID"), secretAccessKey: need("R2_SECRET_ACCESS_KEY") } });
const bucket = need("R2_BUCKET");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

async function* walk(dir) {
  // A folder that isn't there locally (packs/ is made by its own script) is skipped.
  for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

let sent = 0, skipped = 0, bytes = 0;
for (const d of DIRS) {
  for await (const file of walk(path.join(root, d))) {
    const key = path.relative(root, file).split(path.sep).join("/");
    const size = (await stat(file)).size;
    if (dry) { console.log(`would upload ${key} (${size} bytes)`); continue; }
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key })).catch(() => null);
    if (head && head.ContentLength === size) { skipped++; continue; }
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: key, Body: await readFile(file),
      ContentType: TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
      CacheControl: "public, max-age=31536000, immutable",
    }));
    sent++; bytes += size;
  }
}
console.log(dry ? "dry run done" : `uploaded ${sent} files (${(bytes / 1048576).toFixed(1)} MB), ${skipped} already there`);
