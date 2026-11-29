import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { EpochFeature } from "../src/lib/epoch/features.ts";
import { AI_EFFECTS, AI_EFFECT_IDS, composeEffectPrompt, composeSketchPrompt, maxEffectChars, maxSketchChars } from "../src/lib/premium/ai-video.ts";
import { createAiVideoRoutes, type AiVideoDeps } from "../src/lib/premium/ai-video-routes.ts";
import {
  CONSENT_TEXT, CONSENT_VERSION, CharacterRefused, buildCharacter, characterShotPrompt, checkPeople, createMemoryCharacterStore, imageHasConsent, minorIn, publicCharacter, publicFigureIn, sha256Hex,
} from "../src/lib/premium/characters.ts"; // prettier-ignore
import { estimateUsd, modelFor, parsePremiumEnv, type PremiumEnv } from "../src/lib/premium/config.ts";
import { createShotJobs, type PremiumShot, type ShotStore } from "../src/lib/premium/jobs.ts";
import type { FalClient } from "../src/lib/premium/fal.ts";
import { MAX_SHOT_PROMPT_CHARS } from "../src/lib/premium/tiers.ts";

const UID = "k17aaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const ON: PremiumEnv = { ...parsePremiumEnv({ PREMIUM_VIDEO_ENABLED: "true", FAL_KEY: "test-key" }), adminOnly: false };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const PNG2 = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9, 9]);
// A real signed release has to be a distinct, non-trivial file (MIN_ATTESTATION_BYTES) — see characters.ts.
const RELEASE_BYTES = new Uint8Array(9000).fill(7);
const KEY = `uploads/${UID}/2026-11-28/a/sketch.png`;
const KEY2 = `uploads/${UID}/2026-11-28/b/me.png`;
const RELEASE = `uploads/${UID}/2026-11-28/c/release.jpg`;

// ── prompts and effects ─────────────────────────────────────────────────────

test("sketch and effect prompts: Era's instruction first, the customer's words after, within the prompt limit", () => {
  assert.match(composeSketchPrompt(""), /realistic live-action video footage.*Keep the exact layout/);
  assert.match(composeSketchPrompt("a cabin by a lake"), /What it shows: a cabin by a lake$/);
  for (const e of AI_EFFECTS) {
    assert.ok(composeEffectPrompt(e.id).length < MAX_SHOT_PROMPT_CHARS);
    assert.equal(composeEffectPrompt(e.id, "x".repeat(maxEffectChars(e.id))).length, MAX_SHOT_PROMPT_CHARS);
    // no effect changes who a person is: nothing about bodies, faces, clothes, age or kissing/hugging
    assert.doesNotMatch(e.instruction, /\b(face|body|kiss|hug|cloth|naked|age|older|younger|muscle)\b/i, e.id);
  }
  assert.equal(composeSketchPrompt("x".repeat(maxSketchChars())).length, MAX_SHOT_PROMPT_CHARS);
  assert.equal(new Set(AI_EFFECT_IDS).size, AI_EFFECT_IDS.length);
  assert.throws(() => composeEffectPrompt("kiss_me" as never));
});

test("customer-facing names never name a vendor or model", () => {
  const vendor = /modal|blender|seedance|kling|higgsfield|claude|fal\b|fal\.ai|pixverse|wan\b|veo|runway|sora|pika|luma/i;
  for (const e of AI_EFFECTS) assert.doesNotMatch(`${e.label} ${e.hint}`, vendor, e.id);
  for (const s of Object.values(CONSENT_TEXT)) assert.doesNotMatch(`${s.en} ${s.ar}`, vendor);
  const ui = readFileSync(new URL("../src/components/motion/AiVideoStudio.tsx", import.meta.url), "utf8");
  for (const line of ui.split("\n").filter((l) => />[^<{]*[A-Za-z]{3}/.test(l))) assert.doesNotMatch(line.replace(/import .*$/, ""), vendor, line.trim());
});

test("the provider's model ids and prices stay server-side: no client component imports config.ts", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f.name)) files.push(p);
    }
  };
  walk(new URL("../src/components/motion", import.meta.url).pathname);
  for (const f of [...files, new URL("../src/lib/premium/ai-video.ts", import.meta.url).pathname]) assert.doesNotMatch(readFileSync(f, "utf8"), /premium\/config/, f);
});

// ── people rules ────────────────────────────────────────────────────────────

test("people rules: public figures and minors are refused in English and Arabic; ordinary words pass", () => {
  for (const t of ["Taylor Swift on a stage", "a deepfake of my boss", "President Smith waves", "ترامب يتحدث", "الرئيس عباس في مكتبه", "محمد صلاح يسجل"]) assert.ok(publicFigureIn(t), t);
  for (const t of ["a 12 year old boy", "my kids at the park", "a teenager skating", "طفل يلعب", "مراهقة في المدرسة", "a little girl"]) assert.ok(minorIn(t), t);
  for (const t of ["A friendly robot with orange lights", "رجل يمشي في الشارع", "my dog in the garden", "a woman in her thirties reading"]) {
    assert.ok(!minorIn(t) && !publicFigureIn(t), t);
  }
  assert.throws(() => checkPeople("ok", "Elon Musk cameo"), (e: unknown) => e instanceof CharacterRefused && e.code === "public_figure_refused" && /[؀-ۿ]/.test(e.messageAr));
  assert.throws(() => checkPeople("صورة رضيع"), (e: unknown) => e instanceof CharacterRefused && e.code === "minor_refused");
});

const draft = (o: Partial<Parameters<typeof buildCharacter>[0]> = {}) => {
  let n = 0;
  return buildCharacter({ userId: UID, name: "Captain Nova", description: "A cheerful robot", references: [], consent: null, attestation: null, newId: () => `id${++n}`, now: () => "2026-11-28T12:00:00.000Z", ...o });
};
const refusedWith = (code: string) => (e: unknown) => e instanceof CharacterRefused && e.code === code;

test("characters: no pictures is a made-up character (no consent); any picture is a real face that needs consent", async () => {
  const fictional = await draft();
  assert.equal(fictional.kind, "fictional");
  assert.equal(fictional.consent, null);
  const refs = [{ key: KEY2, bytes: PNG }];
  await assert.rejects(draft({ references: refs }), refusedWith("consent_required"));
  await assert.rejects(draft({ references: refs, consent: { subject: "me", subjectName: "Sam Lee", adult: true, agree: false } }), refusedWith("consent_required"));
  await assert.rejects(draft({ references: refs, consent: { subject: "me", subjectName: "Sam Lee", adult: false, agree: true } }), refusedWith("minor_refused"));
  await assert.rejects(draft({ references: refs, consent: { subject: "someone_else", subjectName: "Ana Ruiz", adult: true, agree: true } }), refusedWith("attestation_required"));
  await assert.rejects(draft({ references: refs, consent: { subject: "someone_else", subjectName: "Barack Obama", adult: true, agree: true }, attestation: { key: RELEASE, bytes: RELEASE_BYTES } }), refusedWith("public_figure_refused"));
  await assert.rejects(draft({ name: "Kid Nova" }), refusedWith("minor_refused"));
  // The "release" must be a real, distinct file: the same bytes as a reference picture, or a trivial/blank
  // file, is refused — the hash is now actually checked, not just stored for show (part-C finding C-1b).
  await assert.rejects(draft({ references: refs, consent: { subject: "someone_else", subjectName: "Ana Ruiz", adult: true, agree: true }, attestation: { key: RELEASE, bytes: PNG } }), refusedWith("attestation_required"), "same bytes as the reference picture");
  await assert.rejects(draft({ references: refs, consent: { subject: "someone_else", subjectName: "Ana Ruiz", adult: true, agree: true }, attestation: { key: RELEASE, bytes: PNG2 } }), refusedWith("attestation_required"), "too small to be a real document");
});

test("characters: the consent is stored with the statement, release and picture hashes; deleting revokes it", async () => {
  const c = await draft({ references: [{ key: KEY2, bytes: PNG }], consent: { subject: "someone_else", subjectName: "Ana Ruiz", adult: true, agree: true }, attestation: { key: RELEASE, bytes: RELEASE_BYTES } });
  assert.equal(c.kind, "real_person");
  assert.equal(c.consent!.statementVersion, CONSENT_VERSION);
  assert.equal(c.consent!.statementSha256, await sha256Hex(CONSENT_TEXT.someone_else.en));
  assert.equal(c.consent!.attestationSha256, await sha256Hex(RELEASE_BYTES));
  assert.deepEqual(c.consent!.referenceSha256, [await sha256Hex(PNG)]);
  assert.match(c.consent!.statementSha256, /^[0-9a-f]{64}$/);
  assert.equal(c.references[0].sha256, await sha256Hex(PNG));
  assert.equal("attestationKey" in publicCharacter(c).consent!, false, "the owner sees hashes, not storage keys");

  const store = createMemoryCharacterStore();
  await store.create(c);
  assert.match(characterShotPrompt(c, "walking on a beach"), /same person as in the reference picture.*walking on a beach/);
  assert.equal(await store.revoke(c.id, "someone-else", "2026-11-29T00:00:00.000Z"), false);
  assert.equal(await store.revoke(c.id, UID, "2026-11-29T00:00:00.000Z"), true);
  assert.equal(await store.get(c.id, UID), null);
  const kept = store.all.get(c.id)!;
  assert.equal(kept.consent!.revokedAt, "2026-11-29T00:00:00.000Z", "the record stays as the audit trail, revoked");
  assert.throws(() => characterShotPrompt(kept, "again"), refusedWith("character_revoked"));
  assert.throws(() => characterShotPrompt(c, "with Taylor Swift"), refusedWith("public_figure_refused"));
});

// ── routes ──────────────────────────────────────────────────────────────────

function shotRow(a: Parameters<ShotStore["start"]>[0], id: string): PremiumShot {
  const at = "2026-11-28T12:00:00.000Z";
  return { id, user_id: a.userId, tier: a.tier, model: a.model, prompt: a.prompt, image_key: a.imageKey, preset: a.preset, template: a.template, aspect: a.aspect, duration_s: a.durationS, audio: false,
           status: "preparing", provider_request_id: null, status_url: null, response_url: null, credits_tenths: 30, cost_micro: 0, refunded: false, result_key: null, result_bytes: null,
           error: null, client_request_id: a.requestId, created_at: at, updated_at: at, finished_at: null }; // prettier-ignore
}

function setup(o: { env?: Partial<PremiumEnv>; features?: EpochFeature[]; admin?: boolean; characters?: boolean; seedConsent?: boolean; plan?: string | null; files?: Record<string, Uint8Array> } = {}) {
  const starts: Parameters<ShotStore["start"]>[0][] = [];
  const reads: string[] = [];
  const submits: string[] = [];
  const later: (() => Promise<void>)[] = [];
  const store = {
    async start(a: Parameters<ShotStore["start"]>[0]) {
      starts.push(a);
      return { ok: true as const, shot: shotRow(a, `k17${String(starts.length).padStart(29, "0")}`) };
    },
  } as unknown as ShotStore;
  const fal = {
    async submit(model: string, input: Record<string, unknown>) {
      submits.push(`${model} ${JSON.stringify(input)}`);
      return { requestId: "r1", statusUrl: "https://queue.fal.run/x/requests/r1/status", responseUrl: "https://queue.fal.run/x/requests/r1" };
    },
  } as unknown as FalClient;
  const jobs = createShotJobs({ fal, store: { ...store, submitted: async () => undefined } as unknown as ShotStore, put: async () => undefined, imageUrl: async (k) => `https://bucket.example/${k}`, log: () => undefined });
  const files = o.files ?? { [KEY]: PNG, [KEY2]: PNG, [RELEASE]: RELEASE_BYTES };
  const characters = createMemoryCharacterStore();
  // Most tests below use KEY/KEY2 as a start image for sketch/effects, which now needs a recorded,
  // non-revoked consent for that exact key (see imageHasConsent / part-C finding C-1a) — seed one here
  // so those tests keep exercising the "consent recorded" path. The dedicated regression test below
  // uses a key that is deliberately NOT seeded, to prove the gate itself.
  if (o.seedConsent !== false) {
    void characters.create({
      id: "seed-consent", userId: UID, name: "Seed", description: "", kind: "real_person",
      references: [{ key: KEY, sha256: "seed-key" }, { key: KEY2, sha256: "seed-key2" }],
      consent: {
        id: "seed-consent-record", subject: "me", subjectName: "Seed", adult: true, statementVersion: CONSENT_VERSION,
        statementSha256: "seed", attestationKey: null, attestationSha256: null, referenceSha256: ["seed-key", "seed-key2"],
        createdAt: "2026-11-28T12:00:00.000Z", revokedAt: null,
      },
      createdAt: "2026-11-28T12:00:00.000Z", deletedAt: null,
    }); // prettier-ignore
  }
  let n = 0;
  const deps: AiVideoDeps = {
    env: () => ({ ...ON, ...o.env }),
    convex: () => true,
    account: async () => ({ id: UID, isAdmin: o.admin ?? false }),
    plan: async () => (o.plan === undefined ? "studio" : o.plan),
    features: async () => o.features ?? ["sketch_footage", "ai_effects", "ai_characters"],
    store,
    jobs,
    later: (fn) => void later.push(fn),
    storage: {
      size: async (k) => files[k]?.byteLength ?? null,
      open: async (k) => (reads.push(k), files[k] ? { stream: new Blob([files[k] as Uint8Array<ArrayBuffer>]).stream(), contentType: "image/png", size: null, contentRange: null } : null),
    },
    characters: o.characters === false ? null : characters,
    newId: () => `c${++n}`,
    now: () => "2026-11-28T12:00:00.000Z",
    rateLimit: () => ({ ok: true, retryAfter: 0 }),
  };
  return { r: createAiVideoRoutes(deps), starts, reads, submits, later, characters };
}

const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://era.example/api/premium/ai-video${path}`, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json", ...headers } });
const get = (path: string) => new Request(`https://era.example/api/premium/ai-video${path}`);
const shot = { tier: "premium", durationS: 5, aspect: "9:16" };

test("off by default: without premium video, or without each tool's own switch, every route is 404 and nothing is read or charged", async () => {
  const offEnv = setup({ env: parsePremiumEnv({}) });
  const noSwitch = setup({ features: ["editing", "export", "explainer"] });
  const adminOnly = setup({ env: { adminOnly: true } });
  for (const s of [offEnv, noSwitch, adminOnly]) {
    assert.equal((await s.r.availability(get(""))).status, 404);
    assert.equal((await s.r.sketch(post("/sketch", { ...shot, imageKey: KEY }))).status, 404);
    assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: KEY, effect: "snowfall" }))).status, 404);
    assert.equal((await s.r.createCharacter(post("/characters", { name: "Nova" }))).status, 404);
    assert.equal(s.starts.length + s.reads.length, 0);
  }
  assert.deepEqual(parsePremiumEnv({}).enabled, false, "premium video itself is off with no settings");
  // one switch opens only its own tool
  const sketchOnly = setup({ features: ["sketch_footage"] });
  assert.equal((await sketchOnly.r.effect(post("/effects", { ...shot, imageKey: KEY, effect: "snowfall" }))).status, 404);
  assert.deepEqual(((await (await sketchOnly.r.availability(get(""))).json()) as { tools: string[] }).tools, ["sketch_footage"]);
});

test("sketch → footage: an ordinary image-to-video premium shot, priced and capped as one, sent after the response", async () => {
  const s = setup();
  const res = await s.r.sketch(post("/sketch", { ...shot, imageKey: KEY, prompt: "a cabin by a lake" }));
  assert.equal(res.status, 202);
  const body = (await res.json()) as { shot: { aiGenerated: boolean; prompt: string } };
  assert.equal(body.shot.aiGenerated, true);
  const a = s.starts[0];
  assert.equal(a.imageKey, KEY);
  assert.equal(a.model, modelFor("premium", true, "fal"));
  assert.equal(a.costUsd, estimateUsd("premium", 5, "fal"));
  assert.equal(a.prompt, composeSketchPrompt("a cabin by a lake"));
  assert.equal(a.preset, null, "nothing new for the database to accept");
  assert.equal(a.template, null);
  assert.equal(s.submits.length, 0, "nothing is sent before the response");
  await s.later[0]();
  assert.match(s.submits[0], /"start_image_url":"https:\/\/bucket\.example\/uploads\//);
});

test("effects: only Era's effects; the customer's words go through the content rules; someone else's picture is refused", async () => {
  const s = setup();
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: KEY, effect: "day_to_night" }))).status, 202);
  assert.equal(s.starts[0].prompt, composeEffectPrompt("day_to_night"));
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: KEY, effect: "Kiss Me AI" }))).status, 400);
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: KEY, effect: "snowfall", prompt: "a nude beach" }))).status, 422);
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: "uploads/another-user/x/a.png", effect: "snowfall" }))).status, 400);
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: `uploads/${UID}/x/missing.png`, effect: "snowfall" }))).status, 400);
  assert.equal((await s.r.effect(post("/effects", { ...shot, durationS: 7, imageKey: KEY, effect: "snowfall" }))).status, 400);
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: KEY, effect: "snowfall" }, { origin: "https://evil.example" }))).status, 403);
  assert.equal(s.starts.length, 1);
  // plan gate as for premium shots
  const take = setup({ plan: "take" });
  const r = await take.r.sketch(post("/sketch", { ...shot, imageKey: KEY }));
  assert.equal(r.status, 403);
  assert.equal(take.starts.length, 0);
  // pictures can't go to a provider that takes none
  const epoch = setup({ env: { provider: "epoch" } });
  assert.equal((await epoch.r.sketch(post("/sketch", { ...shot, imageKey: KEY }))).status, 400);
});

test("characters: consent checked and stored with hashes; refused people read nothing; delete revokes; shots refused after", async () => {
  const s = setup();
  const pub = await s.r.createCharacter(post("/characters", { name: "Taylor Swift" }));
  assert.equal(pub.status, 422);
  assert.match(((await pub.json()) as { messageAr: string }).messageAr, /[؀-ۿ]/);
  const minor = await s.r.createCharacter(post("/characters", { name: "Sam", referenceKeys: [KEY2], consent: { subject: "me", subjectName: "Sam", adult: false, agree: true } }));
  assert.equal(minor.status, 422);
  assert.equal(s.reads.length, 0, "refused before any picture is read");
  const noConsent = await s.r.createCharacter(post("/characters", { name: "Sam", referenceKeys: [KEY2] }));
  assert.equal(((await noConsent.json()) as { code: string }).code, "consent_required");

  const ok = await s.r.createCharacter(post("/characters", { name: "Sam", description: "Me in a red jacket", referenceKeys: [KEY2], consent: { subject: "me", subjectName: "Sam Lee", adult: true, agree: true } }));
  assert.equal(ok.status, 201);
  const c = ((await ok.json()) as { character: { id: string; kind: string; consent: { referenceSha256: string[] } } }).character;
  assert.equal(c.kind, "real_person");
  assert.deepEqual(c.consent.referenceSha256, [await sha256Hex(PNG)]);

  const made = await s.r.characterShot(post(`/characters/${c.id}/shots`, { ...shot, prompt: "walking in the rain" }), c.id);
  assert.equal(made.status, 202);
  assert.equal(s.starts.at(-1)!.imageKey, KEY2, "the first picture starts the video");
  assert.match(s.starts.at(-1)!.prompt, /same person/);
  assert.equal((await s.r.characterShot(post(`/characters/${c.id}/shots`, { ...shot, prompt: "hugging Barack Obama" }), c.id)).status, 422);

  const del = await s.r.deleteCharacter(new Request(`https://era.example/api/premium/ai-video/characters/${c.id}`, { method: "DELETE" }), c.id);
  assert.deepEqual(await del.json(), { deleted: true, consentRevoked: true });
  assert.equal(s.characters.all.get(c.id)!.consent!.revokedAt, "2026-11-28T12:00:00.000Z");
  const after = s.starts.length;
  assert.equal((await s.r.characterShot(post(`/characters/${c.id}/shots`, { ...shot, prompt: "again" }), c.id)).status, 404);
  assert.equal(s.starts.length, after);
});

test("security (part-C C-1a): sketch/effects refuse a start image with no recorded, non-revoked consent", async () => {
  // No consent seeded at all: any of the caller's own uploaded photos used to be accepted outright.
  const s = setup({ seedConsent: false, files: { [KEY]: PNG, [KEY2]: PNG } });
  const sketch = await s.r.sketch(post("/sketch", { ...shot, imageKey: KEY, prompt: "a cabin by a lake" }));
  assert.equal(sketch.status, 422);
  assert.equal(((await sketch.json()) as { code: string }).code, "consent_required");
  const effect = await s.r.effect(post("/effects", { ...shot, imageKey: KEY2, effect: "snowfall" }));
  assert.equal(effect.status, 422);
  assert.equal(((await effect.json()) as { code: string }).code, "consent_required");
  assert.equal(s.starts.length, 0, "nothing was charged or submitted");

  // Creating a character with KEY as its reference records consent for that exact key; sketch then works.
  const made = await s.r.createCharacter(post("/characters", { name: "Me", referenceKeys: [KEY], consent: { subject: "me", subjectName: "Me", adult: true, agree: true } }));
  assert.equal(made.status, 201);
  assert.equal((await s.r.sketch(post("/sketch", { ...shot, imageKey: KEY, prompt: "a cabin by a lake" }))).status, 202);
  // KEY2 still has no consent recorded for it, and is still refused.
  assert.equal((await s.r.effect(post("/effects", { ...shot, imageKey: KEY2, effect: "snowfall" }))).status, 422);

  // Revoking the character (deleting it) withdraws consent: sketch with KEY is refused again.
  const char = ((await made.json()) as { character: { id: string } }).character;
  await s.r.deleteCharacter(new Request(`https://era.example/api/premium/ai-video/characters/${char.id}`, { method: "DELETE" }), char.id);
  assert.equal((await s.r.sketch(post("/sketch", { ...shot, imageKey: KEY, prompt: "a cabin by a lake" }))).status, 422);

  // With no character store at all (production today), nothing has been consented to: fail closed.
  assert.equal(await imageHasConsent(null, UID, KEY), false);
});

test("characters without a durable store: 'coming soon' (503), nothing stored", async () => {
  const s = setup({ characters: false });
  const r = await s.r.createCharacter(post("/characters", { name: "Nova" }));
  assert.equal(r.status, 503);
  assert.equal(((await r.json()) as { code: string }).code, "storage_pending");
  assert.equal(((await (await s.r.availability(get(""))).json()) as { characters: string }).characters, "storage_pending");
});
