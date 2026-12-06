import assert from "node:assert/strict";
import test from "node:test";
import { humanError } from "../src/lib/ui/human-error.ts";

test("friendly server messages pass through", () => {
  assert.equal(humanError(new Error("You need 40 more credits for this edit.")), "You need 40 more credits for this edit.");
});

test("technical errors never reach the screen", () => {
  for (const raw of [
    "Failed to fetch",
    "Unexpected token < in JSON at position 0",
    "HTTP 502",
    "TypeError: Cannot read properties of undefined (reading 'id')",
    "Epoch API returned 500: planner crashed",
    "r2://tenants/x/assets/y/original.mp4 not found",
    "ffmpeg exited with code 1\n    at ChildProcess.exit (node:internal/child_process:294:12)",
    "x".repeat(400),
  ]) {
    const shown = humanError(new Error(raw), "FALLBACK");
    assert.ok(!/epoch|r2:\/\/|typeerror|json|http 502|ffmpeg/i.test(shown), `${raw} -> ${shown}`);
  }
  assert.match(humanError(new Error("Failed to fetch")), /connection/);
  assert.match(humanError(new Error("The operation was aborted.")), /too long/);
  assert.equal(humanError(null, "F"), "F");
});
