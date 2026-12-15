import { test } from "node:test";
import assert from "node:assert/strict";
import { briefIsWeak, directionFor, intentOf, questionsFor } from "../src/lib/engines/director.ts";
import { ENGINE_FLAGS, enginesOn } from "../src/lib/engines/flags.ts";
import { buildRequest } from "../src/lib/claude/prompt.ts";

test("engines are all off unless ERA_ENGINES names them", () => {
  assert.equal(enginesOn({}).size, 0);
  assert.deepEqual([...enginesOn({ ERA_ENGINES: "sixbus, director" })].sort(), ["director", "sixbus"]);
  assert.equal(enginesOn({ ERA_ENGINES: "all" }).size, ENGINE_FLAGS.length);
  assert.equal(enginesOn({ ERA_ENGINES: "nonsense" }).size, 0);
});

test("a weak brief gets a whole direction from the brain; the same brief gets the same one", async () => {
  assert.equal(briefIsWeak("make it viral"), true);
  const a = await directionFor("make it viral", { hasFootage: true, seconds: 90 });
  const b = await directionFor("make it viral", { hasFootage: true, seconds: 90 });
  assert.ok(a);
  assert.equal(a, b);
  for (const part of ["Hook:", "Pacing:", "Captions:", "Camera:", "Transitions:", "Sound:"]) assert.ok(a!.includes(part), part);
  assert.match(a!, /customer's own words always win/);
  // No vendor or model names reach the planner (and from there, customers).
  assert.doesNotMatch(a!, /gemini|rushes|corpus|claude/i);
});

test("a brief that already says enough is left alone", async () => {
  const strong = "Cut my 12 minute podcast with the founder of a coffee roastery into a 45 second TikTok: open on the line about burnt beans, yellow word-by-word captions, two punch-ins, no b-roll, warm grade.";
  assert.equal(briefIsWeak(strong), false);
  assert.equal(await directionFor(strong, { hasFootage: true }), null);
});

test("the pre-flight asks at most one question, only when a wrong guess would ruin the edit", () => {
  const q = questionsFor("make a video", { aspect: "9:16", footage: { seconds: 600, shape: "wide" }, seconds: 30 });
  assert.equal(q.length, 1);
  assert.ok(q[0].options.length >= 2);
  assert.ok(q[0].options.some((o) => o.id === q[0].recommended));
  // Words that settle the shape: nothing to ask about it.
  const settled = questionsFor("a 30 second vertical TikTok, no b-roll", { aspect: "9:16", footage: { seconds: 40, shape: "wide" }, seconds: 30 });
  assert.ok(settled.every((x) => x.id !== "format"));
  assert.equal(intentOf("make it a 30 second tiktok").format, "vertical");
});

test("the planner sees the direction just before the request", () => {
  const req = buildRequest("claude-haiku-4-5" as never, { kind: "pop_up" as never, type: "export", prompt: "make it viral", direction: "Direction (x):\n- Hook: y" });
  const content = req.messages[0].content as { type: string; text?: string }[];
  const task = content[content.length - 1].text ?? "";
  assert.ok(task.indexOf("Direction (x)") < task.indexOf("Request:\nmake it viral"));
});
