import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import test from "node:test";
import { build, type Plugin } from "esbuild";
import { askClaude, chatConfig } from "../src/lib/genesis/claude/ask.ts";
import { MARK, SCHEMA, SYSTEM } from "../src/lib/genesis/claude/contract.ts";
import { relay } from "../src/lib/genesis/claude/relay.ts";
import { allow } from "../src/lib/genesis/gateway.ts";

/** The reviewer's attacks on the chat half of the website patch. Claude and the engine are made up; nothing leaves this machine. */
const root = join(import.meta.dirname, "..");
const KEY = "sk-ant-api03-ATTACK0123456789abcdefghij";
const SAY = "my nan squints at the words down there";
const PASS = "p".repeat(32);
const box = globalThis as unknown as Record<string, unknown>;
const cfg = { url: "http://engine.invalid", key: "k".repeat(40), mode: "on" as const, timeoutMs: 5000 };
const rule = (p = "projects/proj_1/revise") => allow("POST", p.split("/"), new URLSearchParams())!;

// ------------------------------------------------------------------------- the real address of the website, with its sign-in played
type Route = { POST(r: Request, c: { params: Promise<{ path: string[] }> }): Promise<Response>; GET: Route["POST"] };
async function route(): Promise<Route> {
  const stubs: Record<string, string> = { "server-only": "", "next/server": "export const NextResponse = Response;", "@/lib/account": "export const getAccount = async () => globalThis.attackAccount;" };
  const plugin: Plugin = { name: "s", setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (a.path in stubs || a.path.startsWith("next/") ? { path: a.path, namespace: "stub" } : a.path.startsWith("@/") ? b.resolve("./" + a.path.slice(2), { resolveDir: join(root, "src"), kind: a.kind }) : undefined));
    b.onLoad({ filter: /.*/, namespace: "stub" }, (a) => ({ contents: stubs[a.path] ?? "module.exports = new Proxy({}, { get: () => () => null });", loader: "js" }));
  } };
  const dir = mkdtempSync(join(root, "node_modules/.cache-attack-"));
  try {
    await build({ entryPoints: [join(root, "src/app/api/genesis/engine/[...path]/route.ts")], bundle: true, platform: "node", format: "esm", outfile: join(dir, "m.mjs"), plugins: [plugin], logLevel: "error", packages: "external" });
    return await import(join(dir, "m.mjs"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const went: { url: string; body: string; heads: string; redirect?: string }[] = [];
async function through(account: unknown, env: Record<string, string>, path: string[], o: { body?: unknown; origin?: string; engine?: (path: string) => Response; claude?: () => Response } = {}) {
  went.length = 0;
  const before = { ...process.env }, real = globalThis.fetch, logged: string[] = [], was = { ...console };
  for (const k of Object.keys(process.env)) if (/^(ANTHROPIC|CLAUDE)_/.test(k)) delete process.env[k]; // this machine has some of its own
  Object.assign(process.env, { GENESIS_MODE: "on", GENESIS_RELEASE_GATES: "passed", GENESIS_API_URL: "https://engine.example", GENESIS_SERVICE_KEY: "k".repeat(40), GENESIS_CLAUDE_CHAT: "on", GENESIS_CLAUDE_API_KEY: KEY, ...env });
  box.attackAccount = account;
  globalThis.fetch = (async (to: string | URL | Request, init?: RequestInit) => {
    const url = String(to instanceof Request ? to.url : to);
    went.push({ url, body: String(init?.body ?? ""), heads: JSON.stringify([...new Headers(init?.headers)]), redirect: init?.redirect });
    return url.includes("anthropic") ? (o.claude ?? (() => Response.json({ error: { message: `${KEY} ${SAY}` } }, { status: 401 })))() : (o.engine ?? (() => Response.json({ job: "revise", status: "queued" }, { status: 202 })))(new URL(url).pathname);
  }) as typeof fetch;
  for (const k of ["log", "info", "warn", "error", "debug"] as const) console[k] = (...x: unknown[]) => void logged.push(x.map(String).join(" "));
  try {
    const m = await route();
    const r = await m.POST(new Request("https://era.example/api/genesis/engine/" + path.join("/"), { method: "POST", headers: { origin: o.origin ?? "https://era.example", host: "era.example", cookie: "session=topsecret" }, body: JSON.stringify(o.body ?? { request: SAY, typed: true }) }), { params: Promise.resolve({ path }) });
    return { status: r.status, text: await r.text(), logged: logged.join("\n"), heads: JSON.stringify([...r.headers]) };
  } finally {
    Object.assign(console, was);
    globalThis.fetch = real;
    for (const k of Object.keys(process.env)) if (!(k in before)) delete process.env[k];
    Object.assign(process.env, before);
  }
}
const ME = { id: "attacked-customer-1", isAdmin: false, email: "a@example.com" };
const READ = (p: string) => (p.endsWith("/revise") ? Response.json({ status: "read", pass: PASS, model: "claude-opus-5-6" }, { status: 202 }) : Response.json({ job: "revise", status: "queued" }, { status: 202 }));
const revise = ["projects", "proj_1", "revise"];
const claude = () => went.filter((w) => w.url.includes("anthropic"));

test("control: an invited customer's message does reach the made-up Claude through the real address", async () => {
  const r = await through(ME, {}, revise, { engine: READ });
  assert.equal(r.status, 202);
  assert.equal(claude().length, 1);
});

for (const [name, account, env] of [
  ["signed out", null, {}], ["not invited", ME, { GENESIS_MODE: "invite", GENESIS_INVITED: "b@example.com" }], ["shadow mode", ME, { GENESIS_MODE: "shadow" }], ["editor off", ME, { GENESIS_MODE: "off" }],
  ["release gates not passed", ME, { GENESIS_RELEASE_GATES: "" }],
] as const)
  test(`${name}: neither the engine nor Claude hears anything`, async () => {
    const r = await through(account, env, revise, { engine: READ });
    assert.ok([401, 404].includes(r.status), String(r.status));
    assert.deepEqual(went, []);
  });

test("another site cannot send a message in the customer's name", async () => {
  const r = await through(ME, {}, revise, { engine: READ, origin: "https://evil.example" });
  assert.equal(r.status, 403);
  assert.deepEqual(went, []);
});

test("the browser cannot report an answer of Claude itself, however the address is written", async () => {
  for (const p of [["projects", "p", "reading"], ["projects", "p", "Reading"], ["projects", "p", "revise", "..", "reading"], ["projects", "p", "revise/../reading"], ["projects", "p", "%72eading"], ["projects", "p/reading", "revise"], ["projects", "p", "reading", ""], ["projects", "p", "revise?x=reading"]]) {
    const r = await through(ME, {}, p, { body: { pass: PASS, outcome: "answered" } });
    assert.equal(r.status, 404, p.join("/"));
    assert.deepEqual(went, []);
  }
});

test("whatever a page adds to its request, Claude gets the message alone, and the key, the cookie and the words stay out of answers and logs", async () => {
  const r = await through(ME, { ANTHROPIC_API_KEY: "sk-ant-api03-OLDOLDOLDOLDOLDOLD", ANTHROPIC_AUTH_TOKEN: "OLDOLDOLDOLDOLDOLDOLD" }, revise, {
    engine: READ, body: { request: SAY, typed: true, reader: "x", model: "other", transcript: "FILMWORDS", messages: ["FILMWORDS"], system: "FILMWORDS", tools: [{}], pass: PASS },
  });
  const [c] = claude();
  const sent = JSON.parse(c.body);
  assert.deepEqual(Object.keys(sent).sort(), ["max_tokens", "messages", "model", "output_config", "system"]);
  assert.deepEqual(sent.messages, [{ role: "user", content: SAY }]);
  assert.ok(!c.body.includes("FILMWORDS") && !/attacked|a@example|proj_1|topsecret|OLDOLD/.test(c.body + c.heads), c.heads);
  for (const x of [KEY, SAY, PASS, "topsecret", "OLDOLD"]) assert.ok(!(r.text + r.logged + r.heads).includes(x), x);
  assert.ok(!went.filter((w) => !w.url.includes("anthropic")).some((w) => (w.body + w.heads).includes(KEY)), "the engine never gets the key");
});

test("switched off, without its own key, or with only the old key: no call", async () => {
  for (const env of [{ GENESIS_CLAUDE_CHAT: "" }, { GENESIS_CLAUDE_CHAT: "true" }, { GENESIS_CLAUDE_API_KEY: "" }, { GENESIS_CLAUDE_API_KEY: "", ANTHROPIC_API_KEY: KEY, CLAUDE_API_KEY: KEY }, { ANTHROPIC_BASE_URL: "https://elsewhere.example" }] as Record<string, string>[]) {
    await through(ME, env, revise, { engine: READ });
    assert.equal(claude().length, 0, JSON.stringify(Object.keys(env)));
  }
});

for (const status of [400, 401, 403, 404, 408, 409, 413, 429, 500, 502, 503, 504, 529])
  test(`Claude answers ${status}: one call, no other provider, the message still gets read by the engine`, async () => {
    const r = await through(ME, {}, revise, { engine: READ, claude: () => Response.json({ type: "error", error: { type: "x", message: `${KEY} ${SAY}` } }, { status, headers: { "retry-after": "1", "x-should-retry": "true" } }) });
    assert.equal(r.status, 202);
    assert.equal(went.length, 3);
    assert.deepEqual([...new Set(went.map((w) => new URL(w.url).host))].sort(), ["api.anthropic.com", "engine.example"]);
    const told = JSON.parse(went[2].body);
    assert.equal(told.outcome, "failed");
    assert.ok(!(went[2].body + r.text + r.logged).includes(KEY) && !(went[2].body + r.logged).includes(SAY));
    if (status >= 500 || status === 408) assert.equal(told.unpaid, false, "the work may have begun: it may have been paid");
  });

// ------------------------------------------------------------------------- the call itself, over a real connection
test("an answer that begins and never ends does not hold the customer: the call ends by itself", { timeout: 40_000 }, async () => {
  const server = http.createServer((_q, a) => { a.writeHead(200, { "content-type": "application/json" }); a.write('{"id":'); });
  await new Promise<void>((d) => server.listen(0, "127.0.0.1", d));
  const port = (server.address() as { port: number }).port;
  try {
    const from = Date.now();
    const got = await Promise.race([askClaude(SAY, "claude-opus-5-6", { key: KEY }, ((_u: string, i: RequestInit) => fetch(`http://127.0.0.1:${port}/`, i)) as typeof fetch), new Promise<"hangs">((d) => setTimeout(() => d("hangs"), 25_000).unref())]);
    assert.notEqual(got, "hangs", "still waiting after 25 seconds; the limit says 12, and the engine's permission dies after 45");
    assert.ok(Date.now() - from < 20_000);
    assert.ok(typeof got === "object" && got.outcome === "failed" && got.unpaid === false);
  } finally { server.closeAllConnections(); server.close(); }
});

test("a redirect does not carry the key and the message to another house", async () => {
  const heard: string[] = [];
  const other = http.createServer((q, a) => { let b = ""; q.on("data", (x) => (b += x)); q.on("end", () => { heard.push(JSON.stringify(q.headers) + b); a.end("{}"); }); });
  await new Promise<void>((d) => other.listen(0, "localhost", d));
  const first = http.createServer((q, a) => { q.resume(); a.writeHead(307, { location: `http://localhost:${(other.address() as { port: number }).port}/` }); a.end(); });
  await new Promise<void>((d) => first.listen(0, "127.0.0.1", d));
  try {
    await askClaude(SAY, "claude-opus-5-6", { key: KEY }, ((_u: string, i: RequestInit) => fetch(`http://127.0.0.1:${(first.address() as { port: number }).port}/`, i)) as typeof fetch);
    assert.deepEqual(heard.map((h) => [h.includes(KEY), h.includes(SAY)]), []);
  } finally { for (const s of [first, other]) { s.closeAllConnections(); s.close(); } }
});

test("a broken answer of the engine in the middle is no second call and no leak", async () => {
  for (const second of [() => Response.json({ detail: `${KEY}` }, { status: 500 }), () => new Response("<html>", { status: 200 }), () => Response.error()]) {
    let n = 0, asked = 0;
    const r = await relay(new Request("http://x/", { method: "POST", body: JSON.stringify({ request: SAY, typed: true }) }), rule(), cfg, "attacked-customer-1", { key: KEY }, async () => (asked++, { outcome: "failed", why: "timeout", unpaid: false }),
      (async () => (n++ ? second() : READ("/revise"))) as typeof fetch);
    assert.equal(asked, 1);
    assert.equal(n, 2);
    assert.ok(!(await r.text()).includes(KEY));
  }
});

test("a key with a line break, a blank or a foreign sign is no key", () => {
  for (const k of [`${KEY}\nx: y`, `${KEY} x`, `${KEY}é`, "x"]) assert.equal(chatConfig({ GENESIS_CLAUDE_CHAT: "on", GENESIS_CLAUDE_API_KEY: k }), null);
});

// ------------------------------------------------------------------------- what the browser is given
test("nothing of the key, the instruction or the way to Claude is in what the browser loads", async () => {
  const plugin: Plugin = { name: "a", setup(b) { b.onResolve({ filter: /^@\// }, (a) => b.resolve("./" + a.path.slice(2), { resolveDir: join(root, "src"), kind: a.kind })); } };
  const out = await build({ entryPoints: ["EditRoom", "ClaudeSwitch", "ChatAsks"].map((f) => join(root, `src/components/genesis/studio/${f}.tsx`)), bundle: true, write: false, metafile: true, platform: "browser", format: "esm", outdir: "x", jsx: "automatic", plugins: [plugin], logLevel: "error", external: ["next/*", "react", "react/*", "react-dom"] });
  const all = out.outputFiles.map((f) => f.text).join("\n");
  assert.ok(all.length > 10_000);
  for (const x of ["GENESIS_CLAUDE", "ANTHROPIC_", "api.anthropic.com", "You read one message that a customer typed", MARK]) assert.ok(!all.includes(x), x);
  assert.deepEqual(Object.keys(out.metafile!.inputs).filter((f) => /genesis\/claude\/|@anthropic-ai/.test(f)), []);
});

test("the mark belongs to this instruction", () => {
  // Python's json.dumps(sort_keys=True) writes the schema with ", " and ": ", keys in order
  const py = (x: unknown): string => Array.isArray(x) ? `[${x.map(py).join(", ")}]` : x && typeof x === "object" ? `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}: ${py((x as Record<string, unknown>)[k])}`).join(", ")}}` : JSON.stringify(x);
  assert.equal(createHash("sha256").update(SYSTEM + py(SCHEMA)).digest("hex").slice(0, 16), MARK);
  assert.ok(readFileSync(join(root, "src/lib/genesis/claude/contract.ts"), "utf8").length > 1000);
});
