import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { epochToken } from "../src/lib/epoch/token.ts";

test("Epoch's token: worked out from Era Box's secret when asked, else the one that is set", () => {
  const box = "b".repeat(40);
  const own = createHmac("sha256", box).update("era-epoch-service-token/1").digest("hex");
  assert.equal(epochToken({ EPOCH_TOKEN_FROM_BOX: "1", ERA_BOX_SECRET: ` ${box} `, EPOCH_SERVICE_TOKEN: "old" }), own);
  assert.equal(epochToken({ EPOCH_TOKEN_FROM_BOX: "1", ERA_BOX_SECRET: "short", EPOCH_SERVICE_TOKEN: "old" }), "");
  assert.equal(epochToken({ ERA_BOX_SECRET: box, EPOCH_SERVICE_TOKEN: " old " }), "old");
  assert.equal(epochToken({}), "");
});
