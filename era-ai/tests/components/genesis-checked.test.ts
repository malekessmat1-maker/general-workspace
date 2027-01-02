import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CheckedLine } from "../../src/components/genesis/studio/CheckedLine";
import type { Checked } from "../../src/components/genesis/studio/engine";

const line = (checked: Checked) => renderToStaticMarkup(createElement(CheckedLine, { checked, seek: () => {} }));
const listen = { t: 12.4, code: "listen_to", text: "My brother believed that sugar is poison" };

test("a film without faults still names the sentence to listen to", () => {
  const said = line({ state: "passed", found: [listen] });
  assert.match(said, /nothing was found/);
  assert.match(said, /watch it once before you post it/); // three films with faults said "No faults found"
  assert.match(said, /Please listen to this sentence/);
  assert.match(said, /0:12/);
  assert.doesNotMatch(line({ state: "passed", found: [] }), /Please listen/);
});

test("a sentence to listen to is no fault, and hides none", () => {
  const both = line({ state: "failed", found: [{ t: 3, code: "dead_air", text: "nobody speaks and nothing plays" }, listen] });
  assert.match(both, /nobody speaks and nothing plays at/);
  assert.ok(both.indexOf("Tell me if you want it changed") < both.indexOf("Please listen"));
  assert.match(line({ state: "failed", found: [listen] }), /did not pass its last test/);
});

test("the same fault at three places is one sentence with its times", () => {
  const text = "the words are hard to read against the picture";
  const said = line({ state: "failed", found: [3, 9.2, 9.4, 14].map((t) => ({ t, code: "low_contrast", text })) });
  assert.equal(said.split(text).length, 2);
  assert.match(said.replace(/<[^>]+>/g, ""), /picture at 0:03, 0:09 and 0:14\. Tell me/);
});
