import assert from "node:assert/strict";
import { test } from "node:test";
import { captionLayout } from "../sandbox/render/src/captionStyle.ts";
import { oneCaptionLayer } from "../src/lib/engines/captions.ts";
import { planFromTimeline } from "../src/lib/epoch/convert.ts";

const r = (s: number) => ({ value: Math.round(s * 1000), rate: 1000 });
const clip = (at: number, a: number, b: number) => ({ id: `c${at}`, type: "clip", asset_ref: "as_1", timeline_start: r(at), source_in: r(a), source_out: r(b) });
const callout = (id: string, at: number, len: number, params: object, kind = "callout") => ({ id, type: "graphic", kind, timeline_start: r(at), duration: r(len), params });
const plan = (clips: object[], graphics: object[]) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  planFromTimeline({ tracks: [{ id: "video", kind: "video", items: clips }, { id: "graphics", kind: "motion_graphics", items: graphics }] } as any).overlays;

test("a figure is drawn with what it counts, once, and key words get a card", () => {
  const out = plan([clip(0, 0, 20)], [
    callout("k", 1, 2, { text: "growing a channel", role: "phrase" }),
    callout("a", 5, 2, { text: "3", label: "seconds" }),
    callout("b", 5.1, 2, { from: 0, to: 3, decimals: 0 }, "counter"),
  ]);
  assert.deepEqual(out.map((o) => o.detail), ["[primitive:key_phrase] 'growing a channel'", "[primitive:stat_pop] '3' 'seconds'"]);
});

test("a graphic plays on over a removed pause, never into footage from elsewhere", () => {
  const g = [callout("a", 1, 2, { text: "3" })];
  const pause = plan([clip(0, 0, 2), clip(2, 3, 6)], g)[0];
  assert.deepEqual([pause.start, Math.round(pause.end)], [1, 4]);
  assert.ok(plan([clip(0, 0, 2), clip(2, 30, 36)], g)[0].end <= 2);
  assert.ok(plan([clip(0, 0, 2), clip(2, 3, 6), clip(5, 2, 3)], g)[0].end <= 2); // (the part left out plays later)
});

test("the planner's graphics are not dropped as a second caption line, plain text pops still are", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scene = (primitive?: string): any => ({ start: 1, end: 2, type: "text", keywords: ["growing a channel"], icons: [], palette: {}, transition: false, fullFrame: false, detail: "", ...(primitive ? { primitive } : {}) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const caps: any = [{ start: 0, end: 3, text: "tells you about growing a channel", style: "karaoke", words: [] }];
  assert.equal(oneCaptionLayer([scene("key_phrase")], caps).scenes.length, 1);
  assert.equal(oneCaptionLayer([scene()], caps).scenes.length, 0);
});

test("karaoke captions: words still to be said are solid white with a dark edge, said ones yellow", () => {
  const words = [{ text: "one", start: 0, end: 0.5 }, { text: "two", start: 0.5, end: 1 }];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const spec: any = { safe: { top: 0.1, bottom: 0.2, left: 0.06, right: 0.14 }, language: "en" };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const caption: any = { start: 0, end: 1, text: "one two", style: "karaoke", words };
  const [said, coming] = captionLayout(caption, spec, 6, 30, 1080, 1920, { inter: "a", anton: "b", montserrat: "c", arabic: "d" }).words;
  assert.deepEqual([said.style.color, coming.style.color], ["#FFD60A", "#FFFFFF"]);
  assert.equal(coming.style.opacity, undefined);
  assert.match(String(coming.style.textShadow), /#000/);
});
