import { test } from "node:test";
import assert from "node:assert/strict";
import { ManualSpecError, buildManualSpec, manualSpecTooBig } from "../src/lib/editor/manual-spec.ts";
import type { RenderSpec } from "../sandbox/render/src/types.ts";

// The renderer must never trust the browser: a hand edit is rebuilt against the server's own spec of its plan.

const base = (): RenderSpec => ({
  version: 1, title: "Plan", kind: "caption_only", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: 120, duration: 4,
  hasFootage: true,
  segments: [{ srcIn: 0, srcOut: 4, frames: 120, startFrame: 0, zoom: 1 }],
  captions: [],
  scenes: [
    { start: 1, end: 2, type: "broll", keywords: [], icons: [], palette: { bg: "#000000", fg: "#ffffff", accent: "#ff0000" }, transition: false, fullFrame: true, detail: "",
      media: { kind: "photo", url: "", key: "results/u1/generated/a.png", credit: "AI-generated" } },
  ],
  zooms: [],
  voiceover: { text: "hello", key: "results/u1/voiceovers/x.mp3", url: "" },
  music: { query: "lofi", url: "https://cdn.example/music.mp3", credit: "CC BY" },
  safe: { top: 0.1, bottom: 0.1, left: 0.05, right: 0.05 },
  language: "en",
} as RenderSpec);

const edited = (over: Record<string, unknown> = {}) => ({
  aspect: "1:1",
  segments: [
    { srcIn: 0, frames: 30, zoom: 1.2, speed: 2, look: "warm", volume: 0 },
    { srcIn: 2, frames: 45, zoom: 9, src: 5, look: "evil" },
  ],
  captions: [{ start: 0.1, end: 0.9, text: "hi there", style: "nope", words: [{ text: "hi", start: 0.1, end: 0.5 }] }],
  scenes: [],
  sfx: [{ at: 0.5, sound: "pop", id: "syn_whoosh_00", url: "https://evil.example/x.ogg", gain: 99 }, { at: 1, sound: "boom" }],
  transitions: [{ at: 1, kind: "flash" }, { at: 1.2, kind: "explode" }],
  music: { volume: 0.5, url: "https://evil.example/song.mp3" },
  voiceover: { text: "x", url: "https://evil.example/vo.mp3" },
  ...over,
});

test("bounds every number and name, rebuilds the frame size, keeps pieces back to back", () => {
  const s = buildManualSpec(edited(), base(), { userId: "u1", sfxBase: "https://epoch.example" });
  assert.deepEqual([s.aspect, s.width, s.height], ["1:1", 1080, 1080]);
  assert.equal(s.segments.length, 2);
  assert.equal(s.segments[0].speed, 2);
  assert.equal(s.segments[0].srcOut, 2); // 30 frames at 2x = 2 s of source
  assert.equal(s.segments[0].look, "warm");
  assert.equal(s.segments[0].volume, 0);
  assert.equal(s.segments[1].zoom, 2.5);
  assert.equal(s.segments[1].src, undefined); // only one source
  assert.equal(s.segments[1].look, undefined);
  assert.equal(s.segments[1].startFrame, 30);
  assert.equal(s.durationInFrames, 75);
  assert.equal(s.captions[0].style, "clean_pop");
});

test("sounds: library ids get Era's own URL; a browser URL is ignored; levels bounded", () => {
  const s = buildManualSpec(edited(), base(), { userId: "u1", sfxBase: "https://epoch.example" });
  assert.equal(s.sfx?.length, 1);
  assert.equal(s.sfx?.[0].url, "https://epoch.example/v1/library/sfx/whoosh_fast/syn_whoosh_00.ogg");
  assert.equal(s.sfx?.[0].gain, 12);
  assert.deepEqual(s.transitions, [{ at: 1, kind: "flash" }]);
});

test("music and voiceover come from the server's plan, never the browser", () => {
  const s = buildManualSpec(edited(), base(), { userId: "u1" });
  assert.equal(s.music?.url, "https://cdn.example/music.mp3");
  assert.equal(s.music?.volume, 0.5);
  assert.equal(s.voiceover?.key, "results/u1/voiceovers/x.mp3");
  const without = buildManualSpec(edited({ music: undefined, voiceover: undefined }), base(), { userId: "u1" });
  assert.equal(without.music, undefined);
  assert.equal(without.voiceover, undefined);
});

test("media: the plan's own by its browser URL, the customer's own keys, known stock hosts; nothing else", () => {
  const scene = (media: unknown) => ({ start: 0.2, end: 1, type: "broll", keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f00" }, transition: false, fullFrame: true, detail: "", media });
  const s = buildManualSpec(
    edited({
      scenes: [
        scene({ kind: "photo", url: "/api/claude/asset?key=results%2Fu1%2Fgenerated%2Fa.png", credit: "x" }),
        scene({ kind: "photo", url: "/api/claude/asset?key=results%2Fu2%2Fgenerated%2Fb.png", credit: "x" }),
        scene({ kind: "video", url: "/api/claude/footage?jobId=abc123&broll=1", credit: "x" }),
        scene({ kind: "video", url: "https://videos.pexels.com/v.mp4", credit: "Pexels" }),
        scene({ kind: "video", url: "https://169.254.169.254/latest", credit: "x" }),
        scene({ kind: "photo", url: "file:///etc/passwd", key: "../../x", credit: "x" }),
      ],
    }),
    base(),
    { userId: "u1" },
  );
  const media = s.scenes.map((x) => x.media);
  assert.equal(media[0]?.key, "results/u1/generated/a.png");
  assert.equal(media[1], undefined);
  assert.equal(media[2]?.url, "era-media:broll/1");
  assert.equal(media[3]?.url, "https://videos.pexels.com/v.mp4");
  assert.equal(media[4], undefined);
  assert.equal(media[5], undefined);
});

test("an edit with no footage left is refused; oversize edits are caught", () => {
  assert.throws(() => buildManualSpec(edited({ segments: [] }), base(), { userId: "u1" }), ManualSpecError);
  assert.equal(manualSpecTooBig({ captions: "x".repeat(500_000) }), true);
  assert.equal(manualSpecTooBig(edited()), false);
});

test("an editing archetype is kept only when it is one of the ten", () => {
  assert.equal(buildManualSpec(edited({ archetype: "documentary" }), base(), { userId: "u1" }).archetype, "documentary");
  assert.equal(buildManualSpec(edited({ archetype: "<script>" }), base(), { userId: "u1" }).archetype, undefined);
  assert.equal(buildManualSpec(edited(), base(), { userId: "u1" }).archetype, undefined);
});

test("a motion template scene keeps a known id and only props shaped like its defaults", () => {
  const scene = (template: unknown) => ({ start: 0.5, end: 2, type: "graphic", keywords: [], icons: [], palette: { bg: "#000000", fg: "#ffffff", accent: "#ff0000" }, transition: false, fullFrame: false, detail: "", template });
  const s = buildManualSpec(edited({ scenes: [
    scene({ id: "kpi", props: { title: "Q3 at a glance", values: [1, 2, "x"], labels: ["A", "B"], ink: "#ffffff", evil: "<script>", deltas: "nope" } }),
    scene({ id: "not-a-template", props: { title: "x" } }),
  ] }), base(), { userId: "u1" });
  assert.equal(s.scenes.length, 2);
  assert.deepEqual(s.scenes[0].template, { id: "kpi", props: { title: "Q3 at a glance", labels: ["A", "B"], ink: "#ffffff" } });
  assert.equal(s.scenes[0].fullFrame, true);
  assert.equal(s.scenes[1].template, undefined);
});
