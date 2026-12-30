import assert from "node:assert/strict";
import { test } from "node:test";
import { saysShape, shapeAsked, shapeIn, wasPressed } from "../src/components/genesis/studio/shapes.ts";

test("a shape that is written is the shape that is made", () => {
  const says: Record<string, string[]> = {
    "16:9": [
      "Make a 45 second wide video for YouTube about teaching", "horizontal, 60 seconds", "in landscape please", "16:9, calm music", "Founder brand film, 90 s, 16x9", "A widescreen film",
      "for YouTube", "فيديو بالعرض لليوتيوب", "عايزه عرضي", "فيديو لليوتيوب", "long version for my YouTube channel",
    ],
    "9:16": ["A vertical video for YouTube", "9:16", "a reel about my bakery", "for TikTok, big captions", "YouTube Shorts, 30 seconds", "عايز ريل قصير", "بالطول للتيك توك", "Instagram story, 15 seconds"],
    "1:1": ["square for LinkedIn", "1:1, no music", "مربع للفيسبوك", "a square video"],
  };
  for (const [shape, all] of Object.entries(says)) for (const said of all) assert.equal(shapeIn(said), shape, said);
});

test("nothing is named, or more than one, or what was filmed", () => {
  for (const said of [
    "Make it fire", "خليها نار", "make it feel like a story", "A short clip for LinkedIn", "one vertical and one horizontal version", "for YouTube and TikTok",
    "I filmed it vertically", "I shot this in landscape", "my video is horizontal, make it fun", "صورت بالطول والضيف بالعرض", "We sell flats of 90 square metres",
    "it took a long time", "portrait of my grandmother", "keep it short",
  ]) assert.equal(shapeIn(said), null, said);
});

test("what was filmed upright stays upright for YouTube, and becomes wide where they say so", () => {
  assert.equal(shapeIn("for YouTube", true), null);
  assert.equal(shapeIn("فيديو لليوتيوب", true), null);
  assert.equal(shapeIn("a wide video for YouTube", true), "16:9");
  assert.equal(shapeIn("for TikTok", true), "9:16");
});

test("it is said in their language", () => {
  assert.equal(saysShape("16:9", "wide for YouTube"), "Wide, as you wrote.");
  assert.equal(saysShape("16:9", "بالعرض لليوتيوب"), "بالعرض، زي ما كتبت.");
});

test("the engine is told that a shape is the customer's own choice", () => {
  assert.deepEqual(shapeAsked("9:16", true, "Make it calm"), { aspect_ratio: "9:16", aspect_chosen: true }); // upright was pressed
  assert.deepEqual(shapeAsked("9:16", true, "for YouTube"), { aspect_ratio: "9:16", aspect_chosen: true }); // pressing counts more than words
  assert.deepEqual(shapeAsked("9:16", false, "a reel about my bakery"), { aspect_ratio: "9:16", aspect_chosen: true });
  assert.deepEqual(shapeAsked("9:16", false, "فيديو بالعرض لليوتيوب"), { aspect_ratio: "16:9", aspect_chosen: true });
  assert.deepEqual(shapeAsked("9:16", false, "Make it calm"), { aspect_ratio: "9:16" }); // nobody chose: the engine may
});

test("a kept draft remembers whether the shape was pressed", () => {
  assert.equal(wasPressed({ aspect: "9:16", pressed: true, prompt: "Make it calm" }), true);
  assert.equal(wasPressed({ aspect: "16:9", pressed: false, prompt: "wide film" }), false);
  assert.equal(wasPressed({ aspect: "9:16", prompt: "wide film" }), true); // kept before it was noted
  assert.equal(wasPressed({ aspect: "9:16", prompt: "Make it calm" }), false);
});
