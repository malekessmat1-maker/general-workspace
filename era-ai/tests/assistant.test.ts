import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, classify } from "../src/lib/assistant.ts";

test("questions are answered from Era's own plans and credit rules", () => {
  const a = answer("How much is the Studio plan?");
  assert.equal(a.intent, "answer");
  assert.match(a.text, /Studio \$800\/month \(21,600 credits\)/);
  assert.match(answer("how do credits work?").text, /costs 40 credits, or 60 for hybrid and full motion over 30 seconds/);
  assert.equal(answer("بكام الباقات؟").intent, "answer");
  assert.match(answer("بكام الباقات؟").text, /Take \$20/);
  assert.match(answer("can I upload mov files?").text, /MP4, MOV/);
  assert.match(answer("hello").text, /I'm VIVI/);
  assert.ok(answer("what's the weather on mars?").suggestions.length > 0);
});

test("edit requests are routed to the planner, changes to a revision", () => {
  assert.equal(classify("make it professional for linkedin", false), "edit");
  assert.equal(classify("add yellow captions and cut the pauses", false), "edit");
  assert.equal(classify("make the captions yellow", true), "revise");
  assert.equal(classify("can you cut the pause at 0:12", true), "revise");
  assert.equal(classify("اعملي كابشن أصفر", true), "revise");
  assert.equal(classify("what does a revision cost?", true), "answer");
  assert.equal(classify("thanks!", true), "answer");
  assert.equal(answer("make it hype", false).text, "On it — planning that edit now.");
});
