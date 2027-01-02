import { test } from "node:test";
import assert from "node:assert/strict";
import type { JobRow } from "../src/lib/claude/service.ts";
import { createEpochClient, EpochError, friendlyEpochError, type EpochClient } from "../src/lib/epoch/client.ts";
import { featuresForAccount, parseFeatures, resolveFeatures, type EpochFeature, type FeatureInputs } from "../src/lib/epoch/features.ts";
import { createEpochGen, PREPARING_TIMEOUT_MS, STALE_MS, type GenJob, type GenStore, type StartResult } from "../src/lib/epoch/jobs.ts";
import type { EpochRun } from "../src/lib/epoch/planner.ts";
import { dubTenths, EPOCH_PRICES_CONFIRMED, speechTenths } from "../src/lib/epoch/pricing.ts";
import { displayCredits } from "../src/lib/claude/credits.ts";
import { createEpochRoutes, type RouteDeps } from "../src/lib/epoch/routes.ts";
import { sequentialReader } from "../src/lib/epoch/stream.ts";
import { eventUpdate, signPayload, verifySignature, webhookSecrets } from "../src/lib/epoch/webhook.ts";

// ── feature resolution ──────────────────────────────────────────────────────

const ALL: EpochFeature[] = ["voice", "dub", "lipsync", "languages", "export"];
const base: FeatureInputs = { configured: true, healthy: true, mode: "on", defaults: ALL, override: null, isAdmin: false, pricesConfirmed: true };

test("EPOCH_FEATURES is read leniently: commas or spaces, any case, unknown ignored, empty = none", () => {
  assert.deepEqual(parseFeatures(undefined), []);
  assert.deepEqual(parseFeatures(""), []);
  assert.deepEqual(parseFeatures(" Voice, dub  EXPORT,teleport,voice "), ["voice", "dub", "export"]);
});

test("a feature needs Epoch configured, healthy, a mode other than off, and to be enabled", () => {
  assert.deepEqual(resolveFeatures(base), ALL);
  assert.deepEqual(resolveFeatures({ ...base, configured: false }), []);
  assert.deepEqual(resolveFeatures({ ...base, healthy: false }), []);
  assert.deepEqual(resolveFeatures({ ...base, mode: "off" }), []);
  assert.deepEqual(resolveFeatures({ ...base, mode: "shadow" }), ALL);
  assert.deepEqual(resolveFeatures({ ...base, defaults: [] }), []);
  // the customer's override replaces the default; [] means none for them
  assert.deepEqual(resolveFeatures({ ...base, defaults: [], override: ["export"] }), ["export"]);
  assert.deepEqual(resolveFeatures({ ...base, override: [] }), []);
});

test("dub needs voice and languages; lip sync needs dub", () => {
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["dub", "lipsync"] }), []);
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["voice", "dub", "lipsync"] }), ["voice"]);
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["voice", "languages", "lipsync"] }), ["voice", "languages"]);
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["voice", "languages", "dub"] }), ["voice", "dub", "languages"]);
});

test("the owner has confirmed prices; without that, the billed features would be admin-only", () => {
  assert.equal(EPOCH_PRICES_CONFIRMED, true);
  assert.deepEqual(resolveFeatures({ ...base, pricesConfirmed: false }), ["languages", "export"]);
  assert.deepEqual(resolveFeatures({ ...base, pricesConfirmed: false, isAdmin: true }), ALL);
});

test("without Epoch configured nothing is looked up: no database call, no health check", async () => {
  const lookup = { config: null, defaults: ALL, pricesConfirmed: true, user: async () => assert.fail("no DB call"), healthy: async () => assert.fail("no Epoch call") };
  assert.deepEqual(await featuresForAccount({ id: "u1", isAdmin: true }, lookup), []);
  assert.deepEqual(await featuresForAccount(null, { ...lookup, config: { mode: "on" } }), []);
  // configured, but nothing enabled for this customer: Epoch's health isn't asked either
  let dbCalls = 0;
  const none = { config: { mode: "on" as const }, defaults: [] as EpochFeature[], pricesConfirmed: true, user: async () => (dbCalls++, { mode: null, features: null }), healthy: async () => assert.fail("no Epoch call") };
  assert.deepEqual(await featuresForAccount({ id: "u1", isAdmin: false }, none), []);
  assert.equal(dbCalls, 1);
  // the customer's mode wins over the default; errors (migration not applied) mean no features
  const on = { config: { mode: "off" as const }, defaults: ALL, pricesConfirmed: true, healthy: async () => true };
  assert.deepEqual(await featuresForAccount({ id: "u1", isAdmin: false }, { ...on, user: async () => ({ mode: "shadow", features: ["export"] }) }), ["export"]);
  assert.deepEqual(await featuresForAccount({ id: "u1", isAdmin: false }, { ...on, user: async () => ({ mode: null, features: null }) }), []);
  assert.deepEqual(await featuresForAccount({ id: "u1", isAdmin: false }, { ...on, user: async () => { throw new Error("function server_epoch_user does not exist"); } }), []);
});

// ── pricing ─────────────────────────────────────────────────────────────────

test("prices (approved 2026-11): speech 5 tenths a minute, dub 10, lip sync +20; rounded up to a tenth", () => {
  assert.equal(dubTenths(60, false), 10);
  assert.equal(displayCredits(dubTenths(60, false)), 40, "1 minute of dubbing = 40 display credits");
  assert.equal(dubTenths(60, true), 30);
  assert.equal(displayCredits(dubTenths(60, true)), 120, "1 minute of dubbing with lip sync = 120 display credits");
  assert.equal(dubTenths(61, false), 11);
  assert.equal(dubTenths(30, true), 5 + 10);
  assert.equal(dubTenths(600, true), 300);
  assert.equal(dubTenths(0, true), 0);
  assert.equal(speechTenths("   "), 0);
  assert.equal(speechTenths("Hi there"), 1, "a minimum of a tenth");
  assert.equal(speechTenths("x".repeat(14 * 60)), 5);
  assert.equal(displayCredits(speechTenths("x".repeat(14 * 60))), 20, "a minute of voiceover = 20 display credits");
});

// ── the client ──────────────────────────────────────────────────────────────

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function mockFetch(routes: (c: Call) => Response) {
  const calls: Call[] = [];
  const f = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const headers = Object.fromEntries(Object.entries((init.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]));
    let body: unknown = init.body;
    if (typeof body === "string") body = JSON.parse(body);
    const c = { url: String(input), method: init.method ?? "GET", headers, body };
    calls.push(c);
    return routes(c);
  }) as typeof fetch;
  return { f, calls };
}

const problem = (status: number, code: string, title: string) =>
  new Response(JSON.stringify({ type: `https://epoch.era.ai/problems/${code}`, title, status, code }), { status, headers: { "Content-Type": "application/problem+json" } });

test("client: typed calls for languages, voices, speech, dubs, exports and jobs, as the user, with the service token", async () => {
  const { f, calls } = mockFetch((c) => {
    const u = new URL(c.url);
    if (u.pathname === "/v1/languages") return Response.json({ languages: [{ code: "es", name: "Spanish", dub: true }] });
    if (u.pathname === "/v1/voices/consent-script") return Response.json({ voice_name: "Me", language: "en", script: "say it", challenge: "ch_123456789", expires_at: 1 });
    if (u.pathname === "/v1/voices" && c.method === "POST") return Response.json({ id: 7, voice_name: "Me", language: "en", status: "pending", verified: false, created_at: "x", job_id: "vox_1" }, { status: 202 });
    if (u.pathname === "/v1/voices") return Response.json({ voices: [{ id: 7 }] });
    if (u.pathname === "/v1/voices/7" && c.method === "DELETE") return new Response(null, { status: 204 });
    if (u.pathname === "/v1/voices/7/speech") return Response.json({ job_id: "spk_1", status_url: "/v1/jobs/spk_1", credits: 0.1 }, { status: 202 });
    if (u.pathname === "/v1/assets/as_1/dubs") return Response.json({ job_id: "dub_1", status_url: "/v1/jobs/dub_1", credits: 1.2 }, { status: 202 });
    if (u.pathname === "/v1/timelines/tl_1/exports") return Response.json({ id: "exp_1", timeline_id: "tl_1", state: "queued", progress: 0, error: null }, { status: 202 });
    if (u.pathname === "/v1/exports/exp_1") return Response.json({ id: "exp_1", timeline_id: "tl_1", state: "succeeded", progress: 1, error: null, download_url: "https://r2.example/exp_1.mp4" });
    if (u.pathname === "/v1/jobs/dub_1") return Response.json({ id: "dub_1", kind: "dub", state: "running", progress: 0.4, error: null, result: null });
    if (u.pathname === "/v1/voices/9") return problem(404, "voice_not_found", "No such voice.");
    return new Response("nope", { status: 500 });
  });
  const c = createEpochClient({ url: "https://epoch.test/", token: "svc" }, f);
  assert.deepEqual(await c.languages("u1"), [{ code: "es", name: "Spanish", dub: true }]);
  assert.equal((await c.consentScript("u1", { voiceName: "My voice & co", language: "en" })).challenge, "ch_123456789");
  assert.equal(new URL(calls[1].url).searchParams.get("voice_name"), "My voice & co");
  assert.equal((await c.createVoice("u1", { challenge: "ch_123456789", recordingAssetId: "as_rec" })).job_id, "vox_1");
  assert.deepEqual(calls[2].body, { challenge: "ch_123456789", recording_asset_id: "as_rec" });
  assert.deepEqual(await c.voices("u1"), [{ id: 7 }]);
  assert.equal(await c.deleteVoice("u1", 7), undefined);
  assert.equal(calls[4].method, "DELETE");
  assert.equal((await c.speech("u1", 7, { text: "hola", language: "es", idempotencyKey: "k1" })).job_id, "spk_1");
  assert.deepEqual(calls[5].body, { text: "hola", language: "es", idempotency_key: "k1" });
  await c.dub("u1", "as_1", { voiceId: 7, language: "es", lipsync: true, confirmOwnFace: true });
  assert.deepEqual(calls[6].body, { voice_id: 7, language: "es", lipsync: true, confirm_own_face: true, keep_background: true });
  assert.equal((await c.createExport("u1", "tl_1", { idempotencyKey: "e1" })).id, "exp_1");
  assert.deepEqual(calls[7].body, { idempotency_key: "e1" });
  assert.equal(await c.exportDownloadUrl("u1", "exp_1"), "https://r2.example/exp_1.mp4");
  assert.equal((await c.job("u1", "dub_1")).progress, 0.4);
  for (const call of calls) {
    assert.equal(call.headers.authorization, "Bearer svc");
    assert.equal(call.headers["x-epoch-user"], "u1");
    assert.ok(call.url.startsWith("https://epoch.test/v1/"), call.url);
  }
  // problem+json becomes an EpochError with Epoch's code, and a friendly message
  const e = await c.voice("u1", 9).catch((x) => x);
  assert.ok(e instanceof EpochError);
  assert.equal(e.code, "voice_not_found");
  assert.equal(e.status, 404);
  assert.equal(friendlyEpochError(e), "That voice doesn't exist (or was deleted).");
  assert.match(friendlyEpochError(new EpochError(402, "insufficient_credits", "needs 1.2 credits and you have 0")), /Your credits were not used/);
  assert.match(friendlyEpochError(new EpochError(503, "something_new", "internal detail")), /unavailable right now/);
  assert.doesNotMatch(friendlyEpochError(new EpochError(400, "weird", "secret internal detail")), /secret/);
  assert.match(friendlyEpochError(new Error("socket hang up")), /unavailable/);
});

test("client: an upload without a transcript doesn't send one; a stream is read one part at a time", async () => {
  const { f, calls } = mockFetch((c) => {
    if (c.url.endsWith("/v1/assets/uploads")) return Response.json({ asset_id: "as_r", upload_id: "up", part_size: 4, part_count: 3, parts: [1, 2, 3].map((n) => ({ number: n, url: `https://r2.test/p${n}` })) }, { status: 201 });
    if (c.url.startsWith("https://r2.test/")) return new Response(null, { status: 200, headers: { ETag: `"e${c.url.slice(-1)}"` } });
    if (c.url.endsWith("/complete")) return Response.json({ id: "as_r", status: "processing" });
    return new Response(null, { status: 500 });
  });
  const bytes = new TextEncoder().encode("0123456789");
  let pulls = 0;
  const stream = new ReadableStream<Uint8Array>({ pull(ctl) { const i = pulls++ * 3; if (i >= bytes.length) ctl.close(); else ctl.enqueue(bytes.slice(i, i + 3)); } });
  const c = createEpochClient({ url: "https://epoch.test", token: "svc" }, f);
  await c.upload("u1", { name: "rec.webm", size: 10, contentType: "video/webm", read: sequentialReader(async () => stream) });
  const puts = calls.filter((x) => x.method === "PUT");
  assert.deepEqual(puts.map((p) => new TextDecoder().decode(p.body as Uint8Array)), ["0123", "4567", "89"]);
  const done = calls.at(-1)!;
  assert.deepEqual(done.body, { upload_id: "up", parts: [{ number: 1, etag: "e1" }, { number: 2, etag: "e2" }, { number: 3, etag: "e3" }] });
});

// ── webhook signatures ──────────────────────────────────────────────────────

const SECRET = "whsec_test_secret";
const NOW = 1_800_000_000;
const RAW = JSON.stringify({ id: "evt_1", type: "dub.succeeded", created_at: "x", data: { id: "dub_1", result: { asset_id: "as_9" } } });
const sig = (secret = SECRET, t = NOW, body = RAW) => `t=${t},v1=${signPayload(secret, t, body)}`;

test("webhook signature: valid, tampered, wrong secret, old or future timestamp, malformed, missing", () => {
  assert.deepEqual(verifySignature(RAW, sig(), [SECRET], NOW), { ok: true, t: NOW });
  assert.deepEqual(verifySignature(new TextEncoder().encode(RAW), sig(), [SECRET], NOW), { ok: true, t: NOW }, "raw bytes work too");
  assert.equal(verifySignature(RAW.replace("as_9", "as_8"), sig(), [SECRET], NOW).ok, false, "tampered body");
  assert.deepEqual(verifySignature(RAW, sig("whsec_other"), [SECRET], NOW), { ok: false, code: "invalid_signature" });
  assert.deepEqual(verifySignature(RAW, sig(SECRET, NOW - 301), [SECRET], NOW), { ok: false, code: "timestamp_out_of_range" });
  assert.deepEqual(verifySignature(RAW, sig(SECRET, NOW + 301), [SECRET], NOW), { ok: false, code: "timestamp_out_of_range" });
  assert.equal(verifySignature(RAW, sig(SECRET, NOW - 300), [SECRET], NOW).ok, true, "300 s is still accepted");
  // a signature for another timestamp doesn't verify with this one
  assert.equal(verifySignature(RAW, `t=${NOW},v1=${signPayload(SECRET, NOW - 1, RAW)}`, [SECRET], NOW).ok, false);
  assert.deepEqual(verifySignature(RAW, "t=abc,v1=zz", [SECRET], NOW), { ok: false, code: "malformed_signature" });
  assert.deepEqual(verifySignature(RAW, `v1=${signPayload(SECRET, NOW, RAW)}`, [SECRET], NOW), { ok: false, code: "malformed_signature" });
  assert.deepEqual(verifySignature(RAW, null, [SECRET], NOW), { ok: false, code: "missing_signature" });
  assert.deepEqual(verifySignature(RAW, sig(), [], NOW), { ok: false, code: "no_secret" });
});

test("webhook signature: several v1= (rotation) and several configured secrets", () => {
  const both = `t=${NOW},v1=${signPayload("whsec_old", NOW, RAW)},v1=${signPayload("whsec_new", NOW, RAW)}`;
  assert.equal(verifySignature(RAW, both, ["whsec_new"], NOW).ok, true);
  assert.equal(verifySignature(RAW, both, ["whsec_old"], NOW).ok, true);
  assert.equal(verifySignature(RAW, both, ["whsec_other"], NOW).ok, false);
  assert.equal(verifySignature(RAW, `t=${NOW},v1=${"0".repeat(64)},v1=${signPayload(SECRET, NOW, RAW)}`, [SECRET], NOW).ok, true);
  assert.deepEqual(webhookSecrets(" whsec_a , whsec_b,,"), ["whsec_a", "whsec_b"]);
  assert.equal(verifySignature(RAW, sig("whsec_b"), webhookSecrets("whsec_a,whsec_b"), NOW).ok, true);
});

test("webhook events map to job updates; download links are never taken from events", () => {
  assert.deepEqual(eventUpdate({ id: "e", type: "dub.succeeded", data: { id: "dub_1", result: { asset_id: "as_9" } } }), { epochJobId: "dub_1", status: "succeeded", result: { asset_id: "as_9" }, error: null, progress: 1 });
  assert.equal(eventUpdate({ id: "e", type: "job.failed", data: { id: "spk_1", error: "tts crashed" } })?.status, "failed");
  assert.deepEqual(eventUpdate({ id: "e", type: "export.succeeded", data: { id: "exp_1", download_url: "https://leak" } })?.result, { export_id: "exp_1", render: null });
  assert.equal(eventUpdate({ id: "e", type: "voice.ready", data: { id: 7, job_id: "vox_1" } })?.epochJobId, "vox_1");
  assert.equal(eventUpdate({ id: "e", type: "asset.ready", data: { id: "as_1" } }), null);
  assert.equal(eventUpdate({ id: "e", type: "job.succeeded", data: {} }), null);
});

// ── jobs: polling fallback and background steps ─────────────────────────────

function memStore(seed: GenJob[] = []) {
  const rows = new Map(seed.map((j) => [j.id, { ...j }]));
  const events = new Set<string>();
  const finished: string[] = [];
  let n = 0;
  const store: GenStore & { rows: typeof rows; finished: string[]; charges: number } = {
    rows, finished, charges: 0,
    async start(a): Promise<StartResult> {
      const job = genJob({ id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`, user_id: a.userId, kind: a.kind, status: "preparing", epoch_job_id: null, credits_tenths: a.credits,
                           params: a.params, source_job_id: a.sourceJobId ?? null, voice_id: a.voiceId ?? null, created_at: new Date(T).toISOString(), updated_at: new Date(T).toISOString() }); // prettier-ignore
      rows.set(job.id, job);
      store.charges += a.credits;
      return { ok: true, job };
    },
    async submitted(id, epochJobId) { const r = rows.get(id)!; if (r.status === "preparing") Object.assign(r, { status: "running", epoch_job_id: epochJobId, updated_at: new Date(T).toISOString() }); },
    async finish(id, status, result, error) {
      const r = rows.get(id);
      if (!r) return null;
      if (r.status === "succeeded" || r.status === "failed") return r;
      Object.assign(r, { status, result, error, finished_at: "now" });
      if (status === "failed" && r.credits_tenths) Object.assign(r, { refunded: true });
      finished.push(`${id}:${status}`);
      return r;
    },
    async progress(id, p) { Object.assign(rows.get(id)!, { progress: p }); },
    async get(id, userId) { const r = rows.get(id); return r && r.user_id === userId ? r : null; },
    async list(userId, f) { return [...rows.values()].filter((r) => r.user_id === userId && (!f.sourceJobId || r.source_job_id === f.sourceJobId) && (!f.kind || r.kind === f.kind)); },
    async event(e) {
      if (events.has(e.eventId)) return { duplicate: true, matched: false };
      events.add(e.eventId);
      const r = [...rows.values()].find((x) => x.epoch_job_id === e.epochJobId);
      if (!r || !e.status) return { duplicate: false, matched: false };
      if (e.userId !== null && e.userId !== r.user_id) return { duplicate: false, matched: false, mismatch: true };
      await store.finish(r.id, e.status, e.result, e.error);
      return { duplicate: false, matched: true };
    },
  };
  return store;
}

const T = Date.parse("2026-10-27T12:00:00Z");
function genJob(over: Partial<GenJob> = {}): GenJob {
  return { id: "00000000-0000-4000-8000-0000000000aa", user_id: "alice", kind: "dub", status: "running", epoch_job_id: "dub_1", source_job_id: null, voice_id: 7,
    params: { voiceId: 7, language: "es", lipsync: false, confirmOwnFace: false }, credits_tenths: 2, refunded: false, result: null, error: null, progress: null,
    created_at: new Date(T - 60_000).toISOString(), updated_at: new Date(T - 60_000).toISOString(), finished_at: null, ...over }; // prettier-ignore
}

/** A client where every method is a recorded stub; anything not provided fails the test if called. */
function stubClient(impl: Partial<Record<keyof EpochClient, (...a: never[]) => unknown>> = {}) {
  const calls: string[] = [];
  const client = new Proxy({} as EpochClient, {
    get(_t, name: string) {
      return async (...args: never[]) => {
        calls.push(name);
        const fn = impl[name as keyof EpochClient];
        if (!fn) throw new Error(`unexpected Epoch call: ${name}`);
        return fn(...args);
      };
    },
  });
  return { client, calls };
}

test("polling fallback: Epoch is asked only for a job with no news for a while; 404 fails it (refunded)", async () => {
  const fresh = genJob({ updated_at: new Date(T - STALE_MS + 1000).toISOString() });
  const { client, calls } = stubClient({ job: () => ({ id: "dub_1", kind: "dub", state: "succeeded", progress: 1, error: null, result: { asset_id: "as_9" } }) });
  const store = memStore([genJob()]);
  const gen = createEpochGen({ client, store, footage: async () => null, now: () => T });
  assert.equal((await gen.refresh(fresh)).status, "running");
  assert.deepEqual(calls, [], "recently updated (by a webhook): no call");
  const done = await gen.refresh(genJob());
  assert.equal(done.status, "succeeded");
  assert.deepEqual(done.result, { asset_id: "as_9" });
  assert.deepEqual(calls, ["job"]);
  assert.equal((await gen.refresh(done)).status, "succeeded");
  assert.deepEqual(calls, ["job"], "finished jobs are never polled");

  const lost = stubClient({ job: () => { throw new EpochError(404, "job_not_found", "No such job."); } });
  const s2 = memStore([genJob()]);
  const r = await createEpochGen({ client: lost.client, store: s2, footage: async () => null, now: () => T }).refresh(genJob());
  assert.equal(r.status, "failed");
  assert.equal(r.refunded, true);
  // Epoch briefly down: the job stays as it is
  const down = stubClient({ job: () => { throw new EpochError(503, "down", "down"); } });
  assert.equal((await createEpochGen({ client: down.client, store: memStore([genJob()]), footage: async () => null, now: () => T }).refresh(genJob())).status, "running");
  // a job that never reached Epoch is failed and refunded after the timeout
  const stuck = genJob({ status: "preparing", epoch_job_id: null, created_at: new Date(T - PREPARING_TIMEOUT_MS - 1).toISOString() });
  const s3 = memStore([stuck]);
  assert.equal((await createEpochGen({ client: stubClient().client, store: s3, footage: async () => null, now: () => T }).refresh(stuck)).status, "failed");
});

const TEXT = "Language: en · duration 30.00 s\n[0.00–2.00] Hello@0.00 world@1.00";
function claudeJob(over: Partial<JobRow> = {}): JobRow {
  return {
    id: "00000000-0000-4000-8000-000000000001", user_id: "alice", kind: "caption_only", job_type: "export", parent_job_id: null, routed_model: "claude-haiku-5-5",
    model: "claude-haiku-5-5", status: "succeeded", low_balance: false, queued_reason: null, credits_tenths: 10, refunded: false, est_cost_usd: 0, cost_usd: null,
    input: { kind: "caption_only", type: "export", prompt: "captions", transcript: TEXT, media: { key: "uploads/alice/a.mp4" } },
    output: "{}", error: null, created_at: "2026-10-27T00:00:00Z", started_at: null, finished_at: null, ...over,
  }; // prettier-ignore
}

test("dub background step: reuses the asset Epoch planned from, else uploads the footage; failures refund", async () => {
  const run: EpochRun = { job_id: claudeJob().id, user_id: "alice", mode: "on", status: "ok", used: true, epoch_asset_id: "as_planned", epoch_timeline_id: "tl_1" };
  const ok = stubClient({ asset: () => ({ id: "as_planned", status: "ready" }), dub: () => ({ job_id: "dub_9", status_url: "", credits: 0 }) });
  const store = memStore([genJob({ status: "preparing", epoch_job_id: null })]);
  const gen = createEpochGen({ client: ok.client, store, footage: async () => assert.fail("no upload needed") });
  await gen.runDub(store.rows.get(genJob().id)!, claudeJob(), run);
  assert.deepEqual(ok.calls, ["asset", "dub"]);
  assert.equal(store.rows.get(genJob().id)!.epoch_job_id, "dub_9");

  // someone else's run (or none): the footage is uploaded with Era's transcript
  const up = stubClient({ upload: () => ({ id: "as_new", status: "processing" }), waitReady: () => ({ id: "as_new", status: "ready" }), dub: () => ({ job_id: "dub_10", status_url: "", credits: 0 }) });
  const s2 = memStore([genJob({ status: "preparing", epoch_job_id: null })]);
  await createEpochGen({ client: up.client, store: s2, footage: async () => ({ name: "a.mp4", size: 1, contentType: "video/mp4", read: async () => new Uint8Array(1) }) })
    .runDub(s2.rows.get(genJob().id)!, claudeJob(), { ...run, user_id: "mallory" });
  assert.deepEqual(up.calls, ["upload", "waitReady", "dub"]);

  const bad = stubClient({ asset: () => ({ id: "as_planned", status: "ready" }), dub: () => { throw new EpochError(422, "needs_brain", "Translating needs the brain"); } });
  const s3 = memStore([genJob({ status: "preparing", epoch_job_id: null })]);
  await createEpochGen({ client: bad.client, store: s3, footage: async () => null }).runDub(s3.rows.get(genJob().id)!, claudeJob(), run);
  const failed = s3.rows.get(genJob().id)!;
  assert.equal(failed.status, "failed");
  assert.equal(failed.refunded, true);
  assert.match(failed.error!, /Translating this footage isn't available yet/);
});

// ── routes: gating and ownership ────────────────────────────────────────────

function routes(opts: Partial<Omit<RouteDeps, "features" | "store">> & { features?: EpochFeature[]; who?: string | null; impl?: Parameters<typeof stubClient>[0]; store?: ReturnType<typeof memStore> } = {}) {
  const { features, who: whoOpt, impl, store: storeOpt, ...over } = opts;
  const { client, calls } = stubClient(impl ?? {});
  const store = storeOpt ?? memStore();
  const jobs = new Map<string, JobRow>([[claudeJob().id, claudeJob()]]);
  const later: (() => Promise<void>)[] = [];
  const who = whoOpt === undefined ? "alice" : whoOpt;
  const deps: RouteDeps = {
    account: async () => (who ? { id: who, isAdmin: false } : null),
    features: async () => features ?? ALL,
    client,
    store,
    gen: createEpochGen({ client, store, footage: async () => null, now: () => T }),
    claudeJob: async (id, userId) => { const j = jobs.get(id); return j && j.user_id === userId ? j : null; },
    thread: async (id, userId) => [...jobs.values()].filter((j) => j.user_id === userId && (j.id === id || j.parent_job_id === id)),
    run: async () => ({ job_id: claudeJob().id, user_id: "alice", mode: "on", status: "ok", used: true, epoch_asset_id: "as_planned", epoch_timeline_id: "tl_1" }),
    later: (fn) => void later.push(fn),
    webhookSecrets: () => [SECRET],
    nowSeconds: () => NOW,
    ...over,
  };
  return { r: createEpochRoutes(deps), calls, store, later };
}

const req = (path: string, init: RequestInit = {}) => new Request(`https://era.test${path}`, init);
const post = (path: string, body: unknown, headers: Record<string, string> = {}) => req(path, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

test("routes: a feature that isn't available answers 404 and nothing reaches Epoch; signed out is 401", async () => {
  const { r, calls, store } = routes({ features: [] });
  for (const res of [
    await r.languages(req("/api/epoch/languages")),
    await r.consentScript(req("/api/epoch/voices/consent-script?name=Me")),
    await r.listVoices(req("/api/epoch/voices")),
    await r.createVoice(req("/api/epoch/voices", { method: "POST", body: "x", headers: { "Content-Type": "audio/webm", "X-Voice-Challenge": "ch_1234567890" } })),
    await r.deleteVoice(req("/api/epoch/voices/7", { method: "DELETE" }), "7"),
    await r.speech(post("/api/epoch/voices/7/speech", { text: "hi", language: "en" }), "7"),
    await r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "es" })),
    await r.createExport(post("/api/epoch/exports", { jobId: claudeJob().id })),
    await r.listJobs(req(`/api/epoch/jobs?sourceJobId=${claudeJob().id}`)),
  ]) assert.equal(res.status, 404);
  assert.deepEqual(calls, []);
  assert.equal(store.charges, 0);
  // export on, voice off: voice routes still 404
  const partial = routes({ features: ["export"] });
  assert.equal((await partial.r.listVoices(req("/api/epoch/voices"))).status, 404);
  assert.deepEqual(partial.calls, []);
  const out = routes({ who: null });
  assert.equal((await out.r.listVoices(req("/api/epoch/voices"))).status, 401);
  assert.deepEqual(out.calls, []);
  // cross-site writes are refused before anything else
  const x = routes();
  assert.equal((await x.r.deleteVoice(req("/api/epoch/voices/7", { method: "DELETE", headers: { Origin: "https://evil.test" } }), "7")).status, 403);
  assert.deepEqual(x.calls, []);
});

test("routes: Epoch is always called as the signed-in customer, whatever the request says", async () => {
  const seen: string[] = [];
  const { r } = routes({ impl: { voices: (u: never) => (seen.push(u), []), deleteVoice: (u: never) => (seen.push(u), undefined), voice: (u: never) => (seen.push(u), { id: 7, verified: true }) } });
  await r.listVoices(req("/api/epoch/voices?user=bob", { headers: { "X-Epoch-User": "bob" } }));
  await r.deleteVoice(req("/api/epoch/voices/7", { method: "DELETE", headers: { "X-Epoch-User": "bob" } }), "7");
  await r.getVoice(req("/api/epoch/voices/7"), "7");
  assert.deepEqual(seen, ["alice", "alice", "alice"]);
  // Bob's voice id read as Alice: Epoch scopes voices per user and answers 404
  const other = routes({ impl: { voice: () => { throw new EpochError(404, "voice_not_found", "No such voice."); } } });
  assert.equal((await other.r.getVoice(req("/api/epoch/voices/99"), "99")).status, 404);
  assert.equal((await other.r.getVoice(req("/api/epoch/voices/abc"), "abc")).status, 404);
});

test("routes: one customer can't read, download or dub/export from another's jobs", async () => {
  const store = memStore([genJob({ status: "succeeded", result: { asset_id: "as_9" }, finished_at: "x" })]);
  const bob = routes({ who: "bob", store });
  assert.equal((await bob.r.getJob(req("/api/epoch/jobs/x"), genJob().id)).status, 404);
  assert.equal((await bob.r.download(req("/api/epoch/jobs/x/download"), genJob().id)).status, 404);
  assert.equal((await bob.r.listJobs(req(`/api/epoch/jobs?sourceJobId=${claudeJob().id}`))).status, 404);
  assert.equal((await bob.r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "es" }))).status, 404);
  assert.equal((await bob.r.createExport(post("/api/epoch/exports", { jobId: claudeJob().id }))).status, 404);
  assert.deepEqual(bob.calls, []);
  assert.equal(store.charges, 0);
  // Alice can
  const alice = routes({ store, impl: { asset: () => ({ id: "as_9", status: "ready", derived: { proxy: "https://r2.test/proxy.mp4" } }) } });
  const res = await alice.r.download(req("/api/epoch/jobs/x/download"), genJob().id);
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://r2.test/proxy.mp4");
});

test("routes: a dub is charged once, run after the response, and lip sync needs the consent box", async () => {
  const impl = { languages: () => [{ code: "es", name: "Spanish", dub: true, lip_sync: true }], voice: () => ({ id: 7, verified: true }) };
  const noBox = routes({ impl });
  const refused = await noBox.r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "es", lipsync: true }));
  assert.equal(refused.status, 422);
  assert.equal(((await refused.json()) as { code: string }).code, "confirm_own_face");
  assert.deepEqual(noBox.calls, []);
  assert.equal(noBox.store.charges, 0);

  const noLip = routes({ impl, features: ["voice", "dub", "languages"] });
  assert.equal((await noLip.r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "es", lipsync: true, confirmOwnFace: true }))).status, 403);

  const { r, store, later, calls } = routes({ impl: { ...impl, asset: () => ({ id: "as_planned", status: "ready" }), dub: () => ({ job_id: "dub_77", status_url: "", credits: 0 }) } });
  const res = await r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "es", lipsync: true, confirmOwnFace: true }));
  assert.equal(res.status, 202);
  const job = ((await res.json()) as { job: { id: string; credits: number; status: string } }).job;
  assert.equal(job.credits, 60, "30 s: 5 tenths for the voice + 10 for lip sync = 15 tenths = 60 display credits");
  assert.equal(job.status, "preparing");
  assert.deepEqual(calls, ["languages", "voice"], "the dub itself starts after the response");
  await later[0]();
  assert.equal(store.rows.get(job.id)!.epoch_job_id, "dub_77");
  assert.deepEqual(store.rows.get(job.id)!.params, { voiceId: 7, language: "es", lipsync: true, confirmOwnFace: true, seconds: 30 });
  // a language Epoch can't dub into is refused before charging
  const before = store.charges;
  assert.equal((await r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "xx" }))).status, 422);
  assert.equal(store.charges, before);
});

test("routes: export through Epoch only for the latest plan Epoch made; one export per plan", async () => {
  const { r, calls } = routes({ impl: { createExport: () => ({ id: "exp_1", timeline_id: "tl_1", state: "queued", progress: 0, error: null }) } });
  const res = await r.createExport(post("/api/epoch/exports", { jobId: claudeJob().id }));
  assert.equal(res.status, 202);
  const again = await r.createExport(post("/api/epoch/exports", { jobId: claudeJob().id }));
  assert.equal(again.status, 200, "the open export is returned");
  assert.deepEqual(calls, ["createExport"]);
  // a plan Claude made (no Epoch run used for it) can't be exported with Epoch
  const claudeMade = routes({ run: async () => null });
  assert.equal((await claudeMade.r.createExport(post("/api/epoch/exports", { jobId: claudeJob().id }))).status, 409);
  assert.deepEqual(claudeMade.calls, []);
});

test("routes: a cinematic edit's finished video comes from Era's engine (engineFirst); other styles don't", async () => {
  const cinematic = claudeJob({ input: { ...claudeJob().input, prompt: "a cinematic complex edit" } });
  const withJob = (j: JobRow) => routes({ claudeJob: async (id, userId) => (id === j.id && j.user_id === userId ? j : null), thread: async () => [j] });
  const cin = (await (await withJob(cinematic).r.listJobs(req(`/api/epoch/jobs?sourceJobId=${cinematic.id}`))).json()) as { canExport: boolean; engineFirst: boolean };
  assert.equal(cin.canExport, true);
  assert.equal(cin.engineFirst, true);
  const picked = claudeJob({ input: { ...claudeJob().input, epoch: { style: "cinematic_light" } } });
  assert.equal(((await (await withJob(picked).r.listJobs(req(`/api/epoch/jobs?sourceJobId=${picked.id}`))).json()) as { engineFirst: boolean }).engineFirst, true);
  const plain = (await (await withJob(claudeJob()).r.listJobs(req(`/api/epoch/jobs?sourceJobId=${claudeJob().id}`))).json()) as { engineFirst: boolean };
  assert.equal(plain.engineFirst, false);
  // a plan Claude made can't be exported with the engine, so it is never engine-first
  const claudeMade = routes({ run: async () => null, claudeJob: async () => cinematic, thread: async () => [cinematic] });
  assert.equal(((await (await claudeMade.r.listJobs(req(`/api/epoch/jobs?sourceJobId=${cinematic.id}`))).json()) as { engineFirst: boolean }).engineFirst, false);
});

test("webhook route: verified, idempotent on the event id, and off without a secret", async () => {
  const store = memStore([genJob()]);
  const { r } = routes({ store });
  const deliver = (body = RAW, signature = sig(SECRET, NOW, body), id = "evt_1") =>
    r.webhook(req("/api/epoch/webhook", { method: "POST", body, headers: { "Epoch-Signature": signature, "Epoch-Event-Id": id, "Content-Type": "application/json" } }));
  assert.equal((await deliver(RAW, sig("whsec_wrong"))).status, 400);
  assert.equal((await deliver(RAW.replace("as_9", "as_X"), sig())).status, 400, "tampered");
  assert.equal((await deliver(RAW, sig(SECRET, NOW - 600))).status, 400, "old");
  assert.equal(store.rows.get(genJob().id)!.status, "running", "nothing applied from refused deliveries");
  const ok = await deliver();
  assert.deepEqual(await ok.json(), { ok: true, duplicate: false, matched: true });
  assert.equal(store.rows.get(genJob().id)!.status, "succeeded");
  const replay = await deliver();
  assert.equal(replay.status, 200);
  assert.deepEqual(await replay.json(), { ok: true, duplicate: true, matched: false });
  assert.equal((await deliver(RAW, sig(), "evt_other")).status, 400, "header and body ids must match");
  const off = routes({ webhookSecrets: () => [] });
  assert.equal((await off.r.webhook(req("/api/epoch/webhook", { method: "POST", body: RAW, headers: { "Epoch-Signature": sig() } }))).status, 404);
  // the database being down makes Epoch retry later (5xx), it isn't swallowed
  const broken = routes({ store: { ...memStore(), event: async () => { throw new Error("db down"); } } as never });
  assert.equal((await broken.r.webhook(req("/api/epoch/webhook", { method: "POST", body: RAW, headers: { "Epoch-Signature": sig() } }))).status, 500);
});

test("webhook route: the event's user_id is only a cross-check; a mismatch is never applied to another user's job", async () => {
  const seen: (string | null)[] = [];
  const store = memStore([genJob()]);
  const real = store.event.bind(store);
  store.event = async (e) => (seen.push(e.userId), real(e));
  const { r } = routes({ store });
  const send = (body: string) => r.webhook(req("/api/epoch/webhook", { method: "POST", body, headers: { "Epoch-Signature": sig(SECRET, NOW, body) } }));
  // Epoch says the job is Bob's, but Era's row for dub_1 is Alice's: nothing changes for anyone
  const forged = JSON.stringify({ id: "evt_m", type: "job.failed", user_id: "bob", data: { id: "dub_1", error: "x" } });
  assert.deepEqual(await (await send(forged)).json(), { ok: true, duplicate: false, matched: false });
  assert.equal(store.rows.get(genJob().id)!.status, "running");
  assert.equal(store.rows.get(genJob().id)!.refunded, false);
  // the owner's own id applies; a malformed user_id is ignored (not used for anything)
  const right = JSON.stringify({ id: "evt_ok", type: "dub.succeeded", user_id: "alice", data: { id: "dub_1", result: { asset_id: "as_9" } } });
  assert.deepEqual(await (await send(right)).json(), { ok: true, duplicate: false, matched: true });
  await send(JSON.stringify({ id: "evt_odd", type: "asset.ready", user_id: "../../etc", data: { id: "as_1" } }));
  assert.deepEqual(seen, ["bob", "alice", null]);
});

test("audio route: only the owner's finished speech, with the voice feature; a fresh link each time, never stored", async () => {
  const speech = genJob({ kind: "speech", status: "succeeded", epoch_job_id: "spk_1", result: { asset_id: "as_sp" }, finished_at: "x" });
  let n = 0;
  const impl = { asset: () => ({ id: "as_sp", status: "ready", download_url: `https://r2.test/speech.wav?sig=${++n}` }) };
  const alice = routes({ store: memStore([speech]), impl });
  const first = await alice.r.audio(req("/api/epoch/jobs/x/audio"), speech.id);
  assert.equal(first.status, 302);
  assert.equal(first.headers.get("location"), "https://r2.test/speech.wav?sig=1");
  assert.equal(first.headers.get("cache-control"), "private, no-store");
  assert.equal((await alice.r.audio(req("/api/epoch/jobs/x/audio"), speech.id)).headers.get("location"), "https://r2.test/speech.wav?sig=2", "asked again on every play");
  assert.ok(!JSON.stringify([...alice.store.rows.values()]).includes("r2.test"), "the link is never stored");

  const bob = routes({ who: "bob", store: memStore([speech]), impl });
  assert.equal((await bob.r.audio(req("/api/epoch/jobs/x/audio"), speech.id)).status, 404);
  assert.deepEqual(bob.calls, []);
  const off = routes({ store: memStore([speech]), impl, features: ["export"] });
  assert.equal((await off.r.audio(req("/api/epoch/jobs/x/audio"), speech.id)).status, 404);
  assert.deepEqual(off.calls, []);
  const out = routes({ who: null, store: memStore([speech]), impl });
  assert.equal((await out.r.audio(req("/api/epoch/jobs/x/audio"), speech.id)).status, 401);
  // a dub job isn't served as audio
  const dub = routes({ store: memStore([genJob({ status: "succeeded", result: { asset_id: "as_9" }, finished_at: "x" })]), impl });
  assert.equal((await dub.r.audio(req("/api/epoch/jobs/x/audio"), genJob().id)).status, 404);
});

test("routes: plan gating — voice from Scene, dubbing from Sequence, lip sync from Feature; admins are never gated", async () => {
  const impl = { languages: () => [{ code: "es", name: "Spanish", dub: true, lip_sync: true }], voice: () => ({ id: 7, verified: true }), asset: () => ({ id: "as_planned", status: "ready" }), dub: () => ({ job_id: "dub_1", status_url: "", credits: 0 }) };
  const speak = (r: ReturnType<typeof routes>["r"]) => r.speech(post("/api/epoch/voices/7/speech", { text: "hi", language: "en" }), "7");
  // A fresh customer per case, so the per-customer rate limit of the earlier tests doesn't interfere.
  let n = 0;
  const as = (plan: string | null, account?: { isAdmin: boolean; unlimited?: boolean }) => {
    const id = `gate-${++n}`;
    return routes({ impl, who: id, plan: async () => plan, claudeJob: async () => ({ ...claudeJob(), user_id: id }), ...(account ? { account: async () => ({ id, ...account }) } : {}) });
  };
  const dub = (r: ReturnType<typeof routes>["r"], lipsync = false) => r.dub(post("/api/epoch/dubs", { jobId: claudeJob().id, voiceId: 7, language: "es", lipsync, confirmOwnFace: lipsync }));

  const take = as("take");
  const refused = await speak(take.r);
  assert.equal(refused.status, 403);
  const body = (await refused.json()) as { code: string; plan: string; error: string };
  assert.equal(body.code, "plan_upgrade_required");
  assert.equal(body.plan, "scene");
  assert.match(body.error, /Scene and above/);
  assert.equal((await dub(take.r)).status, 403);
  assert.equal(take.store.charges, 0);
  assert.deepEqual(take.calls, [], "nothing reaches Epoch");

  const scene = as("scene");
  assert.notEqual((await speak(scene.r)).status, 403);
  assert.equal((await dub(scene.r)).status, 403);

  const sequence = as("sequence");
  assert.equal((await dub(sequence.r)).status, 202);
  const lip = await dub(as("sequence").r, true);
  assert.equal(lip.status, 403);
  assert.equal(((await lip.json()) as { plan: string }).plan, "feature");
  assert.equal((await dub(as("feature").r, true)).status, 202);

  const admin = as(null, { isAdmin: true });
  assert.equal((await dub(admin.r, true)).status, 202);
  const unlimited = as(null, { isAdmin: false, unlimited: true });
  assert.equal((await dub(unlimited.r, true)).status, 202);
});
