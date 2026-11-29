import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildInput, estimateUsd, modelFor, parsePremiumEnv, type PremiumEnv } from "../src/lib/premium/config.ts";
import { FalError, createFalClient, friendlyShotError, isFalUrl, type FalClient } from "../src/lib/premium/fal.ts";
import { MAX_VIDEO_BYTES, SHOT_TIMEOUT_MS, STALE_MS, createShotJobs, publicShot, type PremiumShot, type ShotStartResult, type ShotStore } from "../src/lib/premium/jobs.ts";
import { CONTENT_REFUSED_MESSAGE, moderatePrompt } from "../src/lib/premium/moderation.ts";
import { createMemoryCharacterStore } from "../src/lib/premium/characters.ts";
import { BUSY_MESSAGE, createPremiumRoutes, refusal, type PremiumAccount, type PremiumRouteDeps } from "../src/lib/premium/routes.ts";
import {
  MAX_SHOT_PROMPT_CHARS, MAX_START_IMAGE_BYTES, SHOT_PRESETS, SHOT_PRESET_IDS, SHOT_TEMPLATES, SHOT_TEMPLATE_IDS, SHOT_TIERS, composeShotPrompt, isShotPreset, isShotTemplate,
  maxCustomerPromptChars, shotDisplayCredits, shotTenths,
} from "../src/lib/premium/tiers.ts";
import { imageDataUri, readCapped, sniffImageType, startImageUrl } from "../src/lib/premium/image.ts";
import { costRows, creditPacks } from "../src/content/pricing.ts";

const PROVIDER_NAMES = /\b(kling|veo|fal|fal\.ai|fal-ai|kuaishou|deepmind|gemini)\b/i;

// ── prices and tiers ───────────────────────────────────────────────────────

test("tiers: Premium 24 credits a second (5 s = 120), Ultra 40 (8 s = 320); stored as tenths", () => {
  assert.deepEqual(SHOT_TIERS.premium.durations, [5, 10]);
  assert.deepEqual(SHOT_TIERS.ultra.durations, [4, 6, 8]);
  assert.deepEqual([shotDisplayCredits("premium", 5), shotDisplayCredits("premium", 10)], [120, 240]);
  assert.deepEqual([4, 6, 8].map((s) => shotDisplayCredits("ultra", s)), [160, 240, 320]);
  assert.deepEqual([shotTenths("premium", 5), shotTenths("premium", 10), shotTenths("ultra", 4), shotTenths("ultra", 8)], [30, 60, 40, 80]);
  assert.equal(SHOT_TIERS.premium.feature, "ai_shots");
  assert.equal(SHOT_TIERS.ultra.feature, "ai_shots_top");
  assert.equal(estimateUsd("premium", 5), 0.785);
  assert.equal(estimateUsd("ultra", 8), 1.88);
});

test("config: env switch, admin-only by default, caps default to $10 / $30", () => {
  assert.deepEqual(parsePremiumEnv({}), { enabled: false, falKey: null, provider: "fal", epoch: null, adminOnly: true, dailyUsd: 10, monthlyUsd: 30 });
  assert.equal(parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true" }).enabled, false, "needs the key too");
  assert.equal(parsePremiumEnv({ FAL_KEY: "k" }).enabled, false, "needs the switch too");
  const on = parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true", FAL_KEY: "k", PREMIUM_VIDEO_ADMIN_ONLY: "false", PREMIUM_DAILY_USD: "2.5", PREMIUM_MONTHLY_USD: "nope" });
  assert.deepEqual(on, { enabled: true, falKey: "k", provider: "fal", epoch: null, adminOnly: false, dailyUsd: 2.5, monthlyUsd: 30 });
  assert.equal(parsePremiumEnv({ PREMIUM_DAILY_USD: "-1" }).dailyUsd, 10);
});

test("config: Epoch makes the shots when there's no fal key but Epoch is configured (or PREMIUM_PROVIDER=epoch)", () => {
  const ep = { EPOCH_API_URL: "https://e.example", EPOCH_SERVICE_TOKEN: "t" };
  const e = parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true", ...ep });
  assert.equal(e.enabled, true);
  assert.equal(e.provider, "epoch");
  assert.deepEqual(e.epoch, { url: "https://e.example", token: "t" });
  assert.equal(parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true", FAL_KEY: "k", ...ep }).provider, "fal", "fal wins when its key is set");
  assert.equal(parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true", FAL_KEY: "k", PREMIUM_PROVIDER: "epoch", ...ep }).provider, "epoch");
  assert.equal(parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true", PREMIUM_PROVIDER: "epoch" }).enabled, false, "Epoch must be configured");
  assert.equal(modelFor("premium", false, "epoch"), "epoch/video/premium");
  assert.equal(modelFor("ultra", true, "epoch"), "epoch/video/ultra");
  assert.equal(estimateUsd("premium", 5, "epoch"), 0.75);
  assert.equal(estimateUsd("ultra", 8, "epoch"), 1.2);
});

test("config: Kling 4.0 inputs per tier (720p / 1080p), image-to-video when there's a start image", () => {
  const p = buildInput({ tier: "premium", prompt: "a fox", durationS: 10, aspect: "9:16", imageUrl: null });
  assert.equal(p.model, "kling/v4/text-to-video");
  assert.deepEqual(p.input, { prompt: "a fox", duration: 10, resolution: "720p", aspect_ratio: "9:16" });
  const pi = buildInput({ tier: "premium", prompt: "a fox", durationS: 5, aspect: "16:9", imageUrl: "https://bucket.example/a.jpg?sig" });
  assert.equal(pi.model, "kling/v4/image-to-video");
  assert.equal(pi.input.start_image_url, "https://bucket.example/a.jpg?sig");
  assert.equal(pi.input.aspect_ratio, undefined);
  const u = buildInput({ tier: "ultra", prompt: "a fox", durationS: 8, aspect: "16:9", imageUrl: null });
  assert.equal(u.model, "kling/v4/text-to-video");
  assert.deepEqual(u.input, { prompt: "a fox", duration: 8, resolution: "1080p", aspect_ratio: "16:9" });
  const ui = buildInput({ tier: "ultra", prompt: "a fox", durationS: 4, aspect: "9:16", imageUrl: "https://x.example/i.png" });
  assert.equal(ui.model, "kling/v4/image-to-video");
  assert.deepEqual(ui.input, { prompt: "a fox", duration: 4, resolution: "1080p", start_image_url: "https://x.example/i.png" });
  assert.equal(modelFor("ultra", true), ui.model);
});

// ── the fal client ─────────────────────────────────────────────────────────

type Call = { url: string; method: string; auth: string | null; body: unknown };
function fakeFetch(handler: (c: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    const c = { url: String(input), method: init?.method ?? "GET", auth: headers.get("authorization"), body: init?.body ? JSON.parse(String(init.body)) : null };
    calls.push(c);
    return handler(c);
  }) as typeof fetch;
  return { f, calls };
}
const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("fal client: submit to the queue with the key; status and result use exactly the URLs fal returned", async () => {
  // a sub-path model keeps its status under the app root: building it from the model id would be wrong (405)
  const status = "https://queue.fal.run/fal-ai/veo3.1/requests/req_1/status";
  const response = "https://queue.fal.run/fal-ai/veo3.1/requests/req_1";
  const { f, calls } = fakeFetch((c) => {
    if (c.method === "POST") return jsonRes({ request_id: "req_1", status_url: status, response_url: response, cancel_url: `${response}/cancel` });
    if (c.url === status) return jsonRes({ status: "IN_PROGRESS", queue_position: 0 });
    if (c.url === response) return jsonRes({ video: { url: "https://v3.fal.media/files/x/out.mp4", content_type: "video/mp4", file_size: 1000 } });
    return jsonRes({ detail: "Method Not Allowed" }, 405);
  });
  const fal = createFalClient({ key: "secret-key" }, f);
  const sub = await fal.submit("fal-ai/veo3.1/fast/image-to-video", { prompt: "x" });
  assert.deepEqual(sub, { requestId: "req_1", statusUrl: status, responseUrl: response });
  assert.equal(calls[0].url, "https://queue.fal.run/fal-ai/veo3.1/fast/image-to-video");
  assert.equal(calls[0].auth, "Key secret-key");
  assert.deepEqual(calls[0].body, { prompt: "x" });
  assert.deepEqual(await fal.status(sub.statusUrl), { status: "IN_PROGRESS", queuePosition: 0 });
  assert.deepEqual(await fal.result(sub.responseUrl), { url: "https://v3.fal.media/files/x/out.mp4", contentType: "video/mp4", fileSize: 1000 });
  assert.deepEqual(calls.slice(1).map((c) => c.url), [status, response]);
});

test("fal client: the key is never sent outside fal's hosts; bad answers are errors", async () => {
  const { f, calls } = fakeFetch(() => jsonRes({ request_id: "r", status_url: "https://evil.example/status", response_url: "https://evil.example/r" }));
  const fal = createFalClient({ key: "k" }, f);
  await assert.rejects(fal.submit("fal-ai/x", {}), (e) => e instanceof FalError && e.code === "bad_response");
  await assert.rejects(fal.status("https://evil.example/status"), FalError);
  await assert.rejects(fal.download("https://evil.example/v.mp4", 100), FalError);
  assert.equal(calls.length, 1, "nothing was sent to the other host");
  assert.equal(isFalUrl("https://queue.fal.run/a"), true);
  assert.equal(isFalUrl("https://v3.fal.media/a.mp4"), true);
  assert.equal(isFalUrl("http://queue.fal.run/a"), false);
  assert.equal(isFalUrl("https://fal.run.evil.example/a"), false);
});

test("fal client: errors map to codes; customers never see fal's own wording", async () => {
  const cases: [number, unknown, string][] = [
    [422, { detail: [{ msg: "Content flagged by safety checker", type: "content_policy_violation" }] }, "content_refused"],
    [422, { detail: [{ msg: "field required", type: "missing" }] }, "invalid_input"],
    [401, { detail: "Invalid key" }, "unauthorized"],
    [429, { detail: "slow down" }, "rate_limited"],
    [500, null, "unavailable"],
    [404, { detail: "Request not found" }, "not_found"],
  ];
  for (const [status, body, code] of cases) {
    const { f } = fakeFetch(() => (body === null ? new Response("oops", { status }) : jsonRes(body, status)));
    const err = await createFalClient({ key: "k" }, f).status("https://queue.fal.run/a/requests/1/status").catch((e) => e);
    assert.ok(err instanceof FalError, String(status));
    assert.equal(err.code, code, `${status} ${JSON.stringify(body)}`);
    const msg = friendlyShotError(err);
    assert.doesNotMatch(msg, /flagged|field required|Invalid key|slow down|fal/i);
    assert.match(msg, /credits were returned/);
  }
  const timeout = createFalClient({ key: "k" }, (async () => {
    throw Object.assign(new Error("t"), { name: "TimeoutError" });
  }) as typeof fetch);
  assert.equal((await timeout.status("https://queue.fal.run/a/status").catch((e) => e)).code, "timeout");
});

test("fal client: a download over the limit is refused", async () => {
  const big = new Uint8Array(2048);
  const { f, calls } = fakeFetch(() => new Response(big, { status: 200 }));
  const fal = createFalClient({ key: "k" }, f);
  await assert.rejects(fal.download("https://v3.fal.media/a.mp4", 1000), (e) => e instanceof FalError && e.code === "too_large");
  assert.equal((await fal.download("https://v3.fal.media/a.mp4", 4096)).byteLength, 2048);
  assert.equal(calls[0].auth, null, "media links are fetched without the key");
});

// ── moderation ─────────────────────────────────────────────────────────────

test("moderation: refuses sexual content, minors with sexual or violent content, gore and real people; allows ordinary shots", () => {
  const refused = [
    "a naked woman on a beach", "sexy dancer in lingerie", "p0rn scene", "N.S.F.W. clip", "an erotic massage",
    "a child being beaten", "teenage girl in a sexy pose", "kids with guns shooting people", "a 12 year old with a knife and blood",
    "a decapitated body", "gore everywhere, entrails on the floor", "a dismembered corpse",
    "Taylor Swift singing on stage", "Elon Musk on Mars", "a deepfake of my boss", "President Lincoln giving a speech", "a celebrity lookalike",
  ];
  for (const p of refused) {
    const r = moderatePrompt(p);
    assert.equal(r.ok, false, p);
    assert.equal(!r.ok && r.code, "content_refused", p);
  }
  const allowed = [
    "A paper boat drifting down a rainy street, slow dolly in", "kids playing football in a park at golden hour", "a chef searing steak, close-up",
    "a lion walking through tall grass", "drone shot over Essex fields at dawn", "a knight in armour on a cliff at sunset",
    "a man shooting hoops at night", "a cup of coffee with steam rising",
  ];
  for (const p of allowed) assert.deepEqual(moderatePrompt(p), { ok: true }, p);
  assert.deepEqual(moderatePrompt("x".repeat(1501)), { ok: false, code: "prompt_too_long" });
  assert.deepEqual(moderatePrompt("   "), { ok: false, code: "prompt_empty" });
  assert.doesNotMatch(CONTENT_REFUSED_MESSAGE, PROVIDER_NAMES);
});

// ── jobs ───────────────────────────────────────────────────────────────────

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const SID = "k17abcdefghijklmnopqrstuvwxyz012";

function row(o: Partial<PremiumShot> = {}): PremiumShot {
  const at = new Date(1_000_000).toISOString();
  return {
    id: SID, user_id: UID, tier: "premium", model: "kling/v4/text-to-video", prompt: "a fox", image_key: null, aspect: "9:16", duration_s: 5, audio: false,
    status: "preparing", provider_request_id: null, status_url: null, response_url: null, credits_tenths: 30, cost_micro: 420000, refunded: false, result_key: null,
    result_bytes: null, error: null, client_request_id: null, created_at: at, updated_at: at, finished_at: null, ...o,
  };
}

function memStore(initial: PremiumShot[] = []) {
  const rows = new Map(initial.map((r) => [r.id, { ...r }]));
  const log: string[] = [];
  let starts: Parameters<ShotStore["start"]>[0][] = [];
  let next: ShotStartResult | null = null;
  const store: ShotStore = {
    async claimSweep() {
      return false;
    },
    async open(limit) {
      return [...rows.values()].filter((r) => r.status === "running" || r.status === "preparing").slice(0, limit);
    },
    async start(a) {
      starts.push(a);
      if (next) return next;
      const r = row({ id: `k17${String(rows.size).padStart(29, "0")}`, user_id: a.userId, tier: a.tier, model: a.model, prompt: a.prompt, image_key: a.imageKey, aspect: a.aspect, duration_s: a.durationS, preset: a.preset, template: a.template });
      rows.set(r.id, r);
      return { ok: true, shot: r };
    },
    async submitted(id, s) {
      log.push(`submitted ${id}`);
      const r = rows.get(id)!;
      Object.assign(r, { status: "running", provider_request_id: s.requestId, status_url: s.statusUrl, response_url: s.responseUrl });
    },
    async touch(id, updatedAt) {
      const r = rows.get(id);
      if (!r || r.updated_at !== updatedAt) return false;
      r.updated_at = new Date(Date.parse(r.updated_at) + 1).toISOString();
      return true;
    },
    async finish(id, status, result, error) {
      log.push(`finish ${id} ${status}`);
      const r = rows.get(id)!;
      if (r.status === "succeeded" || r.status === "failed") return r;
      Object.assign(r, { status, result_key: result?.key ?? null, result_bytes: result?.bytes ?? null, error, refunded: status === "failed" && r.credits_tenths > 0 });
      return r;
    },
    async get(id, userId) {
      const r = rows.get(id);
      return r && r.user_id === userId ? r : null;
    },
    async list(userId) {
      return [...rows.values()].filter((r) => r.user_id === userId);
    },
    async spend() {
      return { day: "d", month: "m", today_usd: 1, today_count: 1, today_failed: 0, month_usd: 2, month_count: 2, month_failed: 0, in_flight: 0, recent_errors: [] };
    },
  };
  return {
    store, rows, log,
    get starts() { return starts; },
    reset() { starts = []; },
    refuse(r: ShotStartResult | null) { next = r; },
  }; // prettier-ignore
}

type FalScript = { submit?: () => Promise<unknown>; status?: () => Promise<unknown>; result?: () => Promise<unknown>; download?: () => Promise<Uint8Array> };
function fakeFal(s: FalScript = {}) {
  const calls: string[] = [];
  const fal = {
    async submit(model: string, input: Record<string, unknown>) {
      calls.push(`submit ${model} ${JSON.stringify(input)}`);
      return (s.submit?.() ?? { requestId: "req_1", statusUrl: "https://queue.fal.run/app/requests/req_1/status", responseUrl: "https://queue.fal.run/app/requests/req_1" }) as never;
    },
    async status(url: string) {
      calls.push(`status ${url}`);
      return (await (s.status?.() ?? { status: "IN_PROGRESS", queuePosition: null })) as never;
    },
    async result(url: string) {
      calls.push(`result ${url}`);
      return (await (s.result?.() ?? { url: "https://v3.fal.media/out.mp4", contentType: "video/mp4", fileSize: 3 })) as never;
    },
    async download(url: string, max: number) {
      calls.push(`download ${url} ${max}`);
      return s.download?.() ?? new Uint8Array([1, 2, 3]);
    },
  } as unknown as FalClient;
  return { fal, calls };
}

function jobsWith(store: ShotStore, s: FalScript = {}, now = 1_000_000, imageUrl: (k: string) => Promise<string | null> = async () => null) {
  const { fal, calls } = fakeFal(s);
  const puts: { key: string; bytes: number; type: string }[] = [];
  let clock = now;
  const jobs = createShotJobs({ fal, store, put: async (key, body, type) => void puts.push({ key, bytes: body.byteLength, type }), imageUrl, now: () => clock, log: () => undefined });
  return { jobs, calls, puts, setNow: (t: number) => (clock = t) };
}

test("jobs: submit sends the tier's input and records the returned URLs; a failed submit refunds", async () => {
  const m = memStore([row()]);
  const { jobs, calls } = jobsWith(m.store);
  const out = await jobs.submit(m.rows.get(SID)!);
  assert.equal(out.status, "running");
  assert.match(calls[0], /^submit kling\/v4\/text-to-video .*"resolution":"720p"/);
  assert.equal(m.rows.get(SID)!.status_url, "https://queue.fal.run/app/requests/req_1/status");

  const m2 = memStore([row()]);
  const { jobs: j2 } = jobsWith(m2.store, { submit: () => Promise.reject(new FalError(422, "content_refused", "flagged by safety checker")) });
  const failed = await j2.submit(m2.rows.get(SID)!);
  assert.equal(failed.status, "failed");
  assert.equal(failed.refunded, true);
  assert.match(failed.error!, /content rules.*credits were returned/);
  assert.doesNotMatch(failed.error!, /safety checker/);
});

test("jobs: a start image the storage can't link fails (refunded) without calling the provider; a linked one is sent", async () => {
  const m = memStore([row({ image_key: `uploads/${UID}/a.jpg` })]);
  const { jobs, calls } = jobsWith(m.store);
  assert.equal((await jobs.submit(m.rows.get(SID)!)).status, "failed");
  assert.equal(calls.length, 0);
  const m2 = memStore([row({ image_key: `uploads/${UID}/a.jpg` })]);
  const { jobs: j2, calls: c2 } = jobsWith(m2.store, {}, 1_000_000, async (k) => `https://bucket.example/${k}?sig=1`);
  await j2.submit(m2.rows.get(SID)!);
  assert.match(c2[0], /image-to-video .*"start_image_url":"https:\/\/bucket.example\/uploads\//);
});

test("jobs: a fresh shot isn't polled; a stale one is; COMPLETED stores the video under results/<uid>/shots/ and succeeds", async () => {
  const running = row({ status: "running", status_url: "https://queue.fal.run/app/requests/req_1/status", response_url: "https://queue.fal.run/app/requests/req_1" });
  const m = memStore([running]);
  const { jobs, calls, puts, setNow } = jobsWith(m.store, { status: async () => ({ status: "COMPLETED", queuePosition: null }) });
  setNow(1_000_000 + STALE_MS - 1);
  assert.equal((await jobs.refresh(m.rows.get(SID)!)).status, "running");
  assert.equal(calls.length, 0, "no news needed yet");
  setNow(1_000_000 + STALE_MS + 1);
  const done = await jobs.refresh({ ...m.rows.get(SID)! });
  assert.equal(done.status, "succeeded");
  assert.deepEqual(calls, [
    "status https://queue.fal.run/app/requests/req_1/status",
    "result https://queue.fal.run/app/requests/req_1",
    `download https://v3.fal.media/out.mp4 ${MAX_VIDEO_BYTES}`,
  ]);
  assert.deepEqual(puts, [{ key: `results/${UID}/shots/${SID}.mp4`, bytes: 3, type: "video/mp4" }]);
  assert.equal(done.result_key, `results/${UID}/shots/${SID}.mp4`);
  assert.equal(publicShot(done).fileUrl, `/api/premium/shots/${SID}/file`);
});

test("jobs: only one reader polls a stale shot (lease); passing errors leave it running", async () => {
  const running = row({ status: "running", status_url: "https://queue.fal.run/a/status", response_url: "https://queue.fal.run/a" });
  const m = memStore([running]);
  const { jobs, calls, setNow } = jobsWith(m.store, { status: () => Promise.reject(new FalError(503, "unavailable", "down")) });
  setNow(1_000_000 + STALE_MS + 1);
  const snapshot = { ...m.rows.get(SID)! };
  assert.equal((await jobs.refresh(snapshot)).status, "running");
  assert.equal((await jobs.refresh(snapshot)).status, "running", "the second reader lost the lease");
  assert.equal(calls.length, 1);
  assert.equal(m.log.filter((l) => l.startsWith("finish")).length, 0);
});

test("jobs: a provider failure fails the shot and refunds it; so does running out of time", async () => {
  const running = () => row({ status: "running", status_url: "https://queue.fal.run/a/status", response_url: "https://queue.fal.run/a" });
  const m = memStore([running()]);
  const { jobs, setNow } = jobsWith(m.store, {
    status: async () => ({ status: "COMPLETED", queuePosition: null }),
    result: () => Promise.reject(new FalError(422, "content_refused", "nsfw")),
  });
  setNow(1_000_000 + STALE_MS + 1);
  const f = await jobs.refresh({ ...m.rows.get(SID)! });
  assert.equal(f.status, "failed");
  assert.equal(f.refunded, true);
  assert.match(f.error!, /content rules/);

  const m2 = memStore([running()]);
  const { jobs: j2, setNow: now2 } = jobsWith(m2.store);
  now2(1_000_000 + SHOT_TIMEOUT_MS + 1);
  const t = await j2.refresh({ ...m2.rows.get(SID)! });
  assert.equal(t.status, "failed");
  assert.equal(t.refunded, true);
  assert.match(t.error!, /took too long/);

  // a shot that never reached the provider times out too
  const m3 = memStore([row()]);
  const { jobs: j3, setNow: now3 } = jobsWith(m3.store);
  now3(1_000_000 + 60_000);
  assert.equal((await j3.refresh({ ...m3.rows.get(SID)! })).status, "preparing");
  now3(1_000_000 + SHOT_TIMEOUT_MS + 1);
  assert.equal((await j3.refresh({ ...m3.rows.get(SID)! })).status, "failed");
});

test("jobs: what customers see of a shot has no model or provider ids", () => {
  const p = publicShot(row({ status: "running", provider_request_id: "req_1", status_url: "https://queue.fal.run/x/status" }));
  assert.doesNotMatch(JSON.stringify(p), /\bfal\b|kling|veo|req_1|queue/i);
  assert.equal(p.tierLabel, "Premium");
  assert.equal(p.credits, 120);
});

// ── routes ─────────────────────────────────────────────────────────────────

const ADMIN: PremiumAccount = { id: UID, isAdmin: true };
const CUSTOMER: PremiumAccount = { id: UID, isAdmin: false };
const ON: PremiumEnv = { enabled: true, falKey: "k", provider: "fal", epoch: null, adminOnly: false, dailyUsd: 10, monthlyUsd: 30 };

function routes(o: { env?: Partial<PremiumEnv>; account?: PremiumAccount | null; plan?: string | null; convex?: boolean; noStorage?: boolean; rows?: PremiumShot[]; files?: Record<string, Uint8Array>; limit?: Record<string, number>; seedConsent?: boolean } = {}) {
  const m = memStore(o.rows ?? []);
  const { jobs, calls } = jobsWith(m.store);
  const later: (() => Promise<void>)[] = [];
  const opened: { key: string; range: string | null }[] = [];
  const characters = createMemoryCharacterStore();
  // Every start-image test here uses `o.files` keys as the customer's own uploaded photo — now a start
  // image also needs a recorded, non-revoked consent (see characters.ts imageHasConsent, part-C C-1a).
  // Seed one for each by default so those tests keep exercising "consent recorded"; the dedicated
  // regression test below passes seedConsent: false to exercise the gate itself.
  if (o.seedConsent !== false && o.files) {
    const uid = (o.account === undefined ? CUSTOMER : o.account)?.id;
    for (const key of Object.keys(o.files)) {
      if (!uid || !key.startsWith(`uploads/${uid}/`)) continue;
      void characters.create({
        id: `seed-${key}`, userId: uid, name: "Seed", description: "", kind: "real_person", references: [{ key, sha256: "seed" }],
        consent: { id: `seed-c-${key}`, subject: "me", subjectName: "Seed", adult: true, statementVersion: "v", statementSha256: "seed", attestationKey: null, attestationSha256: null, referenceSha256: ["seed"], createdAt: "2026-11-28T12:00:00.000Z", revokedAt: null },
        createdAt: "2026-11-28T12:00:00.000Z", deletedAt: null,
      }); // prettier-ignore
    }
  }
  const deps: PremiumRouteDeps = {
    env: () => ({ ...ON, ...o.env }),
    convex: () => o.convex ?? true,
    account: async () => (o.account === undefined ? CUSTOMER : o.account),
    plan: async () => (o.plan === undefined ? "studio" : o.plan),
    store: m.store,
    jobs,
    later: (fn) => void later.push(fn),
    rateLimit: o.limit ? (k, max) => ({ ok: (o.limit![k] = (o.limit![k] ?? 0) + 1) <= max, retryAfter: 60 }) : () => ({ ok: true, retryAfter: 0 }),
    storage: o.noStorage ? null : {
      size: async (k) => o.files?.[k]?.byteLength ?? null,
      open: async (key, range) => {
        opened.push({ key, range });
        const f = o.files?.[key];
        if (!f) return null;
        const part = range ? f.slice(0, 2) : f;
        return { stream: new Blob([part as Uint8Array<ArrayBuffer>]).stream(), contentType: "video/mp4", size: part.byteLength, contentRange: range ? `bytes 0-1/${f.byteLength}` : null };
      },
    },
    characters,
  };
  return { r: createPremiumRoutes(deps), m, later, calls, opened, characters };
}

const post = (body: unknown, headers: Record<string, string> = {}) => new Request("https://era.example/api/premium/shots", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
const get = (path: string, headers: Record<string, string> = {}) => new Request(`https://era.example${path}`, { headers });
const ok = { prompt: "A paper boat drifting down a rainy street", tier: "premium", durationS: 5, aspect: "9:16" };

test("routes: switched off, every route answers 404 and nothing is read", async () => {
  for (const env of [{ enabled: false }, { enabled: false, falKey: null }]) {
    const { r, m, calls } = routes({ env, account: ADMIN });
    const res = [await r.list(get("/api/premium/shots?availability=1")), await r.list(get("/api/premium/shots")), await r.create(post(ok)), await r.get(get("/x"), SID), await r.file(get("/x"), SID)];
    assert.deepEqual(res.map((x) => x.status), [404, 404, 404, 404, 404]);
    assert.equal(m.starts.length, 0);
    assert.equal(calls.length, 0);
  }
});

test("routes: not on Convex answers 503; signed out 401; admin-only hides it from customers (404)", async () => {
  assert.equal((await routes({ convex: false }).r.list(get("/api/premium/shots?availability=1"))).status, 503);
  assert.equal((await routes({ account: null }).r.list(get("/api/premium/shots?availability=1"))).status, 401);
  const adminOnly = { adminOnly: true };
  assert.equal((await routes({ env: adminOnly, account: CUSTOMER }).r.list(get("/api/premium/shots?availability=1"))).status, 404);
  assert.equal((await routes({ env: adminOnly, account: CUSTOMER }).r.create(post(ok))).status, 404);
  const admin = await routes({ env: adminOnly, account: ADMIN, plan: null }).r.list(get("/api/premium/shots?availability=1"));
  assert.equal(admin.status, 200);
  const body = await admin.json();
  assert.deepEqual(body.tiers.map((t: { id: string; allowed: boolean }) => [t.id, t.allowed]), [["premium", true], ["ultra", true]], "admins are never plan-gated");
});

test("routes: plan gates — Premium from Sequence, Ultra from Feature, with an upgrade message", async () => {
  const avail = async (plan: string | null) => (await (await routes({ plan }).r.list(get("/api/premium/shots?availability=1"))).json()) as { tiers: { id: string; allowed: boolean; upgrade: string | null; durations: { seconds: number; credits: number }[] }[] };
  const take = await avail("take");
  assert.deepEqual(take.tiers.map((t) => t.allowed), [false, false]);
  const seq = await avail("sequence");
  assert.deepEqual(seq.tiers.map((t) => t.allowed), [true, false]);
  assert.equal(seq.tiers[1].upgrade, "Top-quality AI shots are included with Feature and above. Upgrade your plan at /pricing to use it.");
  assert.deepEqual(seq.tiers[0].durations, [{ seconds: 5, credits: 120 }, { seconds: 10, credits: 240 }]);
  assert.deepEqual((await avail("feature")).tiers.map((t) => t.allowed), [true, true]);

  const s = routes({ plan: "sequence" });
  const ultra = await s.r.create(post({ ...ok, tier: "ultra", durationS: 8 }));
  assert.equal(ultra.status, 403);
  assert.equal((await ultra.json()).code, "plan_upgrade_required");
  assert.equal((await s.r.create(post(ok))).status, 202);
  const t = routes({ plan: "take" });
  assert.equal((await t.r.create(post(ok))).status, 403);
  assert.equal(t.m.starts.length, 0);
  assert.equal((await routes({ plan: null, account: { id: UID, isAdmin: false, unlimited: true } }).r.create(post({ ...ok, tier: "ultra", durationS: 4 }))).status, 202);
});

test("routes: a shot is checked, charged once with the caps and estimated cost, and submitted after the response", async () => {
  const { r, m, later, calls } = routes({ env: { dailyUsd: 3, monthlyUsd: 7 } });
  const res = await r.create(post({ ...ok, tier: "ultra", durationS: 8, aspect: "16:9", requestId: "req_abcdefgh" }));
  assert.equal(res.status, 202);
  const body = await res.json();
  assert.equal(body.shot.tierLabel, "Ultra");
  assert.doesNotMatch(JSON.stringify(body), PROVIDER_NAMES);
  assert.deepEqual(m.starts[0], {
    userId: UID, tier: "ultra", model: "kling/v4/text-to-video", prompt: ok.prompt, imageKey: null, aspect: "16:9", durationS: 8, costUsd: 1.88, dailyCapUsd: 3, monthlyCapUsd: 7, requestId: "req_abcdefgh",
    preset: null, template: null,
  });
  assert.equal(calls.length, 0, "nothing sent before the response");
  assert.equal(later.length, 1);
  await later[0]();
  assert.match(calls[0], /^submit kling\/v4\/text-to-video .*"resolution":"1080p"/);
});

test("routes: bad input, moderation, start images and cross-site posts are refused before charging", async () => {
  const { r, m } = routes();
  assert.equal((await r.create(post({ ...ok, durationS: 7 }))).status, 400);
  assert.equal((await r.create(post({ ...ok, tier: "ultra", durationS: 8, aspect: "1:1" }))).status, 400);
  assert.equal((await r.create(post({ ...ok, prompt: "x".repeat(1501) }))).status, 400);
  const mod = await r.create(post({ ...ok, prompt: "a naked person" }));
  assert.equal(mod.status, 422);
  assert.deepEqual(await mod.json(), { error: CONTENT_REFUSED_MESSAGE, code: "content_refused" });
  const img = await routes({ noStorage: true }).r.create(post({ ...ok, imageKey: `uploads/${UID}/a.jpg` }));
  assert.equal(img.status, 400);
  assert.equal((await img.json()).code, "start_image_unsupported", "only when there's no storage at all");
  assert.equal((await r.create(post(ok, { origin: "https://evil.example" }))).status, 403);
  assert.equal(m.starts.length, 0);

  const signed = routes({ files: { [`uploads/${UID}/a.jpg`]: new Uint8Array([1]) } });
  assert.equal((await signed.r.create(post({ ...ok, imageKey: `uploads/${OTHER}/a.jpg` }))).status, 400, "someone else's photo");
  assert.equal((await signed.r.create(post({ ...ok, imageKey: `uploads/${UID}/../x/a.jpg` }))).status, 400);
  assert.equal((await signed.r.create(post({ ...ok, imageKey: `uploads/${UID}/missing.jpg` }))).status, 400);
  assert.equal((await signed.r.create(post({ ...ok, imageKey: `uploads/${UID}/a.jpg` }))).status, 202);
  assert.equal(signed.m.starts[0].model, "kling/v4/image-to-video");
});

test("security (part-C C-1a): a start image needs a recorded, non-revoked consent, not just ownership", async () => {
  const key = `uploads/${UID}/a.jpg`;
  const unconsented = routes({ files: { [key]: new Uint8Array([1]) }, seedConsent: false });
  const res = await unconsented.r.create(post({ ...ok, imageKey: key }));
  assert.equal(res.status, 422);
  assert.equal((await res.json()).code, "consent_required");
  assert.equal(unconsented.m.starts.length, 0, "nothing was charged or submitted");

  // With no character store configured at all (deps.characters undefined/null), it still fails closed.
  const deps: PremiumRouteDeps = { env: () => ON, convex: () => true, account: async () => CUSTOMER, plan: async () => "studio", store: memStore([]).store, jobs: jobsWith(memStore([]).store).jobs, later: () => {}, storage: { size: async () => 1, open: async () => null }, characters: null };
  const r2 = createPremiumRoutes(deps);
  assert.equal((await r2.create(post({ ...ok, imageKey: key }))).status, 422);

  // Revoking the character that recorded consent for `key` withdraws it: the gate re-closes.
  const seeded = routes({ files: { [key]: new Uint8Array([1]) } });
  assert.equal((await seeded.r.create(post({ ...ok, imageKey: key }))).status, 202, "consent was seeded for this key");
  await seeded.characters.revoke(`seed-${key}`, UID, "2026-11-29T00:00:00.000Z");
  assert.equal((await seeded.r.create(post({ ...ok, imageKey: key }))).status, 422, "revoked: refused again");
});

test("routes: creating is rate limited per customer", async () => {
  const { r } = routes({ limit: {} });
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await r.create(post({ ...ok, durationS: 99 }))).status);
  assert.deepEqual(codes, [400, 400, 400, 400, 400, 429]);
});

test("routes: refusals from the database in customer words (no provider names)", async () => {
  const { r, m } = routes();
  m.refuse({ ok: false, error: "high_demand" });
  const busy = await r.create(post(ok));
  assert.equal(busy.status, 503);
  assert.deepEqual(await busy.json(), { error: BUSY_MESSAGE, code: "high_demand" });
  assert.equal(BUSY_MESSAGE, "Premium video is busy right now, try again later.");
  const msgs = await Promise.all([
    refusal({ ok: false, error: "insufficient_credits", required_tenths: 30, balance_tenths: 5 }),
    refusal({ ok: false, error: "payment_past_due" }),
    refusal({ ok: false, error: "too_many_in_flight", limit: 3 }),
  ].map(async (x) => [x.status, (await x.json()).error]));
  assert.deepEqual(msgs, [
    [402, "This needs 120 credits and you have 20."],
    [402, "Your last plan payment didn't go through, so new jobs are paused."],
    [429, "You already have 3 videos in progress. Wait for one to finish."],
  ]);
});

test("routes: one customer can't read or download another's shot; the owner streams with Range", async () => {
  const key = `results/${UID}/shots/${SID}.mp4`;
  const done = row({ status: "succeeded", result_key: key, result_bytes: 4 });
  const mine = routes({ rows: [done], files: { [key]: new Uint8Array([1, 2, 3, 4]) } });
  const theirs = routes({ rows: [done], account: { id: OTHER, isAdmin: false }, files: { [key]: new Uint8Array([1, 2, 3, 4]) } });
  assert.equal((await theirs.r.get(get("/x"), SID)).status, 404);
  assert.equal((await theirs.r.file(get("/x"), SID)).status, 404);
  assert.equal(theirs.opened.length, 0);
  const g = await mine.r.get(get("/x"), SID);
  assert.equal((await g.json()).shot.status, "succeeded");
  const whole = await mine.r.file(get("/x"), SID);
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get("content-type"), "video/mp4");
  assert.equal((await whole.arrayBuffer()).byteLength, 4);
  const part = await mine.r.file(get("/x", { range: "bytes=0-1" }), SID);
  assert.equal(part.status, 206);
  assert.equal(part.headers.get("content-range"), "bytes 0-1/4");
  assert.deepEqual(mine.opened.map((o) => o.range), [null, "bytes=0-1"]);
  // a result outside the owner's shots folder is never served
  const odd = routes({ rows: [row({ status: "succeeded", result_key: `results/${UID}/renders/x.mp4` })] });
  assert.equal((await odd.r.file(get("/x"), SID)).status, 404);
  assert.equal((await mine.r.get(get("/x"), "not-an-id")).status, 404);
});

test("routes: the admin summary is for admins only, and works with the feature off", async () => {
  assert.equal((await routes({ account: CUSTOMER }).r.admin()).status, 404);
  const res = await routes({ account: ADMIN, env: { enabled: false, falKey: null } }).r.admin();
  assert.equal(res.status, 200);
  const b = await res.json();
  assert.equal(b.enabled, false);
  assert.equal(b.keySet, false);
  assert.deepEqual(b.caps, { dailyUsd: 10, monthlyUsd: 30 });
  assert.equal(b.spend.month_usd, 2);
  assert.doesNotMatch(JSON.stringify(b), /"k"/, "the key itself is never returned");
});

// ── customer copy ──────────────────────────────────────────────────────────

test("customer copy never names the video provider or its models", () => {
  const texts = [
    JSON.stringify({ SHOT_TIERS, creditPacks, costRows }),
    ...(["content_refused", "invalid_input", "too_large", "not_found", "timeout", "unavailable"] as const).map((c) => friendlyShotError(new FalError(0, c, "x"))),
    friendlyShotError(new Error("x")),
    CONTENT_REFUSED_MESSAGE,
    BUSY_MESSAGE,
  ];
  for (const t of texts) assert.doesNotMatch(t, PROVIDER_NAMES, t);
  for (const f of ["src/components/create/PremiumShotPanel.tsx", "src/components/create/PromptAssetsBar.tsx", "src/lib/premium/tiers.ts", "src/content/pricing.ts"]) {
    const code = readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(code, PROVIDER_NAMES, f);
  }
});

test("model ids stay on the server: no page or component imports the server-side premium modules", () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : /\.tsx?$/.test(n) ? [join(dir, n)] : []));
  const client = [...walk("src/components"), ...walk("src/app").filter((f) => !f.startsWith(join("src", "app", "api")))];
  for (const f of client) assert.doesNotMatch(readFileSync(f, "utf8"), /from ["'][^"']*lib\/premium\/(config|fal|image|jobs|routes|server|store|moderation)["']/, f);
  for (const f of walk("src")) {
    if (f.includes(join("lib", "premium"))) continue;
    const code = readFileSync(f, "utf8");
    if (/^["']use client["']/m.test(code)) assert.doesNotMatch(code, /kling|veo3|fal-ai/i, f);
  }
});

// ── camera moves and templates ─────────────────────────────────────────────

test("presets and templates: the lists, unique ids, customer copy, and template defaults every tier offers", () => {
  assert.deepEqual(SHOT_PRESETS.map((p) => p.label), ["Dolly in", "Dolly out", "Orbit", "Crane up", "Drone fly-over", "Handheld", "Slow motion", "Static tripod", "Product turntable"]);
  assert.deepEqual(SHOT_TEMPLATES.map((t) => t.label), ["Product ad", "UGC style", "Shorts hook", "Cinematic b-roll", "Real-estate walkthrough"]);
  assert.equal(new Set(SHOT_PRESET_IDS).size, SHOT_PRESETS.length);
  assert.equal(new Set(SHOT_TEMPLATE_IDS).size, SHOT_TEMPLATES.length);
  for (const p of SHOT_PRESETS) {
    assert.ok(p.label && p.hint && p.instruction, p.id);
    assert.doesNotMatch(JSON.stringify(p), PROVIDER_NAMES);
  }
  for (const t of SHOT_TEMPLATES) {
    assert.ok(t.label && t.hint && t.scaffold, t.id);
    assert.ok(SHOT_TIERS[t.tier].durations.includes(t.durationS), `${t.id} duration`);
    assert.ok((SHOT_TIERS[t.tier].aspects as readonly string[]).includes(t.aspect), `${t.id} aspect`);
    assert.ok(t.preset === null || isShotPreset(t.preset), `${t.id} preset`);
    assert.ok(t.scaffold.length <= maxCustomerPromptChars(t.preset), `${t.id} scaffold fits`);
    assert.doesNotMatch(JSON.stringify(t), PROVIDER_NAMES);
  }
  assert.equal(isShotPreset("orbit"), true);
  assert.equal(isShotPreset("barrel_roll"), false);
  assert.equal(isShotPreset(undefined), false);
  assert.equal(isShotTemplate("ugc"), true);
  assert.equal(isShotTemplate("toString"), false);
});

test("presets: the camera direction follows the customer's prompt and the result stays within the prompt limit", () => {
  assert.equal(composeShotPrompt("  a fox in snow ", null), "a fox in snow");
  assert.equal(composeShotPrompt("a fox in snow", "orbit"), "a fox in snow\n\nCamera: The camera orbits smoothly around the subject, keeping it centred.");
  assert.equal(composeShotPrompt("a fox", "nonsense"), "a fox", "unknown ids add nothing");
  for (const id of SHOT_PRESET_IDS) {
    const room = maxCustomerPromptChars(id);
    assert.ok(room > 1_000 && room < MAX_SHOT_PROMPT_CHARS, id);
    assert.equal(composeShotPrompt("x".repeat(room), id).length, MAX_SHOT_PROMPT_CHARS);
  }
  assert.equal(maxCustomerPromptChars(null), MAX_SHOT_PROMPT_CHARS);
});

test("routes: preset and template ids are validated; the composed prompt is sent; the price is the tier's, whatever the preset", async () => {
  const { r, m, later, calls } = routes();
  const bad = await r.create(post({ ...ok, preset: "barrel_roll" }));
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).code, "invalid_preset");
  const badT = await r.create(post({ ...ok, template: "music_video" }));
  assert.equal(badT.status, 400);
  assert.equal((await badT.json()).code, "invalid_template");
  const long = await r.create(post({ ...ok, prompt: "x".repeat(maxCustomerPromptChars("orbit") + 1), preset: "orbit" }));
  assert.equal(long.status, 400, "the camera direction must fit too");
  assert.equal((await long.json()).code, "prompt_too_long");
  const refused = await r.create(post({ ...ok, prompt: "a naked person", preset: "orbit" }));
  assert.equal(refused.status, 422, "the customer's text is moderated");
  assert.equal(m.starts.length, 0);

  const res = await r.create(post({ ...ok, preset: "orbit", template: "product_ad" }));
  assert.equal(res.status, 202);
  const body = await res.json();
  assert.equal(body.shot.preset, "orbit");
  assert.equal(body.shot.template, "product_ad");
  assert.equal(body.shot.prompt, ok.prompt, "customers see their own text");
  assert.equal(m.starts[0].preset, "orbit");
  assert.equal(m.starts[0].template, "product_ad");
  assert.equal(m.starts[0].prompt, ok.prompt);
  await later[0]();
  const sent = JSON.parse(calls[0].slice(calls[0].indexOf("{")));
  assert.equal(sent.prompt, composeShotPrompt(ok.prompt, "orbit"));

  // availability lists them, and every preset shows the same price as no preset (prices only depend on tier + length)
  const avail = await (await r.list(get("/api/premium/shots?availability=1"))).json();
  assert.deepEqual(avail.presets.map((p: { id: string }) => p.id), SHOT_PRESET_IDS);
  assert.deepEqual(avail.templates.map((t: { id: string }) => t.id), SHOT_TEMPLATE_IDS);
  assert.equal(avail.presets.find((p: { id: string }) => p.id === "orbit").maxPromptChars, maxCustomerPromptChars("orbit"));
  assert.doesNotMatch(JSON.stringify(avail), PROVIDER_NAMES);
  assert.doesNotMatch(JSON.stringify(avail), /instruction|Camera:/, "the camera directions stay on the server's side of the API");
  for (const id of SHOT_PRESET_IDS) assert.equal(shotTenths("premium", 5), 30, id);
  const plain = routes();
  await plain.r.create(post(ok));
  assert.deepEqual({ ...plain.m.starts[0], preset: null, template: null }, { ...m.starts[0], preset: null, template: null }, "same cost and caps with or without a preset");
});

test("routes: the start image option shows whenever there's storage; too-large images are refused before charging", async () => {
  const avail = async (o: Parameters<typeof routes>[0]) => (await (await routes(o).r.list(get("/api/premium/shots?availability=1"))).json()) as { startImage: boolean; maxStartImageBytes: number };
  assert.equal((await avail({})).startImage, true, "no signed links needed");
  assert.equal((await avail({})).maxStartImageBytes, MAX_START_IMAGE_BYTES);
  assert.equal((await avail({ noStorage: true })).startImage, false);
  const key = `uploads/${UID}/refs/2026-11-04/abcd1234-start-image.png`;
  const big = routes({ files: { [key]: new Uint8Array(MAX_START_IMAGE_BYTES + 1) } });
  const res = await big.r.create(post({ ...ok, imageKey: key }));
  assert.equal(res.status, 400);
  assert.equal((await res.json()).code, "image_too_large");
  assert.equal(big.m.starts.length, 0);
  const fine = routes({ files: { [key]: new Uint8Array(MAX_START_IMAGE_BYTES) } });
  assert.equal((await fine.r.create(post({ ...ok, tier: "ultra", durationS: 4, imageKey: key }))).status, 202);
  assert.equal(fine.m.starts[0].model, "kling/v4/image-to-video");
});

// ── start images without signed links ──────────────────────────────────────

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const WEBP = new Uint8Array([...new TextEncoder().encode("RIFF"), 1, 2, 3, 4, ...new TextEncoder().encode("WEBPVP8 ")]);
const GIF = new TextEncoder().encode("GIF89a......");

test("start image: magic bytes decide the type (the file name doesn't); size is capped", async () => {
  assert.equal(sniffImageType(PNG), "image/png");
  assert.equal(sniffImageType(JPG), "image/jpeg");
  assert.equal(sniffImageType(WEBP), "image/webp");
  assert.equal(sniffImageType(GIF), null);
  assert.equal(sniffImageType(new TextEncoder().encode("<svg xmlns=")), null);
  assert.equal(sniffImageType(new Uint8Array([0xff, 0xd8])), null);
  const u = imageDataUri(PNG);
  assert.ok(u.ok);
  assert.equal(u.ok && u.uri, `data:image/png;base64,${Buffer.from(PNG).toString("base64")}`);
  assert.deepEqual(imageDataUri(GIF), { ok: false, reason: "wrong_type" });
  assert.deepEqual(imageDataUri(new Uint8Array()), { ok: false, reason: "empty" });
  const big = new Uint8Array(MAX_START_IMAGE_BYTES + 1);
  big.set(JPG);
  assert.deepEqual(imageDataUri(big), { ok: false, reason: "too_large" });
  assert.equal(imageDataUri(big.subarray(0, MAX_START_IMAGE_BYTES)).ok, true, "exactly 8 MB is fine");
  // the stream is cut off once it passes the cap
  let pulled = 0;
  const endless = new ReadableStream<Uint8Array>({ pull: (c) => void (pulled++, c.enqueue(new Uint8Array(1024))) });
  assert.equal(await readCapped(endless, 4096), null);
  assert.ok(pulled < 10);
});

test("start image: a signed link when the storage can make one, else a data URI read from storage; bad images give null", async () => {
  const files: Record<string, Uint8Array> = { "uploads/u/a.png": PNG, "uploads/u/b.gif": GIF, "uploads/u/big.jpg": (() => { const b = new Uint8Array(MAX_START_IMAGE_BYTES + 10); b.set(JPG); return b; })() };
  const opened: string[] = [];
  const blobLike = {
    objectSize: async (k: string) => files[k]?.byteLength ?? null,
    open: async (k: string) => {
      opened.push(k);
      return files[k] ? { stream: new Blob([files[k] as Uint8Array<ArrayBuffer>]).stream(), contentType: "application/octet-stream" } : null;
    },
  };
  assert.equal(await startImageUrl({ ...blobLike, readUrl: async (k, s) => `https://bucket.example/${k}?ttl=${s}` }, "uploads/u/a.png", 3600), "https://bucket.example/uploads/u/a.png?ttl=3600");
  assert.equal(opened.length, 0, "nothing read when a link can be signed");
  assert.equal(await startImageUrl(blobLike, "uploads/u/a.png", 3600), `data:image/png;base64,${Buffer.from(PNG).toString("base64")}`);
  assert.equal(await startImageUrl(blobLike, "uploads/u/b.gif", 3600), null, "wrong type refused");
  assert.equal(await startImageUrl(blobLike, "uploads/u/big.jpg", 3600), null, "over 8 MB refused");
  assert.ok(!opened.includes("uploads/u/big.jpg"), "too large by its stored size: never downloaded");
  assert.equal(await startImageUrl(blobLike, "uploads/u/missing.png", 3600), null);
  // lying about the size doesn't help: the read itself is capped
  const liar = { ...blobLike, objectSize: async () => 10 };
  assert.equal(await startImageUrl(liar, "uploads/u/big.jpg", 3600), null);
});

test("jobs: a start image sent as a data URI goes to the image-to-video model (both tiers take the image's shape)", async () => {
  const uri = `data:image/png;base64,${Buffer.from(PNG).toString("base64")}`;
  const m = memStore([row({ image_key: `uploads/${UID}/refs/a.png`, preset: "dolly_in" })]);
  const { jobs, calls } = jobsWith(m.store, {}, 1_000_000, async () => uri);
  assert.equal((await jobs.submit(m.rows.get(SID)!)).status, "running");
  const sent = JSON.parse(calls[0].slice(calls[0].indexOf("{")));
  assert.match(calls[0], /^submit kling\/v4\/image-to-video /);
  assert.equal(sent.start_image_url, uri);
  assert.equal(sent.aspect_ratio, undefined);
  assert.equal(sent.prompt, composeShotPrompt("a fox", "dolly_in"));
  const u = memStore([row({ tier: "ultra", duration_s: 8, image_key: `uploads/${UID}/refs/a.png` })]);
  const { jobs: ju, calls: cu } = jobsWith(u.store, {}, 1_000_000, async () => uri);
  await ju.submit(u.rows.get(SID)!);
  const su = JSON.parse(cu[0].slice(cu[0].indexOf("{")));
  assert.equal(su.start_image_url, uri);
  assert.equal(su.resolution, "1080p");
  assert.equal(su.aspect_ratio, undefined);
  assert.equal(su.prompt, "a fox", "no preset: the prompt as written");
});
