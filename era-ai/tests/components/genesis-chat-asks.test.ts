import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ConsentCard, CostCard } from "../../src/components/genesis/studio/ChatAsks";
import type { Consent } from "../../src/components/genesis/studio/chat";

const w = (x: string) => ({ title: `${x} title`, text: `${x} text`, more: `${x} more`, yes: `${x} yes`, no: `${x} no` });
const consent: Consent = { state: "none", at: null, available: true, version: 1, words: { en: w("en"), ar: w("ar") } };

test("the question shows all the engine's words in the customer's language, and prefers neither answer", () => {
  for (const ar of [false, true]) {
    const said = renderToStaticMarkup(createElement(ConsentCard, { consent, ar, busy: false, onSay: () => {} }));
    for (const x of Object.values(w(ar ? "ar" : "en"))) assert.ok(said.includes(x), x);
    assert.equal(said.includes('dir="rtl"'), ar);
    const looks = [...said.matchAll(/<button[^>]*class="([^"]*)"/g)].map((m) => m[1]);
    assert.ok(looks.length === 2 && looks[0] === looks[1]);
  }
});

test("the cost question says what the engine says, and both answers wait while one is sent", () => {
  const asked = { word: "secret-word", say: "This is what I will change: make the captions bigger. It can cost up to $0.32.", usd_most: 0.32, good_for_s: 600 };
  const said = renderToStaticMarkup(createElement(CostCard, { asked, ar: false, busy: true, onYes: () => {}, onNo: () => {} }));
  assert.ok(said.includes(asked.say) && !said.includes(asked.word));
  assert.equal([...said.matchAll(/<button[^>]* disabled/g)].length, 2);
});
