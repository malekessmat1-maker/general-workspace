import test from "node:test";
import assert from "node:assert/strict";
import { KEPT_MS, readDraft, saveDraft, type Box, type Draft } from "../src/components/genesis/studio/draft.ts";
import { forgetNotes } from "../src/lib/chat-notes.ts";

const box = (): Box & { all: Map<string, string> } => {
  const all = new Map<string, string>();
  return { all, getItem: (k) => all.get(k) ?? null, setItem: (k, v) => void all.set(k, v), removeItem: (k) => void all.delete(k) };
};
const draft: Draft = { files: [{ id: "up_1", name: "talk.mp4", size: 5 }], prompt: "Make this a luxurious educational podcast", aspect: "9:16", style: "auto", reference: "ref_1", unsent: [{ name: "b.mov", size: 9 }], who: "ann" };

test("a closed tab does not lose the uploads, the words or the example", () => {
  const [tab, browser] = [box(), box()];
  saveDraft(draft, 1000, [tab, browser]);
  assert.deepEqual(readDraft("ann", 2000, [tab, browser]), draft);
  assert.deepEqual(readDraft("ann", 2000, [box(), browser]), { ...draft, at: 1000 });
});

test("somebody else in the same browser gets nothing of it, and neither does a signed-out one", () => {
  const [tab, browser] = [box(), box()];
  saveDraft(draft, 1000, [tab, browser]);
  assert.equal(readDraft("bob", 2000, [tab, browser]), null);
  assert.equal(readDraft(undefined, 2000, [box(), browser]), null);
  forgetNotes(browser);
  assert.equal(browser.all.size, 0);
});

test("it is not kept longer than the uploads are, nor after the edit has started", () => {
  const [tab, browser] = [box(), box()];
  saveDraft(draft, 1000, [tab, browser]);
  assert.equal(readDraft("ann", 1000 + KEPT_MS, [box(), browser]), null);
  saveDraft(null, 2000, [tab, browser]);
  assert.equal(readDraft("ann", 2000, [tab, browser]), null);
});

test("damaged or refused storage leaves the form working", () => {
  const bad = box();
  bad.setItem("era-genesis-draft", "{\"files\":3}");
  assert.equal(readDraft("ann", 1, [bad, null]), null);
  saveDraft(draft, 1, [null, { ...box(), setItem: () => { throw new Error("full"); } }]);
});
