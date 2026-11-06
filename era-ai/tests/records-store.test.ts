import { test } from "node:test";
import assert from "node:assert/strict";
import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { createS3RecordStore, namesNewestFirst, recordKey, recordsBackend, recordsPrefix } from "../src/lib/storage/records-core.ts";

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

/** An in-memory bucket answering the four commands the store sends. */
function fakeBucket(pageSize = 2) {
  const objects = new Map<string, { body: string; at: Date }>();
  const sent: string[] = [];
  let clock = 0;
  const client = {
    async send(cmd: unknown): Promise<unknown> {
      if (cmd instanceof PutObjectCommand) {
        sent.push("put");
        assert.equal(cmd.input.Bucket, "era-uploads");
        assert.equal(cmd.input.ContentType, "application/json");
        objects.set(cmd.input.Key!, { body: String(cmd.input.Body), at: new Date(++clock * 1000) });
        return {};
      }
      if (cmd instanceof GetObjectCommand) {
        sent.push("get");
        const o = objects.get(cmd.input.Key!);
        if (!o) throw Object.assign(new Error("The specified key does not exist."), { name: "NoSuchKey", $metadata: { httpStatusCode: 404 } });
        return { Body: { transformToString: async () => o.body } };
      }
      if (cmd instanceof ListObjectsV2Command) {
        sent.push("list");
        const keys = [...objects.keys()].filter((k) => k.startsWith(cmd.input.Prefix ?? "")).sort();
        const start = Number(cmd.input.ContinuationToken ?? 0);
        const page = keys.slice(start, start + pageSize);
        const more = start + pageSize < keys.length;
        return { Contents: page.map((Key) => ({ Key, LastModified: objects.get(Key)!.at })), IsTruncated: more, NextContinuationToken: more ? String(start + pageSize) : undefined };
      }
      if (cmd instanceof DeleteObjectsCommand) {
        sent.push("delete");
        for (const o of cmd.input.Delete?.Objects ?? []) objects.delete(o.Key!);
        return {};
      }
      throw new Error("unexpected command");
    },
  };
  return { client, objects, sent };
}

test("S3 / R2 record store: save, read, list across pages, remove", async () => {
  const { client, objects, sent } = fakeBucket(2);
  const store = createS3RecordStore(client, "era-uploads");
  const base = recordsPrefix("u1", "edits");
  for (const n of ["a", "b", "c"]) await store.save(recordKey("u1", "edits", n), JSON.stringify({ n }));
  await store.save(recordKey("u2", "edits", "other"), "{}");

  assert.deepEqual(JSON.parse((await store.read(recordKey("u1", "edits", "b")))!), { n: "b" });
  assert.equal(await store.read(recordKey("u1", "edits", "missing")), null);

  const listed = await store.list(base);
  assert.equal(listed.length, 3, "all pages are read, other users are not");
  assert.deepEqual(namesNewestFirst(base, listed), ["c", "b", "a"]);
  assert.equal(sent.filter((s) => s === "list").length, 2);

  await store.remove([recordKey("u1", "edits", "a"), recordKey("u1", "edits", "c")]);
  assert.deepEqual([...objects.keys()].sort(), ["records/u1/edits/b.json", "records/u2/edits/other.json"]);
  await store.remove([]);
  assert.equal(sent.filter((s) => s === "delete").length, 1, "an empty removal sends nothing");
});

test("S3 record store surfaces errors other than a missing key", async () => {
  const store = createS3RecordStore({ send: async () => { throw Object.assign(new Error("denied"), { name: "AccessDenied", $metadata: { httpStatusCode: 403 } }); } }, "b");
  await assert.rejects(store.read("records/u/dna/x.json"), /denied/);
});
