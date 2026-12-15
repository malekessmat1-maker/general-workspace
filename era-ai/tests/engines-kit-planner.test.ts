import { test } from "node:test";
import assert from "node:assert/strict";
import { contentKeys, kitChoices, kitMenu, mostlyArabic } from "../src/lib/engines/kit-menu.ts";
import { KIT_CATALOG } from "../src/lib/engines/kit-catalog.ts";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";

test("kit menu: fits the speech, lists only text props, stays short, none for Arabic", () => {
  const picks = kitChoices("Here are three mistakes people make. Revenue grew 40 percent versus last year", 12).map((e) => e.id);
  for (const id of ["mistakes", "threethings", "revenue", "vsbattle"]) assert.ok(picks.includes(id), id);
  const bn = KIT_CATALOG.find((e) => e.id === "bignumber")!;
  assert.ok(!contentKeys(bn).includes("background") && contentKeys(bn).includes("value"));
  const menu = kitMenu("make it punchy", "we grew 3x")!;
  assert.ok(menu.length <= 1_400 && menu.includes('"template"') && menu.includes("- bignumber:"));
  assert.equal(mostlyArabic("هذا فيديو عن النمو"), true);
  assert.equal(kitMenu("اجعله سريعا", "هذا فيديو عن النمو"), null);
});

function specWith(flag: string | undefined) {
  const before = process.env.ERA_ENGINES;
  if (flag === undefined) delete process.env.ERA_ENGINES; else process.env.ERA_ENGINES = flag;
  try {
    const parsed = parsePlan(JSON.stringify({
      title: "t", duration: 10, clips: [{ in: 0, out: 10 }], captions: [],
      overlays: [
        { start: 2, end: 6, type: "graphic", detail: "the stat", template: { id: "bignumber", props: { value: 40, suffix: "%", background: 7 } } },
        { start: 7, end: 9, type: "graphic", detail: "unknown", template: { id: "nope" } },
      ],
      storyboard: [], notes: "",
    }));
    assert.ok(parsed.ok);
    return buildRenderSpec({ plan: parsed.plan, kind: "hybrid", aspect: "9:16", hasFootage: true });
  } finally {
    if (before === undefined) delete process.env.ERA_ENGINES; else process.env.ERA_ENGINES = before;
  }
}

test("kit flag: a planner template is checked and drawn full frame; off by default", () => {
  const on = specWith("kit").scenes;
  const t = on.find((s) => s.template);
  assert.deepEqual(t?.template, { id: "bignumber", props: { value: 40, suffix: "%" } }, "wrong-kind props dropped");
  assert.equal(t?.fullFrame, true);
  assert.equal(t?.type, "graphic");
  assert.equal(on.filter((s) => s.template).length, 1, "unknown template id is ignored");
  assert.equal(specWith(undefined).scenes.filter((s) => s.template).length, 0);
});
