import type { Answer } from "./engine";

/** Blind comparisons: two edits of one recording, A and B, and what a reviewer says about them (engine: /v1/blind). */
export type Side = "A" | "B";
export type Moment = { side: Side; t: number };
export type Question = { id: string; ask: string; fault: boolean };
export type Film = { file: string; seconds: number };
export type Pair = { id: string; recording: string; instruction: string; A: Film; B: Film };
export type BlindSet = { id: string; name: string; made: string; answers: string[]; questions: Question[]; pairs: Pair[] };
export type SetRow = { id: string; name: string; made: string; pairs: number; asked: number; answered: number };
export type Vote = { pair: string; question: string; answer: string; comment: string; moments: Moment[] };

export const keyOf = (pair: string, question: string) => `${pair}/${question}`;

const USUAL: Record<string, string> = { A: "A", B: "B", same: "About the same", neither: "Neither" };
/** "Did either say something untrue?" is answered with where it was, not with which is better. */
const FAULT: Record<string, string> = { A: "Only in A", B: "Only in B", same: "In both", neither: "In neither" };
export const choices = (q: Question, answers: readonly string[]) => answers.map((a) => ({ id: a, label: (q.fault ? FAULT : USUAL)[a] ?? a }));

/** How many questions of this pair are answered. */
export const answeredIn = (set: BlindSet, pair: string, votes: Record<string, Vote>) => set.questions.filter((q) => votes[keyOf(pair, q.id)]).length;

/** Where to go on: the first pair with an open question, or the first one when all are done. */
export const firstOpen = (set: BlindSet, votes: Record<string, Vote>) => (set.pairs.find((p) => answeredIn(set, p.id, votes) < set.questions.length) ?? set.pairs[0])?.id ?? "";

export type State = { is: "saving" } | { is: "saved" } | { is: "waiting" } | { is: "refused"; error: string };
export const PAUSES = [2, 4, 8, 15, 30]; // seconds before an answer that did not get through is sent again

/**
 * Every answer until the engine has it on its disk. One at a time, so that an earlier answer never arrives after a later
 * one: the last line counts there. What did not get through is sent again, for as long as the page is open.
 */
export function outbox(o: {
  send: (v: Vote) => Promise<Answer<unknown>>;
  tell: (key: string, state: State) => void;
  keep: (unsent: Vote[]) => void;
  sleep?: (seconds: number) => Promise<void>;
}) {
  const unsent = new Map<string, Vote>();
  const sleep = o.sleep ?? ((s: number) => new Promise<void>((done) => setTimeout(done, s * 1000)));
  let running = false;

  async function run() {
    if (running) return;
    running = true;
    let tries = 0;
    while (unsent.size) {
      const [key, vote] = unsent.entries().next().value as [string, Vote];
      const r = await o.send(vote);
      const same = unsent.get(key) === vote; // another answer to this question was given meanwhile: that one is sent next
      if (r.ok || [400, 403, 404, 413, 422].includes(r.status)) {
        tries = 0;
        if (!same) continue;
        unsent.delete(key);
        o.keep([...unsent.values()]);
        o.tell(key, r.ok ? { is: "saved" } : { is: "refused", error: r.error });
        continue;
      }
      for (const k of unsent.keys()) o.tell(k, { is: "waiting" });
      await sleep(PAUSES[Math.min(tries++, PAUSES.length - 1)]);
    }
    running = false;
  }

  return {
    put(vote: Vote) {
      const key = keyOf(vote.pair, vote.question);
      unsent.set(key, vote);
      o.keep([...unsent.values()]);
      o.tell(key, { is: "saving" });
      void run();
    },
    get unsent() {
      return unsent.size;
    },
  };
}

/** Answers that were not sent when this tab was closed or loaded again. */
const PLACE = (set: string) => `era-votes-${set}`;
export function keepUnsent(set: string, votes: Vote[]) {
  try {
    if (votes.length) sessionStorage.setItem(PLACE(set), JSON.stringify(votes));
    else sessionStorage.removeItem(PLACE(set));
  } catch {
    // private windows may refuse storage: the answers are still sent
  }
}
export function readUnsent(set: string): Vote[] {
  try {
    const got = JSON.parse(sessionStorage.getItem(PLACE(set)) ?? "[]") as Vote[];
    return Array.isArray(got) ? got : [];
  } catch {
    return [];
  }
}
