<#
  Era AI on Windows: one-shot setup.

  Installs what's missing (Git, Node.js), downloads Era (production code), installs it, sets up a private local
  database, turns every Rushes feature on, makes Era start by itself at every login, and opens it at
  http://localhost:3100. Safe to run again: it updates Era to the newest production code and keeps your accounts.

  Run it from a normal (not Administrator) PowerShell window:
      powershell -ExecutionPolicy Bypass -File .\setup-era-windows.ps1

  Nothing is pushed anywhere and live Era isn't touched: this copy has its own database on this PC.
  Generated from scripts/local/setup-era-windows.template.ps1 + era-local.mjs (node scripts/local/build-windows-setup.mjs).
#>
param(
  [string]$Folder = (Join-Path $HOME 'era-local'),
  [string]$Branch = 'claude/vibrant-pascal-ikc1qk'
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$Repo = 'https://github.com/malekessmat1-maker/general-workspace.git'
$Port = 3100
$TaskName = 'Era AI (local)'

function Step([string]$m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Note([string]$m) { Write-Host "    $m" }
function Fail([string]$m) {
  Write-Host "`nSetup stopped: $m" -ForegroundColor Red
  Read-Host 'Press Enter to close'
  exit 1
}
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
}
function Have([string]$c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Run([string]$exe, [string[]]$argv) {
  & $exe @argv
  if ($LASTEXITCODE -ne 0) { Fail "'$exe $($argv -join ' ')' failed (exit code $LASTEXITCODE)." }
}
function Winget-Install([string]$id, [string]$name, [string]$url) {
  if (-not (Have 'winget')) { Fail "$name is missing and winget isn't available. Install $name from $url, then run this again." }
  Note "Installing $name with winget..."
  & winget install --id $id -e --source winget --accept-package-agreements --accept-source-agreements --silent
  Refresh-Path
}

# -- 1. Git and Node.js -----------------------------------------------------------------------------------------------
Step 'Checking Git and Node.js'
if (-not (Have 'git')) { Winget-Install 'Git.Git' 'Git' 'https://git-scm.com/download/win' }
if (-not (Have 'git')) { Fail 'Git still is not available. Close this window, open a new PowerShell and run the script again.' }

function Node-Ok {
  if (-not (Have 'node')) { return $false }
  try { return ([version]((& node --version).Trim().TrimStart('v')) -ge [version]'20.9.0') } catch { return $false }
}
if (-not (Node-Ok)) { Winget-Install 'OpenJS.NodeJS.LTS' 'Node.js LTS' 'https://nodejs.org' }
if (-not (Node-Ok)) { Fail 'Node.js 20.9 or newer is needed. Close this window, open a new PowerShell and run the script again (or install it from https://nodejs.org).' }
$Node = (Get-Command node).Source
$Npm = Join-Path (Split-Path $Node) 'npm.cmd'
if (-not (Test-Path $Npm)) { $Npm = 'npm.cmd' }
Note "Git $((& git --version) -replace 'git version ','') and Node $(& node --version)"

# -- 2. Stop an Era that is already running ---------------------------------------------------------------------------
New-Item -ItemType Directory -Force -Path $Folder | Out-Null
$Helper = Join-Path $Folder 'era-local.mjs'
if (Test-Path $Helper) {
  Step 'Stopping the running Era (it restarts at the end)'
  & $Node $Helper stop | Out-Null
  Start-Sleep -Seconds 3
}

# Earlier tests may have forwarded localhost:3100/3210/3211 to another computer. That blocks Era on this PC.
$proxies = (& netsh interface portproxy show all) | Out-String
if ($proxies -match '\b(3100|3210|3211)\b') {
  Step 'Removing the old forwarding of localhost to another computer (Windows asks for your OK)'
  $cmds = foreach ($p in 3100, 3210, 3211) {
    "netsh interface portproxy delete v4tov4 listenaddress=127.0.0.1 listenport=$p"
    "netsh interface portproxy delete v6tov4 listenaddress=::1 listenport=$p"
  }
  try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile', '-Command', ($cmds -join '; ') }
  catch { Fail "Couldn't remove it. In an Administrator PowerShell run: netsh interface portproxy reset   Then run this script again." }
}

# -- 3. Download or update Era ----------------------------------------------------------------------------------------
$Src = Join-Path $Folder 'general-workspace'
$App = Join-Path $Src 'era-ai'
& git config --global core.longpaths true
if (Test-Path (Join-Path $Src '.git')) {
  Step 'Updating Era to the newest production code'
  Run git @('-C', $Src, 'fetch', '--depth', '1', 'origin', $Branch)
  Run git @('-C', $Src, 'checkout', '-f', '-B', 'local/era-all', 'FETCH_HEAD')
} else {
  Step 'Downloading Era (production code)'
  Run git @('clone', '--depth', '1', '--filter=blob:none', '--sparse', '--single-branch', '--branch', $Branch, $Repo, $Src)
  Run git @('-C', $Src, 'sparse-checkout', 'set', 'era-ai')
  Run git @('-C', $Src, 'checkout', '-B', 'local/era-all')
}
# This copy must never push (pushing production would deploy live Era).
& git -C $Src config remote.origin.pushurl 'no-push://this-copy-never-pushes'
Note "Code: $((& git -C $Src log -1 --format='%h %s'))"

# -- 4. Install the app -----------------------------------------------------------------------------------------------
$lock = Join-Path $App 'package-lock.json'
$stamp = Join-Path $App 'node_modules\.era-lock-hash'
$hash = (Get-FileHash $lock -Algorithm SHA256).Hash
if (-not (Test-Path $stamp) -or (Get-Content $stamp -Raw).Trim() -ne $hash) {
  Step 'Installing the app (takes a few minutes the first time)'
  Push-Location $App
  & $Npm ci --no-audit --no-fund
  $code = $LASTEXITCODE
  Pop-Location
  if ($code -ne 0) { Fail 'npm ci failed. Scroll up for the reason (often the internet connection), then run this again.' }
  Set-Content -Path $stamp -Value $hash
} else {
  Step 'App already installed and up to date'
}

# -- 5a. The local database program ------------------------------------------------------------------------------------
# Convex's own downloader can stall on slow connections with no error, so fetch the backend here with curl (retries,
# resumes, and gives up on a stalled transfer) into the folder era-local.mjs points Convex at.
$cxVersion = $null
try { $cxVersion = (Invoke-RestMethod 'https://version.convex.dev/v1/local_backend_version' -TimeoutSec 30).version } catch { }
if ($cxVersion) {
  $cxDir = Join-Path $Folder "convex-home\convex\binaries\$cxVersion"   # era-local.mjs points Convex here
  $cxExe = Join-Path $cxDir 'convex-local-backend.exe'
  if (-not (Test-Path $cxExe)) {
    Step "Downloading the local database program ($cxVersion, about 100 MB)"
    $zip = Join-Path $env:TEMP "convex-local-backend-$cxVersion.zip"
    $url = "https://github.com/convex/convex-backend/releases/download/$cxVersion/convex-local-backend-x86_64-pc-windows-msvc.zip"
    $ok = $false
    # A copy brought in by hand (for a very slow connection): era-local\convex-dl\convex-local-backend-<version>.zip[.000, .001, ...]
    $parts = @(Get-ChildItem (Join-Path $Folder 'convex-dl') -Filter "convex-local-backend-$cxVersion.zip*" -ErrorAction SilentlyContinue | Sort-Object Name)
    if ($parts.Count -gt 0) {
      Note "Using the copy in $(Join-Path $Folder 'convex-dl')"
      $out = [IO.File]::Create($zip)
      try { foreach ($p in $parts) { $in = [IO.File]::OpenRead($p.FullName); try { $in.CopyTo($out) } finally { $in.Dispose() } } } finally { $out.Dispose() }
      $ok = $true
    }
    for ($i = 1; $i -le 5 -and -not $ok; $i++) {
      & curl.exe -L --fail --retry 3 --speed-time 60 --speed-limit 2000 -C - -o $zip $url
      $ok = ($LASTEXITCODE -eq 0)
      if (-not $ok) { Note "Download interrupted, retrying ($i of 5)..."; Start-Sleep -Seconds 5 }
    }
    if (-not $ok) { Fail 'Could not download the local database program. Check the internet connection and run this again.' }
    $tmp = Join-Path $env:TEMP "convex-local-backend-$cxVersion"
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    Expand-Archive -Path $zip -DestinationPath $tmp -Force
    New-Item -ItemType Directory -Force -Path $cxDir | Out-Null
    Copy-Item (Join-Path $tmp 'convex-local-backend.exe') $cxExe -Force
    Remove-Item $tmp, $zip -Recurse -Force -ErrorAction SilentlyContinue
  } else {
    Step "Local database program already downloaded ($cxVersion)"
  }
  # Convex also wants its dashboard (about 6 MB) before it starts a local deployment: same treatment.
  $dashDir = Join-Path $Folder 'convex-home\convex\dashboard'
  $dashCfg = Join-Path $dashDir 'config.json'
  $dashOk = $false
  try { $dashOk = ((Get-Content $dashCfg -Raw | ConvertFrom-Json).version -eq $cxVersion) -and (Test-Path (Join-Path $dashDir 'out')) } catch { }
  if (-not $dashOk) {
    Step 'Downloading the local database dashboard'
    $dzip = Join-Path $env:TEMP "convex-dashboard-$cxVersion.zip"
    $local = Join-Path $Folder "convex-dl\dashboard-$cxVersion.zip"
    if (Test-Path $local) { Copy-Item $local $dzip -Force; $got = $true } else {
      $got = $false
      for ($i = 1; $i -le 5 -and -not $got; $i++) {
        & curl.exe -L --fail --retry 3 --speed-time 60 --speed-limit 1000 -C - -o $dzip "https://github.com/convex/convex-backend/releases/download/$cxVersion/dashboard.zip"
        $got = ($LASTEXITCODE -eq 0)
      }
    }
    if ($got) {
      Remove-Item (Join-Path $dashDir 'out') -Recurse -Force -ErrorAction SilentlyContinue
      New-Item -ItemType Directory -Force -Path $dashDir | Out-Null
      Expand-Archive -Path $dzip -DestinationPath (Join-Path $dashDir 'out') -Force
      [IO.File]::WriteAllText($dashCfg, "{`"version`":`"$cxVersion`"}", (New-Object Text.UTF8Encoding $false))
      Remove-Item $dzip -Force -ErrorAction SilentlyContinue
    } else { Note "Couldn't download the dashboard; Convex will try itself." }
  }
} else {
  Note "Couldn't ask Convex for its latest version; letting Convex download it itself."
}

# -- 5b. The runner, and the local database ---------------------------------------------------------------------------
Step 'Setting up the private local database and turning every feature on'
$HelperSource = @'
#!/usr/bin/env node
/**
 * Runs Era AI on this computer: a private local Convex backend and the Next.js app on http://localhost:3100,
 * with every Rushes feature on and a simulated Claude. Nothing here talks to live Era or its database.
 *
 *   node era-local.mjs setup                 first time: writes .env.local, starts Convex once, sets its keys
 *   node era-local.mjs run                   keeps Convex and the app running (restarts them if they stop)
 *   node era-local.mjs stop                  stops a running `run`
 *   node era-local.mjs codes                 the latest sign-up / password-reset codes
 *   node era-local.mjs users                 the local accounts
 *   node era-local.mjs credits EMAIL [N]     gives an account N credits (default 1000)
 *   node era-local.mjs unlock EMAIL          gives an account the Studio plan for 35 days (all features)
 *
 * Works on Windows, macOS and Linux. Folder layout (ERA_HOME, default: this file's folder):
 *   ERA_HOME/general-workspace/era-ai   the app (ERA_APP_DIR overrides)
 *   ERA_HOME/logs                       convex.log, next.log, era.log
 */
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOME = process.env.ERA_HOME ?? path.dirname(fileURLToPath(import.meta.url));
const APP = process.env.ERA_APP_DIR ?? path.join(HOME, "general-workspace", "era-ai");
const LOGS = path.join(HOME, "logs");
const PID_FILE = path.join(LOGS, "era.pid");
const ENV_FILE = path.join(APP, ".env.local");
const PORT = Number(process.env.ERA_PORT ?? 3100);
const SITE = `http://localhost:${PORT}`;
const WIN = process.platform === "win32";
const CONVEX_CLI = path.join(APP, "node_modules", "convex", "bin", "main.js");
const NEXT_CLI = path.join(APP, "node_modules", "next", "dist", "bin", "next");

// The app's own settings. The flags are forced every time; tokens are made once and kept.
const APP_FLAGS = {
  ERA_BACKEND: "convex",
  NEXT_PUBLIC_ERA_BACKEND: "convex",
  MOCK_CLAUDE: "true",
  ERA_ENGINES: "all",
  NEXT_PUBLIC_ERA_ENGINES: "editor,anim,dna",
  NEXT_PUBLIC_SITE_URL: SITE,
};
const APP_SECRETS = ["ERA_SERVER_TOKEN", "UPLOAD_SIGNING_SECRET"];

// Anonymous mode: a local backend with no Convex account and no prompts.
const childEnv = () => ({ ...process.env, CONVEX_AGENT_MODE: "anonymous", NEXT_TELEMETRY_DISABLED: "1", CONVEX_TELEMETRY_DISABLED: "1" });
// On Windows Convex keeps its backend program under %LOCALAPPDATA%\convex. Point it at ERA_HOME\convex-home instead, so
// the setup can place the program there itself (Convex's own download can stall) and everything stays in one folder.
const convexEnv = () => (WIN ? { ...childEnv(), LOCALAPPDATA: path.join(HOME, "convex-home") } : childEnv());

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.mkdirSync(LOGS, { recursive: true });
    fs.appendFileSync(path.join(LOGS, "era.log"), line + os.EOL);
  } catch {
    /* logging must never stop Era */
  }
}

function die(msg) {
  console.error(`\nError: ${msg}\n`);
  process.exit(1);
}

function checkApp() {
  if (!fs.existsSync(path.join(APP, "package.json"))) die(`Era isn't at ${APP}. Run the setup script first.`);
  if (!fs.existsSync(CONVEX_CLI) || !fs.existsSync(NEXT_CLI)) die(`Dependencies are missing in ${APP}. Run "npm ci" there.`);
}

// -- .env.local ---------------------------------------------------------------

function readEnv() {
  const map = new Map();
  if (!fs.existsSync(ENV_FILE)) return map;
  for (const raw of fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (m) map.set(m[1], m[2].replace(/\s+#.*$/, "").replace(/^(['"])(.*)\1$/, "$2"));
  }
  return map;
}

/** Sets keys in .env.local, keeping every other line (Convex writes its own lines there too). */
function writeEnv(values) {
  const lines = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/) : [];
  const left = new Map(Object.entries(values));
  const out = lines.map((line) => {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
    if (m && left.has(m[1])) {
      const v = left.get(m[1]);
      left.delete(m[1]);
      return `${m[1]}=${v}`;
    }
    return line;
  });
  while (out.length && out[out.length - 1] === "") out.pop();
  if (left.size) out.push(...(out.length ? [""] : []), "# Era local (era-local.mjs)", ...[...left].map(([k, v]) => `${k}=${v}`));
  fs.writeFileSync(ENV_FILE, out.join("\n") + "\n");
}

function convexUrl() {
  return readEnv().get("NEXT_PUBLIC_CONVEX_URL") ?? null;
}

// -- processes ----------------------------------------------------------------

function portOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const s = net.connect({ port, host });
    s.setTimeout(1500);
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("timeout", () => (s.destroy(), resolve(false)));
    s.once("error", () => resolve(false));
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function start(name, args) {
  fs.mkdirSync(LOGS, { recursive: true });
  const out = fs.openSync(path.join(LOGS, `${name}.log`), "a");
  fs.writeSync(out, `\n===== ${new Date().toISOString()} starting ${name} =====\n`);
  const child = spawn(process.execPath, args, { cwd: APP, env: name === "convex" ? convexEnv() : childEnv(), stdio: ["ignore", out, out], detached: !WIN, windowsHide: true });
  fs.closeSync(out);
  child.on("error", (e) => log(`${name} could not start: ${e.message}`));
  return child;
}

/** Stops a process and everything it started (Convex dev runs the backend as its own child). */
function killTree(pid) {
  if (!pid) return;
  try {
    if (WIN) spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    else process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      /* already gone */
    }
  }
}

function convex(args, opts = {}) {
  const r = spawnSync(process.execPath, [CONVEX_CLI, ...args], { cwd: APP, env: convexEnv(), encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) throw r.error;
  return r;
}

function convexOk(args, opts) {
  const r = convex(args, opts);
  if (r.status !== 0) die(`npx convex ${args.slice(0, 3).join(" ")} failed:\n${(r.stderr || r.stdout || "").trim()}`);
  return r.stdout;
}

/** Starts `convex dev` and waits until the backend answers and the functions are pushed. */
async function startConvex(timeoutMs = 15 * 60 * 1000) {
  const logFile = path.join(LOGS, "convex.log");
  const before = fs.existsSync(logFile) ? fs.statSync(logFile).size : 0;
  const child = start("convex", [CONVEX_CLI, "dev", "--typecheck", "disable", "--tail-logs", "always"]);
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (child.exitCode !== null) return { child, ok: false };
    const url = convexUrl();
    if (url) {
      const { port } = new URL(url);
      const text = fs.readFileSync(logFile, "utf8").slice(before);
      if ((await portOpen(Number(port))) && /Convex functions ready/i.test(text)) return { child, ok: true };
    }
    await sleep(2000);
  }
  return { child, ok: false };
}

// -- commands -----------------------------------------------------------------

async function setup() {
  checkApp();
  const env = readEnv();
  const values = { ...APP_FLAGS };
  for (const k of APP_SECRETS) values[k] = env.get(k) || crypto.randomBytes(32).toString("hex");
  writeEnv(values);
  log(`Wrote ${ENV_FILE}`);

  if (await portOpen(PORT)) die(`Something already answers on port ${PORT}. Stop it (or "node era-local.mjs stop") and run setup again.`);
  log("Starting the local Convex backend (the first time downloads it, which can take a few minutes)...");
  const { child, ok } = await startConvex();
  try {
    if (!ok) die(`Convex didn't start. See ${path.join(LOGS, "convex.log")}.`);
    log(`Convex is up at ${convexUrl()}`);
    const token = readEnv().get("ERA_SERVER_TOKEN");
    const set = (name, value) => {
      const tmp = path.join(os.tmpdir(), `era-env-${crypto.randomBytes(6).toString("hex")}`);
      fs.writeFileSync(tmp, value);
      try {
        convexOk(["env", "set", name, "--from-file", tmp, "--force"]);
      } finally {
        fs.rmSync(tmp, { force: true });
      }
    };
    const has = (name) => convex(["env", "get", name]).stdout.trim().length > 0;
    if (!has("JWT_PRIVATE_KEY") || !has("JWKS")) {
      const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
      const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();
      set("JWT_PRIVATE_KEY", pem.trimEnd().replace(/\n/g, " "));
      set("JWKS", JSON.stringify({ keys: [{ use: "sig", ...publicKey.export({ format: "jwk" }) }] }));
      log("Made the sign-in keys");
    }
    set("SITE_URL", SITE);
    set("NEXT_PUBLIC_SITE_URL", SITE);
    set("ERA_SERVER_TOKEN", token);
    set("ERA_AUTH_DEV_CODES", "true");
    set("MOCK_CLAUDE", "true");
    set("ERA_ENGINES", "all");
    log("Set the backend's settings");
  } finally {
    killTree(child.pid);
    await sleep(3000);
  }
  log("Setup done. Start Era with: node era-local.mjs run");
}

async function run() {
  checkApp();
  if (!convexUrl()) die('Run "node era-local.mjs setup" first.');
  if (await portOpen(PORT)) {
    log(`Port ${PORT} already answers: Era is probably running already. Nothing to do.`);
    return;
  }
  fs.mkdirSync(LOGS, { recursive: true });
  fs.writeFileSync(PID_FILE, String(process.pid));
  let children = [];
  let stopping = false;
  const stopAll = () => {
    for (const c of children) killTree(c.pid);
    children = [];
  };
  const quit = () => {
    stopping = true;
    stopAll();
    try {
      if (fs.readFileSync(PID_FILE, "utf8").trim() === String(process.pid)) fs.rmSync(PID_FILE);
    } catch {
      /* fine */
    }
    process.exit(0);
  };
  process.on("SIGINT", quit);
  process.on("SIGTERM", quit);
  process.on("SIGBREAK", quit);

  let failures = 0;
  while (!stopping) {
    log("Starting Convex...");
    const { child: cx, ok } = await startConvex(10 * 60 * 1000);
    children = [cx];
    if (ok) {
      log(`Convex is up at ${convexUrl()}. Starting the app on ${SITE} ...`);
      const app = start("next", [NEXT_CLI, "dev", "-p", String(PORT)]);
      children.push(app);
      const started = Date.now();
      await new Promise((resolve) => {
        cx.once("exit", resolve);
        app.once("exit", resolve);
      });
      if (stopping) break;
      log(`${cx.exitCode !== null ? "Convex" : "The app"} stopped. Restarting both...`);
      failures = Date.now() - started > 10 * 60 * 1000 ? 0 : failures + 1;
    } else {
      log(`Convex didn't start (see ${path.join(LOGS, "convex.log")}).`);
      failures++;
    }
    stopAll();
    // back off when it keeps failing, up to 5 minutes
    await sleep(Math.min(5 * 60, 5 * 2 ** Math.min(failures, 6)) * 1000);
  }
}

function stop() {
  let pid = null;
  try {
    pid = Number(fs.readFileSync(PID_FILE, "utf8").trim());
  } catch {
    /* none */
  }
  if (!pid) {
    console.log("Era isn't running from this folder (no era.pid).");
    return;
  }
  if (WIN) killTree(pid);
  else {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      /* gone */
    }
  }
  fs.rmSync(PID_FILE, { force: true });
  console.log("Stopped Era. It starts again at your next login (or run: node era-local.mjs run).");
}

function codes() {
  const file = path.join(LOGS, "convex.log");
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const found = [...text.matchAll(/\[dev auth code\] (\S+) (\S+) (\d{8})/g)];
  if (!found.length) {
    console.log("No codes yet. Sign up at " + SITE + "/signup, press Create account, then run this again.");
    return;
  }
  console.log("Latest codes (newest last):");
  for (const [, kind, email, code] of found.slice(-5)) {
    console.log(`  ${code}   ${email}   ${kind === "email-verify" ? "sign-up" : "password reset"}`);
  }
}

function listUsers() {
  const out = convexOk(["data", "users", "--format", "jsonLines", "--limit", "500"]);
  return out
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith("{"))
    .map((l) => JSON.parse(l));
}

function findUser(email) {
  if (!email) die("Give the account's email.");
  const u = listUsers().find((x) => (x.email ?? "").toLowerCase() === email.trim().toLowerCase());
  if (!u) die(`No local account with ${email}. Sign up at ${SITE}/signup first (see: node era-local.mjs users).`);
  return u;
}

function users() {
  const list = listUsers();
  if (!list.length) return console.log("No accounts yet. Sign up at " + SITE + "/signup.");
  for (const u of list) console.log(`  ${u.email ?? "(no email)"}   ${u.emailVerificationTime ? "confirmed" : "not confirmed"}`);
}

function credits(email, amount = "1000") {
  const n = Number(amount);
  if (!Number.isFinite(n) || n === 0 || Math.abs(n) > 10000) die("Give a number of credits between -10000 and 10000.");
  const u = findUser(email);
  const out = convexOk(["run", "rpc/claude:server_claude_admin_adjust", JSON.stringify({ p_user_id: u._id, p_delta_tenths: Math.round(n * 10), p_actor: "era-local", p_reason: "local testing credits" })]);
  const bal = /"balance_tenths"\s*:\s*(-?\d+)/.exec(out);
  console.log(`${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} credits for ${u.email}.${bal ? ` Balance: ${Number(bal[1]) / 10} credits.` : ""}`);
}

function unlock(email) {
  const u = findUser(email);
  const ref = `era-local-unlock-${u._id}-${new Date().toISOString().slice(0, 10)}`;
  convexOk(["run", "rpc/claude:server_claude_grant_plan", JSON.stringify({ p_user_id: u._id, p_plan: "studio", p_payment_ref: ref, p_actor: "era-local", p_kind: "initial" })]);
  console.log(`${u.email} now has the Studio plan (every feature) for 35 days, with its monthly credits. Run this again after that.`);
}

const [cmd, ...args] = process.argv.slice(2);
const commands = { setup, run, stop, codes, users, credits: () => credits(...args), unlock: () => unlock(...args) };
if (!commands[cmd]) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*?/, "").replace(/^ \* ?/gm, ""));
  process.exit(cmd ? 1 : 0);
}
if (["users", "credits", "unlock"].includes(cmd)) {
  checkApp();
  if (!(await portOpen(Number(new URL(convexUrl() ?? "http://127.0.0.1:3210").port)))) die("Era isn't running. Start it first (it starts at login, or: node era-local.mjs run).");
}
await commands[cmd]();
'@
[IO.File]::WriteAllText($Helper, $HelperSource, (New-Object Text.UTF8Encoding $false))
& $Node $Helper setup
if ($LASTEXITCODE -ne 0) { Fail "The local database didn't start. See $(Join-Path $Folder 'logs\convex.log')." }

# A short command for everyday use:  %USERPROFILE%\era-local\era codes
Set-Content -Path (Join-Path $Folder 'era.cmd') -Encoding ASCII -Value "@`"$Node`" `"$Helper`" %*"

# -- 6. Start at every login ------------------------------------------------------------------------------------------
Step 'Making Era start by itself at every login'
$Vbs = Join-Path $Folder 'start-era.vbs'
$vbsText = @"
' Starts Era AI hidden (no window). Made by setup-era-windows.ps1.
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = "$Folder"
sh.Run """$Node"" ""$Helper"" run", 0, False
"@
Set-Content -Path $Vbs -Value $vbsText -Encoding ASCII
$startupLink = Join-Path ([Environment]::GetFolderPath('Startup')) 'Era AI (local).vbs'
$how = $null
try {
  $me = "$env:USERDOMAIN\$env:USERNAME"
  $action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$Vbs`"" -WorkingDirectory $Folder
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User $me
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero)
  $principal = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
  Remove-Item $startupLink -ErrorAction SilentlyContinue
  $how = "the scheduled task '$TaskName'"
} catch {
  # Some PCs don't let a normal user add login tasks: the Startup folder does the same job.
  Copy-Item $Vbs $startupLink -Force
  $how = 'your Startup folder'
}
Note "Era starts at login through $how."

# -- 7. Start now and open it -----------------------------------------------------------------------------------------
Step "Starting Era (the first start compiles the app: allow a few minutes)"
Start-Process wscript.exe -ArgumentList "`"$Vbs`""
$deadline = (Get-Date).AddMinutes(15)
$up = $false
while (-not $up -and (Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 5
  try { Invoke-WebRequest "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 180 | Out-Null; $up = $true }
  catch { if ($_.Exception.Response) { $up = $true } }
}
if (-not $up) { Fail "Era didn't answer on http://localhost:$Port yet. Look at $(Join-Path $Folder 'logs') (next.log, convex.log)." }
Start-Process "http://localhost:$Port/signup"

# -- 8. For the merge: the face detector file from Rushes, if this PC has it ------------------------------------------
$face = Join-Path $HOME 'rushes-7.3.0\rushes\src\vision\facefinder.bin'
$faceNote = $null
if (Test-Path $face) {
  $desk = [Environment]::GetFolderPath('Desktop')
  Copy-Item $face (Join-Path $desk 'facefinder.bin') -Force
  $faceNote = "Copied Rushes' facefinder.bin to your Desktop. Please send it to Malek (the Era merge needs it)."
}

Write-Host ''
Write-Host 'Era AI is running at http://localhost:3100' -ForegroundColor Green
Write-Host "  Sign up there. The confirmation code isn't emailed: get it with   $Folder\era codes"
Write-Host "  Give your account credits:   $Folder\era credits you@example.com 1000"
Write-Host "  Unlock every plan feature:   $Folder\era unlock you@example.com"
Write-Host "  Stop it until next login:    $Folder\era stop"
Write-Host "  Logs: $Folder\logs"
if ($faceNote) { Write-Host "  $faceNote" -ForegroundColor Yellow }
Write-Host ''
Read-Host 'Press Enter to close this window (Era keeps running)'
