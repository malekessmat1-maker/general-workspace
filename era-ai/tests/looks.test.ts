import { test } from "node:test";
import assert from "node:assert/strict";
import { getLook, looks, resolveLookId } from "../src/content/looks.ts";

test("Floating Deck is retired and old ids resolve to Filmstrip", () => {
  assert.equal(looks.some((l) => (l.id as string) === "floating-deck" || l.name === "Floating Deck"), false);
  assert.equal(resolveLookId("floating-deck"), "filmstrip");
  assert.equal(getLook("floating-deck")?.id, "filmstrip");
  assert.equal(resolveLookId("aurora"), "aurora");
  assert.equal(resolveLookId(null), null);
});

test("look ids are unique", () => {
  assert.equal(new Set(looks.map((l) => l.id)).size, looks.length);
});
