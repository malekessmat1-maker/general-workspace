import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, classify, faqMatches, isQuestion } from "../src/lib/assistant.ts";
import { answerFromFacts, buildFacts, factsText } from "../src/lib/assistant/facts.ts";
import { dailyCap, llmAnswer, scrubVendors, type LlmDeps } from "../src/lib/assistant/llm.ts";
import type { JobRow } from "../src/lib/claude/service.ts";

test("questions are answered from Era's own plans and credit rules", () => {
  const a = answer("How much is the Studio plan?");
  assert.equal(a.intent, "answer");
  assert.match(a.text, /Studio \$800\/month \(21,600 credits\)/);
  assert.match(answer("how do credits work?").text, /costs 40 credits, or 60 for hybrid and full motion over 30 seconds/);
  assert.equal(answer("بكام الباقات؟").intent, "answer");
  assert.match(answer("بكام الباقات؟").text, /Take \$20/);
  assert.match(answer("can I upload mov files?").text, /MP4, MOV/);
  assert.match(answer("hello").text, /I'm VIVI/);
  assert.ok(answer("what's the weather on mars?").suggestions.length > 0);
});

test("only clear edit orders are routed to the planner; changes to a revision", () => {
  assert.equal(classify("make it professional for linkedin", false), "edit");
  assert.equal(classify("add yellow captions and cut the pauses", false), "edit");
  assert.equal(classify("30s TikTok with yellow word-by-word captions", false), "edit");
  assert.equal(classify("make the captions yellow", true), "revise");
  assert.equal(classify("اعملي كابشن أصفر", true), "revise");
  assert.equal(classify("what does a revision cost?", true), "answer");
  assert.equal(classify("thanks!", true), "answer");
  assert.equal(answer("make it hype", false).text, "On it — planning that edit now.");
  // The >160-character rule is gone: a long message is not an edit by length alone.
  assert.equal(classify(`I have been thinking a lot about my channel and ${"the vibe ".repeat(30)}`, true), "answer");
});

test("a polite request is a question: answered, with an Apply button, never charged", () => {
  const r = answer("can you cut the pause at 0:12", true);
  assert.equal(r.intent, "answer");
  assert.equal(r.action?.label, "Apply this as a change");
  assert.equal(r.action?.message, "can you cut the pause at 0:12");
  // An unclear statement about an existing edit is answered too, with the button.
  const s = answer("the music is too loud", true);
  assert.equal(s.intent, "answer");
  assert.ok(s.action);
  // Footage in the box and no edit yet: a non-question offers "Make this edit".
  assert.equal(answer("my trip to Cairo", false, null, { hasFootage: true }).action?.label, "Make this edit");
});

const OWNER = [
  "did u use the reference video i sent or not",
  "did you use the reference video I sent or not?",
  "leh el edit kda",
  "ليه مستخدمتش الريفرنس",
  "why is it only captions",
];

test("the owner's questions are always answers (0 credits, no edit), with or without a project", () => {
  for (const q of OWNER) {
    assert.ok(isQuestion(q), q);
    for (const hasProject of [true, false]) {
      assert.equal(classify(q, hasProject), "answer", `${q} (${hasProject})`);
      const r = answer(q, hasProject);
      assert.equal(r.intent, "answer");
      assert.doesNotMatch(r.text, /planning that edit|Updating your edit/);
    }
  }
  for (const q of ["have you added music", "was it planned by the engine", "could i get a faster cut", "would it look better in red", "enta 3amalt eh", "ezay a8ayar el font", "emta yeb2a gahz", "هل استخدمت الصور", "ازاي اغير الخط", "فين الفيديو", "امتى يخلص", "any way to add b-roll", "cut the intro? not sure"]) {
    assert.equal(classify(q, true), "answer", q);
  }
});

const NOW = "2026-12-27T10:00:00.000Z";
function row(p: Partial<JobRow> & { id: string }): JobRow {
  return {
    user_id: "u1", kind: "caption_only", job_type: "export", parent_job_id: null, routed_model: "claude-sonnet-4-6" as JobRow["model"],
    model: "claude-sonnet-4-6" as JobRow["model"], status: "succeeded", low_balance: false, queued_reason: null, credits_tenths: 10, refunded: false,
    est_cost_usd: 0, cost_usd: 0, input: { kind: "caption_only", type: "export", prompt: "make it look like my reference", media: { key: "k", name: "talk.mp4" } },
    output: null, error: null, created_at: NOW, started_at: NOW, finished_at: NOW, ...p,
  } as JobRow;
}
const captionsOnly = JSON.stringify({
  title: "Talk", duration: 31, clips: [{ in: 0, out: 31 }],
  captions: [{ start: 0, end: 2, text: "Hi", template: "Vu Blue" }, { start: 2, end: 4, text: "there", template: "Vu Blue" }],
  overlays: [], notes: "Planned by Epoch's editor. Kept every word.",
});

test("a job with a reference attachment and no referenceUsed: VIVI says it was not used", () => {
  const thread = [row({ id: "e1", output: captionsOnly, input: { kind: "caption_only", type: "export", prompt: "match my reference", media: { key: "k", name: "talk.mp4" }, attachments: [{ kind: "reference", name: "ref.mp4", role: "reference" }] } })];
  const facts = buildFacts(thread, { used: true, created_by: "editor" });
  assert.ok(facts);
  assert.equal(facts.reference.attached, true);
  assert.equal(facts.reference.used, false);
  assert.equal(facts.planner, "epoch-editor");
  for (const q of OWNER.slice(0, 2).concat("ليه مستخدمتش الريفرنس")) {
    const text = answerFromFacts(q, facts);
    assert.ok(text, q);
    assert.match(text, /reference video \(“ref\.mp4”\) was attached, but this edit did not use it/, q);
    const r = answer(q, true, text);
    assert.equal(r.intent, "answer");
    assert.equal(r.text, text);
  }
  const why = answerFromFacts("why is it only captions", facts)!;
  assert.match(why, /2 captions \(Vu Blue\)/);
  assert.match(why, /captions only because the plan didn't add any graphics/);
  assert.doesNotMatch(why, /Epoch/);
  assert.match(answerFromFacts("leh el edit kda", facts)!, /planned by Era's editing engine/);
  // A reference the engine reports as used is reported as used.
  const used = buildFacts([row({ id: "e2", output: JSON.stringify({ ...JSON.parse(captionsOnly), referenceUsed: true, referenceReason: "matched its cut pace" }), input: { ...thread[0].input } })]);
  assert.match(answerFromFacts("did you use the reference?", used)!, /was used for this edit: matched its cut pace/);
  assert.match(factsText(facts), /NOT USED/);
});

test("job facts: credits, free changes left, errors and no-job honesty", () => {
  const thread = [
    row({ id: "e1", output: captionsOnly }),
    row({ id: "r1", job_type: "revision", parent_job_id: "e1", credits_tenths: 0, output: captionsOnly }),
    row({ id: "r2", job_type: "revision", parent_job_id: "e1", credits_tenths: 0, status: "failed", error: "Epoch sandbox exploded: TypeError at x", refunded: true }),
  ];
  const facts = buildFacts(thread)!;
  assert.equal(facts.revisionsUsed, 1);
  assert.equal(facts.freeRevisionsLeft, 1);
  assert.equal(facts.creditsCharged, "40");
  assert.match(answerFromFacts("how many credits did this cost me?", facts)!, /40 credits in total[\s\S]*1 free change left/);
  const err = answerFromFacts("what went wrong?", facts)!;
  assert.match(err, /didn't finish: something went wrong on Era's side/);
  assert.doesNotMatch(err, /Epoch|sandbox|TypeError/);
  assert.match(answerFromFacts("did you use the reference video i sent or not", null)!, /no edit in this chat yet/);
  assert.equal(answerFromFacts("how much is the Studio plan?", facts), null);
});

test("FAQ keys match whole words: 'explain' doesn't hit plans", () => {
  assert.ok(!faqMatches("can you explain this").some((e) => e.topic === "plans"));
  assert.ok(faqMatches("what plans do you have").some((e) => e.topic === "plans"));
  assert.ok(faqMatches("what are the prices").some((e) => e.topic === "plans"));
  assert.ok(!faqMatches("I love datasets").some((e) => e.topic === "privacy"));
  assert.ok(faqMatches("is my data private").some((e) => e.topic === "privacy"));
});

test("the free model: off by default, capped durably, vendor names removed", async () => {
  let calls = 0;
  const deps = (env: Record<string, string>, take: boolean, ai = true): LlmDeps => ({
    env,
    ai: async () => (ai ? { run: async () => { calls++; return { response: "As an AI language model, I'm Llama by Meta on Cloudflare. Era can do that." }; } } : null),
    take: async () => take,
  });
  assert.equal(await llmAnswer("hi", null, [], deps({}, true)), null);
  assert.equal(await llmAnswer("hi", null, [], deps({ ERA_ASSISTANT_LLM: "workers-ai" }, false)), null);
  assert.equal(await llmAnswer("hi", null, [], deps({ ERA_ASSISTANT_LLM: "workers-ai" }, true, false)), null);
  assert.equal(calls, 0);
  const out = await llmAnswer("hi", null, [], deps({ ERA_ASSISTANT_LLM: "workers-ai" }, true));
  assert.equal(calls, 1);
  assert.ok(out);
  assert.doesNotMatch(out, /llama|meta|cloudflare|language model/i);
  assert.equal(dailyCap({}), 150);
  assert.equal(dailyCap({ ERA_ASSISTANT_LLM_DAILY_CAP: "20" }), 20);
  assert.doesNotMatch(scrubVendors("Planned by Claude via Anthropic"), /claude|anthropic/i);
});
