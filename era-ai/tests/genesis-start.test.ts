import { test } from "node:test";
import assert from "node:assert/strict";
import { GenesisError } from "../src/lib/genesis/client.ts";
import { genesisFor } from "../src/lib/genesis/manage.ts";
import { bodyTooLarge, genesisFailure, listEdits, parseStart, startEdit, START_MAX_FILE_BYTES } from "../src/lib/genesis/start.ts";

const base = { url: "http://127.0.0.1:1", key: "k", timeoutMs: 2000 };
const customer = { id: "acct_123", isAdmin: false };
const admin = { id: "acct_999", isAdmin: true };

/** A stand-in for a web File: only the size is real, the bytes are tiny. */
const file = (name: string, type = "video/mp4", size = 3) => ({
  name,
  type,
  size,
  arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
});
/** A stand-in for FormData with the fields the route reads. */
const form = (fields: Record<string, unknown[]>) => ({
  getAll: (k: string) => fields[k] ?? [],
  get: (k: string) => (fields[k] ?? [null])[0] ?? null,
});

test("start: hidden when off, admins only in shadow, everyone when on (and nothing is uploaded when hidden)", async () => {
  let calls = 0;
  const f = (async () => {
    calls++;
    return new Response("{}", { status: 201 });
  }) as typeof fetch;
  const req = { files: [file("a.mp4")], instruction: "", aspect: "9:16" as const };
  for (const [who, mode] of [
    [customer, "off"],
    [admin, "off"],
    [customer, "shadow"],
  ] as const) {
    const r = await startEdit(genesisFor(who, { ...base, mode }, f), req);
    assert.deepEqual(r, { status: 404, body: { error: "Not found." } }, `${mode} ${who.id}`);
  }
  assert.equal((await startEdit(genesisFor(customer, null, f), req)).status, 404);
  assert.equal((await listEdits(genesisFor(customer, { ...base, mode: "shadow" }, f))).status, 404);
  assert.equal(calls, 0);
  assert.ok(genesisFor(admin, { ...base, mode: "shadow" }, f));
  assert.ok(genesisFor(customer, { ...base, mode: "on" }, f));
});

test("start: the form is checked before Genesis is called", () => {
  const fail = (fields: Record<string, unknown[]>) => {
    const r = parseStart(form(fields));
    assert.equal(r.ok, false);
    return r as { ok: false; status: number; error: string };
  };
  assert.equal(fail({}).status, 400);
  assert.equal(fail({ files: ["not a file"] }).status, 400);
  assert.equal(fail({ files: [file("empty.mp4", "video/mp4", 0)] }).error, "Choose at least one video.");
  assert.match(fail({ files: Array.from({ length: 11 }, (_, i) => file(`${i}.mp4`)) }).error, /10 videos at most/);
  assert.equal(fail({ files: [file("notes.txt", "text/plain")] }).status, 415);
  assert.equal(fail({ files: [file("clip.mkv", "video/x-matroska")] }).status, 415); // Era takes mkv, Genesis does not
  assert.equal(fail({ files: [file("big.mp4", "video/mp4", START_MAX_FILE_BYTES + 1)] }).status, 413);
  assert.match(fail({ files: Array.from({ length: 4 }, (_, i) => file(`${i}.mp4`, "video/mp4", START_MAX_FILE_BYTES)) }).error, /600 MB in total/);
  assert.match(fail({ files: [file("a.mp4")], instruction: ["x".repeat(501)] }).error, /500 characters/);
  assert.equal(fail({ files: [file("a.mp4")], instruction: [file("b.mp4")] }).status, 400);
  assert.match(fail({ files: [file("a.mp4")], aspect: ["4:5"] }).error, /9:16, 16:9 or 1:1/);

  const ok = parseStart(form({ files: [file("a.MOV", ""), file("b.webm", "video/webm")], instruction: ["  Make it fire.  "] }));
  assert.ok(ok.ok);
  assert.equal(ok.value.files.length, 2);
  assert.equal(ok.value.instruction, "Make it fire.");
  assert.equal(ok.value.aspect, "9:16"); // the default
  const wide = parseStart(form({ files: [file("a.mp4")], instruction: ["x".repeat(500)], aspect: ["16:9"] }));
  assert.ok(wide.ok && wide.value.aspect === "16:9");
  assert.equal(ok.value.aspectChosen, undefined); // nobody pressed a shape
  const pressed = parseStart(form({ files: [file("a.mp4")], aspect: ["9:16"], aspect_chosen: ["true"] }));
  assert.ok(pressed.ok && pressed.value.aspectChosen === true);

  assert.equal(bodyTooLarge(null), false);
  assert.equal(bodyTooLarge(String(1024 ** 2)), false);
  assert.equal(bodyTooLarge(String(700 * 1024 ** 2)), true);
});

test("start: uploads each file with its type, then creates and runs the project", async () => {
  const seen: { method: string; url: string; type?: string; body?: unknown }[] = [];
  let n = 0;
  const f = (async (url: string, init: RequestInit) => {
    const type = (init.headers as Record<string, string>)["Content-Type"];
    seen.push({ method: init.method!, url, type, body: type === "application/json" ? JSON.parse(init.body as string) : undefined });
    if (url.endsWith("/v1/uploads")) return new Response(JSON.stringify({ upload_id: `up_${++n}`, bytes: 3 }), { status: 201 });
    if (url.endsWith("/v1/projects") && init.method === "POST")
      return new Response(JSON.stringify({ project: { project_id: "gp_new" }, job: { kind: "run", status: "queued" } }), { status: 201 });
    if (url.endsWith("/v1/projects")) return new Response(JSON.stringify([{ project_id: "gp_new", state: "analyzing", version: 0 }]), { status: 200 });
    return new Response("{}", { status: 500 });
  }) as typeof fetch;
  const c = genesisFor(customer, { ...base, mode: "on" }, f);
  const parsed = parseStart(form({ files: [file("a.mp4"), file("b.mov", "")], instruction: ["Make it fire."], aspect: ["1:1"] }));
  assert.ok(parsed.ok);
  assert.deepEqual(await startEdit(c, parsed.value), { status: 201, body: { projectId: "gp_new" } });
  assert.deepEqual(
    seen.map((s) => `${s.method} ${s.url} ${s.type}`),
    [
      "POST http://127.0.0.1:1/v1/uploads video/mp4",
      "POST http://127.0.0.1:1/v1/uploads video/quicktime",
      "POST http://127.0.0.1:1/v1/projects application/json",
    ],
  );
  assert.deepEqual(seen[2].body, {
    upload_ids: ["up_1", "up_2"],
    instruction: "Make it fire.",
    dna_profile_id: null,
    aspect_ratio: "1:1",
    language: "auto",
    run: true,
  });
  const listed = await listEdits(c);
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body, { projects: [{ project_id: "gp_new", state: "analyzing", version: 0 }] });
});

test("start: Genesis errors become plain answers, never stack traces or service internals", async () => {
  const answer = (status: number, body: unknown) =>
    (async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })) as unknown as typeof fetch;
  const req = { files: [file("a.mp4")], instruction: "", aspect: "9:16" as const };
  const run = (f: typeof fetch) => startEdit(genesisFor(customer, { ...base, mode: "on" }, f), req);

  const busy = await run(answer(429, { detail: "too many unused uploads: start a project with them or wait a day" }));
  assert.equal(busy.status, 429);
  assert.match((busy.body as { error: string }).error, /too many edits or uploads/);
  assert.equal((await run(answer(413, { detail: "upload too large" }))).status, 413);
  assert.equal((await run(answer(415, { detail: "send a video" }))).status, 415);
  const unclear = await run(answer(422, { detail: [{ loc: ["body"], msg: "x", type: "y" }] }));
  assert.deepEqual(unclear, { status: 422, body: { error: "The editor could not take this request." } });
  const crash = await run(answer(500, "Traceback (most recent call last): File /srv/genesis/api.py"));
  assert.deepEqual(crash, { status: 502, body: { error: "The editor is not reachable right now. Try again in a minute." } });
  const down = await run((async () => {
    throw new Error("ECONNREFUSED 10.0.0.5:8100");
  }) as typeof fetch);
  assert.equal(down.status, 502);
  assert.doesNotMatch(JSON.stringify(down.body), /ECONNREFUSED|10\.0\.0\.5/);
  assert.deepEqual(genesisFailure(new TypeError("x is undefined")), { status: 500, body: { error: "Something went wrong." } });
  assert.deepEqual(genesisFailure(new GenesisError(409, "a run job is already running for this project")), {
    status: 409,
    body: { error: "a run job is already running for this project" },
  });
});
