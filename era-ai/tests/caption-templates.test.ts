import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { captionFonts, captionHighlightColors, captionStyles, captionTemplates, everydayCaptionStyles, isTemplateStyle, templateFor, type CaptionTemplateId } from "../src/content/captions.ts";
import { blankDna, dnaBrief, dnaSchema, parseDna } from "../src/lib/dna.ts";

const VU = ["vu-blue", "vu-yellow", "vu-glow"] as const;
const PACK = ["gilded", "hype-stack", "serif-story", "minimal", "soft-rise", "yellow-punch", "editor-box", "blue-shine", "chrome", "ultraviolet"] as const;
const ALL: readonly CaptionTemplateId[] = [...VU, ...PACK];

const withReferences = (name: string) => {
  const dna = blankDna(name);
  dna.references = [
    { kind: "link", name: "a", url: "https://example.com/a", note: "" },
    { kind: "link", name: "b", url: "https://example.com/b", note: "" },
    { kind: "link", name: "c", url: "https://example.com/c", note: "" },
  ];
  return dna;
};

test("Vu templates: listed first, named, flagged and carrying their own colours", () => {
  assert.deepEqual(captionStyles.slice(0, 3).map((s) => s.name), ["Vu Blue", "Vu Yellow", "Vu Glow"]);
  for (const id of VU) {
    const style = captionStyles.find((s) => s.id === id)!;
    assert.equal(style.template, true);
    assert.notEqual(style.creatorsOnly, true);
    const tpl = templateFor(id)!;
    assert.match(tpl.textColor, /^#[0-9A-F]{6}$/);
    assert.match(tpl.highlightColor, /^#[0-9A-F]{6}$/);
    // Their highlight colours are offered as quick swatches everywhere colours are edited.
    assert.ok((captionHighlightColors as readonly string[]).includes(tpl.highlightColor));
    // The sample edits reveal each word out of a soft blur.
    assert.equal(tpl.animation, "focus");
  }
  assert.equal(templateFor("punch"), undefined);
  assert.equal(isTemplateStyle("punch"), false);
});

test("Caption pack: ten creators-only templates, kept out of everyday Era", () => {
  assert.deepEqual(captionStyles.slice(3, 13).map((s) => s.id), [...PACK]);
  for (const id of PACK) {
    const style = captionStyles.find((s) => s.id === id)!;
    assert.equal(style.template, true, id);
    assert.equal(style.creatorsOnly, true, id);
    assert.ok(!everydayCaptionStyles.some((s) => s.id === id), id);
  }
  assert.deepEqual(everydayCaptionStyles.filter((s) => s.template).map((s) => s.id), [...VU]);
  assert.equal(Object.keys(captionTemplates).length, ALL.length);
});

test("Every template ships its full sample edit (mp4, webm fallback, poster, clean frame) and its own fonts", () => {
  const fontIds = captionFonts.map((f) => f.id);
  for (const id of ALL) {
    assert.ok(isTemplateStyle(id), id);
    const { sample, fonts, textColor, highlightColor } = templateFor(id)!;
    assert.equal(sample.src, `/samples/captions/${id}.mp4`);
    assert.equal(sample.poster, `/samples/captions/${id}.webp`);
    assert.match(sample.alt, /^Sample edit: /);
    for (const file of [sample.src, sample.src.replace(/\.mp4$/, ".webm"), sample.poster, sample.shot]) assert.ok(existsSync(`public${file}`), file);
    assert.ok(fonts.length > 0 && fonts.every((f) => fontIds.includes(f)), id);
    assert.match(textColor, /^#[0-9A-F]{6}$/);
    assert.match(highlightColor, /^#[0-9A-F]{6}$/);
  }
});

test("Era DNA takes every template with custom colours, font and speed, and explains it in the brief", () => {
  for (const id of ALL) {
    const dna = withReferences("Template test");
    dna.captions = { ...dna.captions, style: id, text: "#F3F0E8", highlight: "#00E5FF", speed: 1.5, font: "oswald" };
    assert.ok(dnaSchema.safeParse(dna).success, id);
    const brief = dnaBrief(dna);
    const name = captionStyles.find((s) => s.id === id)!.name;
    assert.match(brief, new RegExp(`Style ${name}, .*speed 1\\.5×`));
    assert.match(brief, /Text colour #F3F0E8, active-word highlight #00E5FF/);
    assert.match(brief, /Font: Oswald\./);
    assert.match(brief, new RegExp(`Template ${name}: `));
    assert.match(brief, new RegExp(`Match its sample edit: https?://\\S+/samples/captions/${id}\\.mp4`));
  }
});

test("Era DNA: the original font is named in the brief, and profiles saved before fonts existed still load", () => {
  const dna = withReferences("Gilded test");
  dna.captions = { ...dna.captions, style: "gilded", font: "auto" };
  assert.match(dnaBrief(dna), /Font: the template’s own \(Montserrat \+ Playfair Display\)\./);

  const oldCaptions: Record<string, unknown> = { ...dna.captions };
  delete oldCaptions.font;
  const restored = parseDna({ ...dna, captions: oldCaptions });
  assert.ok(restored);
  assert.equal(restored.captions.font, "auto");
  assert.equal(parseDna({ ...dna, captions: { ...dna.captions, font: "comic-sans" } }), null);
});
