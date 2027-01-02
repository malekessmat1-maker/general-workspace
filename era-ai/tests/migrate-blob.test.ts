import { test } from "node:test";
import assert from "node:assert/strict";
import { blobStoreId, copyBlobBatch } from "../src/lib/storage/migrate-blob.ts";
import type { ObjectStore } from "../src/lib/storage/object-store.ts";

const TOKEN = "vercel_blob_rw_AbC123_secretpart";
const BLOBS = [
  { pathname: "uploads/u1/a.mp4", url: "https://abc123.private.blob.vercel-storage.com/uploads/u1/a.mp4", size: 5 },
  { pathname: "records/u1/dna/x.json", url: "https://abc123.private.blob.vercel-storage.com/records/u1/dna/x.json", size: 2 },
  { pathname: "renders/u1/r.mp4", url: "https://abc123.private.blob.vercel-storage.com/renders/u1/r.mp4", size: 3 },
];

function fakes(present: Record<string, number> = {}) {
  const r2 = new Map<string, string>(Object.entries(present).map(([k, n]) => [k, "x".repeat(n)]));
  const calls: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const h = new Headers(init?.headers);
    assert.equal(h.get("authorization"), `Bearer ${TOKEN}`);
    if (url.startsWith("https://vercel.com/api/blob/")) {
      calls.push("list");
      assert.equal(h.get("x-vercel-blob-store-id"), "AbC123");
      const second = new URL(url).searchParams.get("cursor") === "c2";
      return Response.json(second ? { blobs: BLOBS.slice(2), hasMore: false } : { blobs: BLOBS.slice(0, 2), hasMore: true, cursor: "c2" });
    }
    calls.push("download");
    const b = BLOBS.find((x) => x.url === url)!;
    return new Response("y".repeat(b.size), { headers: { "content-type": "application/octet-stream" } });
  };
  const store = {
    async size(key: string) {
      return r2.has(key) ? r2.get(key)!.length : null;
    },
    async put(key: string, body: ReadableStream) {
      r2.set(key, await new Response(body).text());
    },
  } as unknown as ObjectStore;
  return { r2, calls, fetchImpl, store };
}

test("store id comes from the read-write token", () => {
  assert.equal(blobStoreId(TOKEN), "AbC123");
  assert.throws(() => blobStoreId("nope"));
});

test("copies missing files under the same keys, in batches, then reports done", async () => {
  const f = fakes({ "records/u1/dna/x.json": 2 });
  const first = await copyBlobBatch({ token: TOKEN, store: f.store, batch: 1, fetchImpl: f.fetchImpl });
  assert.deepEqual({ ...first, errors: undefined }, { total: 3, alreadyInR2: 1, copied: 1, failed: 0, remaining: 1, copiedBytes: 5, done: false, errors: undefined });
  assert.equal(f.r2.get("uploads/u1/a.mp4"), "yyyyy");
  const second = await copyBlobBatch({ token: TOKEN, store: f.store, batch: 5, fetchImpl: f.fetchImpl });
  assert.equal(second.copied, 1);
  assert.equal(second.done, true);
  const third = await copyBlobBatch({ token: TOKEN, store: f.store, batch: 5, fetchImpl: f.fetchImpl });
  assert.deepEqual([third.alreadyInR2, third.copied, third.done], [3, 0, true], "idempotent once everything is there");
  assert.equal(f.calls.filter((c) => c === "download").length, 2);
});

test("an object of a different size in R2 is copied again", async () => {
  const f = fakes({ "uploads/u1/a.mp4": 1, "records/u1/dna/x.json": 2, "renders/u1/r.mp4": 3 });
  const r = await copyBlobBatch({ token: TOKEN, store: f.store, batch: 10, fetchImpl: f.fetchImpl });
  assert.deepEqual([r.copied, r.alreadyInR2, r.done], [1, 2, true]);
});
