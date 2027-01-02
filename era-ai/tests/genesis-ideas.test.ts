import assert from "node:assert/strict";
import { test } from "node:test";
import { ideas } from "../src/components/genesis/studio/ideas.ts";

const film = (...ids: string[]) => ids.map((id) => ({ id, label: id, items: [{ start: 0, end: 1, label: "" }] }));

test("only what a film has can be made bigger, fewer or quieter", () => {
  const full = ideas("Make it fire.", film("cut", "camera", "captions", "music"));
  assert.ok(full.includes("Make the captions bigger") && full.includes("Use fewer zooms") && full.includes("Keep everything but remove the music"));
  assert.ok(!full.includes("Add captions"));
  const bare = ideas("Add nothing", film("cut"));
  assert.ok(bare.includes("Add captions"));
  for (const x of ["Make the captions bigger", "Use fewer zooms", "Keep everything but remove the music"]) assert.ok(!bare.includes(x), x);
});

test("no music is offered while there is none to add", () => {
  for (const ask of ["Make it fire.", "خلي الفيديو جامد"])
    for (const has of [undefined, false]) for (const x of ideas(ask, film("cut", "captions"), has)) assert.doesNotMatch(x, /music|موسيقى|مزيكا/i);
});

test("calm music is offered where the engine has some and the film has none", () => {
  assert.ok(ideas("Make it fire.", film("cut"), true).includes("Add calm music"));
  assert.ok(ideas("خلي الفيديو جامد", film("cut"), true).includes("ضيف مزيكا هادية"));
  const has = ideas("Make it fire.", film("cut", "music"), true);
  assert.ok(!has.includes("Add calm music") && has.includes("Keep everything but remove the music"));
  assert.ok(!ideas("", undefined, true).includes("Add calm music"), "not before the film is known");
});

test("a layer without anything on it is no layer", () => {
  assert.ok(!ideas("", [{ id: "camera", label: "Camera", items: [] }]).includes("Use fewer zooms"));
});

test("an Arabic request is answered with Arabic suggestions", () => {
  for (const x of ideas("خلي الفيديو جامد", film("cut", "captions", "music", "camera"))) assert.match(x, /^[\u0600-\u06ff ]+$/);
});

test("before the layers are known nothing is said about them", () => {
  assert.deepEqual(ideas("", undefined), ["Remove the background noise", "Make the first five seconds stronger", "Give me another introduction"]);
});
