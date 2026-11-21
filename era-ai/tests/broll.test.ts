import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_BROLL, brollIndex, brollInstruction, brollKeyFor, brollUrl, cleanBroll, isOwnBrollKey } from "../src/lib/claude/broll.ts";
import { applyStudioMedia } from "../src/lib/studio/media.ts";
import { planFromTimeline, type EtsTimeline } from "../src/lib/epoch/convert.ts";
import { parsePlan } from "../src/lib/render/spec.ts";
import { buildRequest, type JobInput } from "../src/lib/claude/prompt.ts";
import { SONNET } from "../src/lib/claude/models.ts";
import type { RenderScene, RenderSpec } from "../sandbox/render/src/types.ts";

const UID = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const own = (n: number) => ({ key: `uploads/${UID}/2026-11-21/broll-${n}.mp4`, name: `street ${n}.mp4`, duration: 6 });

test("b-roll keys: only the customer's own uploads, never a style reference or someone else's", () => {
  assert.equal(isOwnBrollKey(`uploads/${UID}/a.mp4`, UID), true);
  assert.equal(isOwnBrollKey(`uploads/${UID}/refs/a.mp4`, UID), false);
  assert.equal(isOwnBrollKey(`uploads/${OTHER}/a.mp4`, UID), false);
  assert.equal(isOwnBrollKey(`results/${UID}/shots/a.mp4`, UID), false);
  assert.equal(isOwnBrollKey(`uploads/${UID}/../x.mp4`, UID), false);
});

test("cleanBroll keeps each own video once, leaves out main clips, stops at the limit", () => {
  const list = [own(1), own(1), { key: `uploads/${OTHER}/x.mp4` }, own(2), ...Array.from({ length: 20 }, (_, i) => own(i + 3))];
  const out = cleanBroll(list, UID, [own(2).key]);
  assert.equal(out.length, MAX_BROLL);
  assert.equal(out[0].key, own(1).key);
  assert.ok(!out.some((b) => b.key === own(2).key || b.key.includes(OTHER)));
});

test("the planner is told the b-roll by name and how to use it", () => {
  assert.equal(brollInstruction([]), null);
  const text = brollInstruction([own(1), own(2)])!;
  assert.match(text, /B-roll 1 "street 1\.mp4" \(6\.0 s\), B-roll 2/);
  assert.match(text, /"query": "B-roll <n>"/);
  const input: JobInput = { kind: "hybrid", type: "export", prompt: "edit it", transcript: "[0.00–4.00] hi", broll: [own(1)] };
  assert.match(JSON.stringify(buildRequest(SONNET, input)), /CUSTOMER B-ROLL: 1 video/);
});

test("brollKeyFor: the n-th b-roll of the job, the owner's only", () => {
  const input = { broll: [own(1), { key: `uploads/${OTHER}/x.mp4` }] };
  assert.equal(brollKeyFor(UID, input, "0")?.key, own(1).key);
  assert.equal(brollKeyFor(UID, input, "1"), null);
  assert.equal(brollKeyFor(UID, input, "5"), null);
  assert.equal(brollKeyFor(UID, input, "x"), null);
  assert.equal(brollKeyFor(UID, null, "0"), null);
  assert.equal(brollIndex(brollUrl(3)), 3);
  assert.equal(brollIndex("https://example.com/a.mp4"), null);
});

function scene(o: Partial<RenderScene>): RenderScene {
  return { start: 0, end: 2, type: "broll", keywords: [], icons: [], palette: { bg: "#000", fg: "#fff", accent: "#f50" }, transition: false, fullFrame: false, detail: "", ...o };
}
function spec(scenes: RenderScene[], duration = 30): RenderSpec {
  return {
    version: 1, title: "t", kind: "hybrid", aspect: "9:16", width: 1080, height: 1920, fps: 30, durationInFrames: duration * 30, duration, hasFootage: true,
    segments: [], captions: [], scenes, zooms: [], sfx: [], safe: { top: 0.1, bottom: 0.2, left: 0.05, right: 0.05 }, language: null,
  } as RenderSpec;
}

test("render: b-roll lands on the scene that names it, else on new cutaways; its URL is the job's own route", () => {
  const s = spec([scene({ start: 8, end: 11, want: { kind: "video", query: "B-roll 2" } })]);
  const out = applyStudioMedia(s, { userId: UID, broll: [own(1), own(2), { key: `uploads/${OTHER}/x.mp4` }] });
  assert.equal(out.scenes.find((x) => x.start === 8)?.media?.url, brollUrl(1), "named");
  const added = out.scenes.filter((x) => x.start !== 8);
  assert.equal(added.length, 1, "B-roll 1 gets its own cutaway; someone else's video is ignored");
  assert.equal(added[0].media?.url, brollUrl(0));
  assert.equal(added[0].media?.credit, "Your footage");
  assert.ok(out.scenes.every((x) => x.fullFrame));
  // ten videos on a 10 s edit: together they cover about a third of it at most
  const many = applyStudioMedia(spec([], 10), { userId: UID, broll: Array.from({ length: 10 }, (_, i) => own(i)) });
  const covered = many.scenes.reduce((n, x) => n + (x.end - x.start), 0);
  assert.ok(covered <= 3.5 + 1e-9, `covered ${covered}`);
});

const r = (s: number) => ({ value: Math.round(s * 1000), rate: 1000 });

test("an Epoch timeline's b-roll clips become cutaways, not cuts", () => {
  const tl: EtsTimeline = {
    id: "tl_b",
    tracks: [
      { kind: "video", items: [{ type: "clip", asset_ref: "a_main", timeline_start: r(0), source_in: r(10), source_out: r(20) }] },
      { id: "broll", kind: "video", items: [{ type: "clip", asset_ref: "a_b2", timeline_start: r(3), source_in: r(0), source_out: r(2) }] },
    ],
  };
  const plan = planFromTimeline(tl, ["a_b1", "a_b2"]);
  assert.deepEqual(plan.clips, [{ in: 10, out: 20 }]);
  assert.equal(plan.overlays.length, 1);
  assert.deepEqual({ ...plan.overlays[0], end: Math.round(plan.overlays[0].end) }, { start: 13, end: 15, type: "broll", detail: "Cutaway to B-roll 2", media: { kind: "video", query: "B-roll 2" } });
  assert.ok(parsePlan(JSON.stringify(plan)).ok);
  // a revision (no asset ids passed): the b-roll track still counts as b-roll
  const rev = planFromTimeline(tl);
  assert.deepEqual(rev.clips, [{ in: 10, out: 20 }]);
  assert.equal(rev.overlays[0].media?.query, "B-roll 1");
});
