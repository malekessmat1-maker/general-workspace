import { test } from "node:test";
import assert from "node:assert/strict";
import type { RenderSpec } from "../sandbox/render/src/types.ts";
import { buildProject, sfxWavUrl, timecode } from "../src/lib/export/timeline.ts";
import { toEdl, toFcpxml, toSrt, toXmeml } from "../src/lib/export/formats.ts";
import { projectZip, readme } from "../src/lib/export/package.ts";
import { crc32, zipStream } from "../src/lib/export/zip.ts";
import { TarReader } from "../src/lib/export/tar.ts";
import { overlaySceneIndexes } from "../src/lib/export/timeline.ts";


const spec = (over: Partial<RenderSpec> = {}): RenderSpec => ({
  version: 1, title: "Launch day: what we learned", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30,
  durationInFrames: 300, duration: 10, hasFootage: true,
  segments: [
    { srcIn: 0, srcOut: 4, frames: 120, startFrame: 0, zoom: 1 },
    { srcIn: 6, srcOut: 9, frames: 60, startFrame: 120, zoom: 1, speed: 1.5 },
    { srcIn: 12, srcOut: 16, frames: 120, startFrame: 180, zoom: 1.2, volume: 0.5 },
  ],
  captions: [
    { start: 0, end: 2, text: "We shipped it & it worked", style: "clean_pop", words: [] },
    { start: 2, end: 4.5, text: "<three> things changed", style: "clean_pop", words: [] },
  ],
  scenes: [
    { start: 1, end: 3, type: "broll", keywords: ["rocket"], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f60" }, transition: true, fullFrame: true, detail: "", media: { kind: "video", url: "https://cdn.example.com/rocket.mp4", credit: "Video by A (Pixabay)" } },
    { start: 4, end: 5, type: "text", keywords: ["70%"], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f60" }, transition: false, fullFrame: false, detail: "" },
    { start: 6, end: 8, type: "graphic", keywords: ["chart"], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f60" }, transition: true, fullFrame: false, detail: "" },
    { start: 8, end: 9, type: "graphic", keywords: ["Acme"], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f60" }, transition: false, fullFrame: true, detail: "", media: { kind: "logo", url: "https://logo.example.com/acme.svg", credit: "Logo" } },
  ],
  zooms: [{ start: 6, end: 10, scale: 1.2 }],
  sfx: [{ at: 0.9, sound: "whoosh", id: "syn_whoosh_00", url: "https://epoch.example.com/v1/library/sfx/whoosh_fast/syn_whoosh_00.ogg" }, { at: 4, sound: "hit" }],
  music: { query: "upbeat", url: "https://music.example.com/track.mp3", credit: "Music: \"T\" by B (CC BY 4.0) via Openverse" },
  safe: { top: 0.1, bottom: 0.2, left: 0.05, right: 0.05 },
  language: "en",
  ...over,
});

test("project: footage cuts, speed, punch-ins and sound on V1/A1; b-roll on V2; graphics on V3, pops on V4, captions on V5", () => {
  const p = buildProject(spec(), { hasRender: true, clipNames: ["My Interview.MOV"] });
  const v1 = p.clips.filter((c) => c.track === "V1");
  assert.deepEqual(v1.map((c) => [c.startF, c.durationF, c.inF, c.speed, c.scale]), [[0, 120, 0, 1, 1], [120, 60, 180, 1.5, 1], [180, 120, 360, 1, 1.2]]);
  assert.equal(p.clips.filter((c) => c.track === "A1")[2].volume, 0.5);
  assert.equal(p.media.find((m) => m.source.kind === "footage")!.path, "media/footage/My-Interview.mp4");
  assert.deepEqual(p.clips.filter((c) => c.track === "V2").map((c) => [c.startF, c.durationF]), [[30, 60]]);
  assert.deepEqual(p.titles.filter((t) => t.track === "V4").map((t) => t.text), ["70%"]);
  // A motion graphic without its own media is a clip of the finished video at the same time.
  const g = p.clips.find((c) => c.track === "V3")!;
  assert.equal(p.media.find((m) => m.id === g.media)!.source.kind, "render");
  assert.deepEqual([g.startF, g.inF, g.durationF], [180, 180, 60]);
  assert.equal(p.titles.filter((t) => t.kind === "caption").length, 2);
  // The reference render is switched off; the vector logo is a marker, not media.
  assert.equal(p.clips.find((c) => c.track === "V6")!.enabled, false);
  assert.ok(p.markers.some((m) => m.name.startsWith("Logo: Acme")));
  assert.ok(!p.media.some((m) => m.path.endsWith(".svg")));
  // Library sounds come as WAV; synthesized ones are only in the render.
  assert.deepEqual(p.clips.filter((c) => c.track === "A4").map((c) => c.startF), [27]);
  assert.match(p.media.find((m) => m.path.startsWith("media/sfx/"))!.source.kind === "url" ? (p.media.find((m) => m.path.startsWith("media/sfx/"))!.source as { url: string }).url : "", /\.wav$/);
  assert.ok(p.notes.some((n) => /synthesized/.test(n)));
  assert.deepEqual(p.markers.map((m) => m.atF).slice(0, 1), [0]);
});

test("project: without a render, graphics become placeholder titles and there is no reference track", () => {
  const p = buildProject(spec(), { hasRender: false });
  assert.ok(!p.clips.some((c) => c.track === "V6" || c.track === "V3"));
  assert.ok(p.titles.some((t) => t.kind === "graphic" && t.text === "chart"));
});

test("project: a launch film is the finished film with a marker per scene", () => {
  const launch = { version: 1, brand: { name: "Voltly", colors: { bg: "#000", fg: "#fff", accent: "#0f0", accent2: "#0ff", muted: "#888" }, font: "inter" }, look: { grain: 0, glow: 0, vignette: 0, grid: false, theme: "dark" }, bpm: 120, beat0: 0,
    scenes: [{ kind: "kinetic_title", start: 0, end: 3, title: "Meet Voltly" }, { kind: "cta", start: 3, end: 10, title: "Try it today", say: "Try Voltly today." }] } as RenderSpec["launch"];
  const p = buildProject(spec({ hasFootage: false, kind: "full_motion", segments: [], captions: [], scenes: [], launch }), { hasRender: true });
  assert.deepEqual(p.clips.map((c) => c.track), ["V1", "A1"]);
  assert.deepEqual(p.markers.map((m) => m.name), ["Meet Voltly", "Try it today"]);
});

test("FCPXML: one gap with every item on its lane, retime and scale, escaped text, titles and markers", () => {
  const x = toFcpxml(buildProject(spec(), { hasRender: true }));
  assert.match(x, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<!DOCTYPE fcpxml>\n<fcpxml version="1.10">/);
  assert.match(x, /<format id="r0" frameDuration="1\/30s" width="1080" height="1920"/);
  assert.match(x, /<gap name="Era edit" offset="0s" start="0s" duration="300\/30s">/);
  assert.match(x, /lane="1" offset="120\/30s" name="Cut 2" start="180\/30s" duration="60\/30s"><timeMap><timept time="180\/30s" value="180\/30s" interp="linear"\/><timept time="240\/30s" value="270\/30s"/);
  assert.match(x, /<adjust-transform scale="1.2 1.2"\/>/);
  assert.match(x, /<adjust-volume amount="-6dB"\/>/);
  assert.match(x, /lane="6" [^>]*enabled="0"/);
  assert.match(x, /We shipped it &amp; it worked/);
  assert.match(x, /&lt;three&gt; things changed/);
  assert.match(x, /<marker start="0s" duration="1\/30s" value="Hook"/);
  assert.equal((x.match(/<title /g) ?? []).length, 3);
  assert.doesNotMatch(x, /<asset-clip [^>]*lane="-?\d+"[^>]*>[^<]*<asset-clip/);
});

test("xmeml: six video and four audio tracks, Premiere's speed, scale and level filters", () => {
  const x = toXmeml(buildProject(spec(), { hasRender: true }));
  assert.match(x, /<xmeml version="4">/);
  const video = x.slice(x.indexOf("<video><format>"), x.indexOf("</video>\n<audio>"));
  assert.equal((video.match(/<track>/g) ?? []).length, 6);
  assert.equal((x.slice(x.indexOf("<audio><numOutputChannels>")).match(/<track>/g) ?? []).length, 4);
  assert.match(x, /<effectid>timeremap<\/effectid>[\s\S]*?<parameterid>speed<\/parameterid><name>speed<\/name><valuemin>-100000<\/valuemin><valuemax>100000<\/valuemax><value>150<\/value>/);
  assert.match(x, /<parameterid>scale<\/parameterid><name>Scale<\/name><valuemin>0<\/valuemin><valuemax>1000<\/valuemax><value>120<\/value>/);
  assert.match(x, /<parameterid>level<\/parameterid><name>Level<\/name><valuemin>0<\/valuemin><valuemax>3.98109<\/valuemax><value>0.5<\/value>/);
  assert.match(x, /<start>120<\/start><end>180<\/end><in>180<\/in><out>270<\/out>/);
  assert.match(x, /<pathurl>media\/footage\/clip-1.mp4<\/pathurl>/);
  // A file is described once, then referenced.
  assert.equal((x.match(/<file id="file-m1">/g) ?? []).length, 1);
});

test("EDL and SRT", () => {
  const p = buildProject(spec(), { hasRender: false });
  const edl = toEdl(p);
  assert.match(edl, /^TITLE: Launch day: what we learned\nFCM: NON-DROP FRAME/);
  assert.match(edl, /002  CLIP1    AA\/V  C        00:00:06:00 00:00:09:00 00:00:04:00 00:00:06:00\nM2   CLIP1          045.0                00:00:06:00/);
  assert.equal(timecode(3600 * 30 + 61 * 30 + 7, 30), "01:01:01:07");
  assert.equal(toSrt(p), "1\n00:00:00,000 --> 00:00:02,000\nWe shipped it & it worked\n\n2\n00:00:02,000 --> 00:00:04,500\n<three> things changed\n");
  assert.equal(sfxWavUrl("https://e/v1/library/sfx/hit/a.ogg?x=1"), "https://e/v1/library/sfx/hit/a.wav?x=1");
});

async function bytes(s: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const r = s.getReader();
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    parts.push(value);
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** The entries of a stored zip, read back through its central directory (names, sizes, CRCs checked). */
function readZip(z: Uint8Array): Map<string, Uint8Array> {
  const v = new DataView(z.buffer, z.byteOffset, z.byteLength);
  const eocd = z.length - 22;
  assert.equal(v.getUint32(eocd, true), 0x06054b50);
  const count = v.getUint16(eocd + 10, true);
  let at = v.getUint32(eocd + 16, true);
  const out = new Map<string, Uint8Array>();
  for (let i = 0; i < count; i++) {
    assert.equal(v.getUint32(at, true), 0x02014b50);
    const crc = v.getUint32(at + 16, true), size = v.getUint32(at + 20, true), nameLen = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(z.subarray(at + 46, at + 46 + nameLen));
    assert.equal(v.getUint32(local, true), 0x04034b50);
    const start = local + 30 + v.getUint16(local + 26, true);
    const data = z.subarray(start, start + size);
    assert.equal(crc32(data), crc, name);
    out.set(name, data);
    at += 46 + nameLen;
  }
  return out;
}

test("zip: stored entries stream through with correct CRCs; a missing file is left out and listed in the README", async () => {
  assert.equal(crc32(new TextEncoder().encode("The quick brown fox jumps over the lazy dog")), 0x414fa339);
  const z = await bytes(zipStream([{ name: "a.txt", data: "hello" }, { name: "gone.bin", data: async () => null }, { name: "b/c.bin", data: new Uint8Array([1, 2, 3]) }]));
  assert.deepEqual([...readZip(z).keys()], ["a.txt", "b/c.bin"]);

  const footage = new Uint8Array(70_000).map((_, i) => i % 251);
  const { slug, stream } = projectZip(spec(), { hasRender: false, clipNames: ["talk.mp4"] }, async (m) =>
    m.source.kind === "footage" ? new ReadableStream({ start(c) { c.enqueue(footage.subarray(0, 40_000)); c.enqueue(footage.subarray(40_000)); c.close(); } }) : null,
  );
  assert.equal(slug, "Launch-day-what-we-learned");
  const files = readZip(await bytes(stream));
  const names = [...files.keys()].map((n) => n.slice(slug.length + 1));
  assert.deepEqual(names, [`${slug}.fcpxml`, `${slug}.xml`, `${slug}.edl`, `${slug}.otio`, "captions.srt", "LICENSES.txt", "media/footage/talk.mp4", "README.txt"]);
  assert.deepEqual(files.get(`${slug}/media/footage/talk.mp4`), footage);
  const read = new TextDecoder().decode(files.get(`${slug}/README.txt`));
  assert.match(read, /couldn't be fetched[\s\S]*media\/broll\/01-rocket\.mp4/);
  assert.match(read, /Premiere Pro\n {4}File → Import… → choose Launch-day-what-we-learned\.xml/);
  assert.match(new TextDecoder().decode(files.get(`${slug}/LICENSES.txt`)), /Video by A \(Pixabay\)/);
  assert.doesNotMatch(readme(buildProject(spec(), { hasRender: false }), slug), /claude|anthropic/i);
});

test("project: transparent overlays replace the graphics and pops on V3 and V4; captions stay editable titles", () => {
  const sp = spec();
  assert.deepEqual(overlaySceneIndexes(sp), [1, 2]);
  const overlays = [{ scene: 1, file: "overlay-1.mov", startFrame: 120, frames: 30 }, { scene: 2, file: "overlay-2.mov", startFrame: 180, frames: 60 }];
  const p = buildProject(sp, { hasRender: true, overlays });
  const ov = p.media.filter((m) => m.source.kind === "overlay");
  assert.deepEqual(ov.map((m) => [m.path, m.durationF]), [["media/graphics/02-70.mov", 30], ["media/graphics/03-chart.mov", 60]]);
  assert.deepEqual(p.clips.filter((c) => c.track === "V4").map((c) => [c.name, c.startF, c.durationF, c.inF]), [["Text: 70%", 120, 30, 0]]);
  // The vector logo (scene 3, media of its own) is no overlay: still the finished video's clip, with its marker.
  assert.deepEqual(p.clips.filter((c) => c.track === "V3").map((c) => [c.name, c.startF, c.durationF, c.inF]), [["Graphic: chart", 180, 60, 0], ["Graphic: Acme", 240, 30, 240]]);
  assert.deepEqual(p.titles.map((t) => t.kind), ["caption", "caption"]);
  assert.ok(p.titles.every((t) => t.track === "V5"));
  assert.ok(p.notes.some((n) => /ProRes 4444/.test(n)));
  const x = toXmeml(p);
  assert.match(x, /<pathurl>media\/graphics\/02-70.mov<\/pathurl>[\s\S]*?<alphatype>straight<\/alphatype>/);
  const f = toFcpxml(p);
  assert.match(f, /<asset id="r\d+" name="02-70" start="0s" duration="30\/30s" hasVideo="1" hasAudio="0" format="r0">/);
  assert.match(f, /lane="4" offset="120\/30s" name="Text: 70%"/);
  assert.match(readme(p, "x"), /V3 {2}Motion graphics: transparent ProRes 4444/);
  // A manifest that names an odd file is ignored (the scene falls back to the finished video).
  assert.equal(buildProject(sp, { hasRender: true, overlays: [{ scene: 2, file: "../x", startFrame: 0, frames: 9 }] }).media.some((m) => m.source.kind === "overlay"), false);
});

function tarOf(files: [string, Uint8Array][]): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const [name, data] of files) {
    const h = new Uint8Array(512);
    h.set(new TextEncoder().encode(name));
    h.set(new TextEncoder().encode(data.length.toString(8).padStart(11, "0") + "\0"), 124);
    h[156] = 48;
    parts.push(h, data, new Uint8Array((512 - (data.length % 512)) % 512));
  }
  parts.push(new Uint8Array(1024));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

test("tar reader: forward only, skips entries it isn't asked for, in small chunks", async () => {
  const big = new Uint8Array(1300).map((_, i) => i % 7);
  const t = tarOf([["manifest.json", new TextEncoder().encode('{"a":1}')], ["overlay-0.mov", big], ["overlay-1.mov", new Uint8Array([9, 9])], ["overlay-2.mov", new Uint8Array(512).fill(3)]]);
  const chunked = new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < t.length; i += 100) c.enqueue(t.slice(i, i + 100)); c.close(); } });
  const r = new TarReader(chunked);
  assert.equal(await new Response(await r.next("manifest.json")).text(), '{"a":1}');
  assert.deepEqual(new Uint8Array(await new Response(await r.next("overlay-1.mov")).arrayBuffer()), new Uint8Array([9, 9]));
  assert.deepEqual(new Uint8Array(await new Response(await r.next("overlay-2.mov")).arrayBuffer()), new Uint8Array(512).fill(3));
  assert.equal(await r.next("overlay-0.mov"), null);
  void big;
});

test("project: the timeline also comes as OpenTimelineIO, valid, with its tracks, captions and sound buses", async () => {
  const { specToOtio, otioProblems } = await import("../src/lib/engines/timeline/otio.ts");
  const doc = specToOtio(spec(), { media: [{ id: "footage1", name: "My-Interview.mp4", url: "media/footage/My-Interview.mp4" }] }) as {
    tracks: { children: { name: string; children: { OTIO_SCHEMA: string; media_reference?: { target_url?: string } }[] }[] };
    metadata: { ai_engine: { generator: string; qaValidationRules: unknown } };
  };
  assert.deepEqual(otioProblems(doc as never), []);
  const names = doc.tracks.children.map((t) => t.name);
  for (const n of ["V1_A_Roll", "V2_B_Roll", "V3_Captions_Dynamic", "V4_Graphics", "A1_dialogue", "A2_music", "A4_risers", "A5_A6_SFX_Events"]) assert.ok(names.includes(n), n);
  const v1 = doc.tracks.children.find((t) => t.name === "V1_A_Roll")!.children.filter((c) => c.OTIO_SCHEMA === "Clip.1");
  assert.equal(v1.length, 3);
  assert.equal(v1[0].media_reference!.target_url, "media/footage/My-Interview.mp4");
  assert.equal(doc.metadata.ai_engine.generator, "Era");
  assert.ok(doc.metadata.ai_engine.qaValidationRules);
  const { projectEntries } = await import("../src/lib/export/package.ts");
  const { entries, slug } = projectEntries(spec(), { hasRender: true, clipNames: ["My Interview.MOV"] }, async () => new ReadableStream(), []);
  assert.ok(entries.some((e) => e.name === `${slug}/${slug}.otio`));
});
