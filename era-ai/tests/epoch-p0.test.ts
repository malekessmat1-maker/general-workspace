import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { epochAuthHeaders, SERVICE_TOKEN_MAX_S, signServiceToken, signingKey } from "../src/lib/epoch/auth.ts";
import { createEpochClient, EPOCH_HEALTH_USER } from "../src/lib/epoch/client.ts";
import { createEpochShotClient, EPOCH_SHOT_USER } from "../src/lib/premium/epoch-video.ts";
import { onCloudflareRuntime, studioAccess, studioSwitchOn } from "../src/lib/epoch-studio-gate.ts";
import { browserMediaUrl, customerCredit, fetchMedia, IMAGE_UPSTREAM_HOSTS, parseImageQuery, proxyImage } from "../src/lib/media/proxy.ts";
import { mediaImagePath } from "../src/lib/media/urls.ts";
import { createVoiceoverHandler, VOICEOVER_PER_MINUTE, type VoiceoverDeps } from "../src/lib/voice/voiceover-handler.ts";
import { speechTenths } from "../src/lib/epoch/pricing.ts";
import type { GenJob, StartResult } from "../src/lib/epoch/jobs.ts";

// ── 1. signed per-user service tokens ────────────────────────────────────────────────────────────────────────────

/** Epoch's verifier (epoch.api.auth.verify_service_token), re-implemented independently with node:crypto. */
function verify(token: string, key: string, now: number): Record<string, unknown> | null {
  const prefix = "est1.";
  if (!token.startsWith(prefix) || token.length > 1024) return null;
  const parts = token.slice(prefix.length).split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const want = createHmac("sha256", key).update(prefix + body).digest("base64url");
  if (want.length !== sig.length || !timingSafeEqual(Buffer.from(want), Buffer.from(sig))) return null;
  let claims: Record<string, unknown>;
  try {
    claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const { u, t, iat, exp, aud } = claims as { u: unknown; t: unknown; iat: unknown; exp: unknown; aud: unknown };
  if (aud !== "epoch" || typeof u !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(u) || typeof t !== "string" || t.length > 20) return null;
  if (!Number.isInteger(iat) || !Number.isInteger(exp) || (exp as number) - (iat as number) > 600) return null;
  if ((exp as number) < now - 30 || (iat as number) > now + 30) return null;
  return claims;
}

const KEY = "k".repeat(40);
const NOW = 1_800_000_000;

test("a signed token has Epoch's exact shape and verifies with Epoch's algorithm", async () => {
  const token = await signServiceToken(KEY, "3f2a9c1e-0b7d-4e55-9a1c-2d3e4f5a6b7c", { tier: "scene", nowS: NOW });
  assert.match(token, /^est1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.ok(!token.includes("="), "base64url without padding");
  const body = token.split(".")[1];
  // compact JSON, keys in Python's order: what json.dumps(..., separators=(",", ":")) makes
  assert.equal(Buffer.from(body, "base64url").toString(), `{"u":"3f2a9c1e-0b7d-4e55-9a1c-2d3e4f5a6b7c","t":"scene","iat":${NOW},"exp":${NOW + 300},"aud":"epoch"}`);
  assert.deepEqual(verify(token, KEY, NOW), { u: "3f2a9c1e-0b7d-4e55-9a1c-2d3e4f5a6b7c", t: "scene", iat: NOW, exp: NOW + 300, aud: "epoch" });
  // default tier, and expired later
  const plain = await signServiceToken(KEY, "era-health", { nowS: NOW });
  assert.equal(verify(plain, KEY, NOW)?.t, "take");
  assert.equal(verify(plain, KEY, NOW + 300 + 31), null);
  // a lifetime longer than Epoch accepts is capped
  const long = await signServiceToken(KEY, "u1", { nowS: NOW, ttlS: 10_000 });
  const c = verify(long, KEY, NOW)!;
  assert.equal((c.exp as number) - (c.iat as number), SERVICE_TOKEN_MAX_S);
});

test("cross-check vector: byte-identical to Epoch's Python sign_service_token('k'*40, uid, 'scene', now=1800000000)", async () => {
  const fromPython =
    "est1.eyJ1IjoiM2YyYTljMWUtMGI3ZC00ZTU1LTlhMWMtMmQzZTRmNWE2YjdjIiwidCI6InNjZW5lIiwiaWF0IjoxODAwMDAwMDAwLCJleHAiOjE4MDAwMDAzMDAsImF1ZCI6ImVwb2NoIn0.H5Du5-Bt7TcnC4JGasrWDb2pSAfgTLvjeAWT9H8eSD8";
  assert.equal(await signServiceToken(KEY, "3f2a9c1e-0b7d-4e55-9a1c-2d3e4f5a6b7c", { tier: "scene", nowS: NOW }), fromPython);
});

test("a tampered or wrongly keyed token doesn't verify", async () => {
  const token = await signServiceToken(KEY, "user_a", { nowS: NOW });
  const [, body, sig] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ u: "user_b", t: "studio", iat: NOW, exp: NOW + 300, aud: "epoch" })).toString("base64url");
  assert.equal(verify(`est1.${forged}.${sig}`, KEY, NOW), null, "other claims, old signature");
  const flipped = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
  assert.equal(verify(`est1.${body}.${flipped}`, KEY, NOW), null, "changed signature");
  assert.equal(verify(token, "x".repeat(40), NOW), null, "other key");
  await assert.rejects(() => signServiceToken(KEY, "bad user!", { nowS: NOW }));
  await assert.rejects(() => signServiceToken("", "u1", { nowS: NOW }));
});

test("headers: shared token + X-Epoch-User unless EPOCH_SIGNED_TOKENS=1; signing key falls back to the service token", async () => {
  const legacy = await epochAuthHeaders("user_a", { token: "svc", env: {} });
  assert.deepEqual(legacy, { Authorization: "Bearer svc", "X-Epoch-User": "user_a" });
  assert.deepEqual(await epochAuthHeaders("user_a", { token: "svc", env: { EPOCH_SIGNED_TOKENS: "true" } }), legacy, "only the exact value 1 turns it on");

  const signed = await epochAuthHeaders("user_a", { token: "svc", env: { EPOCH_SIGNED_TOKENS: "1", EPOCH_SERVICE_SIGNING_KEY: KEY }, nowS: NOW });
  const bearer = signed.Authorization.replace(/^Bearer /, "");
  assert.equal(verify(bearer, KEY, NOW)?.u, "user_a");
  assert.equal(signed["X-Epoch-User"], "user_a");

  assert.equal(signingKey({ EPOCH_SERVICE_TOKEN: " tok " }), "tok");
  assert.equal(signingKey({ EPOCH_SERVICE_TOKEN: "tok", EPOCH_SERVICE_SIGNING_KEY: "sig" }), "sig");
  const fallback = await epochAuthHeaders("user_a", { token: "tok", env: { EPOCH_SIGNED_TOKENS: "1", EPOCH_SERVICE_TOKEN: "tok" }, nowS: NOW });
  assert.ok(verify(fallback.Authorization.slice(7), "tok", NOW));
});

type Seen = { url: string; headers: Record<string, string> };
function recorder(answer: (url: string) => Response) {
  const seen: Seen[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    seen.push({ url, headers: { ...((init?.headers ?? {}) as Record<string, string>) } });
    return answer(url);
  }) as typeof fetch;
  return { seen, f };
}

test("the Epoch client and the premium-shot client send the helper's headers", async () => {
  const env = { EPOCH_SIGNED_TOKENS: "1", EPOCH_SERVICE_SIGNING_KEY: KEY };
  const r = recorder(() => Response.json({ languages: [] }));
  await createEpochClient({ url: "https://epoch.test", token: "svc", env, tier: "scene" }, r.f).languages("cust_1");
  const claims = verify(r.seen[0].headers.Authorization.slice(7), KEY, Math.trunc(Date.now() / 1000));
  assert.equal(claims?.u, "cust_1");
  assert.equal(claims?.t, "scene");

  const legacy = recorder(() => Response.json({ languages: [] }));
  await createEpochClient({ url: "https://epoch.test", token: "svc", env: {} }, legacy.f).languages("cust_1");
  assert.equal(legacy.seen[0].headers.Authorization, "Bearer svc");
  assert.equal(legacy.seen[0].headers["X-Epoch-User"], "cust_1");

  const shots = recorder(() => Response.json({ state: "running" }));
  await createEpochShotClient({ url: "https://epoch.test", token: "svc", env }, shots.f).status("https://epoch.test/v1/jobs/job_1").catch(() => undefined);
  assert.equal(verify(shots.seen[0].headers.Authorization.slice(7), KEY, Math.trunc(Date.now() / 1000))?.u, EPOCH_SHOT_USER);
});

test("every Era→Epoch call site builds its headers with the shared helper", () => {
  for (const file of ["src/lib/epoch/client.ts", "src/lib/premium/epoch-video.ts", "src/lib/epoch-studio.ts"]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.ok(src.includes("epochAuthHeaders"), `${file} uses epochAuthHeaders`);
    assert.ok(!/Bearer \$\{(cfg\.token|process\.env\.EPOCH_SERVICE_TOKEN)/.test(src), `${file} builds no bearer of its own`);
  }
});

// ── 2. deep health ───────────────────────────────────────────────────────────────────────────────────────────────

test("health asks /v1/health/deep with the service credentials; a refused token is unhealthy", async () => {
  const ok = recorder(() => Response.json({ ok: true, auth: { as: "service" } }));
  const c = createEpochClient({ url: "https://epoch.test/", token: "svc", env: {} }, ok.f);
  assert.deepEqual(await c.deepHealth(), { healthy: true, authVerified: true, status: 200 });
  assert.equal(ok.seen[0].url, "https://epoch.test/v1/health/deep");
  assert.equal(ok.seen[0].headers.Authorization, "Bearer svc");
  assert.equal(ok.seen[0].headers["X-Epoch-User"], EPOCH_HEALTH_USER);
  assert.equal(await c.health(), true);

  const refused = recorder((u) => (u.endsWith("/v1/health") ? Response.json({ ok: true }) : Response.json({ code: "invalid_service_token" }, { status: 401 })));
  const r = createEpochClient({ url: "https://epoch.test", token: "drifted", env: {} }, refused.f);
  assert.deepEqual(await r.deepHealth(), { healthy: false, authVerified: false, status: 401 });
  assert.equal(await r.health(), false, "the plain /v1/health being up doesn't hide token drift");
  assert.equal(refused.seen.length, 2);

  const storageDown = recorder(() => Response.json({ ok: false }));
  assert.equal(await createEpochClient({ url: "https://epoch.test", token: "svc", env: {} }, storageDown.f).health(), false);

  const down = (async () => {
    throw new TypeError("fetch failed");
  }) as typeof fetch;
  assert.deepEqual(await createEpochClient({ url: "https://epoch.test", token: "svc", env: {} }, down).deepHealth(), { healthy: false, authVerified: false, status: null });
});

test("an older Epoch without /v1/health/deep: healthy only if /v1/health is, flagged auth unverified", async () => {
  const warn = console.warn;
  const warned: unknown[] = [];
  console.warn = (...a: unknown[]) => void warned.push(a);
  try {
    const old = recorder((u) => (u.endsWith("/deep") ? new Response("not found", { status: 404 }) : Response.json({ ok: true })));
    const c = createEpochClient({ url: "https://epoch.test", token: "svc", env: {} }, old.f);
    assert.deepEqual(await c.deepHealth(), { healthy: true, authVerified: false, status: 404 });
    assert.deepEqual(old.seen.map((s) => s.url), ["https://epoch.test/v1/health/deep", "https://epoch.test/v1/health"]);
    assert.match(String((warned[0] as unknown[])[0]), /auth unverified/);

    const oldDown = recorder((u) => (u.endsWith("/deep") ? new Response("", { status: 404 }) : new Response("", { status: 503 })));
    assert.equal(await createEpochClient({ url: "https://epoch.test", token: "svc", env: {} }, oldDown.f).health(), false);
  } finally {
    console.warn = warn;
  }
});

// ── 3. /api/generate-voiceover ───────────────────────────────────────────────────────────────────────────────────

function job(over: Partial<GenJob> = {}): GenJob {
  return {
    id: "job_1", user_id: "cust_1", kind: "speech", status: "preparing", epoch_job_id: null, source_job_id: null, voice_id: null, params: {},
    credits_tenths: 3, refunded: false, result: null, error: null, progress: null, created_at: "", updated_at: "", finished_at: null, ...over,
  };
}

function voiceoverDeps(over: Partial<VoiceoverDeps> = {}) {
  const starts: Parameters<VoiceoverDeps["store"]["start"]>[0][] = [];
  const finishes: [string, string, unknown, string | null][] = [];
  const voiced: string[] = [];
  const puts: string[] = [];
  const hits = new Map<string, number>();
  const deps: VoiceoverDeps = {
    planGate: async () => null,
    account: async () => ({ id: "cust_1", isAdmin: false }),
    features: async () => ["voice"],
    rateLimit: (key, max) => {
      const n = (hits.get(key) ?? 0) + 1;
      hits.set(key, n);
      return { ok: n <= max, retryAfter: 30 };
    },
    store: {
      start: async (a) => {
        starts.push(a);
        return { ok: true, job: job({ credits_tenths: a.credits }) } as StartResult;
      },
      finish: async (id, status, result, error) => {
        finishes.push([id, status, result, error]);
        return null;
      },
    },
    voiceover: async (_u, r) => {
      voiced.push(r.text);
      return { bytes: new Uint8Array([1, 2, 3]), contentType: "audio/wav", seconds: 2.5, words: [{ word: "Hi", start: 0, end: 0.4 }], style: null };
    },
    voiceId: (v) => v ?? "nova",
    detectLanguage: () => "en",
    storage: () => ({ put: async (key) => void puts.push(key) }),
    storageKey: (u, v) => `results/${u}/voiceovers/${v}.wav`,
    ...over,
  };
  return { deps, starts, finishes, voiced, puts };
}

const post = (body: unknown) => new Request("https://era.test/api/generate-voiceover", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const SCRIPT = "Hello there, this is a test of Era's voice.";

test("voiceover: needs the customer's resolved Epoch voice feature; nothing is charged or made without it", async () => {
  const t = voiceoverDeps({ features: async () => ["editing", "export"] });
  const res = await createVoiceoverHandler(t.deps)(post({ text: SCRIPT }));
  assert.equal(res.status, 404);
  assert.equal(t.starts.length, 0);
  assert.equal(t.voiced.length, 0);

  const anon = voiceoverDeps({ account: async () => null });
  assert.equal((await createVoiceoverHandler(anon.deps)(post({ text: SCRIPT }))).status, 401);

  const plan = voiceoverDeps({ planGate: async () => Response.json({ error: "upgrade" }, { status: 403 }) });
  assert.equal((await createVoiceoverHandler(plan.deps)(post({ text: SCRIPT }))).status, 403);
  assert.equal(plan.starts.length, 0);

  // an admin passes when the feature resolves for them (resolveFeatures lets admins past unconfirmed prices only)
  const admin = voiceoverDeps({ account: async () => ({ id: "admin_1", isAdmin: true }), features: async (a) => (a.isAdmin ? ["voice"] : []) });
  assert.equal((await createVoiceoverHandler(admin.deps)(post({ text: SCRIPT }))).status, 200);
});

test("voiceover: billed at the voice routes' speech price, and the charge is recorded as finished", async () => {
  const t = voiceoverDeps();
  const res = await createVoiceoverHandler(t.deps)(post({ text: SCRIPT, voice: "ivy", save: true }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(t.starts.length, 1);
  assert.equal(t.starts[0].kind, "speech");
  assert.equal(t.starts[0].credits, speechTenths(SCRIPT));
  assert.equal(t.starts[0].userId, "cust_1");
  assert.deepEqual(t.finishes.map((f) => f[1]), ["succeeded"]);
  assert.equal(body.audioUrl, `/api/claude/asset?key=${encodeURIComponent("results/cust_1/voiceovers/ivy.wav")}`);
  assert.equal(body.provider, "era-voice");
  assert.ok(!("cost" in body), "no longer advertised as free");
  assert.doesNotMatch(JSON.stringify(body), /pollinations|translate_tts|translate\.google|streamelements|remotion/i);
});

test("voiceover: a failed voiceover is refunded; too few credits is a 402 with nothing made", async () => {
  const failing = voiceoverDeps({ voiceover: async () => { throw new Error("boom"); } }); // prettier-ignore
  const warn = console.warn;
  console.warn = () => undefined;
  try {
    assert.equal((await createVoiceoverHandler(failing.deps)(post({ text: SCRIPT }))).status, 503);
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(failing.finishes.map((f) => f[1]), ["failed"]);

  const off = voiceoverDeps({ voiceover: async () => null });
  assert.equal((await createVoiceoverHandler(off.deps)(post({ text: SCRIPT }))).status, 503);
  assert.deepEqual(off.finishes.map((f) => f[1]), ["failed"]);

  const broke = voiceoverDeps();
  broke.deps.store.start = async () => ({ ok: false, error: "insufficient_credits", balance_tenths: 0, required_tenths: 3 });
  const res = await createVoiceoverHandler(broke.deps)(post({ text: SCRIPT }));
  assert.equal(res.status, 402);
  assert.equal(((await res.json()) as { code: string }).code, "insufficient_credits");
  assert.equal(broke.voiced.length, 0);
});

test("voiceover: rate limited per customer", async () => {
  const t = voiceoverDeps();
  const h = createVoiceoverHandler(t.deps);
  for (let i = 0; i < VOICEOVER_PER_MINUTE; i++) assert.equal((await h(post({ text: SCRIPT }))).status, 200);
  const res = await h(post({ text: SCRIPT }));
  assert.equal(res.status, 429);
  assert.equal(res.headers.get("retry-after"), "30");
  assert.equal(t.starts.length, VOICEOVER_PER_MINUTE, "the limited request isn't charged");
});

// ── 4. Epoch Studio ──────────────────────────────────────────────────────────────────────────────────────────────

const STUDIO_ENV = { ERA_EPOCH_STUDIO: "1", EPOCH_API_URL: "http://localhost:8000", EPOCH_SERVICE_TOKEN: "svc" };

test("Epoch Studio needs a signed-in user whatever ERA_EPOCH_STUDIO says", () => {
  assert.equal(studioAccess(false, STUDIO_ENV, false), "login");
  assert.equal(studioAccess(false, {}, false), "login");
  assert.equal(studioAccess(true, {}, false), "not_found");
  assert.equal(studioAccess(true, STUDIO_ENV, false), "ok");
});

test("Epoch Studio is refused on Cloudflare at run time even when the build-time ERA_TARGET is gone", () => {
  assert.equal(onCloudflareRuntime({ navigator: { userAgent: "Cloudflare-Workers" } }), true);
  assert.equal(onCloudflareRuntime({ [Symbol.for("__cloudflare-context__")]: { env: {} } }), true);
  assert.equal(onCloudflareRuntime({ navigator: { userAgent: "Node.js/22" } }), false);
  assert.equal(onCloudflareRuntime(), false, "this test runs in Node");
  assert.equal(studioSwitchOn(STUDIO_ENV, true), false);
  assert.equal(studioAccess(true, STUDIO_ENV, true), "not_found");
  assert.equal(studioSwitchOn({ ...STUDIO_ENV, ERA_TARGET: "cloudflare" }, false), false);
  assert.equal(studioSwitchOn({ ...STUDIO_ENV, VERCEL: "1" }, false), false);
});

test("Epoch Studio's page and API routes check the signed-in user", () => {
  for (const file of ["src/app/epoch-studio/page.tsx", "src/app/api/epoch-studio/start/route.ts", "src/app/api/epoch-studio/status/route.ts"]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.ok(src.includes("studioRequestAccess()"), file);
  }
  assert.match(readFileSync(new URL("../src/app/epoch-studio/page.tsx", import.meta.url), "utf8"), /redirect\("\/login\?next=\/epoch-studio"\)/);
  for (const file of ["src/app/api/epoch-studio/start/route.ts", "src/app/api/epoch-studio/status/route.ts"]) {
    assert.match(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"), /status: 401/);
  }
});

// ── 5. vendor names and URLs never reach the browser ─────────────────────────────────────────────────────────────

const VENDORS = /pollinations|translate_tts|translate\.google|streamelements|remotion/i;

test("media links are Era's own path, never the upstream", () => {
  const p = mediaImagePath("a red fox at dawn", "9:16");
  assert.match(p, /^\/api\/media\/image\?p=/);
  assert.doesNotMatch(p, VENDORS);
  assert.deepEqual(parseImageQuery(new URL(`https://era.test${p}`).searchParams), { prompt: "a red fox at dawn", width: 768, height: 1344 });
  assert.equal(parseImageQuery(new URLSearchParams({ p: "" })), null);
  assert.equal(parseImageQuery(new URLSearchParams({ p: "x".repeat(1001) })), null);
  assert.equal(parseImageQuery(new URLSearchParams({ p: "x", w: "99999", h: "10" })), null);
  // an upstream URL from an older plan maps onto the proxy
  const old = `https://${IMAGE_UPSTREAM_HOSTS[0]}/p/${encodeURIComponent("a red fox")}?width=768&height=1344&nologo=true`;
  assert.equal(browserMediaUrl(old), mediaImagePath("a red fox", { width: 768, height: 1344 }));
  assert.equal(browserMediaUrl("https://images.pexels.com/x.jpg"), "https://images.pexels.com/x.jpg");
  assert.equal(customerCredit("AI-generated image (Zero-Cost Pollinations / Flux)"), "AI-generated image");
  assert.equal(customerCredit("Photo by Ann on Pexels"), "Photo by Ann on Pexels");
});

test("the image proxy fetches only the allowlisted upstream it builds itself, with type and size limits", async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  const r = recorder(() => new Response(png, { headers: { "content-type": "image/png" } }));
  // a caller-supplied url parameter is ignored: only p/w/h are read
  const res = await proxyImage(`https://era.test${mediaImagePath("fox", "1:1")}&url=${encodeURIComponent("https://evil.test/x")}`, r.f);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
  assert.equal(r.seen.length, 1);
  assert.equal(new URL(r.seen[0].url).hostname, IMAGE_UPSTREAM_HOSTS[0]);
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), png);

  assert.equal((await proxyImage("https://era.test/api/media/image?url=https://evil.test/", r.f)).status, 400);

  const offsite = recorder(() => new Response(null, { status: 302, headers: { location: "https://evil.test/steal" } }));
  assert.equal((await proxyImage(`https://era.test${mediaImagePath("fox")}`, offsite.f)).status, 502);
  assert.equal(offsite.seen.length, 1, "a redirect off the allowlist isn't followed");

  const html = recorder(() => new Response("<html>", { headers: { "content-type": "text/html" } }));
  assert.equal((await proxyImage(`https://era.test${mediaImagePath("fox")}`, html.f)).status, 502);

  const big = recorder(() => new Response(new Uint8Array(2048), { headers: { "content-type": "image/png" } }));
  const tooBig = await fetchMedia("https://image.pollinations.ai/p/x", { hosts: IMAGE_UPSTREAM_HOSTS, accept: /^image\//, maxBytes: 1024, fetch: big.f });
  assert.deepEqual(tooBig, { ok: false, status: 502 });
  assert.deepEqual(await fetchMedia("https://evil.test/x", { hosts: IMAGE_UPSTREAM_HOSTS, accept: /^image\//, fetch: big.f }), { ok: false, status: 502 });

  // (AbortSignal.timeout's timer doesn't hold Node's event loop open, so the fake upstream keeps one of its own)
  const slow = (async (_u: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_, reject) => {
      const hold = setTimeout(() => undefined, 5_000);
      init?.signal?.addEventListener("abort", () => (clearTimeout(hold), reject(init.signal!.reason)));
    })) as typeof fetch;
  assert.deepEqual(await fetchMedia("https://image.pollinations.ai/p/x", { hosts: IMAGE_UPSTREAM_HOSTS, accept: /^image\//, timeoutMs: 20, fetch: slow }), { ok: false, status: 504 });

  const upstreamError = recorder(() => new Response("upstream says: secret detail", { status: 500 }));
  const err = await proxyImage(`https://era.test${mediaImagePath("fox")}`, upstreamError.f);
  assert.doesNotMatch(await err.text(), /secret detail|pollinations/i);
});

test("client-facing routes and components name no vendor, engine or upstream host", () => {
  for (const file of [
    "src/app/api/generate-video-manifest/route.ts",
    "src/app/api/generate-voiceover/route.ts",
    "src/app/api/generate-image/route.ts",
    "src/app/api/generate-short-film/route.ts",
    "src/lib/voice/voiceover-handler.ts",
    "src/lib/media/urls.ts",
    "src/components/create/PromptAssetsBar.tsx",
  ]) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    // comments may explain the history; what's sent must not
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
    assert.doesNotMatch(code, VENDORS, file);
  }
  const manifest = readFileSync(new URL("../src/app/api/generate-video-manifest/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(manifest, /engine:|imageProvider/);
});
