import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_MAIN_CLIPS, clipInstruction, clipKeyFor, clipLines, clipSpansFromText, ensureEveryClip, segmentsFromText, splitBySource, usedClips, type ClipSpan,
} from "../src/lib/claude/clips.ts";
import { MAX_CLIPS } from "../src/lib/epoch/editing.ts";
import { createMockClaude, mockTranscript } from "../src/lib/claude/mock.ts";
import { SONNET } from "../src/lib/claude/models.ts";
import { buildRequest, type JobInput } from "../src/lib/claude/prompt.ts";
import { publicJob } from "../src/lib/claude/public.ts";
import { createClaudeService, withEveryClip, type ClaudeStore, type JobRow, type StartArgs } from "../src/lib/claude/service.ts";
import { MAX_FOOTAGE_SECONDS, transcriptSchema, transcriptText, type Transcript } from "../src/lib/claude/transcript.ts";
import { buildRenderSpec, parsePlan } from "../src/lib/render/spec.ts";

/** Five takes of one shoot, each a line of speech, joined: 0–4.8, 4.8–9.6, … (the mock's timing). */
const NAMES = ["take1.mov", "take2.mov", "take3.mov", "take4.mov", "logo-free take.mov"];
const tr5 = mockTranscript(NAMES);
const text5 = transcriptText(tr5);
const spans5 = tr5.clips!;

test("limits: up to 20 main clips in Era and its engine; 30 minutes of footage in total", () => {
  assert.equal(MAX_CLIPS, 20);
  assert.equal(MAX_MAIN_CLIPS, 20);
  assert.equal(MAX_FOOTAGE_SECONDS, 30 * 60);
  const span = (i: number) => ({ start: i, end: i + 1 });
  const base = { ...tr5, clips: Array.from({ length: 20 }, (_, i) => span(i)) };
  assert.ok(transcriptSchema.safeParse(base).success, "20 clips");
  assert.equal(transcriptSchema.safeParse({ ...base, clips: Array.from({ length: 21 }, (_, i) => span(i)) }).success, false, "21 clips");
  assert.equal(transcriptSchema.safeParse({ ...base, clips: [span(0)] }).success, false, "one clip is just footage");
});

test("transcript: the joined timeline names each clip's span; the text form reads back the same spans", () => {
  assert.ok(transcriptSchema.safeParse(tr5).success);
  assert.deepEqual(spans5.map((c) => [c.start, c.end]), [[0, 4.8], [4.8, 9.6], [9.6, 14.4], [14.4, 19.2], [19.2, 24]]);
  assert.match(text5, /^Footage: 5 clips joined end to end/m);
  assert.match(text5, /^Clip 2: 4\.80–9\.60 s "take2\.mov"$/m);
  assert.deepEqual(clipSpansFromText(text5), spans5.map(({ start, end }) => ({ start, end })));
  // One video: no clip lines, nothing read back.
  const one = transcriptText(mockTranscript());
  assert.doesNotMatch(one, /^Clip 1:/m);
  assert.deepEqual(clipSpansFromText(one), []);
  assert.deepEqual(clipLines([{ start: 0, end: 3 }]), []);
  // Names can't break the line format.
  assert.match(clipLines([{ start: 0, end: 1, name: 'a "b"\nc' }, { start: 1, end: 2 }])[1], /^Clip 1: 0\.00–1\.00 s "a b c"$/);
  assert.equal(segmentsFromText(text5).length, 5);
  assert.equal(segmentsFromText(text5)[0].text, "This is a simulated transcript of your footage made without a sandbox");
});

const input = (over: Partial<JobInput> = {}): JobInput => ({ kind: "hybrid", type: "export", prompt: "One edit from all my takes", transcript: text5, ...over });

test("prompt: an export of several clips tells the planner to use every clip, in the customer's order or the story order", () => {
  const task = (i: JobInput) => {
    const content = buildRequest(SONNET, i).messages[0].content as { type: string; text?: string }[];
    return content.at(-1)!.text!;
  };
  const story = task(input({ clipOrder: "story" }));
  assert.match(story, /MAIN FOOTAGE: 5 clips of one shoot/);
  assert.match(story, /Every clip must appear in "clips"/);
  assert.match(story, /order that tells the story best/);
  const mine = task(input({ clipOrder: "mine" }));
  assert.match(mine, /Keep the customer's order: the "clips" entries go clip 1 first/);
  assert.match(task(input({ type: "revision" })), /Keep every clip in the edit unless the request says to drop one/);
  assert.doesNotMatch(task(input({ transcript: transcriptText(mockTranscript()) })), /MAIN FOOTAGE/);
  assert.equal(clipInstruction([], "mine", "export"), null);
  // The clip lines are part of the cached transcript block, so revisions read them from the cache.
  const first = (buildRequest(SONNET, input()).messages[0].content as { text?: string; cache_control?: unknown }[])[0];
  assert.ok(first.cache_control);
  assert.match(first.text!, /Clip 5: 19\.20–24\.00 s/);
});

test("every clip: a plan that leaves clips out gets them back, with captions, in the story position", () => {
  const plan = {
    title: "x", duration: 8,
    clips: [{ in: 15, out: 19 }, { in: 0.5, out: 4.5 }],
    captions: [{ start: 15, end: 17, text: "hook", template: "Vu Blue" }],
    notes: "Hook first.",
  };
  assert.deepEqual(usedClips(plan.clips, spans5), [true, false, false, true, false]);
  const r = ensureEveryClip(plan, spans5, "story", text5);
  assert.deepEqual(r.added, [1, 2, 4]);
  const clips = r.plan.clips as { in: number; out: number }[];
  assert.deepEqual(usedClips(clips, spans5), [true, true, true, true, true]);
  // Story order is the planner's: clip 4 still opens; clips 2 and 3 go before the first later clip (4)…
  assert.deepEqual(clips.map((c) => Math.floor(c.in / 4.8)), [1, 2, 3, 0, 4]);
  // …each one inside its own clip.
  for (const c of clips) assert.equal(Math.floor(c.in / 4.8), Math.floor((c.out - 0.001) / 4.8));
  const captions = r.plan.captions as { start: number; template?: string }[];
  assert.equal(captions.length, 4, "the added clips get their lines as captions");
  assert.ok(captions.every((c) => c.template === "Vu Blue"));
  assert.match(String(r.plan.notes), /^Hook first\. Era added clips 2, 3, 5 so every clip you uploaded is in the video\.$/);
  assert.ok((r.plan.duration as number) > 8);
});

test("every clip: with the customer's order, cuts follow the clips (cuts within one clip keep the planner's order)", () => {
  const plan = { clips: [{ in: 20, out: 22 }, { in: 6, out: 8 }, { in: 1, out: 3 }, { in: 10, out: 12 }, { in: 15, out: 17 }, { in: 0, out: 0.9 }] };
  const r = ensureEveryClip(plan, spans5, "mine", text5);
  assert.deepEqual(r.added, []);
  assert.equal(r.reordered, true);
  assert.deepEqual((r.plan.clips as { in: number }[]).map((c) => c.in), [1, 0, 6, 10, 15, 20]);
  // Nothing to fix: the same plan object comes back.
  const fine = { clips: [{ in: 1, out: 3 }, { in: 6, out: 8 }, { in: 10, out: 12 }, { in: 15, out: 17 }, { in: 20, out: 22 }] };
  assert.equal(ensureEveryClip(fine, spans5, "mine", text5).plan, fine);
  assert.equal(ensureEveryClip(fine, [], "mine", text5).plan, fine, "one video: untouched");
});

test("every clip: a plan with no usable cuts still gets every clip; a silent clip gets its first seconds", () => {
  const silent: ClipSpan[] = [{ start: 0, end: 30 }, { start: 30, end: 40 }];
  const r = ensureEveryClip({ clips: "nonsense" }, silent, "mine", "");
  assert.deepEqual(r.plan.clips, [{ in: 0, out: 6 }, { in: 30, out: 36 }]);
});

test("service: withEveryClip only touches exports of several clips", () => {
  const job = (o: Partial<JobRow>) => ({ job_type: "export", input: input(), ...o }) as JobRow;
  const dropped = JSON.stringify({ clips: [{ in: 0, out: 4 }] });
  assert.deepEqual(usedClips((JSON.parse(withEveryClip(job({}), dropped)) as { clips: { in: number; out: number }[] }).clips, spans5), [true, true, true, true, true]);
  assert.equal(withEveryClip(job({ job_type: "revision" }), dropped), dropped, "a revision may drop a clip on request");
  assert.equal(withEveryClip(job({ input: input({ transcript: transcriptText(mockTranscript()) }) }), dropped), dropped);
  assert.equal(withEveryClip(job({}), '{"error":"x"}'), '{"error":"x"}');
});

/** A store that also does the transcript step (begin → finish), as the database does. */
function transcriptStore() {
  const jobs = new Map<string, JobRow>();
  const starts: StartArgs[] = [];
  const store: ClaudeStore = {
    async startJob(a) {
      starts.push(a);
      const job = {
        id: `00000000-0000-4000-8000-${String(jobs.size + 1).padStart(12, "0")}`, user_id: a.userId, kind: a.kind, job_type: a.type, parent_job_id: a.parentJobId,
        routed_model: a.model, model: a.model, status: "running", low_balance: false, queued_reason: null, credits_tenths: 10, refunded: false,
        est_cost_usd: 0, cost_usd: null, input: a.input, output: null, error: null, created_at: "2026-11-21T00:00:00Z", started_at: null, finished_at: null,
      } as JobRow;
      jobs.set(job.id, job);
      return { ok: true, job, balance_tenths: 100 };
    },
    async finishJob(a) {
      const job = { ...jobs.get(a.jobId)!, status: a.ok ? "succeeded" : "failed", output: a.output, error: a.error } as JobRow;
      jobs.set(job.id, job);
      return job;
    },
    async getJob(id) {
      return jobs.get(id) ?? null;
    },
    async getThread() {
      return null;
    },
    async claimQueued() {
      return [];
    },
    async beginTranscript(id) {
      jobs.set(id, { ...jobs.get(id)!, transcript_status: "pending" });
      return true;
    },
    async setTranscriptSandbox() {},
    async finishTranscript(id, _hash, result) {
      if (!("transcript" in result)) return null;
      const job = { ...jobs.get(id)!, transcript_status: "done", input: { ...jobs.get(id)!.input, transcript: result.text } } as JobRow;
      jobs.set(id, job);
      return { job, sandbox: "mock" };
    },
  };
  return { store, jobs, starts };
}

test("service: five main clips are transcribed as one timeline and planned into one video that uses all five", async () => {
  const { store, starts } = transcriptStore();
  const service = createClaudeService({
    store, client: createMockClaude(),
    transcriber: async (job) => ({ sandbox: "mock", result: { ok: true, transcript: mockTranscript((job.input.clips ?? []).map((c) => c.name)) } }),
  });
  const clips = NAMES.map((name, i) => ({ key: `uploads/u1/2026-11-21/${i}/${name}`, name }));
  const r = await service.submit({ userId: "u1", kind: "hybrid", type: "export", prompt: "One video from all five takes", media: clips[0], clips, clipOrder: "mine" });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(starts[0].input.clips?.length, 5);
  assert.equal(starts[0].input.clipOrder, "mine");
  assert.equal(r.job.status, "succeeded");
  assert.match(r.job.input.transcript!, /^Clip 5: 19\.20–24\.00 s "logo-free take\.mov"$/m);
  // The mock planner cuts 0–15 s (clips 1–3 and 0.6 s of 4, under a second); Era adds 4 and 5, in the customer's order.
  const plan = JSON.parse(r.job.output!) as { clips: { in: number; out: number }[]; notes: string };
  assert.deepEqual(usedClips(plan.clips, spans5), [true, true, true, true, true]);
  assert.match(plan.notes, /Era added clips 4, 5 so every clip/);
  assert.equal(publicJob(r.job).clips, 5);

  // The render reads every piece from its own clip, in the customer's order.
  const parsed = parsePlan(r.job.output);
  assert.ok(parsed.ok);
  if (!parsed.ok) return;
  const spec = buildRenderSpec({ plan: parsed.plan, kind: "hybrid", aspect: "9:16", hasFootage: true, transcript: tr5 });
  assert.equal(spec.sources, 5);
  const order = spec.segments.map((s) => s.src);
  assert.deepEqual([...new Set(order)], [0, 1, 2, 3, 4]);
  assert.deepEqual(order, [...order].sort((a, b) => a! - b!));
  for (const s of spec.segments) {
    const len = spans5[s.src!].end - spans5[s.src!].start;
    assert.ok(s.srcIn >= 0 && s.srcOut <= len + 1 / spec.fps, `piece inside clip ${s.src! + 1}`);
  }
});

test("service: more than 20 clips are cut to 20; clips that don't start with the main footage are ignored; one clip is plain footage", async () => {
  const { store, starts } = transcriptStore();
  const service = createClaudeService({ store, client: createMockClaude(), transcriber: async () => ({ sandbox: "mock", result: { ok: true, transcript: mockTranscript() } }) });
  const many = Array.from({ length: 25 }, (_, i) => ({ key: `uploads/u1/x/${i}.mp4` }));
  await service.submit({ userId: "u1", kind: "hybrid", type: "export", prompt: "go", media: many[0], clips: many });
  assert.equal(starts[0].input.clips?.length, 20);
  await service.submit({ userId: "u1", kind: "hybrid", type: "export", prompt: "go", media: many[3], clips: many.slice(0, 3) });
  assert.equal(starts[1].input.clips, undefined);
  await service.submit({ userId: "u1", kind: "hybrid", type: "export", prompt: "go", media: many[0] });
  assert.equal(starts[2].input.clips, undefined);
  assert.equal(starts[2].input.clipOrder, undefined);
});

test("service: with Era's engine on, it joins the same clips, always in this order", async () => {
  const { store, starts } = transcriptStore();
  const service = createClaudeService({ store, client: createMockClaude(), transcriber: async () => ({ sandbox: "mock", result: { ok: true, transcript: mockTranscript() } }) });
  const clips = [{ key: "uploads/u1/a.mp4", name: "a.mp4" }, { key: "uploads/u1/b.mp4", name: "b.mp4" }];
  await service.submit({ userId: "u1", kind: "hybrid", type: "export", prompt: "go", media: clips[0], clips, clipOrder: "story", epoch: { music: "auto" } });
  assert.deepEqual(starts[0].input.epoch, { music: "auto", takes: [clips[1]], ordered: true });
  // A request without Epoch options (an API or app client) still sends every clip, not only the first.
  await service.submit({ userId: "u1", kind: "caption_only", type: "export", prompt: "go", media: clips[0], clips });
  assert.deepEqual(starts[1].input.epoch, { takes: [clips[1]], ordered: true });
});

test("render: a piece across a join is split there; times are inside each clip", () => {
  const spans: ClipSpan[] = [{ start: 0, end: 2 }, { start: 2, end: 3.5 }, { start: 3.5, end: 6.5 }];
  const fps = 30;
  const segs = splitBySource([{ srcIn: 1.5, srcOut: 4, frames: 75, startFrame: 0, zoom: 1 }, { srcIn: 0, srcOut: 1, frames: 30, startFrame: 75, zoom: 1.2 }], spans, fps);
  assert.deepEqual(segs.map((s) => [s.src, +s.srcIn.toFixed(3), +s.srcOut.toFixed(3), s.frames, s.startFrame]), [
    [0, 1.5, 2, 15, 0],
    [1, 0, 1.5, 45, 15],
    [2, 0, 0.5, 15, 60],
    [0, 0, 1, 30, 75],
  ]);
  assert.equal(segs[3].zoom, 1.2);
  assert.equal(segs.reduce((n, s) => n + s.frames, 0), 105, "no frame lost or added");
  // One video: every piece is clip 0, unchanged.
  assert.deepEqual(splitBySource([{ srcIn: 1, srcOut: 2, frames: 30, startFrame: 0, zoom: 1 }], [], fps), [{ srcIn: 1, srcOut: 2, frames: 30, startFrame: 0, zoom: 1, src: 0 }]);
  // A plain render spec has no `sources` and no `src` on its pieces (old renderers read it as before).
  const one = mockTranscript() as Transcript;
  const spec = buildRenderSpec({ plan: { clips: [{ in: 0, out: 3 }], captions: [], overlays: [] }, kind: "hybrid", aspect: "9:16", hasFootage: true, transcript: one });
  assert.equal(spec.sources, undefined);
  assert.ok(spec.segments.every((s) => s.src === undefined));
});

test("media: ?clip=n serves the n-th main clip of the owner's export, nothing else", () => {
  const owner = { user_id: "u1", key: "uploads/u1/a.mp4" };
  const input = { media: { key: "uploads/u1/a.mp4", name: "a.mp4" }, clips: [{ key: "uploads/u1/a.mp4", name: "a.mp4" }, { key: "uploads/u1/b.mp4", name: "b.mp4" }] };
  assert.deepEqual(clipKeyFor(owner, input, null), { key: "uploads/u1/a.mp4", name: "a.mp4", count: 2 });
  assert.deepEqual(clipKeyFor(owner, input, "1"), { key: "uploads/u1/b.mp4", name: "b.mp4", count: 2 });
  assert.equal(clipKeyFor(owner, input, "2"), null);
  assert.equal(clipKeyFor(owner, input, "-1"), null);
  assert.equal(clipKeyFor(owner, input, "1;drop"), null);
  assert.equal(clipKeyFor(owner, { ...input, clips: [input.clips[0], { key: "uploads/u2/theirs.mp4" }] }, "1"), null, "another account's file");
  assert.equal(clipKeyFor(owner, { ...input, clips: [input.clips[0], { key: "uploads/u1/refs/logo.mp4" }] }, "1"), null, "a reference upload");
  assert.equal(clipKeyFor(owner, { ...input, clips: [{ key: "uploads/u1/x.mp4" }, input.clips[1]] }, "1"), null, "clips that don't start with this footage");
  assert.deepEqual(clipKeyFor(owner, null, null), { key: "uploads/u1/a.mp4", name: "a.mp4", count: 1 });
});
