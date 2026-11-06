import { test } from "node:test";
import assert from "node:assert/strict";
import { parseListObjects, r2BindingStore, s3ObjectStore, type R2BucketLike } from "../src/lib/storage/object-store.ts";
import { r2Settings } from "../src/lib/storage/s3-settings.ts";

const settings = r2Settings({ R2_ACCOUNT_ID: "acct", R2_ACCESS_KEY_ID: "AKIDEXAMPLE", R2_SECRET_ACCESS_KEY: "secret", R2_BUCKET: "era-uploads" })!;

/** A fake S3 endpoint that records requests and serves one object. */
function fakeS3() {
  const seen: Request[] = [];
  const fetchImpl = async (input: Request | string, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init);
    seen.push(req);
    const url = new URL(req.url);
    if (url.searchParams.get("list-type") === "2") {
      const page2 = url.searchParams.get("continuation-token") === "t&2";
      const xml = page2
        ? `<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>uploads/u/c.mp4</Key><LastModified>2026-11-03T00:00:00.000Z</LastModified><Size>3</Size></Contents></ListBucketResult>`
        : `<ListBucketResult><IsTruncated>true</IsTruncated><NextContinuationToken>t&amp;2</NextContinuationToken><Contents><Key>uploads/u/a&amp;b.mp4</Key><LastModified>2026-11-01T00:00:00.000Z</LastModified><Size>1</Size></Contents></ListBucketResult>`;
      return new Response(xml, { status: 200 });
    }
    if (url.pathname.endsWith("/missing.json")) return new Response("<Error/>", { status: 404 });
    if (req.method === "GET" && req.headers.get("range")) return new Response("ell", { status: 206, headers: { "content-range": "bytes 1-3/5", "content-length": "3", "content-type": "video/mp4" } });
    if (req.method === "GET") return new Response("hello", { headers: { "content-length": "5", "content-type": "video/mp4" } });
    if (req.method === "HEAD") return new Response(null, { headers: { "content-length": "5" } });
    return new Response(null, { status: req.method === "DELETE" ? 204 : 200 });
  };
  return { seen, fetchImpl };
}

test("S3 API: requests are SigV4-signed, bucket in the host name on R2", async () => {
  const { seen, fetchImpl } = fakeS3();
  const store = s3ObjectStore(settings, fetchImpl);
  await store.put("records/u/dna/x.json", "{}", "application/json");
  const req = seen[0];
  assert.equal(req.method, "PUT");
  assert.equal(req.url, "https://era-uploads.acct.r2.cloudflarestorage.com/records/u/dna/x.json");
  assert.match(req.headers.get("authorization") ?? "", /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\/\d{8}\/auto\/s3\/aws4_request/);
  assert.equal(req.headers.get("content-type"), "application/json");
});

test("S3 API: get, ranged get, size, missing object", async () => {
  const { fetchImpl } = fakeS3();
  const store = s3ObjectStore(settings, fetchImpl);
  const full = (await store.get("uploads/u/a.mp4"))!;
  assert.equal(await new Response(full.stream).text(), "hello");
  assert.deepEqual([full.size, full.contentRange, full.contentType], [5, null, "video/mp4"]);
  const part = (await store.get("uploads/u/a.mp4", "bytes=1-3"))!;
  assert.deepEqual([part.size, part.contentRange], [3, "bytes 1-3/5"]);
  assert.equal(await store.get("records/u/dna/missing.json"), null);
  assert.equal(await store.size("uploads/u/a.mp4"), 5);
});

test("S3 API: list follows continuation tokens and unescapes XML", async () => {
  const { seen, fetchImpl } = fakeS3();
  const listed = await s3ObjectStore(settings, fetchImpl).list("uploads/u/");
  assert.deepEqual(listed.map((o) => o.key), ["uploads/u/a&b.mp4", "uploads/u/c.mp4"]);
  assert.equal(listed[1].at, Date.parse("2026-11-03T00:00:00.000Z"));
  assert.equal(new URL(seen[1].url).searchParams.get("continuation-token"), "t&2");
});

test("S3 API: remove deletes each key", async () => {
  const { seen, fetchImpl } = fakeS3();
  await s3ObjectStore(settings, fetchImpl).remove(["a", "b", "c"]);
  assert.deepEqual(seen.map((r) => r.method), ["DELETE", "DELETE", "DELETE"]);
});

test("presigned PUT carries the signature, expiry and signed content type", async () => {
  const url = new URL((await s3ObjectStore(settings).presign("PUT", "uploads/u/clip one.mp4", 3600, "video/mp4"))!);
  assert.equal(url.host, "era-uploads.acct.r2.cloudflarestorage.com");
  assert.equal(url.pathname, "/uploads/u/clip%20one.mp4");
  assert.equal(url.searchParams.get("X-Amz-Expires"), "3600");
  assert.match(url.searchParams.get("X-Amz-Signature") ?? "", /^[0-9a-f]{64}$/);
  assert.match(url.searchParams.get("X-Amz-SignedHeaders") ?? "", /content-type/);
  const get = new URL((await s3ObjectStore(settings).presign("GET", "k", 10))!);
  assert.equal(get.searchParams.get("X-Amz-Expires"), "60", "expiry is clamped to at least a minute");
});

test("forcePathStyle keeps the bucket in the path (MinIO)", async () => {
  const url = new URL((await s3ObjectStore({ ...settings, endpoint: "http://minio:9000", forcePathStyle: true }).presign("GET", "a/b.mp4", 60))!);
  assert.equal(`${url.origin}${url.pathname}`, "http://minio:9000/era-uploads/a/b.mp4");
});

test("parseListObjects handles an empty listing", () => {
  assert.deepEqual(parseListObjects("<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>"), { objects: [], next: null });
});

test("R2 binding: ranged reads report the part, presigning falls back to the S3 keys", async () => {
  const bucket: R2BucketLike = {
    put: async () => ({}),
    head: async () => ({ size: 10 }),
    list: async () => ({ objects: [], truncated: false }),
    delete: async () => undefined,
    async get(_key, options) {
      const ranged = Boolean(options?.range?.get("range"));
      return { body: new Response(ranged ? "234" : "0123456789").body!, size: 10, range: ranged ? { offset: 2, length: 3 } : undefined, httpMetadata: { contentType: "video/mp4" } };
    },
  };
  const part = (await r2BindingStore(bucket, null).get("k", "bytes=2-4"))!;
  assert.deepEqual([part.size, part.contentRange], [3, "bytes 2-4/10"]);
  assert.equal((await r2BindingStore(bucket, null).get("k"))!.size, 10);
  assert.equal(await r2BindingStore(bucket, null).presign("PUT", "k", 60), null);
  assert.match((await r2BindingStore(bucket, s3ObjectStore(settings)).presign("PUT", "k", 60))!, /X-Amz-Signature=/);
});
