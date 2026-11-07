import assert from "node:assert/strict";
import test from "node:test";
import { EPOCH_SHOT_USER, createEpochShotClient } from "../src/lib/premium/epoch-video.ts";
import { FalError } from "../src/lib/premium/fal.ts";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function fakeFetch(answers: Array<{ status?: number; json?: unknown; bytes?: Uint8Array }>) {
  const calls: Call[] = [];
  const fn = (async (url: string | URL, init?: RequestInit) => {
    const h = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url: String(url), method: init?.method ?? "GET", headers: h, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const a = answers.shift() ?? { status: 500, json: {} };
    if (a.bytes) return new Response(new Blob([a.bytes as Uint8Array<ArrayBuffer>]), { status: a.status ?? 200, headers: { "content-length": String(a.bytes.byteLength) } });
    return new Response(JSON.stringify(a.json ?? {}), { status: a.status ?? 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { fn, calls };
}

const CFG = { url: "https://epoch.example/", token: "tok" };

test("epoch shots: submit posts a text-to-video job as the service user and returns its https job URLs", async () => {
  const f = fakeFetch([{ status: 202, json: { job_id: "gvid_1" } }]);
  const c = createEpochShotClient(CFG, f.fn);
  const r = await c.submit("epoch/video/ultra", { prompt: "a fox", duration: 8, aspect_ratio: "16:9", resolution: "1080p" });
  assert.deepEqual(r, { requestId: "gvid_1", statusUrl: "https://epoch.example/v1/jobs/gvid_1", responseUrl: "https://epoch.example/v1/jobs/gvid_1" });
  assert.equal(f.calls[0].url, "https://epoch.example/v1/generate/video");
  assert.equal(f.calls[0].headers.Authorization, "Bearer tok");
  assert.equal(f.calls[0].headers["X-Epoch-User"], EPOCH_SHOT_USER);
  assert.deepEqual(f.calls[0].body, { prompt: "a fox", seconds: 8, aspect: "16:9", resolution: "720p", quality: "high" });
});

test("epoch shots: a start image or an unknown model is refused before calling Epoch", async () => {
  const f = fakeFetch([]);
  const c = createEpochShotClient(CFG, f.fn);
  await assert.rejects(c.submit("epoch/video/premium", { prompt: "x", duration: 5, start_image_url: "https://i" }), (e) => e instanceof FalError && e.code === "invalid_input");
  await assert.rejects(c.submit("kling/v4/text-to-video", { prompt: "x", duration: 5 }), (e) => e instanceof FalError && e.code === "invalid_input");
  assert.equal(f.calls.length, 0);
});

test("epoch shots: job states map to fal's; failures and refusals become FalErrors", async () => {
  const f = fakeFetch([{ json: { state: "queued" } }, { json: { state: "running" } }, { json: { state: "succeeded" } }, { json: { state: "failed", error: "moderation: refused" } }, { status: 429, json: { code: "rate_limited" } }]);
  const c = createEpochShotClient(CFG, f.fn);
  assert.equal((await c.status("https://epoch.example/v1/jobs/j1")).status, "IN_QUEUE");
  assert.equal((await c.status("https://epoch.example/v1/jobs/j1")).status, "IN_PROGRESS");
  assert.equal((await c.status("https://epoch.example/v1/jobs/j1")).status, "COMPLETED");
  await assert.rejects(c.status("https://epoch.example/v1/jobs/j1"), (e) => e instanceof FalError && e.code === "content_refused");
  await assert.rejects(c.status("https://epoch.example/v1/jobs/j1"), (e) => e instanceof FalError && e.code === "rate_limited");
  await assert.rejects(c.status("https://evil.example/v1/jobs/j1"), (e) => e instanceof FalError && e.code === "bad_response");
  await assert.rejects(c.status("https://queue.fal.run/x"), (e) => e instanceof FalError && e.code === "bad_response");
});

test("epoch shots: the result is the asset's signed link as soon as it is stored; no link yet is a passing problem", async () => {
  const f = fakeFetch([
    { json: { state: "succeeded", result: { asset_id: "as_1" } } },
    { json: { status: "processing" } }, // no link yet
    { json: { state: "succeeded", result: { asset_id: "as_1" } } },
    { json: { status: "processing", size: 3, download_url: "https://r2.example/v.mp4?sig" } }, // stored, still analysed
    { bytes: new Uint8Array([1, 2, 3]) },
  ]);
  const c = createEpochShotClient(CFG, f.fn);
  await assert.rejects(c.result("https://epoch.example/v1/jobs/j1"), (e) => e instanceof FalError && e.code === "unavailable");
  const v = await c.result("https://epoch.example/v1/jobs/j1");
  assert.deepEqual(v, { url: "https://r2.example/v.mp4?sig", contentType: "video/mp4", fileSize: 3 });
  assert.deepEqual([...(await c.download(v.url, 10))], [1, 2, 3]);
  assert.equal(f.calls[4].headers.Authorization, undefined, "the signed link is fetched without Epoch's token");
});
