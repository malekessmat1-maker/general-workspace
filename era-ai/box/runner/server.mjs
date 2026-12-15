import { chmod, chown, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { dockerClient } from "./docker.mjs";
import { abnormalEnd, containerSpec, loadConfig, validateJob } from "./jobs.mjs";
import { verifyRequest } from "./sign.mjs";

/**
 * Era Box runner. The only component with the Docker socket. Era (the web app) sends it HMAC-signed job
 * requests over a private Docker network; it runs each job in a fresh, locked-down container from the
 * era-box image, at most ERA_BOX_MAX_JOBS at a time (the rest wait in a queue), and kills any job that
 * passes its deadline. See docs/era-box.md.
 *
 *   POST   /v1/jobs          start (or queue) a job            202 { name, state }
 *   GET    /v1/jobs/:name    a job's state                     200 { name, state, detail }
 *   DELETE /v1/jobs/:name    stop a job (Era's result is in)   200 { name, state }
 *   GET    /v1/image         is the era-box image there?       200 { ok, image, id, architecture }
 *   GET    /healthz          liveness (unsigned, says nothing) 200 { ok: true }
 */

const config = loadConfig();
const docker = dockerClient();
const MAX_BODY = 72 * 1024 * 1024;

/** name -> { job, state: "queued"|"running", deadline, containerId?, timer?, timedOut?, stopped? } */
const jobs = new Map();
const queue = [];
/** Recently finished jobs, for status: name -> { state: "finished", detail, at } (the last 500). */
const finished = new Map();
const nonces = new Map();

const log = (msg, extra = {}) => console.log(JSON.stringify({ t: new Date().toISOString(), msg, ...extra }));
const running = () => [...jobs.values()].filter((j) => j.state === "running").length;
const jobDir = (name) => path.join(config.jobsDir, name);

function remember(name, detail) {
  finished.set(name, { state: "finished", detail, at: Date.now() });
  if (finished.size > 500) finished.delete(finished.keys().next().value);
}

/** Tells Era a job ended without reporting (timeout, out of memory, crash). The job's one-time token makes this safe to repeat. */
async function reportFailure(job, error) {
  const url = job.env.CALLBACK_URL;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${job.env.JOB_TOKEN}` },
        body: JSON.stringify({ ok: false, error }),
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429)) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
  }
  log("callback failed", { job: job.name });
}

async function writeInputs(job) {
  const dir = jobDir(job.name);
  await rm(dir, { recursive: true, force: true });
  const input = path.join(dir, "in");
  await mkdir(input, { recursive: true, mode: 0o755 });
  await chmod(dir, 0o755);
  for (const f of job.files) {
    const dest = path.join(input, f.path);
    if (!dest.startsWith(`${input}/`)) throw new Error("bad path");
    await mkdir(path.dirname(dest), { recursive: true, mode: 0o755 });
    await writeFile(dest, f.content, { mode: 0o644 });
  }
  let scratch = null;
  if (config.scratch === "disk") {
    scratch = path.join(dir, "work");
    await mkdir(scratch, { mode: 0o700 });
    const [uid, gid] = config.user.split(":").map(Number);
    await chown(scratch, uid, gid ?? uid).catch(() => chmod(scratch, 0o777));
  }
  return { input, scratch };
}

async function finish(entry, exitCode) {
  const { job } = entry;
  clearTimeout(entry.timer);
  remember(job.name, entry.stopped ? "stopped" : entry.timedOut ? "timed out" : `exit ${exitCode}`);
  jobs.delete(job.name);
  await rm(jobDir(job.name), { recursive: true, force: true }).catch(() => undefined);
  const reason = abnormalEnd({ timedOut: entry.timedOut, stopped: entry.stopped, exitCode });
  log("job finished", { job: job.name, exitCode, timedOut: Boolean(entry.timedOut), stopped: Boolean(entry.stopped) });
  pump();
  if (reason) await reportFailure(job, reason);
}

async function launch(entry) {
  const { job } = entry;
  entry.state = "running";
  try {
    const { input, scratch } = await writeInputs(job);
    const created = await docker.create(`era-box-${job.name}`, containerSpec(job, config, input, scratch));
    entry.containerId = created.Id;
    const exited = docker.wait(created.Id);
    await docker.start(created.Id);
    if (entry.stopped) void docker.kill(created.Id).catch(() => undefined); // stopped while it was being set up
    entry.timer = setTimeout(() => {
      entry.timedOut = true;
      log("job timed out", { job: job.name });
      void docker.kill(created.Id).catch(() => undefined);
    }, Math.max(1000, entry.deadline - Date.now()));
    log("job started", { job: job.name, kind: job.kind });
    exited.then((r) => finish(entry, r?.StatusCode ?? -1), () => finish(entry, -1));
  } catch (err) {
    log("job failed to start", { job: job.name, error: String(err?.message ?? err).slice(0, 300) });
    if (entry.containerId) await docker.remove(entry.containerId).catch(() => undefined);
    entry.containerId = null;
    clearTimeout(entry.timer);
    jobs.delete(job.name);
    await rm(jobDir(job.name), { recursive: true, force: true }).catch(() => undefined);
    remember(job.name, "failed to start");
    pump();
    if (!entry.stopped) await reportFailure(job, "The job couldn't be started. Try again.");
  }
}

/** A queued job needs at least this long (or half its timeout, if shorter) before its deadline to be worth starting. */
const MIN_RUN_MS = 5 * 60_000;

/** Drops queued jobs whose deadline has (nearly) passed while they waited, and tells Era. */
function expireQueued() {
  for (const entry of [...queue]) {
    if (entry.deadline - Date.now() >= Math.min(MIN_RUN_MS, (entry.job.timeoutSeconds * 1000) / 2)) continue;
    queue.splice(queue.indexOf(entry), 1);
    jobs.delete(entry.job.name);
    remember(entry.job.name, "expired in queue");
    log("job expired in queue", { job: entry.job.name });
    void reportFailure(entry.job, "Era is busy right now, so this job couldn't start in time. Try again in a few minutes.");
  }
}

/** Starts queued jobs, oldest first, while there's room. */
function pump() {
  expireQueued();
  while (queue.length && running() < config.maxJobs) void launch(queue.shift());
}

/** Removes containers and inputs left by an earlier run of the runner (a crash or restart). */
async function cleanupLeftovers() {
  const left = await docker.listByLabel("era-box=1");
  for (const c of left) await docker.remove(c.Id).catch(() => undefined);
  await mkdir(config.jobsDir, { recursive: true, mode: 0o700 });
  for (const name of await readdir(config.jobsDir)) await rm(path.join(config.jobsDir, name), { recursive: true, force: true });
  if (left.length) log("removed leftover job containers", { count: left.length });
}

// ── HTTP ────────────────────────────────────────────────────────────────────

const send = (res, status, body) => {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function stateOf(name) {
  const entry = jobs.get(name);
  if (entry) return { name, state: entry.state };
  const done = finished.get(name);
  return done ? { name, state: "finished", detail: done.detail } : { name, state: "unknown" };
}

async function handle(req, res) {
  const url = new URL(req.url ?? "/", "http://runner");
  if (req.method === "GET" && url.pathname === "/healthz") return send(res, 200, { ok: true });
  const body = await readBody(req);
  const why = verifyRequest(config.secret, req.method ?? "GET", url.pathname + url.search, req.headers, body, nonces);
  if (why) {
    log("refused request", { reason: why, path: url.pathname });
    return send(res, 401, { error: "unauthorised" });
  }

  if (req.method === "POST" && url.pathname === "/v1/jobs") {
    let parsed;
    try {
      parsed = JSON.parse(body.toString("utf8"));
    } catch {
      return send(res, 400, { error: "invalid JSON" });
    }
    const { job, error } = validateJob(parsed, config);
    if (error) return send(res, 400, { error });
    if (jobs.has(job.name)) return send(res, 200, stateOf(job.name)); // a retried request: already accepted
    if (running() >= config.maxJobs && queue.length >= config.maxQueue) return send(res, 503, { error: "Era Box queue is full" });
    const entry = { job, state: "queued", deadline: Date.now() + job.timeoutSeconds * 1000 };
    jobs.set(job.name, entry);
    queue.push(entry);
    log("job accepted", { job: job.name, queued: queue.length, running: running() });
    pump();
    return send(res, 202, stateOf(job.name));
  }

  const match = /^\/v1\/jobs\/((?:render|transcribe)-[A-Za-z0-9-]{1,100})$/.exec(url.pathname);
  if (match && req.method === "GET") return send(res, 200, stateOf(match[1]));
  if (match && req.method === "DELETE") {
    const entry = jobs.get(match[1]);
    if (entry) {
      entry.stopped = true;
      if (entry.state === "queued") {
        queue.splice(queue.indexOf(entry), 1);
        jobs.delete(match[1]);
        remember(match[1], "stopped");
      } else if (entry.containerId) {
        await docker.kill(entry.containerId).catch(() => undefined);
      }
    }
    return send(res, 200, stateOf(match[1]));
  }

  if (req.method === "GET" && url.pathname === "/v1/image") {
    try {
      const img = await docker.inspectImage(config.image);
      return send(res, 200, { ok: true, image: config.image, id: img.Id, architecture: img.Architecture, created: img.Created });
    } catch (err) {
      return send(res, 200, { ok: false, image: config.image, error: String(err?.message ?? err).slice(0, 200) });
    }
  }
  return send(res, 404, { error: "not found" });
}

async function main() {
  await docker.ping();
  await docker.ensureNetwork(config.network, config.subnet, config.bridge);
  await cleanupLeftovers();
  setInterval(pump, 30_000).unref();
  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      if (!res.headersSent) send(res, err?.status ?? 500, { error: err?.status ? "request too large" : "internal error" });
      if (!err?.status) log("request failed", { error: String(err?.message ?? err).slice(0, 300) });
    });
  });
  server.requestTimeout = 120_000;
  server.listen(config.port, () => log("era-box runner listening", { port: config.port, image: config.image, maxJobs: config.maxJobs, scratch: config.scratch }));
  const shutdown = () => {
    log("shutting down");
    server.close();
    // Jobs keep running in Docker; the next start removes them (cleanupLeftovers) and Era's sweep fails them.
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
