import { test } from "node:test";
import assert from "node:assert/strict";
import { r2BindingStore, type R2BucketLike } from "../src/lib/storage/object-store.ts";
import { namesNewestFirst, objectRecordStore, recordKey, recordsBackend, recordsPrefix } from "../src/lib/storage/records-core.ts";

const R2 = { R2_ACCOUNT_ID: "acct", R2_ACCESS_KEY_ID: "id", R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET: "era-uploads" };
const S3 = { S3_BUCKET: "b", S3_ACCESS_KEY_ID: "id", S3_SECRET_ACCESS_KEY: "secret" };

test("records backend follows the file storage order: R2, Blob, S3, local", () => {
  assert.equal(recordsBackend({ ...R2, BLOB_READ_WRITE_TOKEN: "t", ...S3, NODE_ENV: "production" }), "r2");
  assert.equal(recordsBackend({ BLOB_READ_WRITE_TOKEN: "t", ...S3, NODE_ENV: "production" }), "blob");
  assert.equal(recordsBackend({ ...S3, NODE_ENV: "production" }), "s3");
  assert.equal(recordsBackend({ NODE_ENV: "development" }), "local");
  assert.equal(recordsBackend({ NODE_ENV: "production", ALLOW_LOCAL_STORAGE: "true" }), "local");
  assert.equal(recordsBackend({ NODE_ENV: "production" }), null);
  // Incomplete R2 settings don't count.
  assert.equal(recordsBackend({ R2_BUCKET: "x", R2_ACCESS_KEY_ID: "id", NODE_ENV: "production" }), null);
});

test("record keys are confined to the user's collection", () => {
  assert.equal(recordKey("u-1", "dna", "brand_kit"), "records/u-1/dna/brand_kit.json");
  assert.throws(() => recordKey("../x", "dna", "a"));
  assert.throws(() => recordKey("u", "edits", "a/b"));
  assert.equal(recordsPrefix("u", "edits"), "records/u/edits/");
});

test("names come back newest first, without prefix or extension", () => {
  const base = "records/u/dna/";
  const names = namesNewestFirst(base, [
    { key: base + "old.json", at: 1 },
    { key: base + "new.json", at: 3 },
    { key: base + "mid.json", at: 2 },
    { key: base + "stray.txt", at: 9 },
  ]);
  assert.deepEqual(names, ["new", "mid", "old"]);
});

/** An in-memory Workers R2 binding (the parts r2BindingStore uses). */
function fakeBinding() {
  const objects = new Map<string, { body: string; at: Date; type?: string }>();
  let clock = 0;
  const calls: string[] = [];
  const bucket: R2BucketLike = {
    async put(key, value, options) {
      calls.push("put");
      objects.set(key, { body: typeof value === "string" ? value : new TextDecoder().decode(value as Uint8Array), at: new Date(++clock * 1000), type: options?.httpMetadata?.contentType });
      return {};
    },
    async get(key) {
      const o = objects.get(key);
      if (!o) return null;
      return { body: new Response(o.body).body!, size: o.body.length, httpMetadata: { contentType: o.type } };
    },
    async head(key) {
      const o = objects.get(key);
      return o ? { size: o.body.length } : null;
    },
    async list({ prefix = "", cursor, limit = 1000 }) {
      calls.push("list");
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix)).sort();
      const start = Number(cursor ?? 0);
      const page = keys.slice(start, start + Math.min(limit, 2));
      const truncated = start + page.length < keys.length;
      return { objects: page.map((key) => ({ key, size: objects.get(key)!.body.length, uploaded: objects.get(key)!.at })), truncated, cursor: truncated ? String(start + page.length) : undefined };
    },
    async delete(keys) {
      calls.push("delete");
      for (const k of [keys].flat()) objects.delete(k);
    },
  };
  return { bucket, objects, calls };
}

test("records over R2: save, read, list across pages, remove", async () => {
  const { bucket, objects, calls } = fakeBinding();
  const store = objectRecordStore(r2BindingStore(bucket, null));
  const base = recordsPrefix("u1", "edits");
  for (const n of ["a", "b", "c"]) await store.save(recordKey("u1", "edits", n), JSON.stringify({ n }));
  await store.save(recordKey("u2", "edits", "other"), "{}");
  assert.equal(objects.get("records/u1/edits/a.json")?.type, "application/json");

  assert.deepEqual(JSON.parse((await store.read(recordKey("u1", "edits", "b")))!), { n: "b" });
  assert.equal(await store.read(recordKey("u1", "edits", "missing")), null);

  const listed = await store.list(base);
  assert.equal(listed.length, 3, "all pages are read, other users are not");
  assert.deepEqual(namesNewestFirst(base, listed), ["c", "b", "a"]);
  assert.equal(calls.filter((s) => s === "list").length, 2);

  await store.remove([recordKey("u1", "edits", "a"), recordKey("u1", "edits", "c")]);
  assert.deepEqual([...objects.keys()].sort(), ["records/u1/edits/b.json", "records/u2/edits/other.json"]);
  await store.remove([]);
  assert.equal(calls.filter((s) => s === "delete").length, 1, "an empty removal sends nothing");
});

test("the R2 binding is used for records even without S3 keys", () => {
  assert.equal(recordsBackend({ NODE_ENV: "production" }, true), "r2");
});
