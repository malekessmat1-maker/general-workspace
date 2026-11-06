#!/usr/bin/env node
/**
 * One-shot copy of the old private Vercel Blob store into the R2 bucket, under the SAME pathnames (uploads/…,
 * records/…, renders/…), so Era finds every old file at the key it already has on record.
 *
 * Resumable: an object already in R2 with the same size is skipped. Logs counts only (no keys, no tokens).
 * Exit code 0 only when every object is in R2; then, if MIGRATE_DONE_FILE is set, that file is written so the
 * deploy (deploy/oracle) never runs it again.
 *
 *   OLD_VERCEL_BLOB_TOKEN   read-write token of the old store (required)
 *   R2_ACCOUNT_ID or R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
 *   MIGRATE_DONE_FILE       optional marker path
 *
 * Run: docker compose --profile migrate run --rm migrate-blob   (or: node scripts/migrate-blob-to-r2.mjs)
 */
import { writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { get, list } from "@vercel/blob";
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

const env = process.env;
const token = env.OLD_VERCEL_BLOB_TOKEN?.trim();
if (!token) {
  console.log("[migrate-blob] OLD_VERCEL_BLOB_TOKEN is empty: nothing to copy.");
  process.exit(0);
}
const bucket = env.R2_BUCKET;
const endpoint = env.R2_ENDPOINT || (env.R2_ACCOUNT_ID ? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : "");
if (!bucket || !endpoint || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
  console.error("[migrate-blob] R2_* settings are incomplete; stopping.");
  process.exit(2);
}
const s3 = new S3Client({ region: "auto", endpoint, credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY } });

async function sizeInR2(key) {
  try {
    return (await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))).ContentLength ?? null;
  } catch {
    return null;
  }
}

async function copy(blob) {
  const res = await get(blob.pathname, { access: "private", token, useCache: false });
  if (!res || res.statusCode !== 200 || !res.stream) throw new Error(`download answered ${res?.statusCode ?? "nothing"}`);
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: blob.pathname,
      Body: Readable.fromWeb(res.stream),
      ContentLength: blob.size,
      ContentType: res.blob.contentType || "application/octet-stream",
    }),
  );
  const after = await sizeInR2(blob.pathname);
  if (after !== blob.size) throw new Error("size differs after upload");
}

const counts = { listed: 0, copied: 0, skipped: 0, failed: 0, bytes: 0 };
let cursor;
do {
  const page = await list({ token, cursor, limit: 1000 });
  for (const blob of page.blobs) {
    counts.listed++;
    if ((await sizeInR2(blob.pathname)) === blob.size) {
      counts.skipped++;
      continue;
    }
    let ok = false;
    for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
      try {
        await copy(blob);
        ok = true;
      } catch (err) {
        console.error(`[migrate-blob] object ${counts.listed}: attempt ${attempt} failed (${err?.name ?? "Error"})`);
      }
    }
    if (ok) {
      counts.copied++;
      counts.bytes += blob.size;
    } else counts.failed++;
    if (counts.listed % 10 === 0) console.log(`[migrate-blob] progress ${JSON.stringify(counts)}`);
  }
  cursor = page.hasMore ? page.cursor : undefined;
} while (cursor);

console.log(`[migrate-blob] done ${JSON.stringify({ ...counts, mb: Math.round(counts.bytes / 1e6) })}`);
if (counts.failed) process.exit(1);
if (env.MIGRATE_DONE_FILE) await writeFile(env.MIGRATE_DONE_FILE, `${new Date().toISOString()} ${JSON.stringify(counts)}\n`);
