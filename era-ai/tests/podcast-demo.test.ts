import { test } from "node:test";
import assert from "node:assert/strict";
import { PODCAST_DURATION, podcastCuts, podcastEvents, podcastWords, timecode } from "../src/content/podcastDemo.ts";

test("edit-plan events sit inside the clip and in order", () => {
  for (const e of podcastEvents) {
    assert.ok(e.at >= 0 && e.until <= PODCAST_DURATION && e.until > e.at, e.id);
  }
  for (let i = 1; i < podcastWords.length; i++) assert.ok(podcastWords[i].at > podcastWords[i - 1].at);
});

test("word-linked graphics land exactly on their word", () => {
  const at = (w: string) => podcastWords.find((x) => x.word.replace(/[.,]/g, "") === w)!.at;
  assert.equal(podcastEvents.find((e) => e.id === "sticker")!.at, at("consistency"));
  assert.equal(podcastEvents.find((e) => e.id === "stat")!.at, at("312"));
});

test("cuts match the edit baked into podcast-edit.mp4 (3.5 + 1.5 + 4.5 + 2.5 s)", () => {
  assert.deepEqual(podcastCuts.map((c) => c.at), [0, 3.5, 5.0, 9.5]);
});

test("timecodes round to tenths without overflowing", () => {
  assert.equal(timecode(5.35), "00:05.4");
  assert.equal(timecode(9.96), "00:10.0");
  assert.equal(timecode(0), "00:00.0");
});
