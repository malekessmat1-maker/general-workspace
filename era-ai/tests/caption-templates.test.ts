import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { captionStyles, captionTemplates, captionHighlightColors, templateFor } from "../src/content/captions.ts";
import { blankDna, dnaBrief, dnaSchema } from "../src/lib/dna.ts";

const VU = ["vu-blue", "vu-yellow", "vu-glow"] as const;

test("Vu templates: listed first, named, flagged and carrying their own colours", () => {
  assert.deepEqual(captionStyles.slice(0, 3).map((s) => s.name), ["Vu Blue", "Vu Yellow", "Vu Glow"]);
  for (const id of VU) {
    const style = captionStyles.find((s) => s.id === id)!;
    assert.equal(style.template, true);
    const tpl = templateFor(id)!;
    assert.match(tpl.textColor, /^#[0-9A-F]{6}$/);
    assert.match(tpl.highlightColor, /^#[0-9A-F]{6}$/);
    // Their highlight colours are offered as quick swatches everywhere colours are edited.
    assert.ok((captionHighlightColors as readonly string[]).includes(tpl.highlightColor));
  }
  assert.equal(templateFor("punch"), undefined);
  assert.equal(Object.keys(captionTemplates).length, 3);
});

test("Vu templates: each ships its full sample edit (mp4, webm fallback, poster and a clean frame of the shot)", () => {
  for (const id of VU) {
    const { sample, animation } = templateFor(id)!;
    assert.equal(sample.src, `/samples/captions/${id}.mp4`);
    assert.equal(sample.poster, `/samples/captions/${id}.webp`);
    assert.match(sample.alt, /^Sample edit: /);
    for (const file of [sample.src, sample.src.replace(/\.mp4$/, ".webm"), sample.poster, sample.shot]) assert.ok(existsSync(`public${file}`), file);
    // The sample edits reveal each word out of a soft blur.
    assert.equal(animation, "focus");
  }
});

test("Vu templates: Era DNA accepts them with custom colours and speed, and explains them in the brief", () => {
  for (const id of VU) {
    const dna = blankDna("Vu test");
    dna.captions = { ...dna.captions, style: id, text: "#F3F0E8", highlight: "#00E5FF", speed: 1.5 };
    dna.references = [
      { kind: "link", name: "a", url: "https://example.com/a", note: "" },
      { kind: "link", name: "b", url: "https://example.com/b", note: "" },
      { kind: "link", name: "c", url: "https://example.com/c", note: "" },
    ];
    assert.ok(dnaSchema.safeParse(dna).success, id);
    const brief = dnaBrief(dna);
    const name = captionStyles.find((s) => s.id === id)!.name;
    assert.match(brief, new RegExp(`Style ${name}, .*speed 1\\.5×`));
    assert.match(brief, /Text colour #F3F0E8, active-word highlight #00E5FF/);
    assert.match(brief, new RegExp(`Template ${name}: `));
    assert.match(brief, new RegExp(`Match its sample edit: https?://\\S+/samples/captions/${id}\\.mp4`));
  }
});
