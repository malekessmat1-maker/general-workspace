import { test } from "node:test";
import assert from "node:assert/strict";
import { CLIP_TENTHS, createClipsService, friendlyReason, normalizeOptions, type ClipProject, type ClipsDeps } from "../src/lib/clips/service.ts";

const UID = "11111111-1111-4111-8111-111111111111";
const KEY = `uploads/${UID}/2026-11-21/abcd-podcast.mp4`;

function harness(o: { balance?: number; assetStatus?: string; picks?: number; exportState?: string } = {}) {
  const records = new Map<string, ClipProject>();
  const charges: { id: string; credits: number; status?: string }[] = [];
  let balance = o.balance ?? 1000;
  let assetStatus = o.assetStatus ?? "processing";
  let exportState = o.exportState ?? "running";
  const calls: string[] = [];
  const deps: ClipsDeps = {
    client: {
      importUrl: async (_u, p) => {
        calls.push(`import:${p.url}`);
        return { id: "as_1", status: "processing" } as never;
      },
      asset: async () => ({ id: "as_1", status: assetStatus }) as never,
      clips: async (_u, r) => {
        calls.push(`clips:${r.idempotencyKey}:${r.count}:${r.focus}`);
        return {
          clips: Array.from({ length: o.picks ?? 3 }, (_, i) => ({
            rank: i + 1, id: `tl_${i + 1}`, seconds: 30, title: `Moment ${i + 1}`, hook: "the secret is", score: 0.5 - i / 10,
            reasons: ["question"], source: { start: i * 100, end: i * 100 + 40 },
          })),
        };
      },
      createExport: async (_u, tid, p) => {
        calls.push(`export:${tid}:${p?.idempotencyKey}`);
        return { id: `exp_${tid}`, timeline_id: tid, state: "queued", progress: 0, error: null };
      },
      getExport: async (_u, id) => ({ id, timeline_id: "", state: exportState, progress: 0.5, error: null }),
      exportDownloadUrl: async (_u, id) => `https://signed.example/${id}.mp4`,
    },
    store: {
      start: async (a) => {
        if (balance < a.credits) return { ok: false, error: "insufficient_credits" };
        balance -= a.credits;
        const id = `gen_${charges.length + 1}`;
        charges.push({ id, credits: a.credits });
        return { ok: true, job: { id } as never };
      },
      submitted: async () => undefined,
      finish: async (id, status) => {
        const c = charges.find((x) => x.id === id)!;
        c.status = status;
        if (status === "failed") balance += c.credits;
        return null;
      },
    },
    records: {
      save: async (_u, n, d) => void records.set(n, structuredClone(d)),
      read: async (_u, n) => structuredClone(records.get(n) ?? null),
      list: async () => [...records.keys()],
    },
    readUrl: async (k) => `https://acct.r2.cloudflarestorage.com/${k}?sig=1`,
    objectSize: async (k) => (k === KEY ? 5_000_000 : null),
    newId: () => "proj12345",
  };
  return {
    svc: createClipsService(deps), records, charges, calls,
    ready: () => void (assetStatus = "ready"),
    rendered: (s = "succeeded") => void (exportState = s),
    balance: () => balance,
  };
}

test("options are clamped to what the engine accepts", () => {
  const o = normalizeOptions({ count: 99, seconds: 3, aspect: "3:2", style: "../evil", focus: "  money  " });
  assert.deepEqual(o, { count: 20, seconds: 15, aspect: "9:16", style: "viral_talking_head", focus: "money", music: true, stockBroll: true, layout: "auto", chat: false });
});

test("a clip project imports the upload by link, then picks clips, charges one export credit each and renders them", async () => {
  const h = harness();
  const p = await h.svc.create(UID, { key: KEY, name: "podcast.mp4", count: 3, focus: "pricing" });
  assert.equal(p.stage, "analyzing");
  assert.match(h.calls[0], /^import:https:\/\/acct\.r2\.cloudflarestorage\.com\/uploads\//);
  assert.equal((await h.svc.get(UID, p.id))!.stage, "analyzing"); // still analysing
  h.ready();
  const v = (await h.svc.get(UID, p.id))!;
  assert.equal(v.stage, "rendering");
  assert.equal(v.clips.length, 3);
  assert.ok(h.calls.includes("clips:clips-proj12345:3:pricing"));
  assert.deepEqual(h.charges.map((c) => c.credits), [CLIP_TENTHS, CLIP_TENTHS, CLIP_TENTHS]);
  assert.ok(!JSON.stringify(v).includes("tl_1") && !JSON.stringify(v).includes("exp_"), "no engine ids reach the browser");
  h.rendered();
  const done = (await h.svc.get(UID, p.id))!;
  assert.equal(done.stage, "done");
  assert.ok(done.clips.every((c) => c.state === "ready" && c.downloadable));
  assert.equal(await h.svc.downloadUrl(UID, p.id, 2), "https://signed.example/exp_tl_2.mp4");
  assert.ok(h.charges.every((c) => c.status === "succeeded"));
});

test("only the customer's own finished uploads can be clipped", async () => {
  const h = harness();
  await assert.rejects(h.svc.create(UID, { key: "uploads/someone-else/x.mp4", name: "x.mp4" }), /isn't yours/);
  await assert.rejects(h.svc.create(UID, { key: `uploads/${UID}/missing.mp4`, name: "x.mp4" }), /hasn't finished/);
});

test("clips beyond the balance wait for credits and can be retried after a top-up", async () => {
  const h = harness({ balance: CLIP_TENTHS, assetStatus: "ready" });
  const p = await h.svc.create(UID, { key: KEY, name: "talk.mp4", count: 3 });
  const v = (await h.svc.get(UID, p.id))!;
  assert.deepEqual(v.clips.map((c) => c.state), ["rendering", "no_credits", "waiting"]);
  assert.equal(h.balance(), 0);
});

test("a failed render refunds that clip's credit", async () => {
  const h = harness({ assetStatus: "ready", picks: 1, exportState: "failed" });
  const p = await h.svc.create(UID, { key: KEY, name: "talk.mp4", count: 1 });
  await h.svc.get(UID, p.id);
  const v = (await h.svc.get(UID, p.id))!;
  assert.equal(v.clips[0].state, "failed");
  assert.equal(h.balance(), 1000);
  assert.equal(v.stage, "done");
});

test("a video the engine can't read fails the project, and another customer can't read it", async () => {
  const h = harness({ assetStatus: "failed" });
  const p = await h.svc.create(UID, { key: KEY, name: "bad.mp4" });
  const v = (await h.svc.get(UID, p.id))!;
  assert.equal(v.stage, "failed");
  assert.ok(v.error);
  assert.equal(await h.svc.get("22222222-2222-4222-8222-222222222222", p.id), null);
});

test("reasons read in the customer's words", () => {
  assert.equal(friendlyReason("hook words: why, how"), "Strong hook");
  assert.equal(friendlyReason("punchline after a build-up"), "Punchline");
  assert.equal(friendlyReason("expression: happiness"), "Big reaction");
  assert.equal(friendlyReason("something new"), "Strong moment");
});
