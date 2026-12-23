import path from "node:path";

/**
 * The runner's settings, job validation and container spec (pure functions; tests/box.test.ts covers them).
 * Everything a job may set is listed here: anything else in a request is refused.
 */

const KINDS = ["render", "transcribe"];

/** The only environment a job's request may set. The runner adds WORK_DIR, HOME, TMPDIR, SPEC_PATH, VCPUS itself. */
export const JOB_ENV = {
  render: ["MEDIA_URL", "CALLBACK_URL", "PROGRESS_URL", "JOB_TOKEN", "UPLOAD_URL", "UPLOAD_KEY", "UPLOAD_CONTENT_TYPE"],
  transcribe: ["MEDIA_URL", "CALLBACK_URL", "JOB_TOKEN", "MAX_SECONDS"],
};
const URL_ENV = new Set(["MEDIA_URL", "CALLBACK_URL", "PROGRESS_URL", "UPLOAD_URL"]);
const REQUIRED_ENV = { render: ["CALLBACK_URL", "JOB_TOKEN", "UPLOAD_URL", "UPLOAD_KEY"], transcribe: ["MEDIA_URL", "CALLBACK_URL", "JOB_TOKEN"] };

export const MAX_FILES = 64;
export const MAX_FILE_BYTES = 32 * 1024 * 1024;
export const MAX_INPUT_BYTES = 48 * 1024 * 1024;

const num = (v, fallback, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : fallback;
};

/** Parses "6g", "512m", "1073741824" into bytes. */
export function bytes(value, fallback) {
  const m = /^(\d+(?:\.\d+)?)\s*([kmg]?)b?$/i.exec(String(value ?? "").trim());
  if (!m) return fallback;
  const mult = { "": 1, k: 1024, m: 1024 ** 2, g: 1024 ** 3 }[m[2].toLowerCase()];
  return Math.floor(Number(m[1]) * mult);
}

export function loadConfig(env = process.env) {
  const secret = env.ERA_BOX_SECRET ?? "";
  if (secret.length < 32) throw new Error("ERA_BOX_SECRET must be set (at least 32 characters)");
  const jobsDir = env.ERA_BOX_JOBS_DIR || "/var/lib/era-box/jobs";
  if (!path.isAbsolute(jobsDir)) throw new Error("ERA_BOX_JOBS_DIR must be an absolute path (the same on the host and in the runner)");
  const scratch = (env.ERA_BOX_SCRATCH || "disk").toLowerCase();
  if (scratch !== "tmpfs" && scratch !== "disk") throw new Error('ERA_BOX_SCRATCH must be "tmpfs" or "disk"');
  const limits = (kind, cpus, mem) => ({
    cpus: num(env[`ERA_BOX_${kind}_CPUS`], cpus, 0.5, 64),
    memory: bytes(env[`ERA_BOX_${kind}_MEMORY`], mem),
  });
  return {
    secret,
    port: num(env.PORT, 8080, 1, 65535),
    image: env.ERA_BOX_IMAGE || "era-box:latest",
    jobsDir,
    network: env.ERA_BOX_NETWORK || "era-box-jobs",
    subnet: env.ERA_BOX_SUBNET || "172.31.250.0/24",
    bridge: env.ERA_BOX_BRIDGE || "erabox0",
    dns: (env.ERA_BOX_DNS ?? "1.1.1.1,8.8.8.8").split(",").map((s) => s.trim()).filter(Boolean),
    hostAliases: (env.ERA_BOX_HOST_ALIASES ?? "").split(",").map((s) => s.trim()).filter((s) => /^[a-z0-9.-]{1,253}$/i.test(s)),
    maxJobs: num(env.ERA_BOX_MAX_JOBS, 2, 1, 64),
    maxQueue: num(env.ERA_BOX_MAX_QUEUE, 20, 0, 1000),
    maxTimeoutSeconds: num(env.ERA_BOX_MAX_TIMEOUT, 45 * 60, 60, 6 * 3600),
    pids: num(env.ERA_BOX_PIDS, 1024, 64, 65536),
    shm: bytes(env.ERA_BOX_SHM, 1024 ** 3),
    scratch,
    scratchSize: bytes(env.ERA_BOX_SCRATCH_SIZE, 0),
    minFree: bytes(env.ERA_BOX_MIN_FREE, 5 * 1024 ** 3),
    user: env.ERA_BOX_USER || "10001:10001",
    // Arabic speech needs up to 4.7 GB (the medium model on top of the small one); English about 3.
    limits: { render: limits("RENDER", 3, 6 * 1024 ** 3), transcribe: limits("TRANSCRIBE", 2, 6 * 1024 ** 3) },
  };
}

const NAME = /^(render|transcribe)-[A-Za-z0-9-]{1,100}$/;
const FILE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9_.-]{0,100}(\/[A-Za-z0-9_-][A-Za-z0-9_.-]{0,100}){0,3}$/;

/** Checks one job request; returns { job } or { error }. Decodes the files. */
export function validateJob(body, config) {
  if (!body || typeof body !== "object") return { error: "body must be a JSON object" };
  const { name, kind, files = [], env = {}, timeoutSeconds } = body;
  if (!KINDS.includes(kind)) return { error: "kind must be render or transcribe" };
  if (typeof name !== "string" || !NAME.test(name) || !name.startsWith(`${kind}-`)) return { error: "invalid job name" };
  const timeout = Number(timeoutSeconds);
  if (!Number.isInteger(timeout) || timeout < 60 || timeout > config.maxTimeoutSeconds) return { error: `timeoutSeconds must be 60..${config.maxTimeoutSeconds}` };

  if (!env || typeof env !== "object" || Array.isArray(env)) return { error: "env must be an object" };
  const allowed = JOB_ENV[kind];
  const cleanEnv = {};
  for (const [k, v] of Object.entries(env)) {
    if (!allowed.includes(k)) return { error: `env ${k.slice(0, 40)} is not allowed for ${kind}` };
    if (typeof v !== "string" || v.length > 4096 || /[\0\n\r]/.test(v)) return { error: `env ${k} must be a short single-line string` };
    if (URL_ENV.has(k) && !/^https?:\/\/[^\s]+$/.test(v)) return { error: `env ${k} must be an http(s) URL` };
    cleanEnv[k] = v;
  }
  for (const k of REQUIRED_ENV[kind]) if (!cleanEnv[k]) return { error: `env ${k} is required for ${kind}` };

  if (!Array.isArray(files) || files.length > MAX_FILES) return { error: `files must be an array of at most ${MAX_FILES}` };
  const decoded = [];
  let total = 0;
  const seen = new Set();
  for (const f of files) {
    if (!f || typeof f.path !== "string" || typeof f.data !== "string") return { error: "each file needs path and data (base64)" };
    if (!FILE_PATH.test(f.path) || f.path.split("/").some((p) => p === "." || p === "..") || seen.has(f.path)) return { error: `invalid file path ${f.path.slice(0, 60)}` };
    seen.add(f.path);
    const content = Buffer.from(f.data, "base64");
    if (content.length > MAX_FILE_BYTES) return { error: `file ${f.path} is too large` };
    total += content.length;
    if (total > MAX_INPUT_BYTES) return { error: "the job's files are too large" };
    decoded.push({ path: f.path, content });
  }
  if (kind === "render" && !seen.has("spec.json")) return { error: "a render needs spec.json" };
  return { job: { name, kind, env: cleanEnv, files: decoded, timeoutSeconds: timeout } };
}

/**
 * The container for one job: a fresh era-box container with a read-only root, a scratch work dir, no
 * capabilities, no privilege escalation, a non-root user, CPU/memory/pids limits, the job's inputs mounted
 * read-only at /job, and the isolated jobs network. Nothing else from the host or the runner goes in.
 *
 * The scratch dir is a Docker volume of its own ("disk"), or memory ("tmpfs", which counts against the memory
 * limit). Docker gives the volume the ownership of the image's /work, so the job can write to it, and deletes it
 * with the container: the runner has no capabilities, so it couldn't delete a job's files itself. It has no size limit
 * of its own; the runner stops jobs before they fill the disk (ERA_BOX_MIN_FREE).
 *
 * `deadline`: when the runner will kill the job. If Era can't be reached when it finishes, it keeps trying to hand over
 * its result until shortly before then (REPORT_UNTIL_MS), and ends with NOT_DELIVERED if that never works.
 */
export function containerSpec(job, config, inputDir, deadline = 0) {
  const { cpus, memory } = config.limits[job.kind];
  const [uid, gid] = config.user.split(":");
  const scratchBytes = config.scratchSize || memory;
  const tmpfs = { "/tmp": `rw,nosuid,nodev,size=${512 * 1024 ** 2},mode=1777` };
  if (config.scratch === "tmpfs") tmpfs["/work"] = `rw,nosuid,nodev,size=${scratchBytes},uid=${uid},gid=${gid ?? uid},mode=0700`;
  const env = {
    ...job.env,
    WORK_DIR: "/work/run",
    HOME: "/work",
    TMPDIR: "/work/tmp", // big temporary files (downloaded footage) go to the scratch space, not the small /tmp
    VCPUS: String(Math.max(1, Math.floor(cpus))),
    ...(deadline ? { REPORT_UNTIL_MS: String(deadline - 30_000) } : {}),
    ...(job.kind === "render" ? { SPEC_PATH: "/job/spec.json", BUNDLE_COPY: "1" } : { WHISPER_THREADS: String(Math.max(1, Math.floor(cpus))) }),
  };
  return {
    Image: config.image,
    Cmd: [job.kind],
    User: config.user,
    WorkingDir: "/work",
    Env: Object.entries(env).map(([k, v]) => `${k}=${v}`),
    Labels: { "era-box": "1", "era-box.job": job.name, "era-box.kind": job.kind },
    NetworkDisabled: false,
    HostConfig: {
      AutoRemove: false, // the runner removes it once it knows how the job ended, even if that was while it was away
      Init: true, // reaps Chrome's and ffmpeg's children
      ReadonlyRootfs: true,
      Tmpfs: tmpfs,
      Binds: [`${inputDir}:/job:ro`],
      Mounts: config.scratch === "disk" ? [{ Type: "volume", Target: "/work" }] : [],
      CapDrop: ["ALL"],
      SecurityOpt: ["no-new-privileges:true"],
      Privileged: false,
      NanoCpus: Math.round(cpus * 1e9),
      Memory: memory,
      MemorySwap: memory, // no swap
      PidsLimit: config.pids,
      ShmSize: config.shm,
      NetworkMode: config.network,
      Dns: config.dns,
      ExtraHosts: config.hostAliases.map((h) => `${h}:host-gateway`),
      IpcMode: "private",
      PidMode: "",
      LogConfig: { Type: "json-file", Config: { "max-size": "10m", "max-file": "1" } },
    },
  };
}

/** The job's own exit code for "finished, but Era never answered" (render.mjs, transcribe.py). */
export const NOT_DELIVERED = 4;
export const INTERRUPTED = "The job was interrupted before it finished. Try again.";

/**
 * A one-line reason for a job that ended without reporting itself, or null when it should have reported.
 * `oom`: whether Docker saw the job run out of memory (undefined when unknown).
 */
export function abnormalEnd({ timedOut, stopped, noSpace, exitCode, oom }) {
  if (stopped || exitCode === 0) return null; // Era stopped it, or it reported its own result
  if (timedOut) return "The job ran out of time and was stopped. Try again.";
  if (noSpace) return "Era ran out of space for this job and stopped it. Try again in a few minutes, or with shorter footage.";
  // Usually already reported (a second report is refused: the token works once), but a crash before reporting exits 1 too.
  if (exitCode === 1) return "The job failed. Try again in a minute.";
  if (exitCode === NOT_DELIVERED) return "The job finished, but its result couldn't be sent. Try again.";
  if (exitCode === 137 && oom !== false) return "The job ran out of memory and was stopped. Try a shorter video.";
  // Killed by something else (Docker or the machine shutting down: 137, 143, or 255 after a crash), or gone.
  if (exitCode === null || exitCode === 137 || exitCode === 143 || exitCode === 255) return INTERRUPTED;
  return `The job stopped unexpectedly (exit ${exitCode}).`;
}
