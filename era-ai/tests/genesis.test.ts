import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { signServiceToken, genesisOwnerId, SERVICE_TOKEN_MAX_S } from "../src/lib/genesis/token.ts";
import { effectiveMode, engineKeyFrom, genesisConfig, parseGenesisMode } from "../src/lib/genesis/config.ts";
import { GenesisClient, GenesisError } from "../src/lib/genesis/client.ts";
import { startShadowEdit } from "../src/lib/genesis/shadow.ts";
import { genesisFor, manage, parseAction } from "../src/lib/genesis/manage.ts";

const claims = (tok: string) => JSON.parse(Buffer.from(tok.slice(5).split(".")[0], "base64url").toString());

test("token: est1 format, HMAC over prefix+body, capped lifetime", () => {
  const tok = signServiceToken("k3y", "user_abc", { now: 1000, ttlS: 99_999 });
  const [body, sig] = tok.slice(5).split(".");
  assert.ok(tok.startsWith("est1."));
  assert.equal(sig, createHmac("sha256", "k3y").update("est1." + body).digest("base64url"));
  const c = claims(tok);
  assert.deepEqual(c, { u: "user_abc", t: "take", iat: 1000, exp: 1000 + SERVICE_TOKEN_MAX_S, aud: "epoch" });
});

test("token: refuses empty key and unsafe user ids", () => {
  assert.throws(() => signServiceToken("", "user_abc"));
  assert.throws(() => signServiceToken("k", "../etc"));
  assert.throws(() => signServiceToken("k", "a"));
  assert.equal(genesisOwnerId("6f1c2a9e-0b4d-4c1e-9a77-1d2e3f4a5b6c"), "6f1c2a9e-0b4d-4c1e-9a77-1d2e3f4a5b6c");
});

test("mode: off by default, unknown is off, on needs passed gates", () => {
  assert.equal(parseGenesisMode(undefined), "off");
  assert.equal(parseGenesisMode("ON "), "on");
  assert.equal(parseGenesisMode("yes"), "off");
  assert.equal(effectiveMode("on", undefined), "shadow");
  assert.equal(effectiveMode("on", "passed"), "on");
  assert.equal(effectiveMode("shadow", undefined), "shadow");
});

test("config: needs url + key, https unless local", () => {
  assert.equal(genesisConfig({}), null);
  assert.equal(genesisConfig({ GENESIS_API_URL: "https://g.example" }), null);
  assert.equal(genesisConfig({ GENESIS_API_URL: "http://g.example", GENESIS_SERVICE_KEY: "k" }), null);
  const c = genesisConfig({ GENESIS_API_URL: "http://127.0.0.1:8100/", GENESIS_SERVICE_KEY: "k", GENESIS_MODE: "on" });
  assert.deepEqual(c, { url: "http://127.0.0.1:8100", key: "k", mode: "shadow", timeoutMs: 20_000 });
});

const cfg = { url: "http://127.0.0.1:1", key: "k", mode: "shadow" as const, timeoutMs: 2000 };

test("client: signs every request for the account, maps errors, refuses odd ids", async () => {
  const seen: { url: string; auth: string; body?: string }[] = [];
  const fake = (async (url: string, init: RequestInit) => {
    seen.push({ url, auth: (init.headers as Record<string, string>).Authorization, body: init.body as string });
    if (url.endsWith("/v1/projects/gp_missing")) return new Response(JSON.stringify({ detail: "not found" }), { status: 404 });
    return new Response(JSON.stringify({ upload_id: "up_1", bytes: 3, project: { project_id: "gp_1" } }), { status: 201 });
  }) as typeof fetch;
  const c = new GenesisClient(cfg, "acct_123", fake);
  await c.createProject({ uploadIds: ["up_1"], instruction: "Make it fire." });
  assert.equal(claims(seen[0].auth.slice(7)).u, "acct_123");
  assert.equal(JSON.parse(seen[0].body!).language, "auto");
  await assert.rejects(c.project("gp_missing"), (e: GenesisError) => e.status === 404 && e.message === "not found");
  await assert.rejects(c.project("../../x"), (e: GenesisError) => e.status === 400);
  await c.revise("gp_1", "more cinematic");
  assert.deepEqual(JSON.parse(seen.at(-1)!.body!), { request: "more cinematic" });
});

test("client: unreachable service is a 503, not a crash", async () => {
  const down = (async () => { throw new Error("ECONNREFUSED"); }) as typeof fetch;
  await assert.rejects(new GenesisClient(cfg, "acct_123", down).health(), (e: GenesisError) => e.status === 503);
});

test("shadow: off, unconfigured, or no consent never calls Genesis; failures never throw", async () => {
  let calls = 0;
  const f = (async () => { calls++; throw new Error("boom"); }) as typeof fetch;
  const vid = [{ data: new Uint8Array([1]), type: "video/mp4" }];
  assert.equal((await startShadowEdit("acct_123", vid, { instruction: "x" }, { consented: true, cfg: null, fetcher: f })).reason, "not configured");
  assert.equal((await startShadowEdit("acct_123", vid, { instruction: "x" }, { consented: true, cfg: { ...cfg, mode: "off" }, fetcher: f })).reason, "mode off");
  assert.equal((await startShadowEdit("acct_123", vid, { instruction: "x" }, { consented: false, cfg, fetcher: f })).reason, "no consent");
  assert.equal(calls, 0);
  const r = await startShadowEdit("acct_123", vid, { instruction: "x" }, { consented: true, cfg, fetcher: f });
  assert.equal(r.started, false);
  assert.equal(calls, 1);
});

import { readFileSync } from "node:fs";
import { GENESIS_ASPECTS, GENESIS_ID_PATTERN, GENESIS_LANGUAGES, GENESIS_SCHEMA_VERSION, GENESIS_STATES, type GenesisProjectContract } from "../src/lib/genesis/contract.ts";

const schema = JSON.parse(readFileSync(new URL("../src/lib/genesis/project.schema.json", import.meta.url), "utf8"));

test("contract: generated TS constants match the JSON Schema", () => {
  assert.deepEqual([...GENESIS_STATES], schema.properties.state.enum);
  assert.deepEqual([...GENESIS_LANGUAGES], schema.properties.language.enum);
  assert.deepEqual([...GENESIS_ASPECTS], schema.properties.aspect_ratio.enum);
  assert.equal(GENESIS_ID_PATTERN.source, schema.properties.project_id.pattern);
  assert.equal(GENESIS_SCHEMA_VERSION, schema.properties.schema_version.const);
});

test("contract: a project written by Genesis round-trips through the TS type", () => {
  const p = JSON.parse(readFileSync(new URL("./fixtures/genesis-project.json", import.meta.url), "utf8")) as GenesisProjectContract;
  for (const k of schema.required as string[]) assert.ok(k in p, `missing ${k}`);
  for (const k of Object.keys(p)) assert.ok(k in schema.properties, `unknown field ${k}`);
  assert.ok((GENESIS_STATES as readonly string[]).includes(p.state));
  assert.ok(GENESIS_ID_PATTERN.test(p.project_id) && GENESIS_ID_PATTERN.test(p.owner_id));
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
});

test("manage: hidden when off, admins only in shadow, everyone when on", () => {
  const base = { url: "http://127.0.0.1:8100", key: "k", timeoutMs: 1000 };
  const customer = { id: "acct_123", isAdmin: false };
  const admin = { id: "acct_999", isAdmin: true };
  assert.equal(genesisFor(customer, null), null);
  assert.equal(genesisFor(admin, { ...base, mode: "off" }), null);
  assert.equal(genesisFor(customer, { ...base, mode: "shadow" }), null);
  assert.ok(genesisFor(admin, { ...base, mode: "shadow" }));
  assert.ok(genesisFor(customer, { ...base, mode: "on" }));
});

test("manage: actions are parsed strictly and Genesis errors become plain answers", async () => {
  assert.deepEqual(parseAction({ action: "use", version: 2 }), { kind: "use", version: 2 });
  assert.equal(parseAction({ action: "use", version: "2" }), null);
  assert.equal(parseAction({ action: "use", version: 0 }), null);
  assert.equal(parseAction({ action: "purge" }), null); // permanent deletion is not a button here
  assert.deepEqual(parseAction({ action: "cancel" }), { kind: "cancel" });
  const seen: string[] = [];
  const fake = (async (url: string, init: RequestInit) => {
    seen.push(`${init.method} ${url}`);
    if (url.endsWith("/versions/1/use"))
      return new Response(JSON.stringify({ detail: ["wait until the current version is ready (project is rendering)"] }), { status: 422 });
    if (url.endsWith("/versions")) return new Response(JSON.stringify([{ version: 1, current: true }]), { status: 200 });
    if (url.endsWith("/cancel")) return new Response("oops", { status: 500 });
    return new Response(JSON.stringify({ project: { project_id: "gp_1" } }), { status: 200 });
  }) as typeof fetch;
  const c = genesisFor({ id: "acct_123", isAdmin: false }, { ...cfg, mode: "on" }, fake);
  assert.deepEqual(await manage(c, "gp_1", { kind: "versions" }), { status: 200, body: { versions: [{ version: 1, current: true }] } });
  const used = await manage(c, "gp_1", { kind: "use", version: 1 });
  assert.equal(used.status, 422);
  assert.match((used.body as { error: string }).error, /wait until the current version is ready/);
  const cancelled = await manage(c, "gp_1", { kind: "cancel" });
  assert.equal(cancelled.status, 502); // the service's own failure text is not shown to the customer
  assert.equal(seen.at(-1), "POST http://127.0.0.1:1/v1/projects/gp_1/cancel");
  assert.equal((await manage(null, "gp_1", { kind: "get" })).status, 404);
  await assert.rejects(c!.media("gp_1", "../project.json"), (e: GenesisError) => e.status === 400);
  await assert.rejects(c!.useVersion("gp_1", 1.5), (e: GenesisError) => e.status === 400);
});

test("the engine's key comes from Era Box's secret when it has none of its own", () => {
  const box = "0123456789abcdef".repeat(3);
  // the same example as in the Epoch repository (tests/unit/test_genesis_launcher.py): both sides work out the same key
  assert.equal(engineKeyFrom(`${box}\n`), "b3a89bf983070514ddbbb53cb0d2798afca1fb59bb3292b8fbe424f7d47cd787");
  assert.equal(engineKeyFrom("short"), "");
  assert.equal(engineKeyFrom(undefined), "");
  const env = { GENESIS_API_URL: "https://g.example", GENESIS_MODE: "off", ERA_BOX_SECRET: box };
  assert.equal(genesisConfig(env)?.key, engineKeyFrom(box));
  assert.equal(genesisConfig({ ...env, GENESIS_SERVICE_KEY: "own" })?.key, "own");
  assert.equal(genesisConfig({ ...env, ERA_BOX_SECRET: "" }), null);
});
