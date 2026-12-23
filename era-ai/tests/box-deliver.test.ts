import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

/**
 * How the job scripts (render.mjs, transcribe.py) fetch the footage and hand over the result while Era can't be reached.
 * The real functions run in a process of their own against a stand-in for Era. With REPORT_UNTIL_MS (Era Box on Docker)
 * they wait for it, and are done before the runner would stop them (30 s after that time). Without it (Modal, Vercel)
 * they make the same few tries as ever.
 */

const source = (file: string) => fileURLToPath(new URL(`../sandbox/${file}`, import.meta.url));

/** render.mjs's own functions, without the job around them (and without its npm packages). `pace` speeds its pauses up. */
function renderScript(dir: string, body: string, pace: number) {
  const code = readFileSync(source("render/render.mjs"), "utf8");
  const part = (from: string, to: string) => code.slice(code.indexOf(from), code.indexOf(to, code.indexOf(from)));
  const imports = part("import { spawn }", "import { launchSoundtrack");
  const file = path.join(dir, "deliver.mjs");
  writeFileSync(file, `${imports}
const realTimeout = setTimeout; globalThis.setTimeout = (f, ms, ...a) => realTimeout(f, ms / ${pace}, ...a);
const env = process.env; class JobError extends Error {} const progress = async () => undefined;
${part("/** When to stop trying", "// ── ffmpeg")}${part("/**\n * `share`: the part of the download", "async function upload(")}
const dir = ${JSON.stringify(dir)};
${body}`);
  return [process.execPath, file];
}

const python = (dir: string, body: string, pace: number) => ["python3", "-c", `
import sys, time
sys.dont_write_bytecode = True
sys.path.insert(0, ${JSON.stringify(path.dirname(source("transcribe/transcribe.py")))})
real = time.sleep
time.sleep = lambda s: real(s / ${pace})
import os, transcribe as t
dir, env = ${JSON.stringify(dir)}, os.environ
${body}`];

/** Era: answers 502 until `upAfter` tries have been made, then takes everything. */
async function era(t: TestContext, upAfter: number) {
  const seen: string[] = [];
  const site = http.createServer(async (req, res) => {
    for await (const chunk of req) void chunk;
    seen.push(`${req.method} ${req.url}`);
    const up = seen.length > upAfter;
    res.writeHead(up ? 200 : 502).end(up && req.method === "GET" ? "footage" : "{}");
  });
  await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
  t.after(() => {
    site.closeAllConnections();
    site.close();
  });
  return { seen, url: `http://127.0.0.1:${(site.address() as AddressInfo).port}` };
}

async function run(t: TestContext, make: (dir: string, body: string, pace: number) => string[], body: string, url: string, { left = 0, pace = 1 }) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "eradeliver-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(path.join(dir, "out"), "a finished video");
  const [cmd, ...args] = make(dir, body, pace);
  const started = Date.now();
  const p = spawn(cmd, args, {
    env: { ...process.env, MEDIA_URL: `${url}/media`, UPLOAD_URL: `${url}/upload`, CALLBACK_URL: `${url}/callback`, JOB_TOKEN: "t", REPORT_UNTIL_MS: left ? String(started + left) : "" },
    stdio: ["ignore", "pipe", "inherit"],
    timeout: 45_000, killSignal: "SIGKILL", // a script that never gives up fails its test instead of hanging it
  });
  let out = "";
  p.stdout.on("data", (d) => (out += d));
  await new Promise((r) => p.once("close", r));
  return { out: out.trim(), took: Date.now() - started };
}

const NOWHERE = "http://127.0.0.1:9"; // refuses every connection
const SCRIPTS = [
  {
    name: "render", make: renderScript,
    deliver: `await putOutput(dir + "/out", 16); console.log(await report({ ok: true }));`,
    report: `console.log(await report({ ok: true }));`,
    download: `await download(env.MEDIA_URL, "t", dir + "/in"); console.log(await readFile(dir + "/in", "utf8"));`,
    once: `await download(env.MEDIA_URL, "t", dir + "/in").catch((e) => console.log(e.message));`,
    tries: 6,
  },
  {
    name: "transcription", make: python,
    deliver: `print(str(t.post(env["CALLBACK_URL"], "t", {"ok": True})).lower())`,
    report: `print(str(t.post(env["CALLBACK_URL"], "t", {"ok": True})).lower())`,
    download: `t.download(env["MEDIA_URL"], "t", dir + "/in"); print(open(dir + "/in").read())`,
    once: `
try: t.download(env["MEDIA_URL"], "t", dir + "/in")
except t.JobError as e: print(e)`,
    tries: 4,
  },
];

/** transcribe.py needs Python 3.10 (the image has 3.11; a Mac's own is older). */
const pythonWorks = spawnSync("python3", ["-c", "import sys; sys.exit(sys.version_info < (3, 10))"]).status === 0;

for (const s of SCRIPTS) {
  const skip = s.make === python && !pythonWorks && "needs python3 3.10 or newer";
  test(`${s.name}: waits for Era to come back, for the footage and for the result`, { skip }, async (t) => {
    const [first, second] = await Promise.all([era(t, 3), era(t, 3)]);
    const [got, sent] = await Promise.all([
      run(t, s.make, s.download, first.url, { left: 60_000, pace: 10 }),
      run(t, s.make, s.deliver, second.url, { left: 60_000, pace: 10 }),
    ]);
    assert.equal(got.out, "footage");
    assert.equal(first.seen.length, 4);
    assert.equal(sent.out, "true");
    assert.equal(second.seen.at(-1), "POST /callback");
  });

  test(`${s.name}: gives up in time to say so before it's stopped`, { skip }, async (t) => {
    const { out, took } = await run(t, s.make, s.report, NOWHERE, { left: 3000 });
    assert.equal(out, "false");
    assert.ok(took >= 2900 && took < 12_000, `${took} ms`);
  });

  test(`${s.name}: without REPORT_UNTIL_MS, the usual few tries and no more`, { skip }, async (t) => {
    const [first, second] = await Promise.all([era(t, 99), era(t, 99)]);
    const [got, sent] = await Promise.all([run(t, s.make, s.once, first.url, { pace: 100 }), run(t, s.make, s.report, second.url, { pace: 100 })]);
    assert.match(got.out, /couldn't be downloaded/);
    assert.equal(first.seen.length, 1);
    assert.equal(sent.out, "false");
    assert.equal(second.seen.length, s.tries);
  });
}

test("render: a video that can't be uploaded is tried again only on Docker, and says it wasn't delivered", async (t) => {
  const body = `await putOutput(dir + "/out", 16).catch((e) => console.log(e instanceof JobError, e.undelivered, e.message));`;
  const [docker, modal] = await Promise.all([era(t, 99), era(t, 99)]);
  const [there, here] = await Promise.all([run(t, renderScript, body, docker.url, { left: 2500 }), run(t, renderScript, body, modal.url, {})]);
  assert.match(there.out, /^true true .*couldn't be uploaded \(HTTP 502\)/);
  assert.ok(docker.seen.length >= 2);
  assert.match(here.out, /couldn't be uploaded \(HTTP 502\)/);
  assert.equal(modal.seen.length, 1);
});
