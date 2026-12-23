import { spawn, type ChildProcess } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { signedHeaders } from "../src/lib/box/sign.ts";

/**
 * The Docker runner (box/runner/server.mjs) run for real against a stand-in for Docker (its API on a unix socket) and
 * one for Era (the callback URL): what happens to jobs when the runner restarts, or when Era can't be reached.
 */

const SECRET = "s".repeat(40);
const SERVER = fileURLToPath(new URL("../box/runner/server.mjs", import.meta.url));

type Container = { Id: string; name: string; job: string; status: "created" | "running" | "exited"; code: number; oom: boolean; env: string[] };
type Report = { job: string; body: { ok: boolean; error?: string } };

const listen = (server: http.Server | net.Server, where: string | number) =>
  new Promise<void>((resolve, reject) => server.once("error", reject).listen(where, resolve));
const portOf = (server: http.Server | net.Server) => (server.address() as net.AddressInfo).port;

async function until<T>(what: string, check: () => T | null | undefined | false | Promise<T | null | undefined | false>, ms = 15_000): Promise<T> {
  for (const end = Date.now() + ms; ; ) {
    const got = await check();
    if (got) return got;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}

async function bench(t: TestContext, defaults: Record<string, string> = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "erabox-"));
  const jobsDir = path.join(dir, "jobs");

  // Docker, as far as the runner uses it. A container runs until the test ends it.
  const containers = new Map<string, Container>();
  const waiting = new Map<string, (() => void)[]>();
  let created = 0;
  let stuck = 0; // how many removals Docker refuses
  const find = (ref: string) => [...containers.values()].find((c) => c.Id === ref || c.name === ref);
  const end = (c: Container, code: number, oom = false) => {
    Object.assign(c, { status: "exited", code, oom });
    waiting.get(c.Id)?.forEach((done) => done());
    waiting.delete(c.Id);
  };
  const docker = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const send = (status: number, data: unknown = {}) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
    const url = new URL(req.url ?? "/", "http://docker");
    if (url.pathname === "/_ping") return send(200);
    if (url.pathname.startsWith("/networks/")) return send(200, { Options: { "com.docker.network.bridge.name": "erabox0" } });
    if (url.pathname === "/containers/json") {
      return send(200, [...containers.values()].map((c) => ({ Id: c.Id, State: c.status, Labels: { "era-box": "1", "era-box.job": c.job } })));
    }
    if (url.pathname === "/containers/create") {
      const name = url.searchParams.get("name") ?? "";
      if (find(name)) return send(409, { message: "name in use" });
      const spec = JSON.parse(raw) as { Labels: Record<string, string>; Env: string[] };
      const c: Container = { Id: `id${++created}`, name, job: spec.Labels["era-box.job"], status: "created", code: 0, oom: false, env: spec.Env };
      containers.set(c.Id, c);
      return send(201, { Id: c.Id });
    }
    const [, ref, action] = /^\/containers\/([^/]+)(?:\/(\w+))?$/.exec(url.pathname) ?? [];
    const c = find(ref);
    if (!c) return send(404, { message: "no such container" });
    if (req.method === "DELETE") {
      if (url.searchParams.get("v") !== "1") return send(400, { message: "its work volume would stay behind" });
      if (stuck > 0 && stuck--) return send(500, { message: "device or resource busy" });
      containers.delete(c.Id);
      if (c.status === "running") end(c, 137);
      return send(204);
    }
    if (action === "start") c.status = "running";
    if (action === "kill" && c.status === "running") end(c, 137);
    if (action === "json") return send(200, { State: { Running: c.status === "running", ExitCode: c.code, OOMKilled: c.oom } });
    if (action === "wait" && c.status === "running") {
      waiting.set(c.Id, [...(waiting.get(c.Id) ?? []), () => send(200, { StatusCode: c.code })]);
      return;
    }
    return send(200);
  });
  await listen(docker, path.join(dir, "docker.sock"));

  // Era: takes each job's result once, or answers 502 while it's "down".
  const reports: Report[] = [];
  const era = { down: false, refused: 0 };
  const site = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (era.down) era.refused++;
    else reports.push({ job: (req.url ?? "").slice(1), body: JSON.parse(raw) });
    res.writeHead(era.down ? 502 : 200).end("{}");
  });
  await listen(site, 0);

  const free = net.createServer();
  await listen(free, 0);
  const port = portOf(free);
  await new Promise((r) => free.close(r));

  let runner: ChildProcess | null = null;
  let output = "";
  const call = async (method: "GET" | "POST" | "DELETE", route: string, body?: unknown) => {
    const text = body === undefined ? "" : JSON.stringify(body);
    const res = await fetch(`http://127.0.0.1:${port}${route}`, { method, headers: await signedHeaders(SECRET, method, route, text), body: text || undefined });
    return { status: res.status, data: (await res.json()) as { state?: string; detail?: string } };
  };
  const box = {
    jobsDir, reports, era, containers, end, call,
    created: () => created,
    refuseRemovals: (n: number) => (stuck = n),
    of: (job: string) => [...containers.values()].find((c) => c.job === job),
    async start(env: Record<string, string> = defaults) {
      const started = spawn(process.execPath, [SERVER], {
        env: { NODE_ENV: "test", PATH: process.env.PATH, ERA_BOX_SECRET: SECRET, PORT: String(port), ERA_BOX_JOBS_DIR: jobsDir, DOCKER_SOCKET: path.join(dir, "docker.sock"), ...env },
        stdio: ["ignore", "pipe", "pipe"],
      });
      runner = started;
      started.stdout.on("data", (d) => (output += d));
      started.stderr.on("data", (d) => (output += d));
      await until("the runner to listen", () => {
        if (started.exitCode !== null) throw new Error(`the runner stopped: ${output}`);
        return fetch(`http://127.0.0.1:${port}/healthz`).then((r) => r.ok, () => false);
      });
    },
    /** Stops the runner without a goodbye, as a crash or a power cut would. */
    async crash() {
      const gone = new Promise((r) => runner?.once("exit", r));
      runner?.kill("SIGKILL");
      await gone;
    },
    /** Changes a stored job, as if it had been taken on in other circumstances. */
    rewrite(name: string, change: Record<string, unknown>) {
      const file = path.join(jobsDir, name, "job.json");
      writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), ...change }));
    },
    async submit(id: string, expected = 202) {
      const name = `transcribe-${id}`;
      const url = `http://127.0.0.1:${portOf(site)}/${name}`;
      const { status } = await call("POST", "/v1/jobs", { name, kind: "transcribe", timeoutSeconds: 2640, files: [{ path: "words.json", data: "e30=" }], env: { MEDIA_URL: url, CALLBACK_URL: url, JOB_TOKEN: "t".repeat(30) } });
      assert.equal(status, expected);
      return name;
    },
    state: async (name: string) => (await call("GET", `/v1/jobs/${name}`)).data,
    started: (name: string) => until<Container>(`${name} to start`, () => [...containers.values()].find((c) => c.job === name && c.status === "running")),
    /** Nothing left behind: no container, no job directory. */
    clean: () => until("the job's files to go", () => containers.size === 0 && readdirSync(jobsDir).length === 0),
  };
  t.after(async () => {
    if (runner && runner.exitCode === null) await box.crash();
    docker.closeAllConnections();
    docker.close();
    site.closeAllConnections();
    site.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return box;
}

test("runner: a restart keeps running and waiting jobs", async (t) => {
  const box = await bench(t, { ERA_BOX_MAX_JOBS: "1" });
  await box.start();
  const [a, b, c] = [await box.submit("a"), await box.submit("b"), await box.submit("c")];
  const first = await box.started(a);

  await box.crash();
  await box.start();
  assert.equal((await box.state(a)).state, "running");
  assert.equal((await box.state(b)).state, "queued");
  assert.equal(box.of(a)?.Id, first.Id); // the same container, not started again

  box.end(first, 0); // it reported its own result
  const second = await box.started(b);
  assert.equal(readFileSync(path.join(box.jobsDir, b, "in", "words.json"), "utf8"), "{}"); // with its input files
  assert.equal(box.of(c), undefined); // still one at a time, in the order they came
  box.end(second, 137, true);
  box.end(await box.started(c), 0);
  await box.clean();
  assert.equal(box.created(), 3);
  assert.deepEqual(box.reports.map((r) => r.job), [b]);
  assert.match(box.reports[0].body.error ?? "", /ran out of memory/);
});

test("runner: jobs that were cut off while it was away are reported, finished ones are not", async (t) => {
  const box = await bench(t, { ERA_BOX_MAX_JOBS: "4" });
  await box.start();
  const [cut, gone, done, late] = [await box.submit("cut"), await box.submit("gone"), await box.submit("done"), await box.submit("late")];
  for (const name of [cut, gone, done, late]) await box.started(name);

  await box.crash();
  box.end(box.of(cut)!, 255); // the machine lost power
  box.containers.delete(box.of(gone)!.Id);
  box.end(box.of(done)!, 0);
  box.end(box.of(late)!, 4); // finished, but never got through to Era
  await box.start();
  await box.clean();
  const told = Object.fromEntries(box.reports.map((r) => [r.job, r.body.error ?? ""]));
  assert.deepEqual(Object.keys(told).sort(), [cut, gone, late].sort());
  assert.match(told[cut], /interrupted/);
  assert.match(told[gone], /interrupted/);
  assert.match(told[late], /couldn't be sent/);
});

test("runner: keeps telling Era about a failed job until it gets through, also after a restart", async (t) => {
  const box = await bench(t);
  await box.start();
  box.era.down = true;
  const name = await box.submit("a");
  box.end(await box.started(name), 139);
  await until("a first try", () => box.era.refused > 0);
  assert.deepEqual(await box.state(name), { name, state: "finished", detail: "exit 139" });
  assert.equal(box.containers.size, 0); // its container doesn't wait for Era

  await box.crash();
  const tries = box.era.refused;
  await box.start();
  await until("a try after the restart", () => box.era.refused > tries);
  box.era.down = false;
  await box.clean();
  assert.equal(box.reports.length, 1);
  assert.match(box.reports[0].body.error ?? "", /exit 139/);
});

test("runner: a job Era stops is never reported, whether it runs, waits or is being reported", async (t) => {
  const box = await bench(t, { ERA_BOX_MAX_JOBS: "1" });
  await box.start();
  const [a, b] = [await box.submit("a"), await box.submit("b")];
  await box.started(a);
  await box.call("DELETE", `/v1/jobs/${b}`);
  await box.call("DELETE", `/v1/jobs/${a}`);
  await box.clean();

  box.era.down = true;
  const c = await box.submit("c");
  box.end(await box.started(c), 1);
  await until("a first try", () => box.era.refused > 0);
  await box.call("DELETE", `/v1/jobs/${c}`);
  box.era.down = false;
  await box.clean();
  await new Promise((r) => setTimeout(r, 2500)); // past the next try
  assert.deepEqual(box.reports, []);
});

test("runner: files it can't remove don't keep it from starting", { skip: process.getuid?.() === 0 }, async (t) => {
  const box = await bench(t);
  const stuck = path.join(box.jobsDir, "render-old", "work");
  mkdirSync(stuck, { recursive: true });
  writeFileSync(path.join(stuck, "frame.png"), "");
  chmodSync(stuck, 0o000);
  try {
    await box.start();
    box.end(await box.started(await box.submit("a")), 0);
    await until("the job to finish", async () => (await box.state("transcribe-a")).state === "finished");
  } finally {
    chmodSync(stuck, 0o700);
  }
});

test("runner: each job is told until when to keep trying to deliver its result", async (t) => {
  const box = await bench(t);
  await box.start();
  const { env } = await box.started(await box.submit("a"));
  const left = Number(env.find((e) => e.startsWith("REPORT_UNTIL_MS="))?.split("=")[1]) - Date.now();
  assert.ok(left > 2_550_000 && left <= 2_610_000, String(left)); // half a minute before the runner would kill it
});

test("runner: after a restart, a job past its deadline is stopped and one that never started is started", async (t) => {
  const box = await bench(t);
  await box.start();
  const [late, idle] = [await box.submit("late"), await box.submit("idle")];
  await box.started(late);
  const { Id } = await box.started(idle);
  await box.crash();
  box.rewrite(late, { deadline: Date.now() - 1000 }); // the machine slept through it
  box.of(idle)!.status = "created"; // the runner stopped between creating its container and starting it

  await box.start();
  await until("the late job to be reported", () => box.reports.length === 1);
  assert.equal(box.reports[0].job, late);
  assert.match(box.reports[0].body.error ?? "", /out of time/);
  const again = await box.started(idle);
  assert.notEqual(again.Id, Id);
  box.end(again, 0);
  await box.clean();
  assert.equal(box.reports.length, 1);
});

test("runner: a container Docker can't remove right away is removed later", async (t) => {
  const box = await bench(t);
  await box.start();
  const c = await box.started(await box.submit("a"));
  box.refuseRemovals(1);
  box.end(c, 0);
  await until("the job to finish", async () => (await box.state("transcribe-a")).state === "finished");
  assert.equal(box.containers.size, 1);
  await box.clean();
});

test("runner: jobs that arrive together don't get past the queue's limit", async (t) => {
  const box = await bench(t, { ERA_BOX_MAX_JOBS: "1", ERA_BOX_MAX_QUEUE: "2" });
  await box.start();
  const taken = await Promise.all(["a", "b", "c", "d", "e"].map((id) => box.submit(id).then(() => 1, () => 0)));
  assert.equal(taken.reduce<number>((n, one) => n + one, 0), 3);
});

test("runner: with the disk nearly full, the newest job makes way and nothing new starts", async (t) => {
  const box = await bench(t);
  await box.start();
  const [a, b] = [await box.submit("a"), await box.submit("b")];
  const c = await box.submit("c");
  await box.started(b);
  await box.crash();

  await box.start({ ERA_BOX_MIN_FREE: "999999g" });
  await until("a job to make way", () => box.reports.length > 0);
  assert.equal(box.reports[0].job, b);
  assert.match(box.reports[0].body.error ?? "", /out of space/);
  assert.equal((await box.state(a)).state, "running"); // one at a time: there may be space now
  assert.equal((await box.state(c)).state, "queued");
  await box.submit("d", 503);
  assert.equal(existsSync(path.join(box.jobsDir, "transcribe-d")), false);
});
