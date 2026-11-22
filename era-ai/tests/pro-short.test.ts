import { test } from "node:test";
import assert from "node:assert/strict";
import { planFromTimeline, type EtsTimeline } from "../src/lib/epoch/convert.ts";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";
import { parseFigure } from "../sandbox/render/src/figure.ts";
import { box } from "../sandbox/render/src/cutout.mjs";

// The pro short-form moves: Epoch's pro_shortform pack marks graphics with params.pro; Era turns them into full-frame
// scenes drawn by ProShort.tsx (word cards, idea map, counting figure, cut-out sticker).

const r = (s: number) => ({ value: Math.round(s * 30), rate: 30 });

test("pro moves: Epoch's marked call-outs become full-frame pro scenes with their words", () => {
  const tl = {
    id: "tl_1",
    tracks: [
      { id: "v", kind: "video", items: [{ id: "c1", type: "clip", asset_ref: "a_main", timeline_start: r(0), source_in: r(0), source_out: r(20) }] },
      { id: "pro", kind: "motion_graphics", items: [
        { id: "p1", type: "graphic", kind: "callout", timeline_start: r(2), duration: r(1.2), params: { pro: "word_cards", words: ["pretty", "*cool*", "science"], text: "pretty cool science" } },
        { id: "p2", type: "graphic", kind: "callout", timeline_start: r(6), duration: r(1.2), params: { pro: "big_number", words: ["$138", "million in sales"] } },
        { id: "p3", type: "graphic", kind: "callout", timeline_start: r(9), duration: r(1.2), params: { pro: "cutout", words: ["human tissue"] } },
        { id: "p4", type: "graphic", kind: "callout", timeline_start: r(12), duration: r(1.5), params: { pro: "node_map", words: ["work", "friendship", "health", "life"] } },
        { id: "p5", type: "graphic", kind: "callout", timeline_start: r(15), duration: r(1), params: { pro: "nonsense", text: "42" } },
      ] },
    ],
  } as unknown as EtsTimeline;
  const plan = planFromTimeline(tl);
  const pro = plan.overlays.filter((o) => o.detail.startsWith("[primitive:"));
  assert.equal(pro.length, 4);
  assert.match(pro[0].detail, /^\[primitive:word_cards\] 'pretty' '\*cool\*' 'science'$/);
  // An unknown move is drawn the old way (a text pop of its number).
  assert.ok(plan.overlays.some((o) => o.type === "text" && o.detail === "'42'"));

  const parsed = parsePlan(JSON.stringify(plan));
  assert.ok(parsed.ok);
  const spec = buildRenderSpec({ plan: parsed.plan, kind: "hybrid", aspect: "9:16", hasFootage: true, sourceDuration: 20 });
  const scenes = spec.scenes.filter((s) => s.primitive && ["word_cards", "node_map", "big_number", "cutout"].includes(s.primitive));
  assert.deepEqual(scenes.map((s) => s.primitive), ["word_cards", "big_number", "cutout", "node_map"]);
  assert.ok(scenes.every((s) => s.fullFrame), "pro moves always cover the frame");
  assert.deepEqual(scenes[3].keywords, ["work", "friendship", "health", "life"], "an idea map keeps up to five quoted words");
});

test("pro moves: figures count up from their number, keeping prefix and suffix", () => {
  assert.deepEqual(parseFigure("$138 MILLION"), { prefix: "$", value: 138, decimals: 0, suffix: " MILLION" });
  assert.deepEqual(parseFigure("2,500"), { prefix: "", value: 2500, decimals: 0, suffix: "" });
  assert.deepEqual(parseFigure("4.5x"), { prefix: "", value: 4.5, decimals: 1, suffix: "x" });
  assert.equal(parseFigure("no number"), null);
});

test("pro moves: a cut-out sticker is cropped to the person, with room for its white edge", () => {
  const S = 320;
  const mask = Buffer.alloc(S * S);
  for (let y = 100; y < 300; y++) for (let x = 120; x < 200; x++) mask[y * S + x] = 255;
  const [w, h, x, y] = box(mask, 640, 640, 4).split(":").map(Number);
  assert.ok(x <= 240 && x >= 220 && y <= 200 && y >= 180, `origin ${x},${y}`);
  assert.ok(w >= 160 && w % 2 === 0 && h >= 400 && h % 2 === 0, `size ${w}x${h}`);
  assert.equal(box(Buffer.alloc(S * S), 640, 360, 4), "640:360:0:0", "no person: the whole frame");
});
