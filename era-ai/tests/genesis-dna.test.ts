import { test } from "node:test";
import assert from "node:assert/strict";
import { GenesisClient } from "../src/lib/genesis/client.ts";
import { dna, parseCreate, parseProfileAction, validProfileId } from "../src/lib/genesis/dna.ts";

const cfg = { url: "http://127.0.0.1:1", key: "k", mode: "on" as const, timeoutMs: 2000 };

test("dna: refuses bad bodies before Genesis is called", () => {
  assert.equal(parseProfileAction("../x", { action: "reset" }), null);
  assert.equal(parseProfileAction("dna_1", { action: "answer", question: "q1", choice: "maybe" }), null);
  assert.equal(parseProfileAction("dna_1", { action: "answer", question: "x1", choice: "a" }), null);
  assert.equal(parseProfileAction("dna_1", { action: "answer", question: "q1", choice: "a", shownLeft: "c" }), null);
  assert.equal(parseProfileAction("dna_1", { action: "patch", axes: { nope: 1 } }), null);
  assert.equal(parseProfileAction("dna_1", { action: "patch", enabled: "yes" }), null);
  assert.equal(parseProfileAction("dna_1", { action: "drop" }), null);
  assert.deepEqual(parseProfileAction("dna_1", { action: "patch", axes: { pace: 4 } }), { kind: "patch", id: "dna_1", axes: { pace: 1 } });
  for (const c of ["a", "b", "both", "neither", "skip"])
    assert.equal(parseProfileAction("dna_1", { action: "answer", question: "q3", choice: c, shownLeft: "b" })?.kind, "answer");
  assert.deepEqual(parseCreate({ name: "  Brand A ", temporary: true }), { kind: "create", name: "Brand A", temporary: true });
  assert.equal(parseCreate({ temporary: "yes" }), null);
  assert.ok(validProfileId("dna_18f2a") && !validProfileId("gp_1"));
});

test("dna: hidden without Genesis, saves each answer for the signed-in account, hides foreign profiles", async () => {
  assert.equal((await dna(null, { kind: "list" })).status, 404);
  const seen: { method: string; url: string; body?: string }[] = [];
  const fake = (async (url: string, init: RequestInit) => {
    seen.push({ method: init.method ?? "GET", url, body: init.body as string });
    if (url.endsWith("/v1/dna/dna_other")) return new Response(JSON.stringify({ detail: "not found" }), { status: 404 });
    if (url.endsWith("/v1/dna/pairs")) return new Response(JSON.stringify([{ id: "q1", prompt: "?", left: { choice: "b", label: "B" }, right: { choice: "a", label: "A" } }]));
    return new Response(JSON.stringify({ profile_id: "dna_1", answers: { q1: "both" } }), { status: 200 });
  }) as typeof fetch;
  const c = new GenesisClient(cfg, "acct_123", fake);
  const r = await dna(c, { kind: "answer", id: "dna_1", question: "q1", choice: "both", shownLeft: "b" });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(seen[0].body!), { question_id: "q1", choice: "both", shown_left: "b" });
  assert.ok(seen[0].url.endsWith("/v1/dna/dna_1/answer"));
  assert.equal((await dna(c, { kind: "get", id: "dna_other" })).status, 404);
  assert.equal(((await dna(c, { kind: "pairs" })).body as { pairs: unknown[] }).pairs.length, 1);
  await assert.rejects(c.dnaSample("../../etc.mp4"));
  assert.equal((await dna(c, { kind: "delete", id: "dna_1" })).status, 200);
  assert.equal(seen.at(-1)!.method, "DELETE");
});

test("start form: an optional style profile is checked and passed to Genesis", async () => {
  const { parseStart } = await import("../src/lib/genesis/start.ts");
  const file = { name: "a.mp4", type: "video/mp4", size: 10, arrayBuffer: async () => new ArrayBuffer(10) };
  const form = (dna: string | null) => ({ getAll: () => [file], get: (k: string) => (k === "dna" ? dna : null) });
  assert.equal((parseStart(form("dna_abc")) as { value: { dnaProfileId?: string } }).value.dnaProfileId, "dna_abc");
  assert.equal((parseStart(form(null)) as { value: { dnaProfileId?: string } }).value.dnaProfileId, undefined);
  assert.equal(parseStart(form("../x")).ok, false);
});
