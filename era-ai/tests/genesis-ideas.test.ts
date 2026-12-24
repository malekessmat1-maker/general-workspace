import assert from "node:assert/strict";
import { test } from "node:test";
import { ideas } from "../src/components/genesis/studio/ideas.ts";

const film = (...ids: string[]) => ids.map((id) => ({ id, label: id, items: [{ start: 0, end: 1, label: "" }] }));

test("only what a film has can be made bigger, fewer or quieter", () => {
  const full = ideas("Make it fire.", film("cut", "camera", "captions", "music"));
  assert.ok(full.includes("Make the captions bigger") && full.includes("Use fewer zooms") && full.includes("Keep everything but remove the music"));
  assert.ok(!full.includes("Add captions") && !full.includes("Add calm music"));
  const bare = ideas("Add nothing", film("cut"));
  assert.ok(bare.includes("Add captions") && bare.includes("Add calm music"));
  for (const x of ["Make the captions bigger", "Use fewer zooms", "Keep everything but remove the music"]) assert.ok(!bare.includes(x), x);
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
