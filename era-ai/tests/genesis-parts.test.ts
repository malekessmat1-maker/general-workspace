import assert from "node:assert/strict";
import { test } from "node:test";
import { about, moment, type Part, pulled, respell, saidIn, shown, strokes, trim, wishes } from "../src/components/genesis/studio/parts.ts";

const shot: Part = { layer: "cut", start: 8.27, end: 17.6, label: "Shot 4" };
const graphic: Part = { layer: "visuals", start: 4.47, end: 8.27, label: "course" };

test("a moment is written as somebody reads it off the player", () => {
  assert.deepEqual([0, 6.47, 59.96, 61.04, 125].map(moment), ["0:00", "0:06.5", "1:00", "1:01", "2:05"]);
});

test("what is said about a block names the block and its time", () => {
  assert.equal(about(graphic, "remove this"), "remove the graphic at 0:06.4");
  assert.equal(about(shot, "Make it more exciting."), "Make the shot more exciting at 0:12.9");
  assert.equal(about(graphic, "why is this graphic here?"), "why is the graphic here at 0:06.4?");
  assert.equal(about(shot, "cut out 0:09 to 0:10"), "cut out 0:09 to 0:10");
  assert.equal(about(graphic, "شيل الرسمة"), "شيل الرسمة عند 0:06.4");
  assert.equal(about(graphic, "  "), "");
});

test("a shot is made shorter at either end, and never to nothing", () => {
  assert.equal(trim(shot, 8.27, 17.6), null);
  assert.equal(trim(shot, 10, 17.6), "cut out 0:08.3 to 0:10");
  assert.equal(trim(shot, 10, 16), "cut out 0:08.3 to 0:10 and cut out 0:16 to 0:17.6");
  assert.equal(trim(shot, 12, 12.2), null);
});

test("only what can be done is offered", () => {
  for (const layer of ["cut", "visuals", "camera", "captions", "title", "music", "effects", "voice", "something new"]) {
    const w = wishes({ ...shot, layer });
    assert.ok(w.length > 0 && new Set(w.map((x) => x.id)).size === w.length, layer);
  }
  assert.deepEqual(wishes({ ...shot, layer: "captions" }).filter((x) => !x.asks).map((x) => x.request), ["Cut out 0:08.3 to 0:17.6"]);
});

test("a graphic can be put higher or lower, at the tenth of a second it stands at", () => {
  const all = wishes({ layer: "visuals", start: 13.1, end: 14.9, label: "in love with teaching" });
  assert.deepEqual(all.map((w) => w.request).slice(1), ["Move the graphic higher at 0:14", "Move the graphic lower at 0:14", "Remove the graphic at 0:14"]);
});

test("a shot knows the lines that are said in it, each in one shot only", () => {
  const lines = [{ start: 7.5, end: 8.4, label: "before" }, { start: 8.2, end: 10, label: "one" }, { start: 16.8, end: 18, label: "two" }, { start: 17.2, end: 19, label: "after" }];
  assert.deepEqual(saidIn(shot, lines).map((l) => [l.layer, l.label]), [["captions", "one"], ["captions", "two"]]);
});

test("an edge that is pulled stays inside its shot and leaves half a second", () => {
  const whole = { from: shot.start, to: shot.end };
  assert.deepEqual(pulled(shot, "end", 15.04, whole), { from: 8.27, to: 15 });
  assert.deepEqual(pulled(shot, "end", 99, whole), whole);
  assert.deepEqual(pulled(shot, "start", 0, whole), whole);
  assert.deepEqual(pulled(shot, "start", 17.5, { from: 8.27, to: 12 }), { from: 11.5, to: 12 });
});

test("the sound's strokes keep its loudest moments, whatever their number", () => {
  assert.deepEqual(strokes([0, 1, 0.2, 0.4], 2), [1, 0.4]);
  assert.deepEqual(strokes([0.5, 1], 4), [0.5, 0.5, 1, 1]);
  assert.deepEqual(strokes([], 2), [0, 0]);
});

test("somebody who writes Arabic gets Arabic orders from the timeline, never an English one in their talk", () => {
  for (const layer of ["cut", "visuals", "camera", "captions", "title", "music", "effects", "voice", "something new"])
    for (const w of wishes({ ...shot, layer }, true)) assert.doesNotMatch(w.request, /[a-z]/i, w.request);
  assert.equal(trim(shot, 10, 16, true), "شيل من 0:08.3 لحد 0:10 وشيل من 0:16 لحد 0:17.6");
  assert.equal(respell("Benu", "Bennu", true), "اكتب Bennu بدل Benu");
  assert.equal(about(graphic, "remove this", true), "remove this عند 0:06.4");
});

test("no block stands past the end of the film, and no splinter nobody can pick", () => {
  assert.deepEqual(shown([{ start: 0, end: 4 }, { start: 4, end: 4.05 }, { start: 4.05, end: 9.4 }, { start: 9.02, end: 9.6 }], 9), [{ start: 0, end: 4 }, { start: 4.05, end: 9 }]);
});
