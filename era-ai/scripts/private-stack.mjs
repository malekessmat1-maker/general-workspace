#!/usr/bin/env node
/**
 * The whole private test stack on this one computer: a local Convex database, the Genesis engine and Era's website.
 * Everything listens on 127.0.0.1 only. No cloud account, no tunnel, no paid service, no production data.
 *
 *   node scripts/private-stack.mjs start  [--prod]     start (or repair) everything; --prod serves a built website
 *   node scripts/private-stack.mjs stop                stop everything, gently
 *   node scripts/private-stack.mjs status              what is running
 *   node scripts/private-stack.mjs code EMAIL          the latest sign-up code for an address (local log)
 *   node scripts/private-stack.mjs restart-engine      restart only the engine (unfinished edits can be continued)
 *
 * Settings (environment):
 *   ERA_STACK_HOME    where data, logs and generated keys live        (default ~/.era-private)
 *   EPOCH_DIR         the Epoch repository with the Genesis engine    (required for the engine)
 *   CONVEX_BACKEND    path of the convex-local-backend program        (required; from Convex's GitHub releases)
 *   GENESIS_MODELS    speech models folder                            (required for transcription)
 *   GENESIS_FLAGS     engine flags                                    (default: January's 47, the list of the engine's tools/january/switches.py)
 *   GENESIS_RATERS    who may vote on /genesis/vote: "*=owner" on a computer only its owner uses; the pairs lie in <home>/genesis/blind
 *   GENESIS_LLM_GPU_LAYERS (-1: the language model on Metal or CUDA), GENESIS_LLM_FREE_MB (how much memory must be free for it)
 *   ERA_PORT / GENESIS_PORT / CONVEX_PORT                             (3100 / 8123 / 3210)
 */
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOME = path.resolve(process.env.ERA_STACK_HOME ?? path.join(os.homedir(), ".era-private"));
const LOGS = path.join(HOME, "logs");
const SECRETS = path.join(HOME, "secrets.json");
const ERA_PORT = Number(process.env.ERA_PORT ?? 3100);
const GENESIS_PORT = Number(process.env.GENESIS_PORT ?? 8123);
const CONVEX_PORT = Number(process.env.CONVEX_PORT ?? 3210);
const SITE = `http://localhost:${ERA_PORT}`;
const CONVEX = `http://127.0.0.1:${CONVEX_PORT}`;
const INSTANCE = "era-private";
const FLAGS = process.env.GENESIS_FLAGS ?? "creative_director,story_forms_v2,captions_v7,speed_v7,revisions_v8,dna_v8,customer_v8,cut_v8,speed_v8,sound_v8,omega_visuals,reference_v8,arabic_v8,voices_v8,director_v9,angles_v9,visuals_v9,captions_v9,audio_v9,customer_v9,speed_v9,ending_v9,transcend_v1,spatial_v1,montage_v1,concepts_v1,kinetic_v1,ascension_v1,editorial_v1,editorial_sight_v1,apex_v1,words_v1,separate_films_v1,requests_v1,evidence_v1,picture_v1,view_v1,pointsto_v1,last_words_v1,short_answers_v1,handoff_v1,quick_changes_v1,quick_upload_v1,quick_check_v1,same_file_v1,room_first_v1,real_sound_v1";
const PROD = process.argv.includes("--prod");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (m) => console.log(m);
const fail = (m) => {
  console.error(`\nCould not start: ${m}\n`);
  process.exit(1);
};

/** Keys are made here once, readable by this user only, and never printed. */
function secrets() {
  fs.mkdirSync(LOGS, { recursive: true, mode: 0o700 });
  if (fs.existsSync(SECRETS)) return JSON.parse(fs.readFileSync(SECRETS, "utf8"));
  const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const s = {
    instanceSecret: crypto.randomBytes(32).toString("hex"),
    serverToken: crypto.randomBytes(32).toString("hex"),
    genesisKey: crypto.randomBytes(32).toString("hex"),
    uploadSecret: crypto.randomBytes(32).toString("hex"),
    cronSecret: crypto.randomBytes(32).toString("hex"),
    jwtPrivateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString().trimEnd().replace(/\n/g, " "),
    jwks: JSON.stringify({ keys: [{ use: "sig", ...publicKey.export({ format: "jwk" }) }] }),
  };
  fs.writeFileSync(SECRETS, JSON.stringify(s), { mode: 0o600 });
  return s;
}

const portOpen = (port) =>
  new Promise((resolve) => {
    const s = net.connect({ port, host: "127.0.0.1" });
    s.setTimeout(1000);
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("timeout", () => (s.destroy(), resolve(false)));
    s.once("error", () => resolve(false));
  });

const pidFile = (name) => path.join(HOME, `${name}.pid`);
/** When a process began (ms), read the same way whatever the computer's language and time zone are now. */
const began = (pid) => Date.parse(`${spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8", env: { PATH: process.env.PATH, TZ: "UTC", LC_ALL: "C" } }).stdout?.trim()} UTC`);
/** The file holds the number and when that process began: after a restart of the computer the same number can belong to
 * somebody else's program, and that one must never be stopped. */
function pidOf(name) {
  try {
    const [pid, since] = fs.readFileSync(pidFile(name), "utf8").split("\n").map(Number);
    process.kill(pid, 0);
    return since && Math.abs(began(pid) - since) > 5000 ? null : pid;
  } catch {
    return null;
  }
}

/** Starts a program in the background with only the settings it needs (your own shell's keys are not passed on). */
function start(name, cmd, args, cwd, env) {
  const log = path.join(LOGS, `${name}.log`);
  if (fs.existsSync(log) && fs.statSync(log).size > 20e6) fs.renameSync(log, `${log}.old`);
  const out = fs.openSync(log, "a");
  const base = {};
  for (const k of ["PATH", "HOME", "LANG", "TMPDIR", "USER", "SHELL", "DYLD_FALLBACK_LIBRARY_PATH"]) if (process.env[k]) base[k] = process.env[k];
  const child = spawn(cmd, args, { cwd, env: { ...base, ...env }, stdio: ["ignore", out, out], detached: true });
  child.on("error", () => {});
  fs.closeSync(out);
  fs.writeFileSync(pidFile(name), `${child.pid}\n${began(child.pid)}`);
  child.unref();
  return log;
}

async function stopOne(name, graceMs = 8000) {
  const pid = pidOf(name);
  if (!pid) return false;
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    process.kill(pid, "SIGTERM");
  }
  const until = Date.now() + graceMs;
  while (pidOf(name) && Date.now() < until) await sleep(200);
  if (pidOf(name)) process.kill(-pid, "SIGKILL");
  fs.rmSync(pidFile(name), { force: true });
  return true;
}

async function waitFor(what, test, seconds, log) {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    if (await test().catch(() => false)) return;
    await sleep(500);
  }
  fail(`${what} did not answer. Its log: ${log}`);
}

function convexCli(args, adminKey, input) {
  const r = spawnSync(process.execPath, [path.join(APP, "node_modules/convex/bin/main.js"), ...args], {
    cwd: APP, encoding: "utf8", input,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, CONVEX_SELF_HOSTED_URL: CONVEX, CONVEX_SELF_HOSTED_ADMIN_KEY: adminKey, CONVEX_TELEMETRY_DISABLED: "1" },
  });
  if (r.status !== 0) fail(`the local database refused "${args.slice(0, 2).join(" ")}": ${(r.stderr || r.stdout).trim().slice(-600)}`);
  return r.stdout;
}

async function startConvex(s) {
  const bin = process.env.CONVEX_BACKEND;
  if (!bin || !fs.existsSync(bin)) fail("CONVEX_BACKEND must point at the convex-local-backend program");
  const k = spawnSync(bin, ["keygen", "admin-key", "--instance-name", INSTANCE, "--instance-secret", s.instanceSecret], { encoding: "utf8" });
  if (k.status !== 0) fail("the local database program could not make its key");
  const adminKey = k.stdout.trim();
  if (!pidOf("convex")) {
    if (await portOpen(CONVEX_PORT)) fail(`port ${CONVEX_PORT} is already used by another program`);
    const data = path.join(HOME, "convex");
    fs.mkdirSync(data, { recursive: true });
    const log = start("convex", bin, ["--interface", "127.0.0.1", "--port", String(CONVEX_PORT), "--site-proxy-port", String(CONVEX_PORT + 1),
      "--convex-origin", CONVEX, "--convex-site", `http://127.0.0.1:${CONVEX_PORT + 1}`, "--instance-name", INSTANCE, "--instance-secret", s.instanceSecret,
      "--local-storage", path.join(data, "storage"), "--disable-beacon", path.join(data, "db.sqlite3")], data, {});
    await waitFor("The local database", async () => (await fetch(`${CONVEX}/version`)).ok, 40, log);
  }
  // settings first (the functions read them while they are being installed), then the functions
  const env = { JWT_PRIVATE_KEY: s.jwtPrivateKey, JWKS: s.jwks, SITE_URL: SITE, NEXT_PUBLIC_SITE_URL: SITE, ERA_SERVER_TOKEN: s.serverToken,
    ERA_AUTH_DEV_CODES: "true", MOCK_CLAUDE: "true", ERA_ENGINES: "all", CRON_SECRET: s.cronSecret };
  const f = path.join(HOME, "convex.env");
  fs.writeFileSync(f, Object.entries(env).map(([a, b]) => `${a}='${b}'`).join("\n") + "\n", { mode: 0o600 });
  convexCli(["env", "set", "--from-file", f, "--force"], adminKey);
  fs.rmSync(f, { force: true });
  convexCli(["dev", "--once", "--typecheck", "disable"], adminKey);
  say(`  database   ${CONVEX}`);
}

async function startEngine(s) {
  if (pidOf("engine")) return say(`  engine     http://127.0.0.1:${GENESIS_PORT} (already running)`);
  const dir = process.env.EPOCH_DIR;
  if (!dir || !fs.existsSync(path.join(dir, "src/genesis/api.py"))) fail("EPOCH_DIR must point at the Epoch repository");
  const py = path.join(dir, ".venv/bin/python");
  if (!fs.existsSync(py)) fail(`the engine's Python packages are missing (${py})`);
  if (await portOpen(GENESIS_PORT)) fail(`port ${GENESIS_PORT} is already used by another program`);
  const env = { PYTHONPATH: path.join(dir, "src"), GENESIS_ROOT: path.join(HOME, "genesis"), GENESIS_SERVICE_KEY: s.genesisKey, GENESIS_FLAGS: FLAGS };
  for (const k of ["GENESIS_MODELS", "GENESIS_DNA_SAMPLES", "GENESIS_WORKERS", "GENESIS_TEST_USERS", "EPOCH_X264_PRESET", "GENESIS_MIN_FREE_MB", "GENESIS_MIN_MEM_MB",
    "GENESIS_MAX_UPLOAD_MB", "GENESIS_RATERS", "GENESIS_BLIND_SETS", "GENESIS_LLM_DIR", "GENESIS_LLM_FILE", "GENESIS_LLM_GPU_LAYERS", "GENESIS_LLM_FREE_MB", "GENESIS_LLM_SECONDS", "EPOCH_CLEARED_MODELS_ONLY", "EPOCH_SOUNDS"]) if (process.env[k]) env[k] = process.env[k];
  const log = start("engine", py, ["-m", "uvicorn", "genesis.api:app", "--host", "127.0.0.1", "--port", String(GENESIS_PORT)], dir, env);
  await waitFor("The engine", async () => (await fetch(`http://127.0.0.1:${GENESIS_PORT}/healthz`)).ok, 90, log);
  say(`  engine     http://127.0.0.1:${GENESIS_PORT}`);
}

function siteEnv(s) {
  return {
    NEXT_TELEMETRY_DISABLED: "1", ERA_BACKEND: "convex", NEXT_PUBLIC_ERA_BACKEND: "convex", NEXT_PUBLIC_CONVEX_URL: CONVEX,
    CONVEX_SITE_URL: `http://127.0.0.1:${CONVEX_PORT + 1}`, ERA_SERVER_TOKEN: s.serverToken, UPLOAD_SIGNING_SECRET: s.uploadSecret,
    CRON_SECRET: s.cronSecret, NEXT_PUBLIC_SITE_URL: SITE, SITE_URL: SITE, MOCK_CLAUDE: "true", ERA_ENGINES: "all", NEXT_PUBLIC_ERA_ENGINES: "editor,anim,dna",
    GENESIS_API_URL: `http://127.0.0.1:${GENESIS_PORT}`, GENESIS_SERVICE_KEY: s.genesisKey, GENESIS_PRIVATE_TESTING: "1", GENESIS_MODE: "on",
  };
}

async function startSite(s) {
  if (pidOf("site")) return say(`  website    ${SITE} (already running)`);
  if (await portOpen(ERA_PORT)) fail(`port ${ERA_PORT} is already used by another program`);
  const next = path.join(APP, "node_modules/next/dist/bin/next");
  if (PROD) {
    say("  building the website (a few minutes the first time)…");
    const r = spawnSync(process.execPath, [next, "build"], { cwd: APP, env: { PATH: process.env.PATH, HOME: process.env.HOME, ...siteEnv(s) }, encoding: "utf8" });
    fs.writeFileSync(path.join(LOGS, "build.log"), `${r.stdout}\n${r.stderr}`);
    if (r.status !== 0) fail(`the website did not build. Its log: ${path.join(LOGS, "build.log")}`);
  }
  const log = start("site", process.execPath, [next, PROD ? "start" : "dev", "--hostname", "127.0.0.1", "--port", String(ERA_PORT)], APP, siteEnv(s));
  await waitFor("The website", async () => (await fetch(`http://127.0.0.1:${ERA_PORT}/login`)).ok, 180, log);
  say(`  website    ${SITE}`);
}

const cmd = process.argv[2] ?? "status";
if (cmd === "start") {
  const s = secrets();
  say("Starting the private test stack (this computer only)");
  await startConvex(s);
  await startEngine(s);
  await startSite(s);
  say(`\nReady: open ${SITE}/genesis`);
} else if (cmd === "stop") {
  for (const n of ["site", "engine", "convex"]) if (await stopOne(n, n === "engine" ? 15000 : 8000)) say(`  stopped ${n}`);
} else if (cmd === "restart-engine") {
  await stopOne("engine", 15000);
  await startEngine(secrets());
} else if (cmd === "status") {
  for (const n of ["convex", "engine", "site"]) say(`  ${n.padEnd(8)} ${pidOf(n) ? "running" : "stopped"}`);
} else if (cmd === "code") {
  const email = String(process.argv[3] ?? "").toLowerCase();
  const text = ["convex", "site"].map((n) => path.join(LOGS, `${n}.log`)).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, "utf8")).join("\n");
  const hits = [...text.matchAll(/\[dev auth code\] (\S+) (\S+) (\d{8})/g)].filter((m) => m[2] === email);
  say(hits.length ? hits.at(-1)[3] : "No code yet for that address.");
} else fail(`unknown command "${cmd}"`);
