import { test } from "node:test";
import assert from "node:assert/strict";
import { getTemplate, resolveTemplateId, templateCategories, templates } from "../src/content/templates.ts";
import { legacyMotionStyleIds } from "../src/content/legacyTemplateIds.ts";
import { getLook, looks, resolveLookId } from "../src/content/looks.ts";

test("every template is a distinct composition (recolours don't count)", () => {
  const seen = new Map<string, string>();
  for (const t of templates) {
    assert.ok(!seen.has(t.composition), `${t.id} duplicates ${seen.get(t.composition)} (${t.composition})`);
    seen.set(t.composition, t.id);
  }
});

test("template ids and names are unique, and every footage file is distinct", () => {
  assert.equal(new Set(templates.map((t) => t.id)).size, templates.length);
  assert.equal(new Set(templates.map((t) => t.name.toLowerCase())).size, templates.length);
  const files = templates.flatMap((t) => (t.media === "footage" ? [t.src] : []));
  assert.equal(new Set(files).size, files.length);
});

test("the fields the client asked to strengthen each have at least two templates", () => {
  for (const id of ["ads", "beauty", "events", "corporate", "finance", "news", "music", "sports", "gaming"] as const) {
    const n = templates.filter((t) => t.category === id).length;
    assert.ok(n >= 2, `${id} has ${n}`);
  }
  for (const c of templateCategories) assert.ok(templates.some((t) => t.category === c.id), `${c.id} is empty`);
});

test("no crude drawn products or characters remain in the library", () => {
  for (const t of templates) {
    if (t.media === "graphic") assert.ok(!(["character", "product-spin", "splash", "whiteboard", "building"] as string[]).includes(t.scene.kind), t.id);
  }
});

test("every legacy motion-style id resolves to an existing template", () => {
  for (const [old, id] of Object.entries(legacyMotionStyleIds)) {
    assert.ok(getTemplate(id), `${old} → ${id} missing`);
    assert.equal(resolveTemplateId(old), id);
  }
});

test("Floating Deck is gone and resolves to Contact Sheet", () => {
  assert.ok(!looks.some((l) => l.id === ("floating-deck" as string)));
  assert.ok(!looks.some((l) => /floating deck/i.test(l.name)));
  assert.equal(resolveLookId("floating-deck"), "contact-sheet");
  assert.equal(getLook("floating-deck")?.name, "Contact Sheet");
});
