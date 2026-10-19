import { test } from "node:test";
import assert from "node:assert/strict";
import { attachMedia, findIcon, iconSlug, pickVideoFile, resetIconIndex, SIMPLE_ICONS } from "../src/lib/render/media.ts";
import { buildRenderSpec, parsePlan, soundCues, tightenClips, type RenderPlan } from "../src/lib/render/spec.ts";
import { createImageGenerator, GEMINI_IMAGE_MODEL, GENERATED_CREDIT, generatedKey, MAX_GENERATED } from "../src/lib/render/generate.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

const plan = (p: Partial<RenderPlan>): RenderPlan => ({ clips: [{ in: 0, out: 20 }], captions: [], overlays: [], ...p });

// ── The plan's media requests ──────────────────────────────────────────────

test("parsePlan keeps a well-formed media request and drops a malformed one without failing the plan", () => {
  const ok = parsePlan(JSON.stringify({ clips: [{ in: 0, out: 5 }], overlays: [
    { start: 1, end: 3, type: "broll", detail: "a phone", media: { kind: "video", query: "hands holding a phone" } },
    { start: 3, end: 4, type: "broll", detail: "bad", media: { kind: "gif", query: "x" } },
    { start: 4, end: 5, type: "broll", detail: "empty", media: { kind: "photo", query: "  " } },
  ] }));
  assert.ok(ok.ok);
  if (!ok.ok) return;
  assert.deepEqual(ok.plan.overlays[0].media, { kind: "video", query: "hands holding a phone" });
  assert.equal(ok.plan.overlays[1].media, undefined);
  assert.equal(ok.plan.overlays[2].media, undefined);
});

test("buildRenderSpec carries media requests on cutaways and graphics, never on text pops or caption-only edits", () => {
  const p = plan({ overlays: [
    { start: 2, end: 4, type: "broll", detail: "'Apple'", media: { kind: "logo", query: "Apple" } },
    { start: 5, end: 7, type: "graphic", detail: "a busy mall", media: { kind: "video", query: "crowded shopping mall" } },
    { start: 8, end: 9, type: "text", detail: "'70%'", media: { kind: "photo", query: "sale sign" } },
  ] });
  const hybrid = buildRenderSpec({ plan: p, kind: "hybrid", aspect: "9:16", hasFootage: true, sourceDuration: 20 });
  assert.deepEqual(hybrid.scenes.map((s) => s.want?.kind ?? null), ["logo", "video", null]);
  // Without media found, a hybrid scene is still a card: the renderer only goes full frame when media exists.
  assert.deepEqual(hybrid.scenes.map((s) => s.fullFrame), [false, false, false]);
  const captionsOnly = buildRenderSpec({ plan: p, kind: "caption_only", aspect: "9:16", hasFootage: true, sourceDuration: 20 });
  assert.equal(captionsOnly.scenes.filter((s) => s.want).length, 0);
});

// ── Logos ───────────────────────────────────────────────────────────────────

test("iconSlug follows Simple Icons' rule; findIcon matches titles, slugs and aliases, ignoring the word 'logo'", () => {
  assert.equal(iconSlug("Apple"), "apple");
  assert.equal(iconSlug("Coca-Cola"), "cocacola");
  assert.equal(iconSlug("AT&T"), "atandt");
  assert.equal(iconSlug("Google+"), "googleplus");
  assert.equal(iconSlug("Node.js"), "nodedotjs");
  assert.equal(iconSlug("Citroën"), "citroen");
  const index = [
    { title: "Apple", hex: "000000" },
    { title: ".ENV", slug: "dotenv", hex: "ECD53F" },
    { title: "X", hex: "000000", aliases: { aka: ["Twitter X"] } },
  ];
  assert.equal(findIcon(index, "Apple logo")?.title, "Apple");
  assert.equal(findIcon(index, "apple")?.title, "Apple");
  assert.equal(findIcon(index, "Twitter X")?.title, "X");
  assert.equal(findIcon(index, "dotenv")?.title, ".ENV");
  assert.equal(findIcon(index, "Samsung"), null);
  assert.equal(findIcon(index, "logo"), null);
});

// ── Footage ─────────────────────────────────────────────────────────────────

test("pickVideoFile takes the MP4 closest to the output's short side, never above 4K", () => {
  const files = [
    { link: "https://v/sd.mp4", file_type: "video/mp4", width: 640, height: 360 },
    { link: "https://v/hd.mp4", file_type: "video/mp4", width: 1920, height: 1080 },
    { link: "https://v/uhd.mp4", file_type: "video/mp4", width: 4096, height: 2304 },
    { link: "https://v/hd.webm", file_type: "video/webm", width: 1920, height: 1080 },
  ];
  assert.equal(pickVideoFile(files, 1080), "https://v/hd.mp4");
  assert.equal(pickVideoFile(files, 360), "https://v/sd.mp4");
  assert.equal(pickVideoFile([{ link: "http://insecure/x.mp4", file_type: "video/mp4", width: 1920, height: 1080 }], 1080), undefined);
});

// ── attachMedia with a fake internet ───────────────────────────────────────

function spec(scenes: Partial<RenderSpec["scenes"][number]>[]): RenderSpec {
  return {
    version: 1, title: "t", kind: "hybrid", aspect: "16:9", width: 1920, height: 1080, fps: 30, durationInFrames: 300, duration: 10,
    hasFootage: true, segments: [], captions: [], zooms: [], safe: { top: 0.1, bottom: 0.1, left: 0.1, right: 0.1 }, language: "en",
    scenes: scenes.map((s, i) => ({
      start: i, end: i + 1, type: "broll", keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: false, detail: "", ...s,
    })),
  };
}

function fakeFetch(routes: Record<string, unknown>) {
  const calls: string[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    if (!key) return new Response("not found", { status: 404 });
    if (key.includes("api.pexels.com")) assert.equal((init?.headers as Record<string, string>)?.Authorization, "pexels-key");
    return new Response(JSON.stringify(routes[key]), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return { f, calls };
}

const ICON_DATA = [{ title: "Apple", hex: "000000" }, { title: "Nike", hex: "111111" }];

test("attachMedia: logos from Simple Icons, footage from Pexels, each distinct request searched once", async () => {
  resetIconIndex();
  const { f, calls } = fakeFetch({
    [`${SIMPLE_ICONS}/data/simple-icons.json`]: ICON_DATA,
    "https://api.pexels.com/videos/search": { videos: [{ user: { name: "Ana" }, video_files: [{ link: "https://videos.pexels.com/1.mp4", file_type: "video/mp4", width: 1920, height: 1080 }] }] },
  });
  const out = await attachMedia(spec([
    { want: { kind: "logo", query: "Apple" } },
    { want: { kind: "video", query: "crowded mall" } },
    { want: { kind: "video", query: "Crowded Mall " } },
    { type: "graphic" },
  ]), { keys: { pexels: "pexels-key" }, fetch: f });
  assert.deepEqual(out.scenes[0].media, { kind: "logo", url: `${SIMPLE_ICONS}/icons/apple.svg`, color: "#000000", credit: "Apple logo via Simple Icons (CC0); trademark of its owner" });
  assert.equal(out.scenes[1].media?.url, "https://videos.pexels.com/1.mp4");
  assert.equal(out.scenes[1].media?.credit, "Video by Ana on Pexels (Pexels licence)");
  assert.equal(out.scenes[2].media?.url, "https://videos.pexels.com/1.mp4");
  assert.equal(out.scenes[3].media, undefined);
  assert.equal(calls.filter((c) => c.includes("videos/search")).length, 1);
  assert.ok(calls.find((c) => c.includes("videos/search"))!.includes("orientation=landscape"));
});

test("attachMedia: without keys a video request falls back to an Openverse photo; nothing found leaves the scene as it was", async () => {
  resetIconIndex();
  const { f, calls } = fakeFetch({
    "https://api.openverse.org/v1/images/": { results: [
      { url: "https://live.staticflickr.com/a.gif", filetype: "gif", title: "anim" },
      { url: "https://live.staticflickr.com/b.jpg", filetype: "jpg", title: "Mall", creator: "Sam", license: "by", license_version: "2.0" },
    ] },
  });
  const out = await attachMedia(spec([{ want: { kind: "video", query: "mall" } }, { want: { kind: "logo", query: "NoSuchBrandAnywhere" } }]), { keys: {}, fetch: f });
  assert.deepEqual(out.scenes[0].media, { kind: "photo", url: "https://live.staticflickr.com/b.jpg", credit: '"Mall" by Sam (BY 2.0) via Openverse' });
  assert.equal(out.scenes[1].media, undefined);
  assert.ok(!calls.some((c) => c.includes("pexels.com") || c.includes("pixabay.com")));
  assert.ok(calls.find((c) => c.includes("openverse"))!.includes("license_type=commercial"));
});

test("attachMedia never throws: a fetch that rejects just means no media", async () => {
  resetIconIndex();
  const broken = (async () => {
    throw new Error("offline");
  }) as typeof fetch;
  const s = spec([{ want: { kind: "photo", query: "x" } }, { want: { kind: "logo", query: "Apple" } }]);
  const out = await attachMedia(s, { keys: { pexels: "k", pixabay: "k" }, fetch: broken });
  assert.deepEqual(out.scenes.map((x) => x.media), [undefined, undefined]);
});

test("attachMedia stops searching when its time budget runs out", async () => {
  resetIconIndex();
  let calls = 0;
  const slow = (async (_u: string | URL | Request, init?: RequestInit) => {
    calls++;
    await new Promise((resolve, reject) => {
      const t = setTimeout(resolve, 5_000);
      init?.signal?.addEventListener("abort", () => { clearTimeout(t); reject(new Error("aborted")); });
    });
    return new Response("{}");
  }) as typeof fetch;
  const scenes = Array.from({ length: 12 }, (_, i) => ({ want: { kind: "photo" as const, query: `thing ${i}` } }));
  const started = Date.now();
  const out = await attachMedia(spec(scenes), { keys: {}, fetch: slow, budgetMs: 300 });
  assert.ok(Date.now() - started < 2_000);
  assert.ok(calls <= 4); // only the first round of workers started before the budget ran out
  assert.equal(out.scenes.filter((s) => s.media).length, 0);
});

// ── Sound design ────────────────────────────────────────────────────────────

test("soundCues: a whoosh leads into cutaways and section changes, a hit under text pops, a pop under cards; crowded or late cues are dropped", () => {
  const scene = (start: number, s: Partial<RenderSpec["scenes"][number]> = {}) =>
    ({ start, end: start + 1, type: "broll" as const, keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: false, detail: "", ...s });
  const cues = soundCues([
    scene(0.1, { want: { kind: "video", query: "city" } }), // whoosh, clamped to 0
    scene(2, { type: "text" }), // hit
    scene(2.2, { type: "text" }), // too close to the hit: dropped
    scene(4), // a card: pop
    scene(6, { transition: true, type: "graphic" }), // whoosh, 0.18 s early
    scene(9.95, { type: "text" }), // past the end: dropped
  ], 10);
  assert.deepEqual(cues, [{ at: 0, sound: "whoosh" }, { at: 2, sound: "hit" }, { at: 4, sound: "pop" }, { at: 5.82, sound: "whoosh" }]);
});

test("buildRenderSpec adds sound cues for its scenes", () => {
  const p = plan({ overlays: [
    { start: 2, end: 4, type: "broll", detail: "a mall", media: { kind: "video", query: "crowded mall" } },
    { start: 8, end: 9, type: "text", detail: "'70%'" },
  ] });
  const s = buildRenderSpec({ plan: p, kind: "hybrid", aspect: "16:9", hasFootage: true, sourceDuration: 20 });
  assert.deepEqual(s.sfx, [{ at: 1.82, sound: "whoosh" }, { at: 8, sound: "hit" }]);
});

// ── Dead air ────────────────────────────────────────────────────────────────

test("tightenClips trims long pauses out of talking clips and leaves quiet clips exactly as cut", () => {
  const fps = 30;
  // 0–10 s of talking with a 2 s pause (4.0 → 6.0) and short pauses kept.
  const words = [{ start: 0.2, end: 1.5 }, { start: 1.8, end: 4.0 }, { start: 6.0, end: 9.9 }];
  const out = tightenClips([{ inF: 0, outF: 300 }], words, fps);
  assert.deepEqual(out, [{ inF: 0, outF: 120 + 5 }, { inF: 180 - 5, outF: 300 }]); // 0.15 s kept each side of the cut
  // A demo clip with one line and a long silent stretch: under half speech, so untouched.
  const quiet = [{ inF: 300, outF: 600 }];
  assert.deepEqual(tightenClips(quiet, [{ start: 10.5, end: 12 }], fps), quiet);
  // Long silence before the first word is trimmed; a short one after the last is kept.
  assert.deepEqual(tightenClips([{ inF: 0, outF: 150 }], [{ start: 1.5, end: 4.5 }], fps), [{ inF: 45 - 5, outF: 150 }]);
});

// ── AI images ───────────────────────────────────────────────────────────────

function memoryStore() {
  const saved = new Map<string, { bytes: Buffer; type: string }>();
  return { saved, store: { exists: async (k: string) => saved.has(k), save: async (k: string, bytes: Buffer, type: string) => void saved.set(k, { bytes, type }) } };
}

function geminiFetch(reply: unknown = { candidates: [{ content: { parts: [{ text: "here" }, { inlineData: { mimeType: "image/png", data: Buffer.from("PNG!").toString("base64") } }] } }] }) {
  const calls: { url: string; body: { contents: { parts: { text: string }[] }[]; generationConfig: { imageConfig: { aspectRatio: string } } }; key: string | null }[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body)), key: new Headers(init?.headers).get("x-goog-api-key") });
    return new Response(JSON.stringify(reply), { status: 200 });
  }) as typeof fetch;
  return { f, calls };
}

test("the image generator asks Gemini for a text-free photo in the video's shape, keeps it privately and reuses it", async () => {
  const { saved, store } = memoryStore();
  const { f, calls } = geminiFetch();
  const gen = createImageGenerator({ apiKey: "g-key", store, userId: "u1", fetch: f });
  const m = await gen({ kind: "video", query: "Rooftop garden at dusk" }, "9:16");
  const key = generatedKey("u1", GEMINI_IMAGE_MODEL, "9:16", "rooftop garden at dusk");
  assert.deepEqual(m, { kind: "photo", url: "", key, credit: GENERATED_CREDIT });
  assert.ok(key.startsWith("results/u1/generated/"));
  assert.equal(saved.get(key)?.bytes.toString(), "PNG!");
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.includes(`/models/${GEMINI_IMAGE_MODEL}:generateContent`));
  assert.equal(calls[0].key, "g-key");
  assert.equal(calls[0].body.generationConfig.imageConfig.aspectRatio, "9:16");
  assert.match(calls[0].body.contents[0].parts[0].text, /Rooftop garden at dusk.*No text/);
  // Same request again: served from storage, no second (paid) call.
  assert.deepEqual(await gen({ kind: "photo", query: "rooftop garden at dusk " }, "9:16"), m);
  assert.equal(calls.length, 1);
  // Logos are never generated; a reply without an image gives nothing.
  assert.equal(await gen({ kind: "logo", query: "Apple" }, "9:16"), undefined);
  const empty = createImageGenerator({ apiKey: "k", store: memoryStore().store, userId: "u1", fetch: geminiFetch({ candidates: [] }).f });
  assert.equal(await empty({ kind: "photo", query: "x" }, "16:9"), undefined);
});

test("attachMedia generates images only for what stock left empty, at most MAX_GENERATED, never logos", async () => {
  resetIconIndex();
  const { f } = fakeFetch({ "https://api.pexels.com/v1/search": { photos: [{ photographer: "Bo", src: { large2x: "https://images.pexels.com/found.jpg" } }] } });
  const asked: string[] = [];
  const generate = async (w: { kind: string; query: string }) => {
    asked.push(w.query);
    return { kind: "photo" as const, url: "", key: `results/u/generated/${w.query}.png`, credit: GENERATED_CREDIT };
  };
  const scenes = [
    { want: { kind: "logo" as const, query: "NoSuchBrand" } },
    { want: { kind: "video" as const, query: "one" } },
    { want: { kind: "video" as const, query: "two" } },
    { want: { kind: "video" as const, query: "three" } },
    { want: { kind: "video" as const, query: "four" } },
  ];
  const noStock = (async () => new Response("{}", { status: 404 })) as typeof fetch;
  const out = await attachMedia(spec(scenes), { keys: {}, fetch: noStock, generate });
  assert.equal(out.scenes[0].media, undefined);
  assert.deepEqual(asked.sort(), ["one", "three", "two"]);
  assert.equal(out.scenes.filter((s) => s.media?.key).length, MAX_GENERATED);
  // Stock found → nothing generated.
  asked.length = 0;
  const found = await attachMedia(spec([{ want: { kind: "photo", query: "desk" } }]), { keys: { pexels: "pexels-key" }, fetch: f, generate });
  assert.equal(found.scenes[0].media?.url, "https://images.pexels.com/found.jpg");
  assert.deepEqual(asked, []);
});

// ── Music ───────────────────────────────────────────────────────────────────

test("a plan's music mood goes on the spec; no mood (or a malformed one) means no music", () => {
  const withMood = parsePlan(JSON.stringify({ clips: [{ in: 0, out: 5 }], music: "calm piano" }));
  const bad = parsePlan(JSON.stringify({ clips: [{ in: 0, out: 5 }], music: { mood: "x" } }));
  assert.ok(withMood.ok && bad.ok);
  if (!withMood.ok || !bad.ok) return;
  assert.deepEqual(buildRenderSpec({ plan: withMood.plan, kind: "hybrid", aspect: "16:9", hasFootage: true, sourceDuration: 20 }).music, { query: "calm piano" });
  assert.equal(buildRenderSpec({ plan: bad.plan, kind: "hybrid", aspect: "16:9", hasFootage: true, sourceDuration: 20 }).music, undefined);
});

test("attachMedia finds a CC0/CC BY track at least 30 s long, preferring one as long as the video, and credits it", async () => {
  resetIconIndex();
  const { f, calls } = fakeFetch({
    "https://api.openverse.org/v1/audio/": { results: [
      { url: "https://jamendo/short.mp3", title: "Short", creator: "A", license: "by", license_version: "3.0", duration: 20_000, filetype: "mp32" },
      { url: "https://jamendo/medium.mp3", title: "Medium", creator: "B", license: "by", license_version: "3.0", duration: 45_000, filetype: "mp32" },
      { url: "https://jamendo/long.mp3", title: "Long", creator: "C", license: "cc0", duration: 200_000, filetype: "mp32" },
    ] },
  });
  const s = { ...spec([]), music: { query: "upbeat electronic" } };
  const out = await attachMedia(s, { keys: {}, fetch: f });
  // A 10 s video: the best-ranked track that is long enough (the 20 s one is under the 30 s minimum).
  assert.deepEqual(out.music, { query: "upbeat electronic", url: "https://jamendo/medium.mp3", credit: 'Music: "Medium" by B (CC BY 3.0) via Openverse' });
  const q = calls.find((c) => c.includes("/v1/audio/"))!;
  assert.ok(q.includes("license=by,cc0") && q.includes("category=music"));
  // A 300 s video: no track is that long, so the longest (looped by the renderer) is taken.
  const long = await attachMedia({ ...s, duration: 300 }, { keys: {}, fetch: f });
  assert.equal(long.music?.url, "https://jamendo/long.mp3");
  assert.equal(long.music?.credit, 'Music: "Long" by C (CC0) via Openverse');
  // Nothing found: the spec keeps its music request and renders without music.
  const none = await attachMedia(s, { keys: {}, fetch: fakeFetch({}).f });
  assert.deepEqual(none.music, { query: "upbeat electronic" });
});
