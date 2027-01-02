import { test } from "node:test";
import assert from "node:assert/strict";
import type { JobRow } from "../src/lib/claude/service.ts";
import { createEpochClient, type EpochClient } from "../src/lib/epoch/client.ts";
import { epochStyleFor, type EtsTimeline } from "../src/lib/epoch/convert.ts";
import {
  DEFAULT_BRAND_KIT,
  INITIAL_EPOCH_EDIT,
  MAX_CLIPS,
  brandKitSchema,
  clipsOf,
  moveItem,
  splitClips,
  epochOptionsFromState,
  stockBrollFor,
  epochOptionsSchema,
  epochPrompt,
  cinematicFromPrompt,
  isEpochStyleId,
  isOwnLogoKey,
  logoKeyFor,
  musicFor,
  parseBrandKit,
  placementPhrase,
  takesPending,
  toEpochBrand,
} from "../src/lib/epoch/editing.ts";
import { EPOCH_FEATURES, resolveFeatures } from "../src/lib/epoch/features.ts";
import { createEpochPlanner, type EpochRun } from "../src/lib/epoch/planner.ts";
import { createEpochRoutes, type RouteDeps } from "../src/lib/epoch/routes.ts";
import type { FootageFile } from "../src/lib/epoch/planner.ts";

// ── pure helpers ────────────────────────────────────────────────────────────

test("style ids: Epoch's base packs and the library's five families; anything else falls back to the job's kind", () => {
  for (const ok of ["dynamic_captions", "popup", "hybrid", "full_motion", "cap-0042", "pop-0001", "mgx-0010", "fm-0005", "hyb-0398"]) assert.ok(isEpochStyleId(ok), ok);
  for (const bad of ["", "cap-42", "abc-0001", "cap-0042; drop", "HYB-0001", 7, null]) assert.equal(isEpochStyleId(bad), false, String(bad));
  assert.equal(epochStyleFor({ kind: "caption_only" }), "dynamic_captions");
  assert.equal(epochStyleFor({ kind: "caption_only", epoch: { style: "hyb-0398" } }), "hyb-0398");
  assert.equal(epochStyleFor({ kind: "other", epoch: { style: "nope" } }), "popup");
  // the cinematic levels: picked from the library, or asked for in the message
  for (const ok of ["cinematic_light", "cinematic_medium", "cinematic_complex"]) assert.ok(isEpochStyleId(ok), ok);
  assert.equal(isEpochStyleId("cinematic_heavy"), false);
  assert.equal(epochStyleFor({ kind: "hybrid", epoch: { style: "cinematic_medium" } }), "cinematic_medium");
  assert.equal(epochStyleFor({ kind: "hybrid", prompt: "Make it a cinematic complex edit, please" }), "cinematic_complex");
  assert.equal(epochStyleFor({ kind: "caption_only", prompt: "Light cinematic look" }), "cinematic_light");
  assert.equal(epochStyleFor({ kind: "hybrid", prompt: "A cinematic edit. Medium length." }), "hybrid");
  assert.equal(epochStyleFor({ kind: "hybrid", epoch: { style: "cap-0042" }, prompt: "cinematic complex" }), "cap-0042");
  assert.equal(cinematicFromPrompt(undefined), null);
});

test("caption placement becomes the words Epoch reads; auto never overrides the prompt's own placement", () => {
  assert.equal(placementPhrase(undefined), "");
  assert.match(placementPhrase("top"), /captions at the top/i);
  assert.match(placementPhrase("bottom"), /captions at the bottom/i);
  assert.match(placementPhrase("auto"), /around the speaker/i);
  assert.equal(epochPrompt({ prompt: "cut it" }), "cut it");
  assert.equal(epochPrompt({ prompt: "cut it", epoch: { placement: "top" } }), "cut it\n\nCaptions at the top.");
  assert.equal(epochPrompt({ prompt: "put the captions at the bottom", epoch: { placement: "auto" } }), "put the captions at the bottom");
  assert.match(epochPrompt({ prompt: "put the captions at the bottom", epoch: { placement: "top" } }), /Captions at the top\.$/, "an explicit choice is sent");
});

test("music: the customer's choice, else none when the request brings its own sound or says so, else auto", () => {
  assert.equal(musicFor({ prompt: "a 30s TikTok" }), "auto");
  assert.equal(musicFor({ prompt: "no music please" }), "none");
  assert.equal(musicFor({ prompt: "x", voiceover: { key: "k", text: "t" } }), "none");
  assert.equal(musicFor({ prompt: "x", attachments: [{ kind: "sfx", name: "song.mp3" }] }), "none");
  assert.equal(musicFor({ prompt: "no music", epoch: { music: "auto" } }), "auto");
  assert.equal(musicFor({ prompt: "x", epoch: { music: "none" } }), "none");
});

test("brand kits: hex colours (upper-cased), known fonts, roundness 0–1, and only a logo key of Era's own shape", () => {
  const kit = brandKitSchema.parse({ ...DEFAULT_BRAND_KIT, primary: "#ff5a1f", logoKey: logoKeyFor("u-1", "abc", "png") });
  assert.equal(kit.primary, "#FF5A1F");
  assert.equal(kit.logoKey, "brand/u-1/logo-abc.png");
  assert.ok(isOwnLogoKey(kit.logoKey, "u-1") && !isOwnLogoKey(kit.logoKey, "u-2"));
  assert.equal(parseBrandKit({ ...DEFAULT_BRAND_KIT, primary: "red" }), null);
  assert.equal(parseBrandKit({ ...DEFAULT_BRAND_KIT, fontFamily: "Comic Sans" }), null);
  assert.equal(parseBrandKit({ ...DEFAULT_BRAND_KIT, roundness: 2 }), null);
  assert.equal(parseBrandKit({ ...DEFAULT_BRAND_KIT, logoKey: "uploads/u-1/../x.png" }), null);
  assert.equal(parseBrandKit({ ...DEFAULT_BRAND_KIT, extra: 1 }), null);
  assert.equal(parseBrandKit(null), null);
  assert.deepEqual(toEpochBrand(kit, "as_logo"), {
    primary: "#FF5A1F", secondary: "#14172B", accent: "#FFD400", text: "#FFFFFF", text_on_light: "#0E1020",
    font_family: "Montserrat", body_font: "Inter", arabic_font: "Cairo", roundness: 0.5, logo_asset: "as_logo",
  }); // prettier-ignore
  assert.equal("logo_asset" in toEpochBrand(kit, null), false);
});

test("composer options: up to 20 clips, takes only with footage, order only with takes; the request schema agrees", () => {
  assert.equal(MAX_CLIPS, 20);
  const takes = Array.from({ length: 25 }, (_, i) => ({ id: String(i), name: `t${i}.mp4`, progress: 1, key: `uploads/u/t${i}.mp4` }));
  const s = { ...INITIAL_EPOCH_EDIT, style: { id: "cap-0042", name: "x" }, takes, ordered: true };
  const o = epochOptionsFromState(s, true);
  assert.equal(o.style, "cap-0042");
  assert.equal(o.takes!.length, 19, "the main footage + 19 takes");
  assert.equal(o.ordered, true);
  assert.deepEqual(epochOptionsFromState(s, false), { style: "cap-0042", music: "auto", placement: "auto", stockBroll: true });
  assert.deepEqual(epochOptionsFromState(INITIAL_EPOCH_EDIT, true), { music: "auto", placement: "auto", stockBroll: true });
  assert.equal(epochOptionsFromState({ ...INITIAL_EPOCH_EDIT, stockBroll: false }, true).stockBroll, false);
  assert.ok(takesPending({ ...INITIAL_EPOCH_EDIT, takes: [{ id: "1", name: "a", progress: 0.4 }] }));
  assert.ok(epochOptionsSchema.safeParse(o).success);
  assert.equal(epochOptionsSchema.safeParse({ ...o, takes: takes.slice(0, 20).map((t) => ({ key: t.key })) }).success, false, "21 clips");
  assert.equal(epochOptionsSchema.safeParse({ style: "evil" }).success, false);
  assert.equal(epochOptionsSchema.safeParse({ takes: [{ key: "https://elsewhere/x.mp4" }] }).success, false);
  assert.equal(epochOptionsSchema.safeParse({ music: "loud" }).success, false);
  assert.equal(epochOptionsSchema.safeParse({ surprise: true }).success, false);
});

test("clip tray: reorder moves one clip; the first clip is the main footage, the rest are takes", () => {
  assert.deepEqual(moveItem(["a", "b", "c", "d"], 3, 0), ["d", "a", "b", "c"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 0, 9), ["b", "c", "a"], "clamped to the end");
  assert.deepEqual(moveItem(["a", "b"], 5, 0), ["a", "b"], "out of range: unchanged");
  const main = { name: "main.mp4", progress: 1, key: "uploads/u/main.mp4" };
  const takes = [
    { id: "t1", name: "one.mp4", progress: 1, key: "uploads/u/one.mp4" },
    { id: "t2", name: "two.mp4", progress: 0.5 },
  ];
  const list = clipsOf(main, takes);
  assert.deepEqual(list.map((c) => c.id), ["main", "t1", "t2"]);
  const back = splitClips(moveItem(list, 0, 2));
  assert.equal(back.main?.name, "one.mp4");
  assert.equal("id" in (back.main ?? {}), false);
  assert.deepEqual(back.takes.map((t) => t.name), ["two.mp4", "main.mp4"]);
  assert.equal(back.takes[1].id, "take-uploads/u/main.mp4");
  assert.deepEqual(splitClips([]), { main: null, takes: [] });
  assert.deepEqual(clipsOf(null, takes).map((c) => c.id), ["t1", "t2"]);
});

test("the editing feature is one more Epoch switch: off unless enabled, and off with Epoch off", () => {
  assert.ok((EPOCH_FEATURES as readonly string[]).includes("editing"));
  const base = { configured: true, healthy: true, mode: "on" as const, defaults: [], override: null, isAdmin: false, pricesConfirmed: false };
  assert.deepEqual(resolveFeatures(base), []);
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["editing"] }), ["editing"]);
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["editing"], mode: "off" }), []);
  assert.deepEqual(resolveFeatures({ ...base, defaults: ["editing"], configured: false }), []);
});

// ── the client ──────────────────────────────────────────────────────────────

type Call = { url: string; method: string; body: unknown };
function mockFetch(reply: (c: Call) => unknown) {
  const calls: Call[] = [];
  const f = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const c = { url: String(input), method: init.method ?? "GET", body: typeof init.body === "string" ? JSON.parse(init.body) : init.body };
    calls.push(c);
    const out = reply(c) as { __status?: number } | null;
    const status = out && typeof out === "object" && out.__status ? out.__status : 200;
    return new Response(JSON.stringify(out), { status, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return { f, calls };
}

test("client: edits carry style, brand, title, music, editorial and keep_order only when given; join and the style library", async () => {
  const { f, calls } = mockFetch((c) => (c.url.includes("/v1/edits") ? { edits: [{ id: "tl_1", timeline: {}, critique: { score: 1 }, valid: true }] } : c.url.includes("/join") ? { id: "as_j", status: "processing" } : { styles: [], total: 0, next_cursor: null }));
  const c = createEpochClient({ url: "https://epoch.test/", token: "svc" }, f);
  await c.edit("u1", { assetId: "as_1", style: "hyb-0398", platform: "tiktok", prompt: "p", idempotencyKey: "k" });
  assert.deepEqual(calls[0].body, { asset_id: "as_1", style: "hyb-0398", platform: "tiktok", prompt: "p", idempotency_key: "k" }, "no transcript, no options: Epoch's defaults");
  const brand = toEpochBrand(DEFAULT_BRAND_KIT, "as_logo");
  await c.edit("u1", { assetId: "as_1", style: "cap-0042", platform: "reels", prompt: "p", idempotencyKey: "k", brand, title: "Launch", music: "auto", editorial: true, keepOrder: false });
  assert.deepEqual(calls[1].body, { asset_id: "as_1", style: "cap-0042", platform: "reels", prompt: "p", idempotency_key: "k", brand, title: "Launch", music: "auto", editorial: true, keep_order: false });
  await c.join("u1", ["as_a", "as_b"], { filename: "my takes.mp4", ordered: true });
  assert.equal(calls[2].url, "https://epoch.test/v1/assets/join");
  assert.deepEqual(calls[2].body, { asset_ids: ["as_a", "as_b"], filename: "my takes.mp4", ordered: true });
  await c.join("u1", ["as_a", "as_b"]);
  assert.deepEqual(calls[3].body, { asset_ids: ["as_a", "as_b"], filename: "takes.mp4", ordered: false });
  await c.styleLibrary("u1", { family: "hybrid", q: "gold", cursor: "40", limit: 999 });
  assert.equal(calls[4].url, "https://epoch.test/v1/styles/library?family=hybrid&q=gold&cursor=40&limit=200");
  await c.styleLibrary("u1");
  assert.equal(calls[5].url, "https://epoch.test/v1/styles/library");
});

// ── the planner ─────────────────────────────────────────────────────────────

const TEXT = "Language: en · duration 12.00 s\n[0.00–2.00] So@0.00 here's@0.40 the@0.80 thing@1.10";
const r = (s: number) => ({ value: Math.round(s * 1000), rate: 1000 });
const TIMELINE: EtsTimeline = { id: "tl_9", metadata: { created_by: "heuristic" }, tracks: [{ kind: "video", items: [{ type: "clip", timeline_start: r(0), source_in: r(0), source_out: r(2) }] }] };

function job(input: Partial<JobRow["input"]> = {}): JobRow {
  return {
    id: "00000000-0000-4000-8000-000000000001", user_id: "u1", kind: "hybrid", job_type: "export", parent_job_id: null, routed_model: "claude-haiku-5-5", model: "claude-haiku-5-5",
    status: "running", low_balance: false, queued_reason: null, credits_tenths: 10, refunded: false, est_cost_usd: 0, cost_usd: null,
    input: { kind: "hybrid", type: "export", prompt: "make it pop\n\nFormat: 9:16", transcript: TEXT, media: { key: "uploads/u1/main.mp4", name: "main.mp4" }, ...input },
    output: null, error: null, created_at: "2026-11-20T00:00:00Z", started_at: null, finished_at: null,
  }; // prettier-ignore
}

function fakeEpoch() {
  const calls: { name: string; args: unknown[] }[] = [];
  let n = 0;
  const client = {
    upload: async (...args: unknown[]) => (calls.push({ name: "upload", args }), { id: `as_${++n}`, status: "processing" }),
    waitReady: async (...args: unknown[]) => (calls.push({ name: "ready", args }), { id: args[1], status: "ready" }),
    join: async (...args: unknown[]) => (calls.push({ name: "join", args }), { id: "as_joined", status: "processing" }),
    edit: async (...args: unknown[]) => (calls.push({ name: "edit", args }), { id: "tl_9", timeline: TIMELINE, critique: { score: 80 }, valid: true }),
  };
  return { client: client as unknown as EpochClient, calls };
}

const file = (name: string, contentType = "video/mp4"): FootageFile => ({ name, size: 3, contentType, read: async () => new Uint8Array(3) });

function planner(client: EpochClient, over: Partial<Parameters<typeof createEpochPlanner>[0]> = {}) {
  const runs = new Map<string, EpochRun>();
  const p = createEpochPlanner({
    client, defaultMode: "on", userMode: async () => null, footage: async (key) => file(key.split("/").pop()!),
    record: async (run) => void runs.set(run.job_id, run), runFor: async (id) => runs.get(id) ?? null, now: () => 1, ...over,
  });
  return { p, runs };
}

test("planner: editorial on and an automatic music bed by default; the library style and placement go with the edit", async () => {
  const { client, calls } = fakeEpoch();
  const { p } = planner(client);
  assert.ok(await p.plan(job({ epoch: { style: "hyb-0398", placement: "bottom" } })));
  const edit = calls.find((c) => c.name === "edit")!.args[1] as Record<string, unknown>;
  assert.equal(edit.style, "hyb-0398");
  assert.equal(edit.editorial, true);
  assert.equal(edit.music, "auto");
  assert.match(String(edit.prompt), /Captions at the bottom\.$/);
  assert.ok(edit.transcript, "one clip: Era's transcript is sent");
  assert.equal("brand" in edit, false, "no brand kit: no brand");

  const own = fakeEpoch();
  await planner(own.client).p.plan(job({ voiceover: { key: "voiceovers/u1/v.mp3", text: "hi" } }));
  assert.equal((own.calls.find((c) => c.name === "edit")!.args[1] as Record<string, unknown>).music, "none", "the request has its own sound");
});

test("planner: takes are uploaded (probe only), joined on Epoch (in the creator's order when asked) with Era's transcript of the joined timeline", async () => {
  const { client, calls } = fakeEpoch();
  const { p, runs } = planner(client);
  const out = await p.plan(job({ epoch: { takes: [{ key: "uploads/u1/b.mp4" }, { key: "uploads/u1/c.mp4" }], ordered: true } }));
  assert.ok(out);
  assert.deepEqual(calls.map((c) => c.name), ["upload", "upload", "upload", "ready", "ready", "ready", "join", "ready", "edit"]);
  assert.deepEqual(calls.filter((c) => c.name === "upload").map((c) => (c.args[1] as FootageFile).name), ["main.mp4", "b.mp4", "c.mp4"]);
  for (const up of calls.filter((c) => c.name === "upload")) {
    assert.equal(up.args[2], undefined, "a take carries no transcript");
    assert.deepEqual(up.args[3], { analyze: false, preview: false }, "a take is only probed");
  }
  const join = calls.find((c) => c.name === "join")!;
  assert.deepEqual(join.args[1], ["as_1", "as_2", "as_3"]);
  const jopts = join.args[2] as { filename: string; ordered: boolean; transcript?: unknown; preview?: boolean };
  assert.equal(jopts.filename, "main (takes).mp4");
  assert.equal(jopts.ordered, true);
  assert.ok(jopts.transcript, "the join carries Era's transcript of the joined timeline");
  assert.equal(jopts.preview, false);
  const edit = calls.find((c) => c.name === "edit")!.args[1] as Record<string, unknown>;
  assert.equal(edit.assetId, "as_joined");
  assert.ok("transcript" in edit, "the edit cuts from Era's transcript");
  assert.equal(runs.get(job().id)!.epoch_asset_id, "as_joined");

  const unordered = fakeEpoch();
  await planner(unordered.client).p.plan(job({ epoch: { takes: [{ key: "uploads/u1/b.mp4" }] } }));
  assert.equal((unordered.calls.find((c) => c.name === "join")!.args[2] as { ordered: boolean }).ordered, false, "no order given: Epoch's story order");

  const missing = fakeEpoch();
  const { p: p2, runs: r2 } = planner(missing.client, { footage: async (key) => (key.endsWith("b.mp4") ? null : file("main.mp4")) });
  assert.equal(await p2.plan(job({ epoch: { takes: [{ key: "uploads/u1/b.mp4" }] } })), null, "a missing take: Claude plans instead");
  assert.match(r2.get(job().id)!.error!, /takes/);
});

test("planner: the creator's brand kit goes with every edit, its logo uploaded as an image; a logo failure keeps the colours", async () => {
  const kit = { ...DEFAULT_BRAND_KIT, primary: "#123456", logoKey: "brand/u1/logo-a.png" };
  const { client, calls } = fakeEpoch();
  await planner(client, { brandKit: async () => kit, logo: async () => file("logo-a.png", "image/png") }).p.plan(job());
  const logoUpload = calls.filter((c) => c.name === "upload")[1];
  assert.equal((logoUpload.args[1] as FootageFile).contentType, "image/png");
  const edit = calls.find((c) => c.name === "edit")!.args[1] as { brand: Record<string, unknown> };
  assert.equal(edit.brand.primary, "#123456");
  assert.equal(edit.brand.logo_asset, "as_2");

  const broken = fakeEpoch();
  await planner(broken.client, { brandKit: async () => kit, logo: async () => { throw new Error("storage down"); } }).p.plan(job());
  const e2 = broken.calls.find((c) => c.name === "edit")!.args[1] as { brand: Record<string, unknown> };
  assert.equal(e2.brand.primary, "#123456");
  assert.equal("logo_asset" in e2.brand, false);

  const none = fakeEpoch();
  await planner(none.client, { brandKit: async () => { throw new Error("migration not applied"); } }).p.plan(job());
  assert.equal("brand" in (none.calls.find((c) => c.name === "edit")!.args[1] as object), false);
});

test("planner: an export's footage is imported while Era transcribes it, and the plan then only waits for it and edits", async () => {
  const { client, calls } = fakeEpoch();
  const imports: unknown[][] = [];
  (client as unknown as Record<string, unknown>).importUrl = async (...args: unknown[]) => (imports.push(args), { id: `as_imp${imports.length}`, status: "processing" });
  const kept = new Map<string, unknown>();
  const prepared = { get: async (id: string) => (kept.get(id) as never) ?? null, set: async (id: string, v: unknown) => void kept.set(id, v), drop: async (id: string) => void kept.delete(id) };
  const { p } = planner(client, { readUrl: async (key) => `https://r2.test/${key}?sig=1`, prepared });

  assert.equal(await p.prepare(job({ transcript: undefined })), true);
  assert.deepEqual(imports[0][1], { url: "https://r2.test/uploads/u1/main.mp4?sig=1", filename: "main.mp4", contentType: "video/mp4", size: 3 });
  assert.deepEqual(imports[0][2], { transcribe: false, analyze: true }, "analysed now, never transcribed by Epoch");
  assert.deepEqual(kept.get(job().id), { main: "as_imp1" });

  assert.ok(await p.plan(job()));
  assert.deepEqual(calls.map((c) => c.name), ["ready", "edit"], "no upload at plan time");
  assert.equal((calls[1].args[1] as { assetId: string }).assetId, "as_imp1");
  assert.ok((calls[1].args[1] as { transcript?: unknown }).transcript, "Era's transcript goes with the edit");
  assert.equal(kept.size, 0, "the record is dropped once used");

  // takes: each imported (probe only), joined at the plan with Era's transcript
  const t = fakeEpoch();
  const timports: unknown[][] = [];
  (t.client as unknown as Record<string, unknown>).importUrl = async (...args: unknown[]) => (timports.push(args), { id: `as_t${timports.length}`, status: "processing" });
  const tp = planner(t.client, { readUrl: async (key) => `https://r2.test/${key}`, prepared }).p;
  const withTakes = { epoch: { takes: [{ key: "uploads/u1/b.mp4" }], ordered: true } };
  await tp.prepare(job({ ...withTakes, transcript: undefined }));
  assert.deepEqual(timports.map((a) => a[2]), [{ transcribe: false, analyze: false }, { transcribe: false, analyze: false }]);
  const early = t.calls.find((c) => c.name === "join")!;
  assert.deepEqual(early.args[1], ["as_t1", "as_t2"], "the takes are joined at once, in order");
  assert.equal((early.args[2] as { transcribe?: boolean }).transcribe, false, "no transcript yet: Epoch makes none");
  assert.deepEqual(kept.get(job().id), { takes: ["as_t1", "as_t2"], joined: "as_joined" });
  t.calls.length = 0;
  await tp.plan(job(withTakes));
  assert.deepEqual(t.calls.map((c) => c.name), ["ready", "edit"], "the plan only waits for the joined video");
  assert.equal((t.calls[1].args[1] as { assetId: string }).assetId, "as_joined");

  // the transcript came back while prepare was still joining: the plan waits for that join, never starts a second
  const slow = fakeEpoch();
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  (slow.client as unknown as Record<string, unknown>).importUrl = async () => ({ id: `as_s${Math.random()}`, status: "processing" });
  const baseJoin = (slow.client as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>).join;
  (slow.client as unknown as Record<string, unknown>).join = async (...args: unknown[]) => (await gate, baseJoin(...args));
  const sp = planner(slow.client, { readUrl: async (key) => `https://r2.test/${key}`, prepared }).p;
  const preparing = sp.prepare(job({ ...withTakes, transcript: undefined }));
  await new Promise((r) => setTimeout(r, 20));
  assert.equal((kept.get(job().id) as { joining?: boolean }).joining, true);
  const planning = sp.plan(job(withTakes));
  await new Promise((r) => setTimeout(r, 400));
  release();
  await preparing;
  assert.ok(await planning);
  assert.equal(slow.calls.filter((c) => c.name === "join").length, 1, "one join of the takes");
  assert.equal((slow.calls.find((c) => c.name === "edit")!.args[1] as { assetId: string }).assetId, "as_joined");

  // the early import failed on Epoch: the plan uploads the footage as before
  const f = fakeEpoch();
  let first = true;
  (f.client as unknown as Record<string, unknown>).waitReady = async (...args: unknown[]) => {
    f.calls.push({ name: "ready", args });
    if (first) {
      first = false;
      throw new Error("asset_failed");
    }
    return { id: args[1], status: "ready" };
  };
  kept.set(job().id, { main: "as_broken" });
  assert.ok(await planner(f.client, { prepared }).p.plan(job()));
  assert.deepEqual(f.calls.map((c) => c.name), ["ready", "upload", "ready", "edit"]);

  // Epoch not "on" for this customer, or no presigned links: nothing is imported early
  const off = planner(fakeEpoch().client, { defaultMode: "shadow", readUrl: async () => "x", prepared }).p;
  assert.equal(await off.prepare(job()), false);
  assert.equal(await planner(fakeEpoch().client).p.prepare(job()), false);
});

test("client: waitReady rides out the rate limit; importUrl sends analyze/transcribe only when off", async () => {
  let n = 0;
  const { f, calls } = mockFetch(() => {
    n += 1;
    return n === 1 ? { __status: 429, code: "rate_limited" } : { id: "as_1", status: "ready" };
  });
  const c = createEpochClient({ url: "https://epoch.test/", token: "svc" }, f);
  assert.equal((await c.waitReady("u1", "as_1", { everyMs: 1 })).status, "ready");
  assert.equal(calls.length, 2);
  await c.importUrl("u1", { url: "https://r2/x", filename: "x.mp4", contentType: "video/mp4" }, { transcribe: false });
  assert.deepEqual(calls[2].body, { url: "https://r2/x", filename: "x.mp4", content_type: "video/mp4", transcribe: false });
});

// ── routes ──────────────────────────────────────────────────────────────────

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

function routes(opts: { features?: string[]; who?: string | null; kit?: unknown } = {}) {
  const calls: { name: string; args: unknown[] }[] = [];
  const stored = new Map<string, Uint8Array>();
  const removed: string[] = [];
  let kit: unknown = opts.kit ?? null;
  const client = new Proxy({} as EpochClient, {
    get: (_t, name: string) => async (...args: unknown[]) => {
      calls.push({ name, args });
      if (name === "styleLibrary") return { styles: [{ id: "cap-0001", family: "captions", name: "Arctic Flux · Montserrat", caption_preset: "vu_glow", font: "Manrope", templates: [], popups: [], palette: ["#FFFFFF", "#467CEB"] }], total: 1000, next_cursor: "40" };
      throw new Error(`unexpected Epoch call: ${name}`);
    },
  });
  const who = opts.who === undefined ? "alice" : opts.who;
  const deps = {
    account: async () => (who ? { id: who, isAdmin: false } : null),
    features: async () => (opts.features ?? ["editing"]) as never,
    client,
    store: {} as never,
    gen: {} as never,
    claudeJob: async () => null,
    thread: async () => null,
    run: async () => null,
    later: () => undefined,
    webhookSecrets: () => [],
    brand: { get: async () => kit, set: async (_u: string, k: unknown) => void (kit = k) },
    files: {
      put: async (key: string, body: Uint8Array) => void stored.set(key, body),
      open: async (key: string) => (stored.has(key) ? { stream: new Blob([stored.get(key)! as BlobPart]).stream(), contentType: "image/png" } : null),
      remove: async (keys: readonly string[]) => void removed.push(...keys),
    },
    newId: () => "id1",
  } satisfies RouteDeps;
  return { r: createEpochRoutes(deps), calls, stored, removed, kit: () => kit };
}

const req = (path: string, init: RequestInit = {}) => new Request(`https://era.test${path}`, init);
const put = (body: unknown) => req("/api/epoch/brand", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("routes: without the editing feature the style library and brand kit answer 404 and nothing is called; signed out is 401", async () => {
  const off = routes({ features: ["voice"] });
  for (const res of [await off.r.styles(req("/api/epoch/styles")), await off.r.getBrand(req("/api/epoch/brand")), await off.r.putBrand(put({ kit: null })),
                     await off.r.uploadLogo(req("/api/epoch/brand/logo", { method: "POST", headers: { "Content-Type": "image/png" }, body: PNG })), await off.r.logo(req("/api/epoch/brand/logo"))]) {
    assert.equal(res.status, 404);
  } // prettier-ignore
  assert.deepEqual(off.calls, []);
  assert.equal((await routes({ who: null }).r.styles(req("/api/epoch/styles"))).status, 401);
});

test("routes: the style library is asked as the signed-in customer; bad family or cursor is refused first", async () => {
  const { r, calls } = routes();
  const res = await r.styles(req("/api/epoch/styles?family=captions&q=glow&cursor=40&limit=500"));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { styles: { id: string; palette: string[] }[]; total: number; nextCursor: string };
  assert.equal(body.styles[0].id, "cap-0001");
  assert.equal((body.styles[0] as unknown as { name: string }).name, "Arctic Flow · Montserrat", "no model names reach customers");
  assert.equal(body.total, 1000);
  assert.equal(body.nextCursor, "40");
  assert.deepEqual(calls[0].args, ["alice", { family: "captions", q: "glow", cursor: "40", limit: 100 }]);
  assert.equal((await r.styles(req("/api/epoch/styles?family=nope"))).status, 400);
  assert.equal((await r.styles(req("/api/epoch/styles?cursor=abc"))).status, 400);
  assert.equal(calls.length, 1);
});

test("routes: brand kit saved per customer; a logo must be a real image of the customer's own; a replaced logo is deleted", async () => {
  const t = routes();
  assert.deepEqual(await (await t.r.getBrand(req("/api/epoch/brand"))).json(), { kit: null, logoUrl: null });
  // the logo: type, size and the bytes themselves are checked
  assert.equal((await t.r.uploadLogo(req("/api/epoch/brand/logo", { method: "POST", headers: { "Content-Type": "image/gif" }, body: PNG }))).status, 415);
  assert.equal((await t.r.uploadLogo(req("/api/epoch/brand/logo", { method: "POST", headers: { "Content-Type": "image/png" }, body: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]) }))).status, 415);
  assert.equal((await t.r.uploadLogo(req("/api/epoch/brand/logo", { method: "POST", headers: { "Content-Type": "image/png" }, body: new Uint8Array(2_000_001) }))).status, 413);
  const up = await t.r.uploadLogo(req("/api/epoch/brand/logo", { method: "POST", headers: { "Content-Type": "image/png" }, body: PNG }));
  assert.equal(up.status, 201);
  const { logoKey } = (await up.json()) as { logoKey: string };
  assert.equal(logoKey, "brand/alice/logo-id1.png");
  assert.ok(t.stored.has(logoKey));

  assert.equal((await t.r.putBrand(put({ kit: { ...DEFAULT_BRAND_KIT, logoKey: "brand/mallory/logo-x.png" } }))).status, 403, "someone else's logo");
  assert.equal((await t.r.putBrand(put({ kit: { ...DEFAULT_BRAND_KIT, primary: "nope" } }))).status, 400);
  const saved = await t.r.putBrand(put({ kit: { ...DEFAULT_BRAND_KIT, primary: "#abcdef", logoKey } }));
  assert.equal(saved.status, 200);
  assert.equal((t.kit() as { primary: string }).primary, "#ABCDEF");
  const got = (await (await t.r.getBrand(req("/api/epoch/brand"))).json()) as { logoUrl: string };
  assert.match(got.logoUrl, /^\/api\/epoch\/brand\/logo\?v=logo-id1\.png$/);
  const logo = await t.r.logo(req("/api/epoch/brand/logo"));
  assert.equal(logo.status, 200);
  assert.equal(logo.headers.get("x-content-type-options"), "nosniff");

  assert.equal((await t.r.putBrand(put({ kit: null }))).status, 200);
  assert.equal(t.kit(), null);
  assert.deepEqual(t.removed, [logoKey], "removing the kit deletes its logo");
  assert.equal((await t.r.logo(req("/api/epoch/brand/logo"))).status, 404);
  // cross-site writes are refused
  const cross = await t.r.putBrand(req("/api/epoch/brand", { method: "PUT", headers: { "Content-Type": "application/json", Origin: "https://evil.test" }, body: JSON.stringify({ kit: null }) }));
  assert.equal(cross.status, 403);
});

test("social styles: picked by id or asked for in the message; the format wins over the adjective", async () => {
  const { SOCIAL_STYLES, isSocialStyleId, socialFromPrompt } = await import("../src/lib/epoch/editing.ts");
  assert.equal(SOCIAL_STYLES.length, 11);
  for (const s of SOCIAL_STYLES) {
    assert.ok(isEpochStyleId(s.id) && isSocialStyleId(s.id));
    assert.equal(epochStyleFor({ kind: "hybrid", epoch: { style: s.id } }), s.id);
  }
  assert.equal(epochStyleFor({ kind: "caption_only", prompt: "make it viral" }), "viral_talking_head");
  assert.equal(epochStyleFor({ kind: "hybrid", prompt: "turn this into a podcast clip" }), "podcast_clip");
  assert.equal(socialFromPrompt("a viral podcast clip"), "podcast_clip");
  assert.equal(socialFromPrompt("make it a viral ad"), "ugc_ad");
  assert.equal(socialFromPrompt("edit it like a mini-doc"), "story_doc");
  assert.equal(socialFromPrompt("clean aesthetic vlog"), "clean_aesthetic");
  assert.equal(socialFromPrompt("an educational explainer"), "explainer");
  assert.equal(socialFromPrompt("add captions please"), null);
  assert.equal(socialFromPrompt("give me a youtube retention edit"), "trend_retention");
  assert.equal(socialFromPrompt("a premium edit of this podcast"), "trend_premium");
  assert.equal(socialFromPrompt("this podcast, premium vibes"), "podcast_clip");
  for (const s of SOCIAL_STYLES) assert.ok(!/beast|iman|luke/i.test(`${s.name} ${s.line} ${s.adds.join(" ")}`), s.id);
  assert.equal(epochStyleFor({ kind: "hybrid", prompt: "a cinematic complex edit, make it viral" }), "cinematic_complex");
});

test("stock b-roll: the switch wins, a prompt can say no, otherwise Epoch's default", () => {
  assert.equal(stockBrollFor({ prompt: "make it punchy", epoch: { stockBroll: false } }), false);
  assert.equal(stockBrollFor({ prompt: "no stock footage please", epoch: { stockBroll: true } }), true);
  assert.equal(stockBrollFor({ prompt: "no stock footage please" }), false);
  assert.equal(stockBrollFor({ prompt: "No b-roll, just me talking" }), false);
  assert.equal(stockBrollFor({ prompt: "make it punchy" }), undefined);
  assert.ok(epochOptionsSchema.safeParse({ stockBroll: false }).success);
});
