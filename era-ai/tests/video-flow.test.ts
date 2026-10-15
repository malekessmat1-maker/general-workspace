import { test } from "node:test";
import assert from "node:assert/strict";
import { spendingDecision, type SpendingGuard } from "../src/lib/billing/capabilities.ts";
import { createMemoryStore } from "../src/lib/video/memory-store.ts";
import { createMockProvider } from "../src/lib/video/mock-provider.ts";
import { ProviderRejected, ProviderUncertain, type ProviderSnapshot, type VideoProvider } from "../src/lib/video/provider.ts";
import { motionvidCapabilities } from "../src/lib/video/motionvid.ts";
import { createVideoService } from "../src/lib/video/service.ts";
import { publicJob, resultFileName } from "../src/lib/video/status.ts";
import type { JobOptions, ReferenceImage, ServerJob } from "../src/lib/video/types.ts";

/**
 * End-to-end job flow against a scripted fake provider and fake storage.
 * Nothing here talks to a real video service, storage bucket or database.
 */

const USER = "user-1";
const options: JobOptions = { output: "motion", aspect: "9:16", durationSeconds: 30, visuals: "graphics", narration: true, music: true };

/** The legacy flow tests run with sending allowed; the gate tests below close it. */
const allowAll: SpendingGuard = () => ({ ok: true, control: { kind: "provider_cap", source: "test" } });

function harness(opts: { balance?: number; spending?: SpendingGuard } = {}) {
  let clock = Date.parse("2026-10-11T12:00:00Z");
  const now = () => new Date(clock);
  const advance = (s: number) => (clock += s * 1000);
  const mem = createMemoryStore({ balances: { [USER]: opts.balance ?? 500, "user-2": 500 }, now });

  const sent: { kind: "create" | "revise"; parent?: string; prompt: string; images: { url: string }[] }[] = [];
  const createReplies: (() => { providerJobId: string; pollAfterSeconds: number | null })[] = [];
  const snapshots = new Map<string, ProviderSnapshot[]>();
  let n = 0;
  const nextReply = () => (createReplies.shift() ?? (() => ({ providerJobId: `vj_${++n}`, pollAfterSeconds: 30 })))();
  const provider: VideoProvider = {
    name: "fake",
    capabilities: motionvidCapabilities,
    async create(req) {
      sent.push({ kind: "create", prompt: req.prompt, images: req.images });
      return nextReply();
    },
    async revise(parent, req) {
      sent.push({ kind: "revise", parent, prompt: req.prompt, images: req.images });
      return nextReply();
    },
    async get(id) {
      const list = snapshots.get(id);
      if (!list?.length) throw new ProviderUncertain("no snapshot scripted");
      return list.length > 1 ? list.shift()! : list[0];
    },
  };
  const snap = (state: ProviderSnapshot["state"], extra: Partial<ProviderSnapshot> = {}): ProviderSnapshot => ({ state, stage: null, progressDone: null, progressTotal: null, pollAfterSeconds: 30, downloadUrl: null, ...extra });

  const saved = new Map<string, Uint8Array>();
  const downloads: string[] = [];
  let downloadReply: () => Response = () => new Response(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]), { headers: { "content-type": "video/mp4", "content-length": "8" } });
  const notes: string[] = [];
  let guard = opts.spending ?? allowAll;
  const service = createVideoService({
    store: mem.store,
    provider,
    spending: (op) => guard(op),
    webhookUrl: "https://era.test/api/webhooks/video",
    now,
    notify: async (s) => void notes.push(s),
    files: {
      linkFor: (r) => `https://era.test/api/media/signed-${r.key.split("/").pop()}`,
      async saveResult(key, body) {
        const bytes = new Uint8Array(await new Response(body).arrayBuffer());
        saved.set(key, bytes);
        return bytes.byteLength;
      },
    },
    download: async (url) => {
      downloads.push(url);
      return downloadReply();
    },
  });
  return {
    mem, service, sent, snapshots, snap, saved, downloads, notes, advance, createReplies,
    setDownload: (f: () => Response) => (downloadReply = f),
    setSpending: (g: SpendingGuard) => (guard = g),
  };
}

const request = (h: ReturnType<typeof harness>, extra: { prompt?: string; ref?: string; references?: ReferenceImage[]; credits?: number; userId?: string } = {}) =>
  h.service.request({
    userId: extra.userId ?? USER,
    projectRef: extra.ref ?? "ERA-TEST01",
    clientRequestId: `req-${Math.random()}`,
    prompt: extra.prompt ?? "A 30 second explainer about compound interest",
    options,
    references: extra.references ?? [],
    credits: extra.credits ?? 90,
    title: "Compound interest",
  });

test("upload → submit → progress → delivery", async () => {
  const h = harness();
  const ref: ReferenceImage = { key: "uploads/user-1/refs/2026-10-11/ab12-logo.png", name: "logo.png", contentType: "image/png", size: 2048, note: "our logo" };
  const out = await request(h, { references: [ref] });
  assert.ok(out.ok);
  const job = out.job;
  // Sent once, with a signed Era link to the private upload (never a storage URL).
  assert.equal(h.sent.length, 1);
  assert.deepEqual(h.sent[0].images, [{ url: "https://era.test/api/media/signed-ab12-logo.png", context: "our logo" }]);
  assert.equal(job.status, "queued");
  assert.equal(job.providerJobId, "vj_1");
  assert.equal(h.mem.balance(USER), 410);

  // Progress, in Era's words.
  h.snapshots.set("vj_1", [h.snap("in_progress", { stage: "planning" }), h.snap("in_progress", { stage: "generating", progressDone: 2, progressTotal: 5 }), h.snap("in_progress", { stage: "rendering" })]);
  let p = publicJob((await h.service.refresh(job.id))!);
  assert.equal(p.label, "Writing the script");
  p = publicJob((await h.service.refresh(job.id))!);
  assert.deepEqual([p.label, p.detail, p.progress], ["Building scenes", "Scene 3 of 5", { done: 2, total: 5 }]);
  p = publicJob((await h.service.refresh(job.id))!);
  assert.equal(p.label, "Rendering your video");
  assert.ok(p.active);

  // Completed: file copied byte-for-byte into Era storage.
  h.snapshots.set("vj_1", [h.snap("completed", { downloadUrl: "https://provider.example/signed.mp4" })]);
  const done = (await h.service.refresh(job.id))!;
  assert.equal(done.status, "completed");
  assert.equal(done.resultKey, `results/${USER}/${job.id}.mp4`);
  assert.deepEqual([...h.saved.get(done.resultKey!)!], [0, 0, 0, 24, 102, 116, 121, 112]);
  const pub = publicJob(done);
  assert.equal(pub.phase, "ready");
  assert.equal(pub.hasFile, true);
  // Nothing provider-specific reaches the browser.
  const text = JSON.stringify(pub);
  for (const leak of ["vj_1", "fake", "provider.example", "providerJobId"]) assert.equal(text.includes(leak), false, leak);
  assert.equal(resultFileName("Compound interest!", 2), "era-ai_compound-interest_v2.mp4");
});

test("webhook triggers a re-read; duplicate deliveries are ignored", async () => {
  const h = harness();
  const out = await request(h);
  assert.ok(out.ok);
  h.snapshots.set("vj_1", [h.snap("completed", { downloadUrl: "https://provider.example/a.mp4" })]);
  assert.deepEqual(await h.service.onWebhook("std:msg_1", "vj_1"), { handled: true });
  assert.deepEqual(await h.service.onWebhook("std:msg_1", "vj_1"), { handled: false, reason: "duplicate" });
  assert.deepEqual(await h.service.onWebhook("std:msg_2", "vj_unknown"), { handled: false, reason: "unknown job" });
  assert.equal((await h.mem.store.get(out.job.id))!.status, "completed");
  assert.equal(h.downloads.length, 1);
});

test("failure refunds once and shows Era's message", async () => {
  const h = harness();
  const out = await request(h);
  assert.ok(out.ok);
  h.snapshots.set("vj_1", [h.snap("failed")]);
  const failed = (await h.service.refresh(out.job.id))!;
  assert.equal(failed.status, "failed");
  assert.equal(h.mem.balance(USER), 500);
  await h.service.refresh(out.job.id); // already terminal: no second refund
  await h.mem.store.refund(out.job.id);
  assert.equal(h.mem.balance(USER), 500);
  assert.match(publicJob((await h.mem.store.get(out.job.id))!).detail, /credits were returned/);
});

test("busy provider: waits and re-sends; never sends twice in parallel", async () => {
  const h = harness();
  h.createReplies.push(() => {
    throw new ProviderRejected("too_many_in_flight", 409, true);
  });
  const out = await request(h);
  assert.ok(out.ok);
  assert.equal(out.job.status, "waiting");
  assert.equal(h.sent.length, 1);
  // Too early: nothing happens.
  await h.service.sweep();
  assert.equal(h.sent.length, 1);
  h.advance(31);
  // Two workers race; only one sends.
  await Promise.all([h.service.sweep(), h.service.submit(out.job.id), h.service.touch((await h.mem.store.get(out.job.id))!)]);
  assert.equal(h.sent.length, 2);
  assert.equal((await h.mem.store.get(out.job.id))!.status, "queued");
});

test("uncertain send is never re-sent automatically", async () => {
  const h = harness();
  h.createReplies.push(() => {
    throw new ProviderUncertain("timeout");
  });
  const out = await request(h);
  assert.ok(out.ok);
  assert.equal(out.job.status, "needs_attention");
  assert.equal(publicJob(out.job).label, "Checking on it");
  assert.equal(h.notes.length, 1);
  h.advance(3600);
  await h.service.sweep();
  await h.service.touch((await h.mem.store.get(out.job.id))!);
  assert.equal(h.sent.length, 1);
  assert.equal(h.mem.balance(USER), 410); // not refunded automatically either: outcome unknown
  // An admin who has checked the provider dashboard can resubmit deliberately.
  await h.service.admin(out.job.id, "resubmit");
  assert.equal(h.sent.length, 2);
  assert.equal((await h.mem.store.get(out.job.id))!.status, "queued");
});

test("refusals: bad request fails and refunds; account problems notify ops", async () => {
  const h = harness();
  h.createReplies.push(() => {
    throw new ProviderRejected("invalid_request", 400, false);
  });
  h.createReplies.push(() => {
    throw new ProviderRejected("insufficient_credits", 402, false);
  });
  const a = await request(h);
  const b = await request(h);
  assert.ok(a.ok && b.ok);
  assert.deepEqual([a.job.status, a.job.failure], ["failed", "rejected"]);
  assert.deepEqual([b.job.status, b.job.failure], ["failed", "provider_account"]);
  assert.equal(h.mem.balance(USER), 500);
  assert.equal(h.notes.length, 1);
});

test("duplicate submissions, active limit and credits are enforced", async () => {
  const h = harness({ balance: 100 });
  const input = { userId: USER, projectRef: "ERA-DUP", clientRequestId: "same-click", prompt: "p p p", options, references: [], credits: 40, title: "t" };
  const [x, y] = await Promise.all([h.service.request(input), h.service.request(input)]);
  assert.ok(x.ok && y.ok);
  assert.equal(x.job.id, y.job.id);
  assert.equal(h.sent.length, 1);
  assert.equal(h.mem.balance(USER), 60);
  const poor = await request(h, { credits: 61 });
  assert.deepEqual(poor.ok ? null : [poor.status, poor.code], [402, "insufficient_credits"]);
  await request(h, { credits: 10 });
  await request(h, { credits: 10 });
  const fourth = await request(h, { credits: 10 });
  assert.deepEqual(fourth.ok ? null : [fourth.status, fourth.code], [429, "too_many_active"]);
});

test("further edits create new versions and keep earlier ones", async () => {
  const h = harness();
  const first = await request(h);
  assert.ok(first.ok);
  // Not ready yet → refused.
  const early = await h.service.revise({ userId: USER, parentJobId: first.job.id, prompt: "warmer colours", references: [], credits: 10, clientRequestId: "r0", title: "t" });
  assert.deepEqual(early.ok ? null : early.code, "not_ready");
  h.snapshots.set("vj_1", [h.snap("completed", { downloadUrl: "https://provider.example/v1.mp4" })]);
  await h.service.refresh(first.job.id);

  // Someone else's video → not found.
  const stranger = await h.service.revise({ userId: "user-2", parentJobId: first.job.id, prompt: "x", references: [], credits: 10, clientRequestId: "r1", title: "t" });
  assert.deepEqual(stranger.ok ? null : stranger.status, 404);

  const v2 = await h.service.revise({ userId: USER, parentJobId: first.job.id, prompt: "Make the palette warmer", references: [], credits: 10, clientRequestId: "r2", title: "t" });
  assert.ok(v2.ok);
  assert.deepEqual(h.sent[1], { kind: "revise", parent: "vj_1", prompt: "Make the palette warmer", images: [] });
  assert.equal(v2.job.version, 2);
  assert.equal(v2.job.parentJobId, first.job.id);
  h.snapshots.set("vj_2", [h.snap("completed", { downloadUrl: "https://provider.example/v2.mp4" })]);
  await h.service.refresh(v2.job.id);

  const versions = await h.mem.store.forProject("ERA-TEST01");
  assert.deepEqual(versions.map((v) => [v.version, v.status]), [[1, "completed"], [2, "completed"]]);
  assert.notEqual(versions[0].resultKey, versions[1].resultKey);
  assert.equal(h.saved.size, 2);

  // A failed edit leaves v1 and v2 intact.
  const v3 = await h.service.revise({ userId: USER, parentJobId: v2.job.id, prompt: "shorter", references: [], credits: 10, clientRequestId: "r3", title: "t" });
  assert.ok(v3.ok);
  h.snapshots.set("vj_3", [h.snap("failed")]);
  await h.service.refresh(v3.job.id);
  const after = await h.mem.store.forProject("ERA-TEST01");
  assert.deepEqual(after.map((v) => [v.version, v.status]), [[1, "completed"], [2, "completed"], [3, "failed"]]);

  // Single graphics can't be revised (documented: multi-scene only).
  const g = await h.service.request({ userId: USER, projectRef: "ERA-G", clientRequestId: "g", prompt: "lower third", options: { ...options, output: "graphic", durationSeconds: 10 }, references: [], credits: 10, title: "g" });
  assert.ok(g.ok);
  h.snapshots.set(g.job.providerJobId!, [h.snap("completed", { downloadUrl: "https://provider.example/g.mp4" })]);
  await h.service.refresh(g.job.id);
  const gr = await h.service.revise({ userId: USER, parentJobId: g.job.id, prompt: "x", references: [], credits: 10, clientRequestId: "g2", title: "t" });
  assert.deepEqual(gr.ok ? null : gr.code, "revise_unsupported");
});

test("delivery problems retry safely, then flag for a person", async () => {
  const h = harness();
  const out = await request(h);
  assert.ok(out.ok);
  h.snapshots.set("vj_1", [h.snap("completed", { downloadUrl: "https://provider.example/x.mp4" })]);
  h.setDownload(() => new Response("expired", { status: 403, headers: { "content-type": "text/plain" } }));
  for (let i = 0; i < 4; i++) {
    const j = (await h.service.refresh(out.job.id)) as ServerJob;
    assert.equal(j.status, "in_progress");
  }
  const flagged = (await h.service.refresh(out.job.id))!;
  assert.equal(flagged.status, "needs_attention");
  assert.equal(h.notes.length, 1);
  // Provider link works again → delivered, no duplicate alert.
  h.setDownload(() => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "video/mp4" } }));
  const done = (await h.service.refresh(out.job.id))!;
  assert.equal(done.status, "completed");
  assert.equal(h.notes.length, 1);
});

test("jobs that run far too long are flagged, not failed", async () => {
  const h = harness();
  const out = await request(h);
  assert.ok(out.ok);
  h.snapshots.set("vj_1", [h.snap("in_progress", { stage: "generating" })]);
  h.advance(46 * 60);
  const j = (await h.service.refresh(out.job.id))!;
  assert.equal(j.status, "needs_attention");
  // It still finishes if the provider eventually delivers.
  h.snapshots.set("vj_1", [h.snap("completed", { downloadUrl: "https://provider.example/late.mp4" })]);
  assert.equal((await h.service.refresh(out.job.id))!.status, "completed");
});

test("mock provider walks through every stage without any network", async () => {
  let t = 1_000_000;
  const p = createMockProvider({ sampleUrl: "https://era.test/samples/compound.mp4", now: () => t });
  const { providerJobId } = await p.create({ prompt: "x", options, images: [], webhookUrl: null });
  const seen: string[] = [];
  for (let s = 0; s <= 80; s += 5) {
    t = 1_000_000 + s * 1000;
    const snap = await p.get(providerJobId);
    seen.push(snap.stage ?? snap.state);
  }
  assert.deepEqual([...new Set(seen)], ["queued", "planning", "generating", "finishing", "rendering", "completed"]);
  const f = await p.create({ prompt: "x [mock-fail]", options, images: [], webhookUrl: null });
  t += 30_000;
  assert.equal((await p.get(f.providerJobId)).state, "failed");
});

// ── Spending gate: Motionvid has no enforceable maximum cost ────────────────

const motionvidGate: SpendingGuard = (op) => spendingDecision("motionvid", op);

test("gate: Motionvid generate, edit and render are refused before anything is sent", () => {
  for (const op of ["generate", "revise", "render"] as const) {
    const d = spendingDecision("motionvid", op);
    assert.equal(d.ok, false, op);
    assert.equal(d.ok ? null : d.code, "spending_path_disabled");
  }
  assert.equal(spendingDecision("some-new-provider", "generate").ok, false);
  assert.equal(spendingDecision("mock", "generate").ok, true);
});

test("gate closed: new videos and edits are refused with nothing sent, created or charged", async () => {
  const h = harness();
  const first = await request(h);
  assert.ok(first.ok);
  h.snapshots.set("vj_1", [h.snap("completed", { downloadUrl: "https://provider.example/a.mp4" })]);
  await h.service.refresh(first.job.id);
  h.setSpending(motionvidGate);
  const sentBefore = h.sent.length;
  const balanceBefore = h.mem.balance(USER);

  const out = await request(h);
  assert.deepEqual(out.ok ? null : [out.status, out.code], [503, "spending_path_disabled"]);
  const edit = await h.service.revise({ userId: USER, parentJobId: first.job.id, prompt: "make it blue", references: [], credits: 10, clientRequestId: "edit-req-1", title: "t" });
  assert.deepEqual(edit.ok ? null : [edit.status, edit.code], [503, "spending_path_disabled"]);
  assert.equal(h.service.accepting("generate"), false);
  assert.equal(h.service.accepting("revise"), false);
  assert.equal(h.sent.length, sentBefore);
  assert.equal(h.mem.balance(USER), balanceBefore);
  assert.equal((await h.mem.store.forProject("ERA-TEST01")).length, 1);
});

test("gate closed: a job that was waiting is never sent; it fails as paused and is refunded once", async () => {
  const h = harness();
  h.createReplies.push(() => {
    throw new ProviderRejected("too_many_in_flight", 409, true, 60);
  });
  const out = await request(h);
  assert.ok(out.ok);
  assert.equal(out.job.status, "waiting");
  assert.equal(h.mem.balance(USER), 410);
  h.setSpending(motionvidGate);
  h.advance(3600);
  await h.service.sweep();
  await h.service.sweep();
  const job = (await h.mem.store.get(out.job.id))!;
  assert.deepEqual([job.status, job.failure], ["failed", "paused"]);
  assert.equal(publicJob(job).detail.includes("Your credits were returned"), true);
  assert.equal(h.sent.length, 1); // only the first, refused attempt
  assert.equal(h.mem.balance(USER), 500);
});

test("gate closed: jobs already sent are still followed, delivered and never resubmitted", async () => {
  const h = harness();
  h.createReplies.push(() => {
    throw new ProviderUncertain("timeout");
  });
  const unsure = await request(h, { ref: "ERA-UNSURE" });
  const running = await request(h, { ref: "ERA-RUNNING" });
  assert.ok(unsure.ok && running.ok);
  h.setSpending(motionvidGate);
  // An admin can't resubmit while the gate is closed.
  await h.service.admin(unsure.job.id, "resubmit");
  assert.equal((await h.mem.store.get(unsure.job.id))!.status, "needs_attention");
  assert.equal(h.sent.length, 2);
  // The running job still finishes and is delivered.
  h.snapshots.set(running.job.providerJobId!, [h.snap("completed", { downloadUrl: "https://provider.example/b.mp4" })]);
  const done = await h.service.refresh(running.job.id);
  assert.equal(done?.status, "completed");
});
