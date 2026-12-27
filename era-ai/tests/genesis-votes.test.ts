import test from "node:test";
import assert from "node:assert/strict";
import { answeredIn, choices, firstOpen, keyOf, outbox, type BlindSet, type State, type Vote } from "../src/components/genesis/studio/votes.ts";

const film = (file: string) => ({ file, seconds: 40 });
const SET: BlindSet = {
  id: "3f09", name: "New pictures", made: "2026-12-25", answers: ["A", "B", "same", "neither"],
  questions: [{ id: "publish", ask: "Which would you publish?", fault: false }, { id: "misleading", ask: "Did either say something untrue?", fault: true }],
  pairs: ["01", "02"].map((id) => ({ id, recording: "talk", instruction: "Make it fire", A: film(`${id}-A.mp4`), B: film(`${id}-B.mp4`) })),
};
const vote = (pair: string, question: string, answer = "A", comment = ""): Vote => ({ pair, question, answer, comment, moments: [] });
const by = (...all: Vote[]) => Object.fromEntries(all.map((v) => [keyOf(v.pair, v.question), v]));
const settle = () => new Promise((r) => setTimeout(r, 5));

test("a fault is found somewhere, it is not better than another", () => {
  assert.deepEqual(choices(SET.questions[0], SET.answers).map((c) => c.label), ["A", "B", "About the same", "Neither"]);
  assert.deepEqual(choices(SET.questions[1], SET.answers).map((c) => c.label), ["Only in A", "Only in B", "In both", "In neither"]);
  assert.deepEqual(choices(SET.questions[1], SET.answers).map((c) => c.id), SET.answers);
});

test("somebody who comes back goes on with the first pair that has an open question", () => {
  assert.equal(firstOpen(SET, {}), "01");
  assert.equal(firstOpen(SET, by(vote("01", "publish"))), "01");
  assert.equal(firstOpen(SET, by(vote("01", "publish"), vote("01", "misleading"))), "02");
  assert.equal(firstOpen(SET, by(...SET.pairs.flatMap((p) => SET.questions.map((q) => vote(p.id, q.id))))), "01");
  assert.equal(answeredIn(SET, "01", by(vote("01", "publish"), vote("02", "misleading"))), 1);
});

test("an answer that did not get through is sent again until it does, and is kept until then", async () => {
  const states: State["is"][] = [], pauses: number[] = [], sent: string[] = [];
  let kept: Vote[] = [], down = 2;
  const box = outbox({
    send: async (v) => { sent.push(v.answer); return down-- > 0 ? { ok: false, status: down ? 0 : 502, error: "off" } : { ok: true, data: {} }; },
    tell: (_, s) => void states.push(s.is), keep: (u) => { kept = u; }, sleep: async (s) => void pauses.push(s),
  });
  box.put(vote("01", "publish"));
  assert.equal(kept.length, 1);
  assert.equal(box.unsent, 1);
  await settle();
  assert.deepEqual([sent, pauses, states], [["A", "A", "A"], [2, 4], ["saving", "waiting", "waiting", "saved"]]);
  assert.deepEqual([kept, box.unsent], [[], 0]);
});

test("the last answer is the last to arrive, however fast somebody changes their mind", async () => {
  const sent: string[] = [], waiting: (() => void)[] = [];
  const box = outbox({ send: (v) => { sent.push(`${v.question} ${v.answer}`); return new Promise((ok) => waiting.push(() => ok({ ok: true, data: {} }))); }, tell: () => {}, keep: () => {} });
  box.put(vote("01", "publish", "A"));
  box.put(vote("01", "publish", "B"));
  box.put(vote("01", "misleading", "neither"));
  box.put(vote("01", "publish", "same"));
  while (box.unsent) { await settle(); waiting.shift()?.(); await settle(); }
  assert.equal(sent.filter((x) => x.startsWith("publish")).at(-1), "publish same");
  assert.deepEqual(sent, ["publish A", "publish same", "misleading neither"]); // one at a time; what was replaced is not sent
});

test("an answer the engine refuses is not sent for ever, and the page can say why", async () => {
  const states: State[] = [];
  const box = outbox({ send: async () => ({ ok: false, status: 422, error: "this question is not part of the comparison" }), tell: (_, s) => void states.push(s), keep: () => {} });
  box.put(vote("09", "publish"));
  await settle();
  assert.deepEqual(states.at(-1), { is: "refused", error: "this question is not part of the comparison" });
  assert.equal(box.unsent, 0);
});
