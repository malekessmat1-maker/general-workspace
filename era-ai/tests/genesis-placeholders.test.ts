import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { sellerLine } from "../src/content/site.ts";

test("the foot of the pages leaves out what is not set", () => {
  assert.equal(sellerLine({ tradingName: "Era AI", owner: null, address: null }), "Era AI");
  assert.equal(sellerLine({ tradingName: "Era AI", owner: "A. Person", address: null }), "Era AI · A. Person");
  assert.equal(sellerLine({ tradingName: "Era AI", owner: "A. Person", address: "1 Street" }), "Era AI · A. Person · 1 Street");
});

/** "[Legal name]", "[Your company]", "[TODO]": words in square brackets that somebody was to fill in. */
const GAP = /["'`>]\s*[^"'`<>\n]{0,80}\[(?:[A-Z][a-z]+(?: [a-z]+){1,3}|TODO|TBD|XX+|(?:Legal|Your|Company|Business|Address|Name|Date|Email|Phone)[^\]\n]{0,30})\]/;

test("no page shows a gap in square brackets", () => {
  assert.match('owner: "[Legal name]"', GAP);
  assert.match("<p>Write to [Your company]</p>", GAP);
  const found: string[] = [];
  for (const dir of ["src/app", "src/components", "src/content"])
    for (const f of readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((x) => /\.(tsx?|mdx?)$/.test(x)))
      readFileSync(join(dir, f), "utf8").split("\n").forEach((l, n) => GAP.test(l) && found.push(`${join(dir, f)}:${n + 1} ${l.trim().slice(0, 120)}`));
  assert.deepEqual(found, []);
});
