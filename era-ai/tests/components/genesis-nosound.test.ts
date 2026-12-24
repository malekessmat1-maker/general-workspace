import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Dropzone, unheard, type Item } from "../../src/components/genesis/studio/Uploads";

const item = (key: string, sound?: boolean, state: Item["state"] = "ready"): Item => ({ key, name: `${key}.mp4`, size: 1, sent: 1, state, sound });
const shown = (items: Item[]) => renderToStaticMarkup(createElement(Dropzone, { items, onAdd: () => {}, onRemove: () => {}, onRetry: () => {} }));

test("only an upload in which nothing can be heard is refused", () => {
  assert.equal(unheard([]), false);
  assert.equal(unheard([item("a", false)]), true);
  assert.equal(unheard([item("a", false), item("b", false)]), true);
  assert.equal(unheard([item("a", false), item("b", true)]), false);
  assert.equal(unheard([item("a")]), false); // an engine that does not say
  assert.equal(unheard([item("a", false), item("b", undefined, "failed")]), true);
});

test("a silent clip beside another is explained, and alone it is refused in both languages", () => {
  const both = shown([item("a", false), item("b", true)]);
  assert.equal(both.split("the story comes from your other videos").length, 2);
  assert.doesNotMatch(both, /no-sound/);
  const alone = shown([item("a", false)]);
  assert.match(alone, /There is no sound in what you uploaded/);
  assert.match(alone, /مفيش صوت في اللي رفعته/);
  assert.doesNotMatch(alone, /your other videos/);
});
