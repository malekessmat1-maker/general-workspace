import test from "node:test";
import assert from "node:assert/strict";
import { allow, forward, plainError, publicProject } from "../src/lib/genesis/gateway.ts";
import { privateTesting, genesisConfig } from "../src/lib/genesis/config.ts";
import { genesisOwnerId } from "../src/lib/genesis/token.ts";

const none = new URLSearchParams();
const cfg = { url: "http://127.0.0.1:8123", key: "k".repeat(40), mode: "on" as const, timeoutMs: 5000 };

test("only listed calls pass", () => {
  assert.ok(allow("GET", ["projects", "proj_1"], none));
  assert.ok(allow("POST", ["projects", "proj_1", "versions", "2", "use"], none));
  assert.ok(allow("DELETE", ["references", "ref_0123456789ab"], none));
  assert.equal(allow("DELETE", ["references", "proj_1"], none), null);
  assert.ok(allow("GET", ["projects", "proj_1", "media", "preview_v3.mp4"], new URLSearchParams("download=1")));
  for (const [m, p] of [
    ["GET", "healthz"], ["DELETE", "account"], ["PUT", "projects/x"], ["GET", "projects/x/media/project.json"], ["GET", "projects/../account"],
    ["GET", "projects/a%2Fb"], ["POST", "projects/x/versions/2/delete"], ["GET", "projects//x"], ["GET", "dna/pairs"],
  ] as const) assert.equal(allow(m, p.split("/"), none), null, `${m} ${p}`);
  assert.equal(allow("GET", ["projects"], new URLSearchParams("owner=someone")), null);
  assert.equal(allow("DELETE", ["projects", "x"], new URLSearchParams("purge=yes")), null);
});

test("the call is made as the signed-in account, and the browser's own credentials never travel", async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const fetcher = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return Response.json({ project: { project_id: "p", state: "created", version: 1, checkpoints: { plan: { artifacts: { ets: "media/v1.ets.json" } } } }, job: { kind: "run", status: "failed", error: "Traceback /root/x" } });
  }) as unknown as typeof fetch;
  const req = new Request("http://localhost/api/genesis/engine/projects/p", { headers: { cookie: "session=secret", authorization: "Bearer other" } });
  const res = await forward(req, allow("GET", ["projects", "p"], none)!, cfg, "account-1", fetcher);
  assert.equal(seen!.url, "http://127.0.0.1:8123/v1/projects/p");
  const h = seen!.init.headers as Record<string, string>;
  assert.deepEqual(Object.keys(h), ["Authorization"]);
  const claims = JSON.parse(Buffer.from(h.Authorization.split(".")[1], "base64url").toString());
  assert.equal(claims.u, genesisOwnerId("account-1"));
  const text = await res.text();
  assert.ok(!/checkpoints|ets\.json|Traceback/.test(text), text);
});

test("videos keep byte ranges and download with a name", async () => {
  const fetcher = (async (_: string, init: RequestInit) => {
    assert.equal((init.headers as Record<string, string>).Range, "bytes=0-9");
    return new Response("0123456789", { status: 206, headers: { "content-type": "video/mp4", "content-range": "bytes 0-9/100", "set-cookie": "x=1" } });
  }) as unknown as typeof fetch;
  const q = new URLSearchParams("download=1");
  const req = new Request("http://localhost/x?download=1", { headers: { range: "bytes=0-9" } });
  const res = await forward(req, allow("GET", ["projects", "p", "media", "export_v4.mp4"], q)!, cfg, "account-1", fetcher);
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-range"), "bytes 0-9/100");
  assert.equal(res.headers.get("content-disposition"), 'attachment; filename="era-edit-v4.mp4"');
  assert.equal(res.headers.get("set-cookie"), null);
});

test("errors are plain words, never internals", async () => {
  assert.deepEqual(plainError(422, "This video is silent."), { status: 422, error: "This video is silent." });
  assert.equal(plainError(500, "Traceback (most recent call last)").error, "The editor is not reachable right now. Try again in a minute.");
  assert.equal(plainError(422, [{ loc: ["body"], msg: "x" }]).error, "The editor could not take this request.");
  const down = (async () => { throw new Error("ECONNREFUSED 127.0.0.1:8123"); }) as unknown as typeof fetch;
  const res = await forward(new Request("http://localhost/x"), allow("GET", ["status"], none)!, cfg, "account-1", down);
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes("127.0.0.1"));
});

test("uploads are streamed with their type; other types are refused before Genesis is called", async () => {
  let called = 0;
  const fetcher = (async (_: string, init: RequestInit) => {
    called++;
    assert.ok(init.body instanceof ReadableStream);
    return Response.json({ upload_id: "up_1" }, { status: 201 });
  }) as unknown as typeof fetch;
  const up = (type: string) => new Request("http://localhost/x", { method: "POST", body: "data", headers: { "content-type": type } });
  const rule = allow("POST", ["uploads"], none)!;
  assert.equal((await forward(up("video/mp4"), rule, cfg, "account-1", fetcher)).status, 201);
  assert.equal((await forward(up("text/html"), rule, cfg, "account-1", fetcher)).status, 415);
  assert.equal(called, 1);
});

test("a project shown to its owner has no internal bookkeeping", () => {
  const p = publicProject({ project_id: "p", owner_id: "o", checkpoints: {}, error: { message: "x" }, source_assets: [{ uri: "media/src/a.mp4", duration: 3 }] });
  assert.deepEqual(Object.keys(p).filter((k) => ["owner_id", "checkpoints", "error"].includes(k)), []);
  assert.deepEqual(p.sources, [{ seconds: 3, width: null, height: null }]);
});

test("private testing works only when everything is on this computer", () => {
  const env = { GENESIS_PRIVATE_TESTING: "1", GENESIS_API_URL: "http://127.0.0.1:8123", NEXT_PUBLIC_SITE_URL: "http://localhost:3100", GENESIS_SERVICE_KEY: "k", GENESIS_MODE: "on" };
  assert.equal(privateTesting(env), true);
  assert.equal(genesisConfig(env)?.mode, "on");
  for (const change of [{ VERCEL: "1" }, { NEXT_PUBLIC_SITE_URL: "https://era.example" }, { GENESIS_API_URL: "https://genesis.example" }, { GENESIS_PRIVATE_TESTING: undefined }]) {
    assert.equal(privateTesting({ ...env, ...change }), false, JSON.stringify(change));
    assert.notEqual(genesisConfig({ ...env, ...change })?.mode, "on");
  }
});
