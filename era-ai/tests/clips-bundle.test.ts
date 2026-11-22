import assert from "node:assert/strict";
import { test } from "node:test";
import { clipFileName, clipProject, clipsBundleZip } from "../src/lib/export/clips-bundle.ts";
import { toFcpxml, toXmeml } from "../src/lib/export/formats.ts";

const clips = Array.from({ length: 12 }, (_, i) => ({ rank: i + 1, title: `Moment ${i + 1}`, seconds: 30 + i, source: { start: 60 * i, end: 60 * i + 30 + i } }));
const bytes = (n: number) => new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new Uint8Array(n).fill(7)); c.close(); } });

async function readAll(s: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const r = s.getReader();
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    parts.push(value);
  }
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) (out.set(p, o), (o += p.length));
  return out;
}

const names = (zip: Uint8Array) => {
  const txt = new TextDecoder("latin1").decode(zip);
  return [...txt.matchAll(/PK\x01\x02[\s\S]{42}([^\x00-\x1f]+?\.(?:mp4|fcpxml|xml|edl|srt|txt))/g)].map((m) => m[1]);
};

test("bundle streams every clip, opening each only when the zip reaches it", async () => {
  const opened: number[] = [];
  const zip = await readAll(clipsBundleZip({ sourceName: "stream.mp4", aspect: "9:16", clips, projects: false, open: async (r) => (opened.push(r), bytes(1000)) }));
  assert.deepEqual(opened, clips.map((c) => c.rank));
  const files = names(zip);
  assert.equal(files.filter((f) => f.endsWith(".mp4")).length, 12);
  assert.ok(files.includes("README.txt"));
  assert.equal(clipFileName(clips[0]), "01-Moment-1");
});

test("projects add a timeline per clip pointing at the original recording, and a missing clip is listed", async () => {
  const zip = await readAll(clipsBundleZip({ sourceName: "podcast.mov", aspect: "9:16", clips: clips.slice(0, 2), projects: true, open: async (r) => (r === 2 ? null : bytes(10)) }));
  const files = names(zip);
  assert.ok(files.some((f) => f === "projects/01-Moment-1/01-Moment-1.fcpxml"));
  assert.ok(files.some((f) => f.endsWith("01-Moment-1.xml")));
  assert.ok(new TextDecoder().decode(zip).includes("02-Moment-2.mp4"), "the README lists the clip that couldn't be fetched");
  const p = clipProject(clips[1], "podcast.mov", "9:16");
  assert.equal(p.clips[0].inF, 60 * 30);
  assert.equal(p.width, 1080);
  assert.equal(p.media[0].path, "media/original-recording.mov");
  assert.match(toFcpxml(p), /<fcpxml/);
  assert.match(toXmeml(p), /<xmeml/);
});
