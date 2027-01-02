import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, classify } from "../src/lib/assistant.ts";
import { addNote, forgetNotes, readNotes, withNotes } from "../src/lib/chat-notes.ts";

const say = (m: string, project = true) => answer(m, project, null);

test("who only asks, and says that nothing should change, is offered no change", () => {
  for (const m of ["أنا بس بسأل، متغيرش حاجة", "ana bas bas2al, mat8ayarsh 7aga", "don't change anything, just tell me what fonts you used", "just asking, don't touch the edit", "Why did you cut the part about AI?", "ليه شيلت الجزء ده؟"]) {
    const r = say(m);
    assert.equal(r.intent, "answer", m);
    assert.equal(r.action, undefined, m);
  }
  assert.match(say("أنا بس بسأل، متغيرش حاجة").text, /مغيرتش حاجة/);
  assert.match(say("just asking, don't touch the edit").text, /[Nn]othing was changed/);
});

test("an order without a verb in front is still an order", () => {
  for (const m of ["Larger gold captions only. Keep every cut.", "bigger captions please", "no music", "kabar el captions bas mat8ayarsh el cuts", "make the captions bigger but don't change anything else", "كبر الكابشن بس متغيرش القطعات"]) assert.equal(classify(m, true), "revise", m);
  for (const m of ["Larger captions?", "no", "more info please", "smaller than what", "no I meant the captions, not the title"]) assert.equal(classify(m, true), "answer", m);
});

test("a question and a change in one message: the question is answered and only the change is offered", () => {
  const r = say("Did you use my reference? Make the captions bigger.");
  assert.equal(r.intent, "answer");
  assert.equal(r.action?.message, "Make the captions bigger.");
  assert.equal(say("انت استخدمت الريفرنس؟ كبر الكابشن.").action?.message, "كبر الكابشن.");
  assert.equal(say("can you cut the pause at 0:12").action?.message, "can you cut the pause at 0:12");
});

test("undo says what is true: no version is lost and nothing was changed", () => {
  for (const m of ["undo that", "undo", "رجع اللي قبلها", "raga3 elly 2ablaha", "go back to the previous version"]) {
    const r = say(m);
    assert.equal(r.intent, "answer", m);
    assert.deepEqual(r.topics, ["undo"], m);
  }
  assert.equal(classify("undo the zoom and make it slower", true), "revise");
});

test("answers survive a refresh, in their places, for their own chat only", () => {
  const kept = new Map<string, string>();
  const box = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
  addNote(box, "a", { after: 1, ask: "q1", reply: "r1", suggestions: [] });
  addNote(box, "a", { after: 2, ask: "q2", reply: "r2", suggestions: [] });
  assert.deepEqual(readNotes(box, "b"), []);
  const turns = [{ kind: "user", t: "" }, { kind: "job", t: "v1" }, { kind: "user", t: "" }, { kind: "job", t: "v2" }];
  assert.deepEqual(withNotes(turns, readNotes(box, "a"), (n) => [{ kind: "reply", t: n.ask }]).map((x) => x.t), ["", "v1", "q1", "", "v2", "q2"]);
  assert.equal(withNotes(turns.slice(0, 2), readNotes(box, "a"), (n) => [{ kind: "reply", t: n.ask }]).length, 4);
  kept.set("era:chat-notes", "{broken");
  assert.deepEqual(readNotes(box, "a"), []);
  addNote(box, "a", { after: 0, ask: "q", reply: "r", suggestions: [] });
  forgetNotes(box);
  assert.deepEqual(readNotes(box, "a"), []);
});
