import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCreateBody, buildEditBody, createMotionvidProvider, parseSnapshot } from "../src/lib/video/motionvid.ts";
import { ProviderRejected, ProviderUncertain } from "../src/lib/video/provider.ts";
import { signLegacy, signStandard, verifyWebhook } from "../src/lib/video/webhook.ts";
import { signFileLink, verifyFileLink } from "../src/lib/video/links.ts";

// All provider traffic here goes to a fake fetch — nothing leaves the process.
type Call = { url: string; init: RequestInit };
function fakeFetch(reply: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const f = (async (url: string | URL, init: RequestInit = {}) => {
    const call = { url: String(url), init };
    calls.push(call);
    return reply(call);
  }) as typeof fetch;
  return { f, calls };
}
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

const motion = { output: "motion" as const, aspect: "9:16" as const, durationSeconds: 30, visuals: "graphics" as const, narration: true, music: false, narrationLanguage: "en", brand: { primaryColor: "#FF5A1F", secondaryColor: "#FFC857", accentColor: "#F3F0E8", visualStyle: "Warm paper, etched lines" } };

test("create body uses only documented fields and keeps audio off single-scene", () => {
  const body = buildCreateBody({ prompt: "p", options: motion, images: [{ url: "https://era/x.png", context: "logo" }], webhookUrl: "https://era/api/webhooks/video" }, "1080p");
  assert.deepEqual(body, {
    prompt: "p",
    model: "miltos-6-fast",
    aspect_ratio: "9:16",
    duration: 30,
    render: true,
    resolution: "1080p",
    ai_video: "off",
    narration: true,
    music: false,
    narration_language: "en",
    brand_settings: { primary_color: "#FF5A1F", secondary_color: "#FFC857", accent_color: "#F3F0E8", visual_style: "Warm paper, etched lines" },
    images: [{ url: "https://era/x.png", context: "logo" }],
    webhook_url: "https://era/api/webhooks/video",
  });
  const graphic = buildCreateBody({ prompt: "p", options: { ...motion, output: "graphic", durationSeconds: 10 }, images: [], webhookUrl: null }, "720p");
  assert.equal(graphic.model, "miltos-4");
  for (const k of ["narration", "music", "sfx", "ai_video", "narration_language", "webhook_url", "images"]) assert.equal(k in graphic, false, k);
});

test("edit body marks images as references", () => {
  assert.deepEqual(buildEditBody({ prompt: "warmer", images: [{ url: "https://era/r.png" }], webhookUrl: null }, "1080p"), {
    prompt: "warmer",
    render: true,
    resolution: "1080p",
    images: [{ url: "https://era/r.png", role: "reference" }],
  });
});

test("adapter sends bearer auth to the documented paths", async () => {
  const { f, calls } = fakeFetch((c) => (c.init.method === "POST" ? json(202, { id: "vj_1", status: "queued" }) : json(200, { id: "vj_1", status: "queued" })));
  const p = createMotionvidProvider({ apiKey: "mvk_test", fetch: f, baseUrl: "https://mv.test/api/" });
  assert.deepEqual(await p.create({ prompt: "x", options: motion, images: [], webhookUrl: null }), { providerJobId: "vj_1", pollAfterSeconds: null });
  await p.revise("vj_1", { prompt: "y", images: [], webhookUrl: null });
  await p.get("vj_1");
  assert.deepEqual(calls.map((c) => `${c.init.method} ${c.url}`), ["POST https://mv.test/api/v1/videos", "POST https://mv.test/api/v1/videos/vj_1/edit", "GET https://mv.test/api/v1/videos/vj_1"]);
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, "Bearer mvk_test");
});

test("errors: busy is retryable, bad input is final, server errors are uncertain", async () => {
  const cases: [Response | Error, (e: unknown) => boolean][] = [
    [json(409, { error: { code: "too_many_in_flight", status: 409 } }), (e) => e instanceof ProviderRejected && e.retryable],
    [json(429, { error: { code: "rate_limited", status: 429 } }, { "retry-after": "12" }), (e) => e instanceof ProviderRejected && e.retryable && e.retryAfterSeconds === 12],
    [json(400, { error: { code: "invalid_request", status: 400 } }), (e) => e instanceof ProviderRejected && !e.retryable && e.status === 400],
    [json(402, { error: { code: "insufficient_credits", status: 402 } }), (e) => e instanceof ProviderRejected && !e.retryable],
    [json(500, { error: { code: "internal_error", status: 500 } }), (e) => e instanceof ProviderUncertain],
    [new Response("<html>bad gateway</html>", { status: 502 }), (e) => e instanceof ProviderUncertain],
    [json(202, { status: "queued" }), (e) => e instanceof ProviderUncertain],
    [new TypeError("fetch failed"), (e) => e instanceof ProviderUncertain],
  ];
  for (const [reply, check] of cases) {
    const { f } = fakeFetch(() => {
      if (reply instanceof Error) throw reply;
      return reply;
    });
    const p = createMotionvidProvider({ apiKey: "k", fetch: f });
    await assert.rejects(p.create({ prompt: "x", options: motion, images: [], webhookUrl: null }), (e) => check(e));
  }
});

test("status mapping never carries provider text or app links", () => {
  const s = parseSnapshot({ status: "processing", phase: "generating", phase_detail: "Building scene 4 of 6.", progress: { scenes_committed: 3, scenes_planned: 6 }, poll_after_seconds: 30, app_url: "https://motionvid.ai/x" });
  assert.deepEqual(s, { state: "in_progress", stage: "generating", progressDone: 3, progressTotal: 6, pollAfterSeconds: 30, downloadUrl: null });
  assert.equal(parseSnapshot({ status: "rendering" }).stage, "rendering");
  assert.equal(parseSnapshot({ status: "completed", download_url: "https://cdn/x.mp4" }).downloadUrl, "https://cdn/x.mp4");
  assert.equal(parseSnapshot({ status: "completed", download_url: "http://insecure/x.mp4" }).downloadUrl, null);
  assert.equal(parseSnapshot({ status: "weird" }).state, "unknown");
});

test("webhooks: standard and legacy signatures, stale and forged rejected", () => {
  const secret = "whsec_" + Buffer.from("super-secret-key-bytes").toString("base64");
  const body = JSON.stringify({ event: "video.completed", data: { videoId: "vj_9" }, timestamp: "t" });
  const now = 1_800_000_000;
  const h = (o: Record<string, string>) => new Headers(o);
  const sig = signStandard(secret, "msg_1", now, body);
  assert.deepEqual(verifyWebhook(secret, h({ "webhook-id": "msg_1", "webhook-timestamp": String(now), "webhook-signature": `v1,bogus ${sig}` }), body, now), {
    eventId: "std:msg_1",
    event: "video.completed",
    providerJobId: "vj_9",
  });
  assert.equal(verifyWebhook(secret, h({ "webhook-id": "msg_1", "webhook-timestamp": String(now - 600), "webhook-signature": signStandard(secret, "msg_1", now - 600, body) }), body, now), null);
  assert.equal(verifyWebhook(secret, h({ "webhook-id": "msg_1", "webhook-timestamp": String(now), "webhook-signature": sig }), body + " ", now), null);
  assert.equal(verifyWebhook("whsec_" + Buffer.from("other").toString("base64"), h({ "webhook-id": "msg_1", "webhook-timestamp": String(now), "webhook-signature": sig }), body, now), null);
  const legacy = verifyWebhook("plain-secret", h({ "x-motionvid-signature": signLegacy("plain-secret", body) }), body, now);
  assert.equal(legacy?.providerJobId, "vj_9");
  assert.equal(verifyWebhook("plain-secret", h({ "x-motionvid-signature": signLegacy("wrong", body) }), body, now), null);
  assert.equal(verifyWebhook("plain-secret", h({}), body, now), null);
  assert.equal(verifyWebhook("", h({ "x-motionvid-signature": signLegacy("", body) }), body, now), null);
});

test("signed file links expire and can't be forged", () => {
  const t = signFileLink("s3cret", "uploads/u1/refs/a.png", 2_000);
  assert.equal(verifyFileLink("s3cret", t, 1_000), "uploads/u1/refs/a.png");
  assert.equal(verifyFileLink("s3cret", t, 2_001), null);
  assert.equal(verifyFileLink("other", t, 1_000), null);
  const [payload, mac] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ k: "uploads/u2/x.png", e: 2_000 })).toString("base64url");
  assert.equal(verifyFileLink("s3cret", `${forged}.${mac}`, 1_000), null);
  assert.equal(verifyFileLink("s3cret", `${payload}.${mac}.x`, 1_000), null);
});
