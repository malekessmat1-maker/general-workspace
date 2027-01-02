import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Epoch on Modal accepts signed keys only. Without the switch every edit from the chat was refused (401, 2 January 2027).
test("a website that works its Epoch key out from Era Box signs every call", () => {
  const settings = readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8");
  if (/"EPOCH_TOKEN_FROM_BOX":\s*"1"/.test(settings)) assert.match(settings, /"EPOCH_SIGNED_TOKENS":\s*"1"/);
});
