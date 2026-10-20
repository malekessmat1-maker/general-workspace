import { test } from "node:test";
import assert from "node:assert/strict";
import { SYSTEM_PROMPT, STYLE_SKILLS, buildRequest } from "../src/lib/claude/prompt.ts";
import { SONNET } from "../src/lib/claude/models.ts";

test("the director does not substitute stock B-roll for simple motion graphics", () => {
  assert.match(SYSTEM_PROMPT, /B-roll is opt-in/);
  assert.match(SYSTEM_PROMPT, /Never replace a requested motion graphic with B-roll/);
  assert.match(SYSTEM_PROMPT, /zero "broll" overlays/);
  assert.match(STYLE_SKILLS, /only when the user opts in/);
});

test("editing requirements remain in the task sent to Claude", () => {
  const request = buildRequest(SONNET, {
    kind: "other",
    type: "export",
    prompt: "Add simple motion graphics. B-roll: No. Captions: No. Transitions: smooth.",
  });
  const blocks = request.messages[0].content as { type: string; text?: string }[];
  assert.match(blocks.at(-1)?.text ?? "", /B-roll: No/);
  assert.match(blocks.at(-1)?.text ?? "", /Motion style: other/);
});
