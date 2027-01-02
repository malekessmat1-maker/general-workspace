import { test } from "node:test";
import assert from "node:assert/strict";
import type { RenderSegment, RenderSpec } from "../sandbox/render/src/types.ts";
import { planFromTimeline, type EtsTimeline } from "../src/lib/epoch/convert.ts";
import { buildRenderSpec, planSchema, pictureParts } from "../src/lib/render/spec.ts";
import { buildProject } from "../src/lib/export/timeline.ts";

const t = (s: number) => ({ value: Math.round(s * 1000), rate: 1000 });
const clip = (id: string, tl: number, a: number, b: number, extra: Record<string, unknown> = {}) => ({
  type: "clip", id, asset_ref: "footage", timeline_start: t(tl), source_in: t(a), source_out: t(b), ...extra,
});

test("Epoch's dialogue track becomes the cut and its picture clips the picture runs (J/L cut + speaker crop)", () => {
  const tl: EtsTimeline = {
    id: "x",
    tracks: [
      // picture: an L-cut (the second shot shows 0.2 s early), the second shot cropped to the person talking
      { id: "video", kind: "video", items: [clip("c1", 0, 10, 14.8, { audio: { mute: true } }), clip("c2", 4.8, 29.8, 35, { audio: { mute: true }, transform: { crop: { left: 0.5, right: 0.3 } } })] },
      { id: "dialog", kind: "voice", items: [clip("d1", 0, 10, 15), clip("d2", 5, 30, 35)] },
    ],
  };
  const plan = planFromTimeline(tl);
  assert.deepEqual(plan.clips.map((c) => [c.in, c.out]), [[10, 15], [30, 35]]);
  assert.deepEqual(plan.clips[0].pic, [{ at: 0, src_in: 10 }, { at: 4.8, src_in: 29.8, crop: [0.5, 0, 0.3, 0] }]);
  assert.deepEqual(plan.clips[1].pic, [{ at: 0, src_in: 30, crop: [0.5, 0, 0.3, 0] }]);
  assert.ok(planSchema.parse(plan));
});

test("the spec gives each piece its picture runs; frames add up and the sound stays the piece's own", () => {
  const plan = planSchema.parse({
    clips: [
      { in: 10, out: 15, pic: [{ at: 0, src_in: 10 }, { at: 4.8, src_in: 29.8, crop: [0.5, 0, 0.3, 0] }] },
      { in: 30, out: 35 },
    ],
    captions: [], overlays: [],
  });
  const spec = buildRenderSpec({ plan, kind: "caption_only", aspect: "9:16", hasFootage: true, sourceDuration: 60, fps: 30 });
  const seg = spec.segments[0];
  assert.equal(seg.srcIn, 10);
  assert.deepEqual(seg.pic?.map((p) => [p.srcIn, p.frames, p.crop]), [[10, 144, undefined], [29.8, 6, [0.5, 0, 0.3, 0]]]);
  assert.equal(seg.pic!.reduce((n, p) => n + p.frames, 0), seg.frames);
  assert.equal(spec.segments[1].pic, undefined); // a plain piece stays plain
});

test("picture runs split at a clip boundary of joined takes", () => {
  const segs: RenderSegment[] = [{ srcIn: 8, srcOut: 12, frames: 120, startFrame: 0, zoom: 1, src: 0 }];
  const out = pictureParts(segs, [{ inF: 0, outF: 120, pic: [{ atF: 0, srcF: 270 }] }], 30, [{ start: 0, end: 10 }, { start: 10, end: 20 }] as never);
  // the run starts at joined 9 s (clip 0, 9 s) and crosses into clip 1 at joined 10 s
  assert.deepEqual(out[0].pic?.map((p) => [p.src, p.srcIn, p.frames]), [[0, 9, 30], [1, 0, 90]]);
});

test("the editable project cuts the picture on V1 and keeps the sound whole on A1", () => {
  const spec = {
    version: 1, title: "Talk", kind: "caption_only", aspect: "9:16", width: 1080, height: 1920, fps: 30,
    durationInFrames: 150, duration: 5, hasFootage: true,
    segments: [{ srcIn: 10, srcOut: 15, frames: 150, startFrame: 0, zoom: 1, pic: [{ srcIn: 10, frames: 144 }, { srcIn: 29.8, frames: 6, crop: [0.5, 0, 0.3, 0] }] }],
    captions: [], scenes: [], cues: [], zooms: [], transitions: [],
  } as unknown as RenderSpec;
  const p = buildProject(spec, { clipNames: ["talk"] } as never);
  const v1 = p.clips.filter((c) => c.track === "V1"), a1 = p.clips.filter((c) => c.track === "A1");
  assert.deepEqual(v1.map((c) => [c.startF, c.durationF, c.inF]), [[0, 144, 300], [144, 6, 894]]);
  assert.deepEqual(a1.map((c) => [c.startF, c.durationF, c.inF]), [[0, 150, 300]]);
});
