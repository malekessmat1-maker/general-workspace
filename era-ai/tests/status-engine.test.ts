import { test } from "node:test";
import assert from "node:assert/strict";
import { ENGINE_OFFLINE_MESSAGE, checkEngine, engineDown, overallState } from "../src/lib/status/engine.ts";

const body = (render: string, planning: string) => ({ services: [{ service: "render", state: render }, { service: "planning", state: planning }, { service: "voice", state: "down" }] });

test("engine: down only when rendering or planning is down; voice alone or a slow engine doesn't block", () => {
  assert.deepEqual(engineDown(body("down", "operational")), ["render"]);
  assert.deepEqual(engineDown(body("operational", "down")), ["planning"]);
  assert.deepEqual(engineDown(body("degraded", "operational")), []);
  assert.deepEqual(engineDown(body("operational", "operational")), []);
  assert.deepEqual(engineDown(null), []);
  assert.match(ENGINE_OFFLINE_MESSAGE, /haven't been charged/);
});

test("engine: the check asks /api/status, and a check that fails never blocks a send", async () => {
  const urls: string[] = [];
  const down = (async (url: string) => (urls.push(url), new Response(JSON.stringify(body("down", "down"))))) as unknown as typeof fetch;
  assert.deepEqual(await checkEngine(down), ["render", "planning"]);
  assert.deepEqual(urls, ["/api/status"]);
  const broken = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
  assert.deepEqual(await checkEngine(broken), []);
  const error = (async () => new Response("nope", { status: 500 })) as unknown as typeof fetch;
  assert.deepEqual(await checkEngine(error), []);
});

test("status page: the header is the worst of the live checks and any open incident", () => {
  assert.equal(overallState([{ state: "operational" }]), "operational");
  assert.equal(overallState([{ state: "operational" }, { state: "down" }]), "down");
  assert.equal(overallState([{ state: "operational" }], [{ state: "down", resolved_at: null }]), "down");
  assert.equal(overallState([{ state: "operational" }], [{ state: "down", resolved_at: "2026-12-01T00:00:00Z" }]), "operational");
  assert.equal(overallState([{ state: "degraded" }], []), "degraded");
});
