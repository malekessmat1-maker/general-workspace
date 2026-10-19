import { test } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { blankDna, dnaBrief, dnaPdfName, dnaProblems, parseDna, DNA_MIN_REFERENCES } from "../src/lib/dna.ts";
import { buildDnaPdf, readDnaPdf } from "../src/lib/dna-pdf.ts";
import { helixBars } from "../src/lib/helix.ts";

const sample = () => {
  const dna = blankDna("Ali’s Talking-Head DNA");
  dna.references = [
    { kind: "link", name: "Hormozi short", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", note: "Punch-ins on every key line" },
    { kind: "file", name: "my-best-reel.mp4", duration: 42.4, note: "Caption timing → perfect" },
    { kind: "link", name: "Agency reel", url: "https://vimeo.com/76979871", note: "" },
  ];
  dna.graphics.types = ["type1", "type3"];
  dna.avoid = ["emoji", "shake"];
  dna.notes = "Keep the brand blue. Never cover faces with graphics 🙂";
  return dna;
};

test("dna: blank profile is valid once named and given references", () => {
  const dna = blankDna("");
  assert.ok(dnaProblems(dna).some((p) => /name/i.test(p)));
  assert.ok(dnaProblems(dna).some((p) => new RegExp(`at least ${DNA_MIN_REFERENCES}`).test(p)));
  assert.deepEqual(dnaProblems(sample()), []);
  assert.ok(parseDna(sample()));
  assert.equal(parseDna({ ...sample(), captions: { ...sample().captions, text: "blue" } }), null);
  assert.equal(parseDna({ ...sample(), references: Array(6).fill(sample().references[0]) }), null);
});

test("dna: brief names every choice and the never-do list", () => {
  const brief = dnaBrief(sample());
  assert.match(brief, /ERA DNA — “Ali’s Talking-Head DNA”/);
  assert.match(brief, /https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ — Punch-ins/);
  assert.match(brief, /Type 1 · Pop-ups — colours #3B6CFF/);
  assert.match(brief, /Type 3/);
  assert.doesNotMatch(brief, /Type 2/);
  assert.match(brief, /NEVER DO THIS\n• No emoji/);
  assert.match(brief, /Retention plan — Fast pacing/);
  assert.equal(dnaPdfName({ name: "Ali’s Talking-Head DNA!" }), "era-dna-ali-s-talking-head-dna.pdf");
});

test("dna pdf: round-trips the exact profile and survives odd characters", async () => {
  const dna = sample();
  const bytes = await buildDnaPdf({ dna });
  assert.ok(bytes.length > 2000);
  if (process.env.DNA_PDF_OUT) writeFileSync(process.env.DNA_PDF_OUT, bytes);
  const back = await readDnaPdf(bytes);
  assert.deepEqual(back, dna);
  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 3);
  assert.match(doc.getTitle() ?? "", /Era DNA/);
});

test("dna pdf: other PDFs and garbage are rejected", async () => {
  const other = await PDFDocument.create();
  other.addPage();
  assert.equal(await readDnaPdf(await other.save()), null);
  assert.equal(await readDnaPdf(new TextEncoder().encode("not a pdf")), null);
});

test("helix: two bars per row, back strand drawn first, bars clear the playhead", () => {
  const bars = helixBars(1.3, { rows: 12, pitch: 20, radius: 80, gap: 6, bar: 8 });
  assert.equal(bars.length, 24);
  for (let i = 1; i < bars.length; i++) assert.ok(bars[i - 1].depth <= bars[i].depth);
  for (const b of bars) {
    assert.ok(b.x0 < b.x1);
    assert.ok(b.x1 <= -6 || b.x0 >= 6, "bar overlaps the playhead gap");
  }
});
