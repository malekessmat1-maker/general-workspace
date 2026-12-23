import { statfs } from "node:fs/promises";
import http from "node:http";
import { dockerClient } from "./docker.mjs";
import { abnormalEnd, containerSpec, INTERRUPTED, loadConfig, validateJob } from "./jobs.mjs";
import { verifyRequest } from "./sign.mjs";
import { jobStore } from "./store.mjs";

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
 *
 * Every accepted job is on disk (store.mjs) until it's over and Era knows how it ended, so a restart loses
 * nothing: running jobs are picked up again, waiting ones stay queued, and Era is told about the rest.
 */

const config = loadConfig();
const docker = dockerClient();
const store = jobStore(config.jobsDir);
const MAX_BODY = 72 * 1024 * 1024;
const TICK_MS = 5_000;
/** A queued job needs at least this long (or half its timeout, if shorter) before its deadline to be worth starting. */
const MIN_RUN_MS = 5 * 60_000;
/** How long Era is told about a failed job for, if it can't be reached. After a day its own sweep has closed the job. */
const REPORT_FOR_MS = 24 * 3600_000;

/**
 * name -> { record, container, running?, timedOut?, stopped?, noSpace?, reporting? }: every job that isn't completely over.
 * `record` is what's on disk: { version, job: { name, kind, env, timeoutSeconds }, acceptedAt, deadline,
 * state: "queued"|"running"|"ended", detail?, error? }.
 */
const jobs = new Map();
const queue = [];
/** Recently finished jobs, for status: name -> detail (the last 500). */
const finished = new Map();
const nonces = new Map();
/** Containers Docker couldn't remove (each may hold gigabytes of work files): tried again at every tick. */
const leftovers = new Set();
/** Is the disk nearly full? No job starts then. */
let diskFull = false;

const log = (msg, extra = {}) => console.log(JSON.stringify({ t: new Date().toISOString(), msg, ...extra }));
const problem = (msg, job) => (err) => log(msg, { job, error: String(err?.message ?? err).slice(0, 300) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const running = () => [...jobs.values()].filter((e) => e.running).length;

function dequeue(entry) {
  const i = queue.indexOf(entry);
  if (i >= 0) queue.splice(i, 1);
  return i >= 0;
}

async function discard(container, job) {
  try {
    await docker.remove(container);
    leftovers.delete(container);
  } catch (err) {
    if (!leftovers.has(container)) problem("couldn't remove a job's container; still trying", job)(err);
    leftovers.add(container);
  }
}

/** One try at telling Era a job failed. True once Era has answered: a refusal means it already has a result (the token works once). */
async function reportFailure({ env }, error) {
  try {
    const res = await fetch(env.CALLBACK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.JOB_TOKEN}` },
      body: JSON.stringify({ ok: false, error }),
      signal: AbortSignal.timeout(30_000),
    });
    return res.ok || (res.status >= 400 && res.status < 500 && res.status !== 429);
  } catch {
    return false;
  }
}

/**
 * A job is over. How it ended goes to disk first, then its container and files go, then Era is told (`error`) for as
 * long as that takes. Never rejects.
 */
async function settle(entry, detail, error) {
  const { record } = entry;
  const { name } = record.job;
  Object.assign(record, { state: "ended", detail, error });
  await store.save(record).catch(problem("couldn't save a job's end", name));
  if (entry.container) await discard(entry.container, name);
  await store.removeInputs(name).catch(problem("couldn't remove a job's files", name));
  finished.delete(name);
  finished.set(name, detail);
  if (finished.size > 500) finished.delete(finished.keys().next().value);
  Object.assign(entry, { running: false, reporting: true });
  log("job finished", { job: name, detail });
  pump();

  // Era stopping the job, or sending it again, ends this too: the entry is no longer the one in `jobs`.
  const current = () => jobs.get(name) === entry;
  for (let i = 0; error && current(); i++) {
    if (await reportFailure(record.job, error)) break;
    if (Date.now() > record.acceptedAt + REPORT_FOR_MS) {
      log("callback failed", { job: name });
      break;
    }
    if (i === 3) log("Era can't be reached; still trying", { job: name });
    await sleep(Math.min(60_000, 2000 * 2 ** i));
  }
  if (!current()) return;
  jobs.delete(name);
  await store.remove(name).catch(problem("couldn't remove a job's record", name));
}

/** Follows a started job to its end. */
async function follow(entry) {
  const { exitCode, oom } = await docker.ended(entry.container);
  const { stopped, timedOut, noSpace } = entry;
  const detail = stopped ? "stopped" : timedOut ? "timed out" : noSpace ? "out of disk space" : exitCode === null ? "container gone" : `exit ${exitCode}`;
  await settle(entry, detail, abnormalEnd({ timedOut, stopped, noSpace, exitCode, oom }));
}

async function launch(entry) {
  const { record } = entry;
  const { job } = record;
  const container = `era-box-${job.name}`;
  entry.running = true;
  try {
    await docker.remove(container); // one that was created but never started, if the runner stopped right then
    leftovers.delete(container);
    entry.container = container; // so that it's removed even if Docker takes too long to answer
    entry.container = (await docker.create(container, containerSpec(job, config, store.inputs(job.name), record.deadline))).Id;
    record.state = "running";
    await store.save(record);
    if (!entry.stopped) await docker.start(entry.container);
  } catch (err) {
    problem("job failed to start", job.name)(err);
    return settle(entry, "failed to start", entry.stopped ? null : "The job couldn't be started. Try again.");
  }
  if (entry.stopped) return settle(entry, "stopped", null); // stopped while it was being set up
  log("job started", { job: job.name, kind: job.kind });
  return follow(entry);
}

/** Drops queued jobs whose deadline has (nearly) passed while they waited, and tells Era. */
function expireQueued() {
  for (const entry of [...queue]) {
    const { deadline, job } = entry.record;
    if (deadline - Date.now() >= Math.min(MIN_RUN_MS, (job.timeoutSeconds * 1000) / 2)) continue;
    dequeue(entry);
    void settle(entry, "expired in queue", "Era is busy right now, so this job couldn't start in time. Try again in a few minutes.");
  }
}

/** Starts queued jobs, oldest first, while there's room. */
function pump() {
  expireQueued();
  while (queue.length && !diskFull && running() < config.maxJobs) void launch(queue.shift());
}

/** Looks at the free space where jobs work: on Docker's disk (this container's own root is on it), and where their inputs are. */
async function checkDisk() {
  if (config.scratch !== "disk") return;
  let free;
  try {
    free = await Promise.all(["/", config.jobsDir].map((where) => statfs(where).then((s) => s.bavail * s.bsize)));
  } catch (err) {
    return problem("couldn't check the disk")(err);
  }
  const full = Math.min(...free) < config.minFree;
  if (full !== diskFull) log(full ? "the disk is nearly full: no job starts until there's space" : "there's disk space again");
  diskFull = full;
}

/** Stops the newest job when the disk is nearly full: one at a time, so the others (and the host) can carry on. */
function makeSpace() {
  const working = [...jobs.values()].filter((e) => e.running && e.container);
  if (!working.length || working.some((e) => e.stopped || e.timedOut)) return; // one is on its way out already
  const entry = working.find((e) => e.noSpace) ?? working.at(-1);
  if (!entry.noSpace) log("job stopped to free disk space", { job: entry.record.job.name });
  entry.noSpace = true;
  void docker.kill(entry.container).catch(() => undefined);
}

/** Kills jobs past their deadline (by the clock, so it holds after the machine slept), then starts what can start. */
async function tick() {
  await checkDisk();
  for (const entry of jobs.values()) {
    if (!entry.running || !entry.container || Date.now() < entry.record.deadline) continue;
    if (!entry.timedOut) log("job timed out", { job: entry.record.job.name });
    entry.timedOut = true;
    void docker.kill(entry.container).catch(() => undefined); // again at the next tick if it's still there
  }
  if (diskFull) makeSpace();
  for (const container of leftovers) void discard(container);
  pump();
}

/** Carries on from where an earlier run of the runner stopped (an update, a crash, or the machine restarting). */
async function recover() {
  const containers = new Map((await docker.listByLabel("era-box=1")).map((c) => [c.Labels["era-box.job"], c]));
  const left = (await store.load()).sort((a, b) => (a.record?.acceptedAt ?? 0) - (b.record?.acceptedAt ?? 0));
  const count = { running: 0, queued: 0, ended: 0 };
  for (const { name, record } of left) {
    if (!record) {
      await store.remove(name).catch(problem("couldn't remove old files", name));
      continue;
    }
    const container = containers.get(name);
    containers.delete(name);
    const entry = { record, container: container?.Id ?? null };
    jobs.set(name, entry);
    if (record.state === "ended") {
      count.ended++;
      void settle(entry, record.detail, record.error);
    } else if (record.state === "queued" || container?.State === "created") {
      count.queued++;
      record.state = "queued";
      queue.push(entry);
    } else if (container) {
      count.running++;
      entry.running = true;
      void follow(entry); // still running, or it ended while the runner was away
    } else {
      count.ended++;
      void settle(entry, "container gone", INTERRUPTED);
    }
  }
  for (const c of containers.values()) await discard(c.Id, c.Labels["era-box.job"]);
  if (left.length || containers.size) log("carried on after a restart", { ...count, removedContainers: containers.size });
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
  if (entry && !entry.reporting) return { name, state: entry.running ? "running" : "queued" };
  return finished.has(name) ? { name, state: "finished", detail: finished.get(name) } : { name, state: "unknown" };
}

/** Takes a job on: once this answers 202, the job is on disk. */
async function accept({ files, ...job }, res) {
  const known = jobs.get(job.name);
  if (known && !known.reporting) return send(res, 200, stateOf(job.name)); // a retried request: already accepted
  const active = [...jobs.values()].filter((e) => !e.reporting).length; // also the ones still being stored
  if (active >= config.maxJobs + config.maxQueue) return send(res, 503, { error: "Era Box queue is full" });
  if (diskFull) return send(res, 503, { error: "Era Box is out of disk space" });
  const now = Date.now();
  const entry = { record: { version: 1, job, acceptedAt: now, deadline: now + job.timeoutSeconds * 1000, state: "queued" }, container: null };
  jobs.set(job.name, entry);
  try {
    await store.create(entry.record, files);
  } catch (err) {
    problem("couldn't store a job", job.name)(err);
    jobs.delete(job.name);
    await store.remove(job.name).catch(() => undefined);
    return send(res, 503, { error: "Era Box couldn't store the job" });
  }
  if (entry.stopped) {
    void settle(entry, "stopped", null);
  } else {
    queue.push(entry);
    log("job accepted", { job: job.name, queued: queue.length, running: running() });
    pump();
  }
  return send(res, 202, stateOf(job.name));
}

async function stop(name) {
  const entry = jobs.get(name);
  if (!entry) return;
  entry.stopped = true;
  if (entry.reporting) {
    jobs.delete(name); // Era has its answer: nothing left to tell it
    await store.remove(name).catch(problem("couldn't remove a job's record", name));
  } else if (dequeue(entry)) {
    void settle(entry, "stopped", null);
  } else if (entry.container) {
    await docker.kill(entry.container).catch(() => undefined);
  }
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
    return accept(job, res);
  }

  const match = /^\/v1\/jobs\/((?:render|transcribe)-[A-Za-z0-9-]{1,100})$/.exec(url.pathname);
  if (match && req.method === "GET") return send(res, 200, stateOf(match[1]));
  if (match && req.method === "DELETE") {
    await stop(match[1]);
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
  await store.init();
  await checkDisk();
  await recover();
  await tick();
  setInterval(tick, TICK_MS).unref();
  const server = http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      if (!res.headersSent) send(res, err?.status ?? 500, { error: err?.status ? "request too large" : "internal error" });
      if (!err?.status) log("request failed", { error: String(err?.message ?? err).slice(0, 300) });
    });
  });
  server.requestTimeout = 120_000;
  server.listen(config.port, () => log("era-box runner listening", { port: config.port, image: config.image, maxJobs: config.maxJobs, scratch: config.scratch }));
  const shutdown = () => {
    log("shutting down"); // running jobs carry on in Docker; the next start picks everything up again (recover)
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
