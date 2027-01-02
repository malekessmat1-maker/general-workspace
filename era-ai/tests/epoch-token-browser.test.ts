import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { signingKey } from "../src/lib/epoch/auth.ts";

/** Everything src/lib/epoch/client.ts pulls in, which browser components import: a node: module there stops the build. */
function reached(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const m of readFileSync(file, "utf8").matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+"([^"]+)"/gm)) {
    if (m[1].startsWith("node:")) seen.add(m[1]);
    const base = m[1].startsWith("@/") ? resolve("src", m[1].slice(2)) : m[1].startsWith(".") ? resolve(dirname(file), m[1]) : null;
    const hit = base && [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => /\.tsx?$/.test(f) && existsSync(f));
    if (hit) reached(hit, seen);
  }
  return seen;
}

test("what the browser loads of the Epoch client uses no node: module", () => {
  assert.deepEqual([...reached(resolve("src/lib/epoch/client.ts"))].filter((f) => f.startsWith("node:")), []);
});

test("with the token worked out from the box, an old EPOCH_SERVICE_TOKEN never signs", () => {
  assert.equal(signingKey({ EPOCH_TOKEN_FROM_BOX: "1", EPOCH_SERVICE_TOKEN: "old" }), "");
  assert.equal(signingKey({ EPOCH_SERVICE_TOKEN: "old" }), "old");
});
