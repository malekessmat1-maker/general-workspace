import test from "node:test";
import assert from "node:assert/strict";
import { allow, forward, plainError, publicProject } from "../src/lib/genesis/gateway.ts";
import { privateTesting, genesisConfig } from "../src/lib/genesis/config.ts";
import { genesisOwnerId } from "../src/lib/genesis/token.ts";
import { wordsFromName } from "../src/components/genesis/studio/engine.ts";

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

test("own photos and clips: photos pass, footage rules stay, files and words are told apart", async () => {
  const seen: { url: string; type: string | undefined; range: string | undefined }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    const h = init.headers as Record<string, string>;
    seen.push({ url, type: h["Content-Type"], range: h.Range });
    return url.endsWith("/small") ? new Response("jpeg", { headers: { "content-type": "image/jpeg", "x-path": "/data/owners/a" } }) : Response.json({ media_id: "p00000-abcdef12" }, { status: 201 });
  }) as unknown as typeof fetch;
  const rights = new URLSearchParams("rights=true");
  const add = allow("POST", ["media"], rights)!;
  const send = (type: string) => new Request("http://localhost/x", { method: "POST", body: "data", headers: { "content-type": type } });
  assert.equal((await forward(send("image/jpeg"), add, cfg, "account-1", fetcher)).status, 201);
  assert.equal(seen[0].url, "http://127.0.0.1:8123/v1/media?rights=true");
  for (const type of ["image/svg+xml", "text/html", "audio/mpeg"]) assert.equal((await forward(send(type), add, cfg, "account-1", fetcher)).status, 415, type);
  assert.equal((await forward(send("image/jpeg"), allow("POST", ["uploads"], none)!, cfg, "account-1", fetcher)).status, 415, "a photo is not footage");
  const small = await forward(new Request("http://localhost/x"), allow("GET", ["media", "p00000-abcdef12", "small"], none)!, cfg, "account-1", fetcher);
  assert.equal(small.headers.get("content-type"), "image/jpeg");
  assert.equal(small.headers.get("x-path"), null);
  assert.match(small.headers.get("cache-control")!, /no-store/);
  const words = await forward(new Request("http://localhost/x", { method: "PATCH", body: '{"description":"our oven"}' }), allow("PATCH", ["media", "p00000-abcdef12"], none)!, cfg, "account-1", fetcher);
  assert.deepEqual(await words.json(), { media_id: "p00000-abcdef12" });
  assert.equal(seen.at(-1)!.type, "application/json");
  assert.equal(allow("POST", ["media"], new URLSearchParams("rights=maybe")), null);
  assert.equal(allow("GET", ["media", "p00000-abcdef12", "path"], none), null);
});

test("angles and names: only their own addresses, an opening is a file, a label for the browser stays here", async () => {
  const seen: { url: string; method: string | undefined; body: unknown; range: string | undefined }[] = [];
  const fetcher = (async (url: string, init: RequestInit) => {
    seen.push({ url, method: init.method, body: init.body, range: (init.headers as Record<string, string>).Range });
    if (url.endsWith("/opening")) return new Response("0123", { status: 206, headers: { "content-type": "video/mp4", "content-range": "bytes 0-3/9" } });
    return Response.json({ project: { project_id: "p", owner_id: "o" }, job: { kind: "revise", status: "queued", queued_at: 1800000000.5, angle: true, trace: "/root/x" } }, { status: 202 });
  }) as unknown as typeof fetch;
  const go = (method: string, path: string, body?: string, query = none, headers: Record<string, string> = {}) =>
    forward(new Request(`http://localhost/x?${query}`, { method, body, headers }), allow(method, path.split("/"), query)!, cfg, "account-1", fetcher);
  const opening = await go("GET", "projects/p/angles/2/opening", undefined, new URLSearchParams("v=9-2"), { range: "bytes=0-3" });
  assert.equal(seen[0].url, "http://127.0.0.1:8123/v1/projects/p/angles/2/opening");
  assert.equal(seen[0].range, "bytes=0-3");
  assert.equal(opening.status, 206);
  assert.match(opening.headers.get("cache-control")!, /no-store/);
  const taken = (await (await go("POST", "projects/p/angles/2/use")).json()) as { project: object; job: object };
  assert.deepEqual(taken.job, { kind: "revise", status: "queued", angle: true, queued_at: 1800000000.5 }, "since when it waits, and nothing of the inside");
  assert.ok(!("owner_id" in taken.project));
  await go("POST", "projects/p/angles/mix", '{"opening":2,"rest":1}');
  assert.equal(seen.at(-1)!.body, '{"opening":2,"rest":1}');
  await go("PUT", "words/w0123456789", '{"text":"Supabase"}');
  assert.deepEqual([seen.at(-1)!.method, seen.at(-1)!.body], ["PUT", '{"text":"Supabase"}']);
  for (const [m, p] of [
    ["GET", "projects/p/angles/0/opening"], ["GET", "projects/p/angles/12/opening"], ["POST", "projects/p/angles/2/opening"], ["POST", "projects/p/angles/2"],
    ["DELETE", "projects/p/angles"], ["PUT", "projects/p/names"], ["PUT", "words"], ["PUT", "words/../account"], ["DELETE", "words/x"], ["PUT", "styles/s"],
  ] as const) assert.equal(allow(m, p.split("/"), none), null, `${m} ${p}`);
  assert.equal(allow("GET", ["projects", "p", "angles", "2", "opening"], new URLSearchParams("v=../x")), null);
});

test("a style: copied, used for new edits, a line taken out and brought back, and nothing else", () => {
  for (const what of ["copy", "main", "before", "forget", "reset"]) assert.ok(allow("POST", ["styles", "dna_1", what], none), what);
  for (const [m, p] of [
    ["GET", "styles/dna_1/copy"], ["DELETE", "styles/dna_1/main"], ["POST", "styles/dna_1/forget/x"], ["POST", "styles/../forget"], ["POST", "styles/dna_1/owner"],
  ] as const) assert.equal(allow(m, p.split("/"), none), null, `${m} ${p}`);
});

test("comparisons: the films of a set and one answer at a time, never the key or a count", async () => {
  const q = new URLSearchParams();
  for (const [m, p] of [["GET", "blind"], ["GET", "blind/3f09aa"], ["GET", "blind/3f09aa/films/01-A.mp4"], ["POST", "blind/3f09aa/votes"]]) assert.ok(allow(m, p.split("/"), q), `${m} ${p}`);
  for (const [m, p] of [
    ["GET", "blind/3f09aa/votes"], ["GET", "blind/3f09aa/set.json"], ["GET", "blind/3f09aa/films/set.json"], ["GET", "blind/3f09aa/films/KEY.json"], ["GET", "blind/3f09aa/films/01-C.mp4"],
    ["GET", "blind/3f09aa/films/01-A.mp4/x"], ["GET", "blind/../projects"], ["POST", "blind"], ["DELETE", "blind/3f09aa/votes"], ["PUT", "blind/3f09aa/votes"], ["GET", "blind_votes/3f09aa.jsonl"],
  ]) assert.equal(allow(m, p.split("/"), q), null, `${m} ${p}`);
  let asked = "";
  const engine = (async (_url: string, init: RequestInit) => {
    asked = new Headers(init.headers).get("range") ?? "";
    return new Response("part", { status: 206, headers: { "content-type": "video/mp4", "content-range": "bytes 0-3/10", server: "uvicorn" } });
  }) as typeof fetch;
  const film = allow("GET", ["blind", "3f09aa", "films", "02-B.mp4"], q)!;
  const r = await forward(new Request("https://era.test/x", { headers: { range: "bytes=0-3" } }), film, cfg, "user_1", engine);
  assert.deepEqual([r.status, asked, r.headers.get("content-range"), r.headers.get("cache-control"), r.headers.get("server")], [206, "bytes=0-3", "bytes 0-3/10", "private, no-store", null]);
});

test("a photo's file name counts as words only when a person wrote it", () => {
  for (const [name, words] of [
    ["our_first_oven_2019.jpg", "our first oven 2019"], ["IMG_4821.JPG", ""], ["DSC00012.png", ""], ["WhatsApp Image 2026-01-02 at 10.11.12.jpeg", ""],
    ["Screenshot 2026-12-01.png", ""], ["الفرن القديم.jpg", "الفرن القديم"], ["PXL_20261201_123.jpg", ""], ["team photo (copy).webp", "team"],
  ] as const) assert.equal(wordsFromName(name), words, name);
});

test("a project shown to its owner has no internal bookkeeping", () => {
  const p = publicProject({ project_id: "p", owner_id: "o", checkpoints: {}, error: { message: "x" }, source_assets: [{ uri: "media/src/a.mp4", duration: 3 }] });
  assert.deepEqual(Object.keys(p).filter((k) => ["owner_id", "checkpoints", "error"].includes(k)), []);
  assert.deepEqual(p.sources, [{ seconds: 3, width: null, height: null }]);
  assert.equal(p.aspect_chosen, false);
  assert.equal(publicProject({ creative_brief: { aspect_chosen: true } }).aspect_chosen, true); // "choose another video" keeps their shape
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

test("the still of a film opens with and without the number of its version", () => {
  const ask = (q: string) => allow("GET", ["projects", "proj_1", "poster"], new URLSearchParams(q));
  assert.equal(ask("")?.path, "projects/proj_1/poster");
  assert.equal(ask("v=3")?.path, "projects/proj_1/poster");
  assert.equal(ask("v=3")?.search, "");
  assert.equal(ask("v=../x"), null);
  assert.equal(ask("size=big"), null);
});
