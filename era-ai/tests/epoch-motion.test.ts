import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEpochClient, EpochError, type EpochScene } from "../src/lib/epoch/client.ts";
import { COMING_SOON_FEATURES, EPOCH_FEATURES, MOTION_FEATURES, featureAccessForAccount, parseFeatures, resolveFeatures, type EpochFeature } from "../src/lib/epoch/features.ts";
import type { GenJob, GenStore } from "../src/lib/epoch/jobs.ts";
import { createMotionRoutes, type MotionDeps } from "../src/lib/epoch/motion-routes.ts";
import { customerText, publicCameraPresets, publicVfxPresets, retitlePatch, swapPatches, swapRefusal, timelineSummary } from "../src/lib/epoch/motion.ts";
import { fitZoom, sceneAt, tickStep, zoomAt, ZOOM_MAX, ZOOM_MIN } from "../src/lib/motion-strip.ts";

// ── the switches: every Motion feature is off unless switched on ─────────────

const NEW: EpochFeature[] = [...MOTION_FEATURES, ...COMING_SOON_FEATURES];

test("Motion features exist as switches, and none is on without a flag", () => {
  for (const f of NEW) assert.ok((EPOCH_FEATURES as readonly string[]).includes(f), f);
  assert.deepEqual(parseFeatures(undefined), []);
  assert.deepEqual(parseFeatures(""), []);
  const base = { configured: true, healthy: true, mode: "on" as const, override: null, isAdmin: true, pricesConfirmed: true };
  assert.deepEqual(resolveFeatures({ ...base, defaults: [] }), []);
  // what production sets today (wrangler.jsonc): editing and export only, no Motion feature
  const live = /"EPOCH_FEATURES":\s*"([^"]*)"/.exec(readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"))?.[1];
  assert.equal(typeof live, "string");
  const resolved = resolveFeatures({ ...base, defaults: parseFeatures(live) });
  for (const f of NEW) assert.ok(!resolved.includes(f), `${f} must be off in production`);
  // switching one on is explicit
  assert.deepEqual(resolveFeatures({ ...base, defaults: parseFeatures("explainer, VFX") }), ["explainer", "vfx"]);
});

test("feature access: nothing without Epoch configured or switched on; switched on while the engine is down says so", async () => {
  const fail = async () => assert.fail("no call");
  assert.deepEqual(await featureAccessForAccount({ id: "u1", isAdmin: false }, { config: null, defaults: ["explainer"], pricesConfirmed: true, user: fail, healthy: fail }), { enabled: [], healthy: false });
  assert.deepEqual(
    await featureAccessForAccount({ id: "u1", isAdmin: false }, { config: { mode: "on" }, defaults: [], pricesConfirmed: true, user: async () => ({ mode: null, features: null }), healthy: fail }),
    { enabled: [], healthy: false },
  );
  const down = await featureAccessForAccount({ id: "u1", isAdmin: false }, { config: { mode: "on" }, defaults: ["explainer", "camera"], pricesConfirmed: true, user: async () => ({ mode: null, features: null }), healthy: async () => false });
  assert.deepEqual(down, { enabled: ["explainer", "camera"], healthy: false });
  const errored = await featureAccessForAccount({ id: "u1", isAdmin: false }, { config: { mode: "on" }, defaults: ["explainer"], pricesConfirmed: true, user: async () => { throw new Error("db down"); }, healthy: async () => true });
  assert.deepEqual(errored, { enabled: [], healthy: false });
});

// ── the routes ──────────────────────────────────────────────────────────────

const scene = (index: number, template: string, extra: Partial<EpochScene> = {}): EpochScene => ({
  index, id: `s${index}`, kind: template === "explainer_point" ? "point" : "title", label: `Scene ${index}`, template,
  params: template === "explainer_point" ? { number: String(index), headline: `Point ${index}`, body: `Body ${index}` } : { title: `Title ${index}` },
  start: (index - 1) * 3, seconds: 3, narration: `Say ${index}.`, voiceover: { text: "", estimated_seconds: 1, asset_id: null }, ...extra,
}); // prettier-ignore

type Calls = { name: string; args: unknown[] }[];

function mockClient(over: Partial<MotionDeps["client"]> = {}) {
  const calls: Calls = [];
  let list = [scene(1, "title_impact"), scene(2, "explainer_point"), scene(3, "explainer_point"), scene(4, "explainer_point", { voiceover: { text: "", estimated_seconds: 1, asset_id: "as_voice" } })];
  const rec = <T,>(name: string, v: T) => (...args: unknown[]) => (calls.push({ name, args }), Promise.resolve(v));
  const client = {
    explainerStyles: rec("explainerStyles", { templates: [{ id: "concept", label: "Concept explainer", about: "Points one by one." }], styles: [{ id: "classic", label: "Classic", about: "Navy.", light: false }, { id: "x", label: "Made with Blender", about: "" }] }),
    createExplainer: rec("createExplainer", { id: "tl_abc123", script: "", seconds: 30, notes: ["Fill in point 2."], voiceover_slots: [], plan: { scenes: [1, 2, 3] } }),
    timeline: rec("timeline", { id: "tl_abc123", timeline: { title: "My video", canvas: { width: 1080, height: 1920 }, duration: { value: 30, rate: 1 }, assets: [], tracks: [] } }),
    scenes: (...args: unknown[]) => (calls.push({ name: "scenes", args }), Promise.resolve({ id: "tl_abc123", seconds: 12, scenes: list })),
    addScene: rec("addScene", { id: "tl_abc123", seconds: 15, scenes: list }),
    patchScene: (...args: unknown[]) => (calls.push({ name: "patchScene", args }), Promise.resolve({ id: "tl_abc123", seconds: 12, scenes: list })),
    deleteScene: rec("deleteScene", { id: "tl_abc123", seconds: 9, scenes: list.slice(1) }),
    sceneVoiceover: rec("sceneVoiceover", { id: "tl_abc123", seconds: 12, scenes: list }),
    reviseText: rec("reviseText", { id: "tl_abc123", explanation: "Made the title 20% bigger." }),
    undo: rec("undo", { id: "tl_abc123", revisions: 1 }),
    cameraPresets: rec("cameraPresets", [{ id: "ken_burns_in", label: "Ken Burns in", description: "A slow push.", layered: false, fallback: null, default_seconds: 5, tags: ["still"], works_on: ["image", "video"] }]),
    applyCamera: rec("applyCamera", { id: "tl_abc123", preset: "ken_burns_in" }),
    vfxPresets: rec("vfxPresets", [{ id: "vhs", label: "VHS tape", description: "Washed colour.", effects: ["glitch"] }]),
    applyVfx: rec("applyVfx", { id: "tl_abc123", preset: "vhs" }),
    animateImage: rec("animateImage", { id: "tl_img1", preset: "parallax_push", method: "flat", notes: [], assets: ["as_1"], seconds: 5 }),
    animateSketch: rec("animateSketch", { id: "tl_sk1", asset_id: "as_v1", strokes: 12, seconds: 6, notes: [] }),
    upload: rec("upload", { id: "as_img1", status: "processing" }),
    waitReady: rec("waitReady", { id: "as_img1", status: "ready" }),
    timelineAssetUrl: rec("timelineAssetUrl", { id: "as_1", kind: "image", url: "https://r2.example/a.png", expires_in: 3600 }),
    ...over,
  } as unknown as MotionDeps["client"];
  return { client, calls, setList: (l: EpochScene[]) => (list = l) };
}

function deps(over: Partial<MotionDeps> = {}, enabled: EpochFeature[] = [...MOTION_FEATURES], healthy = true) {
  const m = mockClient();
  const d: MotionDeps = {
    account: async () => ({ id: "u1", isAdmin: false }),
    access: async () => ({ enabled, healthy }),
    client: m.client,
    ...over,
  };
  return { routes: createMotionRoutes(d), calls: m.calls, setList: m.setList };
}

const req = (path: string, init: RequestInit & { json?: unknown } = {}) =>
  new Request(`https://era.test/api/epoch/motion${path}`, {
    method: init.method ?? (init.json !== undefined || init.body ? "POST" : "GET"),
    headers: { ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}), ...((init.headers as Record<string, string>) ?? {}) },
    body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
  });

test("routes: logged out 401; not switched on 404 without calling the engine; engine down 503 with a plain message", async () => {
  const out = deps({ account: async () => null });
  assert.equal((await out.routes.catalogue(req("/catalogue"))).status, 401);

  const off = deps({}, ["editing", "export"]);
  for (const r of [
    await off.routes.catalogue(req("/catalogue")),
    await off.routes.createExplainer(req("/explainers", { json: { prompt: "How to brew coffee" } })),
    await off.routes.timeline(req("/timelines/tl_abc123"), "tl_abc123"),
    await off.routes.animateImage(req("/animate/image", { json: { assetId: "as_1", preset: "ken_burns_in" } })),
    await off.routes.animateSketch(req("/animate/sketch", { json: { assetId: "as_1" } })),
    await off.routes.vfx(req("/timelines/tl_abc123/vfx", { json: { preset: "vhs" } }), "tl_abc123"),
  ]) assert.equal(r.status, 404);
  assert.equal(off.calls.length, 0, "nothing is sent to the engine");

  // coming-soon switches never open a working route
  const soon = deps({}, [...COMING_SOON_FEATURES]);
  assert.equal((await soon.routes.catalogue(req("/catalogue"))).status, 404);
  assert.equal(soon.calls.length, 0);

  const down = deps({}, ["explainer"], false);
  const r = await down.routes.createExplainer(req("/explainers", { json: { prompt: "How to brew coffee" } }));
  assert.equal(r.status, 503);
  const b = (await r.json()) as { error: string; code: string };
  assert.equal(b.code, "engine_unavailable");
  assert.match(b.error, /unavailable right now/);
  assert.doesNotMatch(b.error, /modal|epoch|gpu/i);
  assert.equal(down.calls.length, 0);
});

test("routes: writes from another site are refused", async () => {
  const { routes, calls } = deps();
  const r = await routes.createExplainer(req("/explainers", { json: { prompt: "How to brew coffee" }, headers: { Origin: "https://evil.example" } }));
  assert.equal(r.status, 403);
  assert.equal(calls.length, 0);
});

test("explainer: the prompt, structure, style and language go to the engine as the customer; the new timeline id comes back", async () => {
  const { routes, calls } = deps();
  const r = await routes.createExplainer(req("/explainers", { json: { prompt: "  How to brew coffee: 1. grind 2. pour  ", template: "how_to", style: "whiteboard", language: "ar", aspect: "16:9" } }));
  assert.equal(r.status, 201);
  assert.deepEqual(await r.json(), { id: "tl_abc123", seconds: 30, scenes: 3, notes: ["Fill in point 2."] });
  assert.equal(calls[0].name, "createExplainer");
  assert.equal(calls[0].args[0], "u1");
  assert.deepEqual(calls[0].args[1], { prompt: "How to brew coffee: 1. grind 2. pour", template: "how_to", style: "whiteboard", language: "ar", aspect: "16:9", seconds: undefined });
  assert.equal((await routes.createExplainer(req("/explainers", { json: { prompt: "x" } }))).status, 400);
  assert.equal((await routes.createExplainer(req("/explainers", { json: { prompt: "How to", language: "fr" } }))).status, 400);
  assert.equal((await routes.createExplainer(req("/explainers", { json: { prompt: "How to", extra: 1 } }))).status, 400);
});

test("catalogue: only switched-on parts, and nothing that names a vendor or model", async () => {
  const { routes } = deps({}, ["explainer", "vfx"]);
  const b = (await (await routes.catalogue(req("/catalogue"))).json()) as { explainer: { styles: { id: string }[] }; camera: unknown; vfx: { id: string }[] };
  assert.deepEqual(b.explainer.styles.map((s) => s.id), ["classic"], "the style naming a 3D tool is dropped");
  assert.equal(b.camera, null);
  assert.deepEqual(b.vfx.map((v) => v.id), ["vhs"]);
});

test("scenes: retitle patches the template's title field; bad ids are 404 without a call", async () => {
  const { routes, calls } = deps();
  const r = await routes.changeScene(req("/timelines/tl_abc123/scenes/2", { method: "PATCH", json: { title: "Grind fresh" } }), "tl_abc123", "2");
  assert.equal(r.status, 200);
  const patch = calls.find((c) => c.name === "patchScene")!;
  assert.deepEqual(patch.args.slice(1), ["tl_abc123", 2, { label: "Grind fresh", params: { headline: "Grind fresh" } }]);
  const before = calls.length;
  assert.equal((await routes.changeScene(req("/timelines/../x/scenes/2", { method: "PATCH", json: { title: "x" } }), "../x", "2")).status, 404);
  assert.equal((await routes.changeScene(req("/timelines/tl_abc123/scenes/0", { method: "PATCH", json: { title: "x" } }), "tl_abc123", "0")).status, 404);
  assert.equal((await routes.changeScene(req("/timelines/tl_abc123/scenes/2", { method: "PATCH", json: {} }), "tl_abc123", "2")).status, 400);
  assert.equal(calls.length, before);
  // a title scene has no line under its title
  assert.equal((await routes.changeScene(req("/timelines/tl_abc123/scenes/1", { method: "PATCH", json: { body: "x" } }), "tl_abc123", "1")).status, 422);
});

test("scenes: add, remove and voiceover go to the engine's scene endpoints", async () => {
  const { routes, calls } = deps();
  assert.equal((await routes.addScene(req("/timelines/tl_abc123/scenes", { json: { after: 2, title: "Pour slowly", body: "In circles" } }), "tl_abc123")).status, 201);
  assert.deepEqual(calls.at(-1)!.args.slice(1), ["tl_abc123", { after: 2, headline: "Pour slowly", body: "In circles", narration: undefined, seconds: undefined }]);
  assert.equal((await routes.deleteScene(req("/timelines/tl_abc123/scenes/3", { method: "DELETE" }), "tl_abc123", "3")).status, 200);
  assert.deepEqual(calls.at(-1)!.args.slice(1), ["tl_abc123", 3]);
  assert.equal((await routes.sceneVoiceover(req("/timelines/tl_abc123/scenes/2/voiceover", { json: { assetId: "as_vo1" } }), "tl_abc123", "2")).status, 200);
  assert.equal((await routes.sceneVoiceover(req("/timelines/tl_abc123/scenes/2/voiceover", { json: { assetId: "../x" } }), "tl_abc123", "2")).status, 400);
});

test("scenes: moving swaps two neighbours of the same kind, keeping each position's number", async () => {
  const { routes, calls } = deps();
  const r = await routes.moveScene(req("/timelines/tl_abc123/scenes/2/move", { json: { direction: "later" } }), "tl_abc123", "2");
  assert.equal(r.status, 200);
  const patches = calls.filter((c) => c.name === "patchScene");
  assert.equal(patches.length, 2);
  assert.equal(patches[0].args[2], 2);
  assert.deepEqual((patches[0].args[3] as { params: Record<string, unknown> }).params, { number: "2", headline: "Point 3", body: "Body 3" });
  assert.equal(patches[1].args[2], 3);
  assert.deepEqual((patches[1].args[3] as { params: Record<string, unknown> }).params, { number: "3", headline: "Point 2", body: "Body 2" });
  // a title can't swap with a point; a voiced scene doesn't move
  assert.equal((await routes.moveScene(req("/timelines/tl_abc123/scenes/2/move", { json: { direction: "earlier" } }), "tl_abc123", "2")).status, 409);
  assert.equal((await routes.moveScene(req("/timelines/tl_abc123/scenes/3/move", { json: { direction: "later" } }), "tl_abc123", "3")).status, 409);
  assert.equal(calls.filter((c) => c.name === "patchScene").length, 2);
});

test("chat edits go through the engine's revise path; what it can't do yet is said plainly", async () => {
  const { routes, calls } = deps();
  const r = await routes.revise(req("/timelines/tl_abc123/revise", { json: { request: "make the title bigger" } }), "tl_abc123");
  assert.equal(r.status, 200);
  assert.equal(((await r.json()) as { explanation: string }).explanation, "Made the title 20% bigger.");
  assert.deepEqual(calls[0].args, ["u1", "tl_abc123", "make the title bigger"]);

  const brain = deps({ client: mockClient({ reviseText: async () => { throw new EpochError(422, "needs_brain", "That change needs the brain model"); } }).client });
  const nb = await brain.routes.revise(req("/timelines/tl_abc123/revise", { json: { request: "write a poem" } }), "tl_abc123");
  assert.equal(nb.status, 422);
  assert.doesNotMatch(((await nb.json()) as { error: string }).error, /brain|model/i);

  const down = deps({ client: mockClient({ reviseText: async () => { throw new EpochError(502, "epoch_error", "Bad gateway from Modal"); } }).client });
  const d = await down.routes.revise(req("/timelines/tl_abc123/revise", { json: { request: "slower" } }), "tl_abc123");
  assert.equal(d.status, 503);
  assert.equal(((await d.json()) as { code: string }).code, "engine_unavailable");

  const net = deps({ client: mockClient({ reviseText: async () => { throw new TypeError("fetch failed"); } }).client });
  assert.equal((await net.routes.revise(req("/timelines/tl_abc123/revise", { json: { request: "slower" } }), "tl_abc123")).status, 503);
});

test("camera moves and effects: on a clip, or (effects) over the whole video; each needs its own switch", async () => {
  const { routes, calls } = deps({}, ["camera"]);
  assert.equal((await routes.camera(req("/timelines/tl_abc123/camera", { json: { itemId: "clip_1", preset: "crash_zoom", focusX: 0.4 } }), "tl_abc123")).status, 200);
  assert.deepEqual(calls[0].args, ["u1", "tl_abc123", { itemId: "clip_1", preset: "crash_zoom", focusX: 0.4 }]);
  assert.equal((await routes.vfx(req("/timelines/tl_abc123/vfx", { json: { preset: "vhs" } }), "tl_abc123")).status, 404, "vfx is off");
  assert.equal((await routes.camera(req("/timelines/tl_abc123/camera", { json: { itemId: "clip 1; drop", preset: "x" } }), "tl_abc123")).status, 400);

  const fx = deps({}, ["vfx"]);
  assert.equal((await fx.routes.vfx(req("/timelines/tl_abc123/vfx", { json: { preset: "noir", start: 2, duration: 3 } }), "tl_abc123")).status, 200);
  assert.deepEqual(fx.calls[0].args, ["u1", "tl_abc123", { preset: "noir", start: 2, duration: 3 }]);
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

test("stills: only real PNG/JPEG/WebP under 4 MB are sent to the engine, then animated", async () => {
  const { routes, calls } = deps();
  const up = await routes.uploadImage(new Request("https://era.test/api/epoch/motion/images", { method: "POST", headers: { "Content-Type": "image/png" }, body: PNG }));
  assert.equal(up.status, 201);
  assert.deepEqual(await up.json(), { assetId: "as_img1" });
  assert.equal(calls[0].name, "upload");
  assert.deepEqual(calls[1].args.slice(0, 2), ["u1", "as_img1"]);
  const fake = await routes.uploadImage(new Request("https://era.test/api/epoch/motion/images", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: PNG }));
  assert.equal(fake.status, 415);
  const gif = await routes.uploadImage(new Request("https://era.test/api/epoch/motion/images", { method: "POST", headers: { "Content-Type": "image/gif" }, body: PNG }));
  assert.equal(gif.status, 415);
  const big = await routes.uploadImage(new Request("https://era.test/api/epoch/motion/images", { method: "POST", headers: { "Content-Type": "image/png" }, body: new Uint8Array(4_000_001) }));
  assert.equal(big.status, 413);

  const a = await routes.animateImage(req("/animate/image", { json: { assetId: "as_img1", preset: "parallax_push", aspect: "1:1" } }));
  assert.equal(a.status, 201);
  assert.deepEqual(await a.json(), { id: "tl_img1", seconds: 5, flat: true, notes: [] });
  const s = await routes.animateSketch(req("/animate/sketch", { json: { assetId: "as_img1", ink: "#112233" } }));
  assert.equal(s.status, 201);
  assert.equal(((await s.json()) as { id: string }).id, "tl_sk1");
  assert.equal((await routes.animateSketch(req("/animate/sketch", { json: { assetId: "as_img1", ink: "red" } }))).status, 400);
});

test("media: a redirect to the engine's short-lived https link, only for the customer's timeline", async () => {
  const { routes, calls } = deps();
  const r = await routes.media(req("/timelines/tl_abc123/media/as_1"), "tl_abc123", "as_1");
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), "https://r2.example/a.png");
  assert.deepEqual(calls[0].args, ["u1", "tl_abc123", "as_1"]);
  assert.equal((await routes.media(req("/timelines/tl_abc123/media/x"), "tl_abc123", "../x")).status, 404);
  const insecure = deps({ client: mockClient({ timelineAssetUrl: async () => ({ id: "as_1", kind: "image", url: "http://x/a.png", expires_in: 1 }) }).client });
  assert.equal((await insecure.routes.media(req("/timelines/tl_abc123/media/as_1"), "tl_abc123", "as_1")).status, 404);
});

test("export: needs the export switch too, costs no credits, one open export per timeline", async () => {
  const started: unknown[] = [];
  const job = (status: GenJob["status"]): GenJob => ({ id: "11111111-1111-4111-8111-111111111111", user_id: "u1", kind: "export", status, epoch_job_id: null, source_job_id: null, voice_id: null, params: { timelineId: "tl_abc123" }, credits_tenths: 0, refunded: false, result: null, error: null, progress: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), finished_at: null });
  let rows: GenJob[] = [];
  const store = { start: async (a: unknown) => (started.push(a), { ok: true, job: job("preparing") }), list: async () => rows } as unknown as GenStore;
  const gen = { runExport: async () => ({ ...job("running"), epoch_job_id: "exp_1" }), refresh: async (j: GenJob) => j } as never;
  const noExport = deps({ store, gen }, ["explainer"]);
  assert.equal((await noExport.routes.exportVideo(req("/timelines/tl_abc123/export", { json: {} }), "tl_abc123")).status, 404);
  const { routes } = deps({ store, gen }, ["explainer", "export"]);
  const r = await routes.exportVideo(req("/timelines/tl_abc123/export", { json: {} }), "tl_abc123");
  assert.equal(r.status, 202);
  assert.equal((started[0] as { credits: number }).credits, 0);
  rows = [job("running")];
  assert.equal((await routes.exportVideo(req("/timelines/tl_abc123/export", { json: {} }), "tl_abc123")).status, 200);
  assert.equal(started.length, 1);
});

// ── pure helpers ────────────────────────────────────────────────────────────

test("customer wording: vendor, model and internal names never pass", () => {
  for (const bad of ["Rendered in Blender", "Seedance motion", "Kling 2", "Higgsfield preset", "Claude wrote it", "Runs on Modal", "Epoch's 3D", "GPU only"]) assert.equal(customerText(bad), null, bad);
  assert.equal(customerText("  A slow   push into the picture. "), "A slow push into the picture.");
  assert.deepEqual(publicCameraPresets([{ id: "x", label: "Seedance cam", description: "", layered: false, fallback: null, default_seconds: 5, tags: [], works_on: [] }]), []);
  assert.deepEqual(publicVfxPresets([{ id: "BAD ID", label: "Fine", description: "", effects: [] }]), []);
});

test("retitle and swap helpers", () => {
  assert.deepEqual(retitlePatch({ template: "explainer_definition" }, " Latte "), { label: "Latte", params: { term: "Latte" } });
  assert.deepEqual(retitlePatch({ template: "something_new" }, "Hi"), { label: "Hi" });
  const [a, b] = [scene(2, "explainer_point"), scene(3, "explainer_point")];
  assert.equal(swapRefusal(a, b), null);
  assert.match(swapRefusal(scene(1, "title_impact"), a)!, /same kind/);
  assert.match(swapRefusal(a, undefined)!, /no scene/);
  const [pa, pb] = swapPatches(a, b);
  assert.equal(pa.narration, "Say 3.");
  assert.equal(pb.label, "Scene 2");
});

test("timeline summary: picture clips with their lengths; audio and graphics left out", () => {
  const s = timelineSummary("tl_x1", {
    title: "Shot", canvas: { width: 1920, height: 1080 }, duration: { value: 150, rate: 30 },
    assets: [{ id: "as_v", kind: "video" }, { id: "as_a", kind: "audio" }, { id: "as_i", kind: "image" }],
    tracks: [
      { kind: "video", items: [{ type: "clip", id: "c2", asset_ref: "as_i", timeline_start: { value: 60, rate: 30 }, source_in: { value: 0, rate: 1 }, source_out: { value: 3, rate: 1 }, effects: [{ name: "glitch" }] }, { type: "clip", id: "c1", asset_ref: "as_v", timeline_start: { value: 0, rate: 30 }, source_in: { value: 0, rate: 1 }, source_out: { value: 4, rate: 1 }, speed: 2 }] },
      { kind: "audio", items: [{ type: "clip", id: "a1", asset_ref: "as_a", timeline_start: { value: 0, rate: 1 }, source_in: { value: 0, rate: 1 }, source_out: { value: 5, rate: 1 } }] },
      { kind: "graphics", items: [{ type: "graphic", id: "s1bg_bg" }] },
    ],
  }); // prettier-ignore
  assert.equal(s.seconds, 5);
  assert.deepEqual(s.clips.map((c) => [c.id, c.kind, c.start, c.seconds]), [["c1", "video", 0, 2], ["c2", "image", 2, 3]]);
  assert.deepEqual(s.clips[1].effects, ["glitch"]);
  assert.equal(timelineSummary("tl_x", null).clips.length, 0);
});

test("scene strip maths (ported from the engine's preview strip)", () => {
  assert.equal(fitZoom(10, 800), 80);
  assert.equal(fitZoom(0.01, 10_000), ZOOM_MAX);
  assert.equal(fitZoom(100_000, 100), ZOOM_MIN);
  const z = zoomAt(40, 0, 2, 200);
  assert.equal(z.pps, 80);
  assert.equal((z.scroll + 200) / z.pps, 200 / 40, "the time under the pointer stays put");
  assert.equal(tickStep(40), 2);
  assert.equal(sceneAt([{ start: 0 }, { start: 3 }], 3.5)?.start, 3);
  assert.equal(sceneAt([{ start: 1 }], 0.5), null);
});

test("client: Motion calls go to the engine's endpoints as the user, with the shapes it expects", async () => {
  const calls: { url: string; method: string; body: unknown; headers: Record<string, string> }[] = [];
  const f = (async (input: string | URL | Request, init: RequestInit = {}) => {
    calls.push({ url: String(input), method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : init.body, headers: init.headers as Record<string, string> });
    return Response.json({ id: "tl_1", presets: [], scenes: [], explanation: "ok", timeline: {} });
  }) as typeof fetch;
  const c = createEpochClient({ url: "https://epoch.test", token: "svc" }, f);
  await c.createExplainer("u1", { prompt: "Coffee", template: "how_to", language: "ar" });
  await c.patchScene("u1", "tl_1", 2, { label: "x" });
  await c.deleteScene("u1", "tl_1", 3);
  await c.reviseText("u1", "tl_1", "slower");
  await c.applyCamera("u1", "tl_1", { itemId: "clip_1", preset: "orbit" });
  await c.applyVfx("u1", "tl_1", { preset: "vhs", itemId: "clip_1" });
  await c.animateImage("u1", { assetId: "as_1", preset: "drift" });
  await c.animateSketch("u1", { assetId: "as_1", ink: "#000000" });
  await c.cameraPresets("u1");
  assert.deepEqual(calls.map((x) => `${x.method} ${new URL(x.url).pathname}`), [
    "POST /v1/explainers", "PATCH /v1/timelines/tl_1/scenes/2", "DELETE /v1/timelines/tl_1/scenes/3", "POST /v1/timelines/tl_1/revise",
    "POST /v1/timelines/tl_1/camera", "POST /v1/timelines/tl_1/vfx", "POST /v1/animate/image", "POST /v1/animate/sketch", "GET /v1/camera/presets",
  ]); // prettier-ignore
  assert.deepEqual(calls[0].body, { prompt: "Coffee", aspect: "9:16", captions: true, template: "how_to", language: "ar" });
  assert.deepEqual(calls[4].body, { item_id: "clip_1", preset: "orbit", focus_x: 0.5, focus_y: 0.45, intensity: 1 });
  assert.deepEqual(calls[5].body, { preset: "vhs", item_id: "clip_1" });
  assert.deepEqual(calls[6].body, { asset_id: "as_1", preset: "drift", seconds: 5, focus_x: 0.5, focus_y: 0.45, intensity: 1 });
  for (const x of calls) {
    assert.equal(x.headers.Authorization, "Bearer svc");
    assert.equal(x.headers["X-Epoch-User"], "u1");
  }
});
