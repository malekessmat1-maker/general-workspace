import assert from "node:assert/strict";
import { test } from "node:test";
import { creditFor } from "../src/components/genesis/studio/credit.ts";

const credit = { line: "Music: “Morning” by A. Player, CC BY 4.0", en: "Copy this line into your post.", ar: "انسخ السطر ده في البوست." };

test("nothing is shown when nobody has to be named, or by an editor that says nothing about it", () => {
  for (const c of [null, undefined, {}, { line: " " }]) assert.equal(creditFor(c, ["Make it fire."]), null);
});

test("the line stays as it is, and what is said about it is in the language written last", () => {
  const en = creditFor(credit, ["خلي الفيديو جامد", "Add calm music"])!, ar = creditFor(credit, ["Make it fire.", "ضيف مزيكا هادية", ""])!;
  assert.deepEqual([en.line, en.says, en.copy, en.arabic], [credit.line, credit.en, "Copy", false]);
  assert.deepEqual([ar.line, ar.says, ar.copy, ar.arabic], [credit.line, credit.ar, "انسخ", true]);
});

test("without its sentence the line still says what it is for", () => {
  assert.match(creditFor({ line: credit.line }, [])!.says, /Copy this line/);
});
