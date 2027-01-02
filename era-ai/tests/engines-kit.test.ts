import { test } from "node:test";
import assert from "node:assert/strict";
import { KIT_CATALOG } from "../src/lib/engines/kit-catalog.ts";
import { cleanTemplate, kitEntry, kitSeconds } from "../src/lib/engines/kit.ts";
import { KIT_IDS, kitDefaults, kitMeta } from "../sandbox/render/src/kit/rushes-kit.js";
import { kitScene } from "../src/lib/editor/templates.ts";

test("the catalog is the generated kit: 76 templates, same ids, lengths and defaults", () => {
  assert.equal(KIT_CATALOG.length, 76);
  assert.deepEqual(KIT_CATALOG.map((e) => e.id), KIT_IDS);
  for (const e of KIT_CATALOG) {
    const m = kitMeta(e.id)!;
    assert.equal(m.durationInFrames, e.frames, e.id);
    assert.deepEqual(kitDefaults(e.id), e.props, e.id);
    assert.ok(m.poster < m.durationInFrames, e.id);
  }
});

test("no template names a vendor or the desktop app in what it shows", () => {
  assert.doesNotMatch(JSON.stringify(KIT_CATALOG), /rushes/i);
});

test("template props from the browser: known keys, the default's kind, bounded", () => {
  assert.equal(cleanTemplate({ id: "nope" }), null);
  assert.equal(cleanTemplate(null), null);
  assert.deepEqual(cleanTemplate({ id: "kpi" }), { id: "kpi" });
  const long = "x".repeat(1000);
  const t = cleanTemplate({ id: "kpi", props: { title: long, values: Array(50).fill(7), up: 5 } })!;
  assert.equal((t.props!.title as string).length, 400);
  assert.equal((t.props!.values as number[]).length, 24);
  assert.equal("up" in t.props!, false);
});

test("a template scene from the Library is full frame and as long as the template", () => {
  const e = kitEntry("kpi")!;
  const sc = kitScene(3, e, { bg: "#000000", fg: "#ffffff", accent: "#ff0000" });
  assert.deepEqual(sc.template, { id: "kpi" });
  assert.equal(sc.fullFrame, true);
  assert.ok(Math.abs(sc.end - sc.start - kitSeconds(e)) < 0.01);
});
