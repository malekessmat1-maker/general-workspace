import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createNoPlanner } from "../src/lib/claude/client.ts";
import { createClaudeService, type ClaudeStore, type EpochHook, type FinishArgs, type JobRow } from "../src/lib/claude/service.ts";
import { briefProblem, heard, REWRITE_MODEL, rewrite, rewriteFor, rewritesADay, rewriteRequest, WORST_CALL_USD, worthRewriting, type RewriteInput } from "../src/lib/rewrite/rewrite.ts";

const TEXT = [
  "Language: en (detected, 98%) · duration 12.00 s · faster-whisper small",
  "[0.00–2.00] We@0.00 lost@0.40 almost@0.80 225,000@1.10 dollars@1.50",
  "[5.00–7.00] in@5.00 48@5.20 hours@5.60",
].join("\n");
const ASK: RewriteInput = { type: "export", prompt: "make it professional\n\nFormat: 9:16", transcript: TEXT, seconds: 12 };
const GOOD = "Open on the loss of almost 225,000 dollars, keep the pace calm, use clean captions and end on the 48 hours.";
const env = { ANTHROPIC_API_KEY: "test-key", ERA_REWRITE: "on" };
const reply = (brief: unknown, stop = "end_turn"): never =>
  ({ id: "m", type: "message", role: "assistant", model: REWRITE_MODEL, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 900, output_tokens: 120 }, content: [{ type: "text", text: typeof brief === "string" ? JSON.stringify({ video_type: "interview", brief }) : String(brief) }] }) as never;
const yes = async () => true;

test("an open wish becomes a brief, with the customer's own words and format kept", async () => {
  let sent: ReturnType<typeof rewriteRequest> | null = null;
  const b = await rewrite(ASK, { env, take: yes, send: async (r) => ((sent = r), reply(GOOD)) });
  assert.equal(b!.rewritten, GOOD);
  assert.ok(b!.prompt.startsWith(GOOD));
  assert.match(b!.prompt, /win over the above: make it professional\n\nFormat: 9:16$/);
  assert.equal(sent!.model, "claude-sonnet-5-6");
  const said = String(sent!.messages[0].content);
  assert.match(said, /We lost almost 225,000 dollars in 48 hours/);
  assert.doesNotMatch(said, /@0\.40|Format: 9:16/);
});

test("whatever goes wrong, the customer's words go as typed", async () => {
  const bad = [
    async () => reply(GOOD, "max_tokens"), async () => reply(GOOD, "refusal"), async () => reply(GOOD, "schema_enforcement_failed"),
    async () => reply(7 as never), async () => { throw new Error("network"); },
  ];
  for (const send of bad) assert.equal(await rewrite(ASK, { env, take: yes, send }), null);
  let calls = 0;
  const send = async () => (calls++, reply(GOOD));
  assert.equal(await rewrite(ASK, { env, take: async () => false, send }), null, "limit reached");
  assert.equal(await rewrite(ASK, { env, take: async () => { throw new Error("down"); }, send }), null, "limit unknown");
  assert.equal(await rewrite(ASK, { env: { ...env, ERA_REWRITE: "off" }, take: yes, send }), null);
  assert.equal(await rewrite(ASK, { env: { ...env, ERA_REWRITE_MONTHLY_USD: "0" }, take: yes, send }), null);
  assert.equal(await rewrite(ASK, { env: { ERA_REWRITE: "on" }, take: yes, send }), null, "no key");
  assert.equal(calls, 0);
});

test("a brief that changes what was asked is not used", () => {
  const p = (o: string, b: string, r: Partial<RewriteInput> = {}) => briefProblem(o, b, { ...ASK, ...r });
  assert.equal(p("make it professional", GOOD), null);
  assert.equal(p("make 3 clips", "Make clean clips."), "a number was dropped");
  assert.equal(p("make it professional", "Open on the 300 dollars."), "a number was added");
  for (const b of ["Add soft music.", "Use b-roll.", "Make it a TikTok video.", "Add a slow zoom on the face.", "Add a voiceover.", "Cut it to 48 seconds."]) assert.equal(p("make it professional", b), "something not asked for", b);
  assert.equal(p("no music, make it professional", "Calm pace and no music."), null);
  assert.equal(p("make it professional", "خليه احترافي وهادي"), "language");
  assert.equal(p("خليه احترافي", "ابدأ بالخسارة وخلي الكلام على الشاشة واضح"), null);
  assert.equal(p("اعمل ٣ فيديوهات", "اعمل 3 فيديوهات واضحة"), null);
  assert.equal(p("make it nice", "Give it a premium look and a calm pace.", { styleIsSet: true }), "another style");
});

test("changes: only an open wish is rewritten, an exact one goes as typed", () => {
  const change = (prompt: string) => worthRewriting({ type: "revision", prompt });
  for (const p of ["make it more professional", "خليها احترافية أكتر".replace("خليها ", ""), "a7san"]) assert.ok(change(p), p);
  for (const p of ["Larger gold captions only. Keep every cut.", "better captions, don't touch the cuts", "kabar el captions bas mat8ayarsh el cuts", "remove the second scene"]) assert.ok(!change(p), p);
  assert.ok(!worthRewriting({ type: "export", prompt: "make it pro" }), "nothing heard");
  assert.ok(!worthRewriting({ ...ASK, prompt: "x".repeat(1_501) }), "already a brief");
});

test("who and how much", () => {
  const who = { id: "u1", isAdmin: false, email: "A@b.co" };
  const e = { ANTHROPIC_API_KEY: "k" };
  assert.equal(rewriteFor(who, e), false);
  assert.equal(rewriteFor({ ...who, isAdmin: true }, e), true);
  assert.equal(rewriteFor(who, { ...e, GENESIS_INVITED: "a@b.co" }), true);
  assert.equal(rewriteFor(who, { ...e, GENESIS_INVITED: "a@b.co", ERA_REWRITE_INVITED: "z@b.co" }), false);
  assert.equal(rewriteFor(who, { ERA_REWRITE: "on" }), false, "no key");
  assert.equal(rewriteFor(who, { ...e, ERA_REWRITE: "of" }), false, "a typing mistake closes it");
  for (const usd of ["", "5", "25"]) assert.ok(rewritesADay({ ERA_REWRITE_MONTHLY_USD: usd }) * 31 * WORST_CALL_USD <= Number(usd || 10));
  assert.ok(rewritesADay({}) >= 5);
  assert.equal(rewritesADay({ ERA_REWRITE_MONTHLY_USD: "lots" }), 0);
  const long = rewriteRequest({ ...ASK, prompt: "م".repeat(1_500), transcript: "كلمة ".repeat(40_000) });
  assert.ok(JSON.stringify(long).length <= 4_000 + 1_500 + 4_000 + 400, "what the price is worked out from");
  assert.ok(heard("كلمة ".repeat(40_000)).length <= 4_000);
});

const PLAN = JSON.stringify({ clips: [{ in: 0, out: 2 }], captions: [{ start: 0, end: 1, text: "hi" }] });
function run(opts: { plan: string | null; rewrite?: boolean; brief?: boolean }) {
  const jobs = new Map<string, JobRow>();
  const finishes: FinishArgs[] = [];
  const got: string[] = [];
  let asked = 0;
  const store = {
    async startJob(a: { userId: string; kind: string; type: string; model: string; input: unknown }) {
      const job = { id: "j1", user_id: a.userId, kind: a.kind, job_type: a.type, parent_job_id: null, routed_model: a.model, model: a.model, status: "running", credits_tenths: 10, est_cost_usd: 1, input: a.input, output: null, error: null } as unknown as JobRow;
      jobs.set("j1", job);
      return { ok: true, job, balance_tenths: 100 };
    },
    async finishJob(a: FinishArgs) {
      finishes.push(a);
      return { ...jobs.get(a.jobId)!, status: a.ok ? "succeeded" : "failed", output: a.output, error: a.error } as JobRow;
    },
  } as unknown as ClaudeStore;
  const epoch: EpochHook = { applies: () => true, modeFor: async () => "on", plan: async (j) => (got.push(j.input.prompt), opts.plan), shadow: () => undefined };
  const svc = createClaudeService({ store, client: createNoPlanner(), epoch, rewrite: async () => (asked++, opts.brief === false ? null : { prompt: `${GOOD} + own`, original: "make it professional", rewritten: GOOD }) });
  const done = svc.submit({ userId: "u1", kind: "other", type: "export", prompt: "make it professional", transcript: TEXT, rewrite: opts.rewrite });
  return { done, finishes, got, asked: () => asked };
}

test("the brief reaches Era's engine, and the plan says how the words were read", async () => {
  const a = run({ plan: PLAN, rewrite: true });
  const r = await a.done;
  assert.ok(r.ok && r.job.status === "succeeded");
  assert.deepEqual(a.got, [`${GOOD} + own`]);
  assert.equal(r.job.input.prompt, "make it professional", "the chat keeps what was typed");
  assert.deepEqual(JSON.parse(r.job.output!).brief, { original: "make it professional", rewritten: GOOD });
  const b = run({ plan: PLAN });
  await b.done;
  assert.deepEqual([b.asked(), b.got], [0, ["make it professional"]], "not for an account that isn't let in");
  const c = run({ plan: PLAN, rewrite: true, brief: false });
  const cr = await c.done;
  assert.deepEqual(c.got, ["make it professional"]);
  assert.ok(cr.ok && JSON.parse(cr.job.output!).brief === undefined);
});

test("when the engine can't plan, nothing else is paid to: the job fails at no cost", async () => {
  const a = run({ plan: null, rewrite: true });
  const r = await a.done;
  assert.ok(r.ok && r.job.status === "failed");
  assert.equal(a.finishes[0].costUsd, 0);
  assert.match(a.finishes[0].error!, /haven't been charged/);
});

test("over the wire: one request, the one model, never repeated", async () => {
  const seen: { model: string; key: unknown; keys: string[] }[] = [];
  let status = 200;
  const server = createServer((q, s) => {
    let body = "";
    q.on("data", (d) => (body += d)).on("end", () => {
      const j = JSON.parse(body) as { model: string };
      seen.push({ model: j.model, key: q.headers["x-api-key"], keys: Object.keys(j).sort() });
      s.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(status === 200 ? reply(GOOD) : { type: "error", error: { type: "overloaded_error", message: "x" } }));
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const e = { ...env, ANTHROPIC_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
  assert.equal((await rewrite(ASK, { env: e, take: yes }))!.rewritten, GOOD);
  status = 529;
  assert.equal(await rewrite(ASK, { env: e, take: yes }), null);
  server.close();
  assert.deepEqual(seen.map((s) => s.model), ["claude-sonnet-5-6", "claude-sonnet-5-6"]);
  assert.equal(seen[0].key, "test-key");
  assert.deepEqual(seen[0].keys, ["max_tokens", "messages", "model", "output_config", "system"]);
});

test("nothing else in the site reads the key without the planner switch", () => {
  const root = new URL("../src/", import.meta.url);
  const files = (readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f));
  const readers = files.filter((f) => /(?:env\.)(ANTHROPIC_API_KEY|CLAUDE_API_KEY)/.test(readFileSync(new URL(f, root), "utf8"))).sort();
  assert.deepEqual(readers, ["app/api/generate-image/route.ts", "app/api/generate-video-manifest/route.ts", "lib/claude/config.ts", "lib/rewrite/rewrite.ts"]);
  for (const f of readers.slice(0, 2)) assert.match(readFileSync(new URL(f, root), "utf8"), /plannerAllowed\(\) \? process\.env\.ANTHROPIC_API_KEY/);
});
