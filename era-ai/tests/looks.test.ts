import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { getLook, looks, resolveLookId, retiredLooks } from "../src/content/looks.ts";

test("retired looks resolve to a current look", () => {
  assert.equal(looks.some((l) => (l.id as string) === "floating-deck" || l.name === "Floating Deck"), false);
  assert.equal(resolveLookId("floating-deck"), "kinetic-type");
  assert.equal(getLook("filmstrip")?.id, "film-burn");
  assert.equal(resolveLookId("aurora"), "dreamy");
  assert.equal(resolveLookId("velocity"), "velocity");
  assert.equal(resolveLookId(null), null);
  const ids = new Set(looks.map((l) => l.id as string));
  for (const [old, now] of Object.entries(retiredLooks)) {
    assert.ok(ids.has(now), `${old} maps to missing look ${now}`);
    assert.ok(!ids.has(old), `${old} is retired but still listed`);
  }
});

test("every look has its edit, fallback and poster", () => {
  for (const l of looks) {
    for (const ext of ["mp4", "webm", "webp"]) assert.ok(existsSync(`public/looks/${l.id}.${ext}`), `${l.id}.${ext} missing`);
    assert.ok(l.techniques.length > 0);
  }
});

test("look ids are unique", () => {
  assert.equal(new Set(looks.map((l) => l.id)).size, looks.length);
});
