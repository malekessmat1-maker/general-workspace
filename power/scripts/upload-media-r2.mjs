#!/usr/bin/env node
/**
 * Uploads the site videos (public/media/**\/*.mp4|webm, about 100 MB) to a Cloudflare R2 bucket (any S3-compatible
 * store works), skipping files already there with the same size. Then set NEXT_PUBLIC_MEDIA_BASE to the bucket's
 * public URL (r2.dev or a custom domain) and rebuild. Keys keep the site path, e.g. media/real/luke-edit.mp4.
 *
 *   R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com R2_BUCKET=power-media \
 *   R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... npm run media:upload [-- --dry-run]
 *
 * Use a PUBLIC media bucket here, never the private footage bucket (S3_BUCKET). See docs/cloudflare.md.
 */
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const TYPES = { ".mp4": "video/mp4", ".webm": "video/webm" };
const dry = process.argv.includes("--dry-run");
const need = (k) => {
  const v = process.env[k];
  if (!v && !dry) throw new Error(`${k} is not set`);
  return v ?? "";
};
const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "public");

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const client = dry
  ? null
  : new S3Client({
      region: "auto",
      endpoint: need("R2_ENDPOINT"),
      credentials: { accessKeyId: need("R2_ACCESS_KEY_ID"), secretAccessKey: need("R2_SECRET_ACCESS_KEY") },
    });
const bucket = need("R2_BUCKET");

let sent = 0, skipped = 0, bytes = 0, total = 0;
for await (const file of walk(path.join(root, "media"))) {
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type) continue;
  const key = path.relative(root, file).split(path.sep).join("/");
  const size = (await stat(file)).size;
  total += size;
  if (dry) {
    console.log(`would upload ${key} (${(size / 1048576).toFixed(1)} MB)`);
    continue;
  }
  const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key })).catch(() => null);
  if (head && head.ContentLength === size) {
    skipped++;
    continue;
  }
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: await readFile(file), ContentType: type, CacheControl: "public, max-age=31536000, immutable" }),
  );
  sent++;
  bytes += size;
  console.log(`uploaded ${key}`);
}
console.log(dry ? `dry run: ${(total / 1048576).toFixed(1)} MB of video` : `uploaded ${sent} files (${(bytes / 1048576).toFixed(1)} MB), ${skipped} already there`);
