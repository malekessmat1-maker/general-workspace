import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// Seen on 30 December: the code in the mail has eight digits, the field showed an example with six.
test("the code field shows as many digits as the code in the mail has", () => {
  const sent = Number(fs.readFileSync("convex/auth.ts", "utf8").match(/new Uint32Array\((\d+)\)/)![1]);
  const field = fs.readFileSync("src/components/auth/AuthForm.tsx", "utf8");
  assert.equal(field.match(/placeholder="(\d+)"/)![1].length, sent);
  assert.equal(Number(field.match(/\.slice\(0, (\d+)\)/)![1]), sent);
});
