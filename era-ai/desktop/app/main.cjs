/**
 * Era AI desktop app (Electron). On launch it starts, from the files packed inside the app:
 *   1. a private Convex backend (the database), on 127.0.0.1:3310 (HTTP actions on 3311)
 *   2. pushes Era's Convex functions to it when the app version changed
 *   3. Era's Next.js server on 127.0.0.1:3300
 * and shows Era in its own window. Everything stays on this computer and in this user's app-data folder.
 * Quitting the app stops all of it. Works the same on Windows, macOS and Linux.
 */
const { app, BrowserWindow, Menu, Notification, ipcMain, shell, clipboard } = require("electron");
const { spawn, spawnSync, execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const WIN = process.platform === "win32";
const PORTS = { web: 3300, cloud: 3310, site: 3311 };
const HOST = "127.0.0.1";
const SITE = `http://${HOST}:${PORTS.web}`;
const CONVEX_URL = `http://${HOST}:${PORTS.cloud}`;
const INSTANCE = "era-desktop";

// Where the bundled pieces are: inside the app when installed, desktop/dist/era when run from the repo.
const RES = app.isPackaged ? path.join(process.resourcesPath, "era") : path.join(__dirname, "..", "dist", "era");
const NODE = path.join(RES, "node", WIN ? "node.exe" : "node");
const BACKEND = path.join(RES, "backend", WIN ? "convex-local-backend.exe" : "convex-local-backend");
const WEB = path.join(RES, "web");
const FUNCTIONS = path.join(RES, "functions");
const CONVEX_CLI = path.join(FUNCTIONS, "node_modules", "convex", "bin", "main.js");

// This user's data: database, uploads, logs, keys. Kept across updates and reinstalls.
const DATA = app.getPath("userData");
const DB_DIR = path.join(DATA, "database");
const UPLOADS = path.join(DATA, "uploads");
const LOGS = path.join(DATA, "logs");
const STATE_FILE = path.join(DATA, "state.json");
const SETTINGS_FILE = path.join(DATA, "settings.env");

const SETTINGS_TEMPLATE = `# Era AI desktop settings. Lines here are added to the app's settings when it starts.
# Restart Era AI after a change (Era menu > Restart Era).
#
# Real Claude answers instead of the simulated ones: put your key here and remove the # in front of both lines.
# ANTHROPIC_API_KEY=
# MOCK_CLAUDE=false
#
# Epoch running on this computer (Epoch Studio):
# ERA_EPOCH_STUDIO=1
# EPOCH_API_URL=http://127.0.0.1:8000
# EPOCH_SERVICE_TOKEN=
`;

/** @type {Map<string, import("node:child_process").ChildProcess>} */
const children = new Map();
let mainWindow = null;
let quitting = false;
const codes = []; // { kind, email, code, at }

// -- small helpers --------------------------------------------------------------

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  try {
    fs.mkdirSync(LOGS, { recursive: true });
    fs.appendFileSync(path.join(LOGS, "era.log"), line + os.EOL);
  } catch {
    /* logging never stops Era */
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function portOpen(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: HOST });
    s.setTimeout(1500);
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("timeout", () => (s.destroy(), resolve(false)));
    s.once("error", () => resolve(false));
  });
}

async function waitFor(test, timeoutMs, what) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (quitting) throw new Error("quitting");
    if (await test()) return;
    await sleep(500);
  }
  throw new Error(`${what} didn't start in ${Math.round(timeoutMs / 1000)} seconds`);
}

async function httpOk(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return r.status < 500;
  } catch {
    return false;
  }
}

function readEnvFile(file) {
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(raw);
    if (m && m[2].trim() !== "") out[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeState(state) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function buildInfo() {
  try {
    return JSON.parse(fs.readFileSync(path.join(RES, "version.json"), "utf8"));
  } catch {
    return { build: "dev" };
  }
}

/** Keys made once per computer and kept in state.json. */
function ensureSecrets() {
  const state = readState();
  const hex = () => crypto.randomBytes(32).toString("hex");
  let changed = false;
  for (const k of ["instanceSecret", "serverToken", "uploadSecret"]) {
    if (!state[k]) {
      state[k] = hex();
      changed = true;
    }
  }
  if (!state.adminKey) {
    state.adminKey = execFileSync(BACKEND, ["keygen", "admin-key", "--instance-name", INSTANCE, "--instance-secret", state.instanceSecret], {
      encoding: "utf8",
      windowsHide: true,
    }).trim();
    changed = true;
  }
  if (!state.jwtPrivateKey || !state.jwks) {
    const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
    state.jwtPrivateKey = privateKey.export({ type: "pkcs8", format: "pem" }).toString().trimEnd().replace(/\n/g, " ");
    state.jwks = JSON.stringify({ keys: [{ use: "sig", ...publicKey.export({ format: "jwk" }) }] });
    changed = true;
  }
  if (changed) writeState(state);
  return state;
}

// -- processes ------------------------------------------------------------------

function nodePath() {
  // The bundled Node goes first on PATH: Convex runs "use node" functions with `node`.
  return [path.dirname(NODE), process.env.PATH ?? process.env.Path ?? ""].join(path.delimiter);
}

function baseEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.CONVEX_DEPLOYMENT;
  delete env.CONVEX_DEPLOY_KEY;
  if (WIN) delete env.Path;
  env.PATH = nodePath();
  env.NEXT_TELEMETRY_DISABLED = "1";
  env.CONVEX_TELEMETRY_DISABLED = "1";
  return env;
}

function startProcess(name, cmd, args, { env, cwd, onLine } = {}) {
  fs.mkdirSync(LOGS, { recursive: true });
  const out = fs.createWriteStream(path.join(LOGS, `${name}.log`), { flags: "a" });
  out.write(`\n===== ${new Date().toISOString()} starting ${name} =====\n`);
  const child = spawn(cmd, args, { cwd: cwd ?? DATA, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let buf = "";
  const onData = (d) => {
    out.write(d);
    if (!onLine) return;
    buf += d.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const l of lines) onLine(l);
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  child.on("error", (e) => log(`${name} could not start: ${e.message}`));
  child.on("exit", (code, signal) => {
    out.end();
    if (children.get(name) === child) children.delete(name);
    if (!quitting) log(`${name} stopped (${signal ?? `exit ${code}`})`);
    if (!quitting && (name === "backend" || name === "web")) onCrash(name);
  });
  children.set(name, child);
  return child;
}

function killTree(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  try {
    if (WIN) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
    else child.kill("SIGTERM");
  } catch {
    /* already gone */
  }
}

function stopAll() {
  for (const c of children.values()) killTree(c);
  children.clear();
}

/** Runs the bundled Convex CLI against the private backend and returns its output. */
function convexCli(args, state, { timeout = 10 * 60 * 1000 } = {}) {
  const r = spawnSync(NODE, [CONVEX_CLI, ...args], {
    cwd: FUNCTIONS,
    env: baseEnv({ CONVEX_SELF_HOSTED_URL: CONVEX_URL, CONVEX_SELF_HOSTED_ADMIN_KEY: state.adminKey, CI: "1" }),
    encoding: "utf8",
    windowsHide: true,
    timeout,
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.error) throw r.error;
  fs.appendFileSync(path.join(LOGS, "convex-cli.log"), `\n$ convex ${args[0]} ${args[1] ?? ""}\n${r.stdout}${r.stderr}`);
  if (r.status !== 0) throw new Error(`convex ${args[0]} failed: ${(r.stderr || r.stdout || "").trim().slice(-1500)}`);
  return r.stdout;
}

function backendEnvVars(state) {
  return {
    SITE_URL: SITE,
    NEXT_PUBLIC_SITE_URL: SITE,
    ERA_SERVER_TOKEN: state.serverToken,
    ERA_AUTH_DEV_CODES: "true",
    MOCK_CLAUDE: "true",
    ERA_ENGINES: "all",
    JWT_PRIVATE_KEY: state.jwtPrivateKey,
    JWKS: state.jwks,
  };
}

async function startBackend(state) {
  fs.mkdirSync(DB_DIR, { recursive: true });
  startProcess(
    "backend",
    BACKEND,
    [
      "--interface", HOST,
      "--port", String(PORTS.cloud),
      "--site-proxy-port", String(PORTS.site),
      "--instance-name", INSTANCE,
      "--instance-secret", state.instanceSecret,
      "--local-storage", path.join(DB_DIR, "storage"),
      "--disable-beacon",
      path.join(DB_DIR, "convex.sqlite3"),
    ],
    { env: baseEnv(), cwd: DB_DIR },
  );
  await waitFor(() => httpOk(`${CONVEX_URL}/version`), 120_000, "The database");
}

/** Pushes Era's functions and settings when this app version hasn't yet (first start, or after an update). */
function deployFunctions(state, status) {
  const build = buildInfo().build;
  if (state.deployedBuild === build && build !== "dev") return;
  status("Setting up Era's database (first start after an install or update takes a minute)...");
  log(`Deploying functions for build ${build}`);
  convexCli(["deploy", "--yes", "--typecheck", "disable", "--codegen", "disable"], state);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "era-env-"));
  try {
    for (const [name, value] of Object.entries(backendEnvVars(state))) {
      const file = path.join(tmp, name);
      fs.writeFileSync(file, value, { mode: 0o600 });
      convexCli(["env", "set", name, "--from-file", file, "--force"], state, { timeout: 120_000 });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  writeState({ ...readState(), deployedBuild: build });
  log("Functions deployed");
}

/** Follows the functions' log, so sign-up codes reach the person as a notification and in the Era menu. */
function followFunctionLogs(state) {
  startProcess("functions", NODE, [CONVEX_CLI, "logs"], {
    cwd: FUNCTIONS,
    env: baseEnv({ CONVEX_SELF_HOSTED_URL: CONVEX_URL, CONVEX_SELF_HOSTED_ADMIN_KEY: state.adminKey, CI: "1" }),
    onLine(line) {
      const m = /\[dev auth code\] (\S+) (\S+) (\d{8})/.exec(line);
      if (!m) return;
      const [, kind, email, code] = m;
      const what = kind === "email-verify" ? "sign-up" : "password reset";
      codes.push({ kind: what, email, code, at: new Date() });
      if (codes.length > 20) codes.shift();
      clipboard.writeText(code);
      if (Notification.isSupported()) {
        new Notification({ title: `Era AI ${what} code: ${code}`, body: `For ${email}. It's copied: paste it into the page.` }).show();
      }
    },
  });
}

async function startWeb(state) {
  const settings = readEnvFile(SETTINGS_FILE);
  const env = baseEnv({
    NODE_ENV: "production",
    PORT: String(PORTS.web),
    HOSTNAME: HOST,
    ERA_BACKEND: "convex",
    NEXT_PUBLIC_ERA_BACKEND: "convex",
    NEXT_PUBLIC_CONVEX_URL: CONVEX_URL,
    NEXT_PUBLIC_SITE_URL: SITE,
    NEXT_PUBLIC_ERA_ENGINES: "all",
    NEXT_PUBLIC_ERA_DESKTOP: "1",
    ERA_ENGINES: "all",
    MOCK_CLAUDE: "true",
    ERA_SERVER_TOKEN: state.serverToken,
    UPLOAD_SIGNING_SECRET: state.uploadSecret,
    LOCAL_STORAGE_DIR: UPLOADS,
    ...settings,
  });
  fs.mkdirSync(UPLOADS, { recursive: true });
  startProcess("web", NODE, [path.join(WEB, "server.js")], { env, cwd: WEB });
  await waitFor(() => httpOk(`${SITE}/`), 180_000, "The Era app");
}

let restarting = false;
async function onCrash(name) {
  if (restarting || quitting) return;
  restarting = true;
  log(`${name} stopped unexpectedly; restarting Era`);
  try {
    await boot();
  } finally {
    restarting = false;
  }
}

// -- windows ---------------------------------------------------------------------

function status(msg) {
  log(msg);
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents.getURL().startsWith("file:")) {
    mainWindow.webContents.executeJavaScript(`window.setStatus && window.setStatus(${JSON.stringify(msg)})`).catch(() => {});
  }
}

function createWindow() {
  const state = readState();
  const b = state.bounds ?? { width: 1440, height: 920 };
  mainWindow = new BrowserWindow({
    ...b,
    minWidth: 960,
    minHeight: 640,
    title: "Era AI",
    backgroundColor: "#0a0a0b",
    icon: path.join(__dirname, "icon.png"),
    // Era's own app bar is the title bar (DesktopHeader in the site): the window buttons sit on it.
    ...(process.platform === "darwin" ? { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 20, y: 26 } } : {}),
    ...(WIN ? { titleBarStyle: "hidden", titleBarOverlay: { color: "#0b0b0d", symbolColor: "#f4f4f5", height: 68 } } : {}),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  if (state.maximized) mainWindow.maximize();
  mainWindow.loadFile(path.join(__dirname, "loading.html"));
  const save = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    writeState({ ...readState(), bounds: mainWindow.getNormalBounds(), maximized: mainWindow.isMaximized() });
  };
  mainWindow.on("close", save);
  mainWindow.on("closed", () => (mainWindow = null));

  // Era's own pages stay in the window; every other site opens in the normal browser.
  const inApp = (url) => url.startsWith(SITE) || url.startsWith("file:") || url.startsWith("blob:") || url.startsWith("data:");
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(SITE)) return { action: "allow" };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (e, url) => {
    if (!inApp(url)) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });
}

let toolsWindow = null;
function openTools() {
  if (toolsWindow && !toolsWindow.isDestroyed()) return toolsWindow.focus();
  toolsWindow = new BrowserWindow({
    width: 560,
    height: 620,
    title: "Era AI: accounts and credits",
    parent: mainWindow ?? undefined,
    backgroundColor: "#0a0a0b",
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  toolsWindow.setMenuBarVisibility(false);
  toolsWindow.loadFile(path.join(__dirname, "tools.html"));
}

// -- account tools (the same as the `era codes|users|credits|unlock` commands) -------

function listUsers() {
  const out = convexCli(["data", "users", "--format", "jsonLines", "--limit", "500"], readState(), { timeout: 60_000 });
  return out
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith("{"))
    .map((l) => JSON.parse(l))
    .map((u) => ({ id: u._id, email: u.email ?? "", confirmed: Boolean(u.emailVerificationTime) }));
}

function findUser(email) {
  const u = listUsers().find((x) => x.email.toLowerCase() === String(email ?? "").trim().toLowerCase());
  if (!u) throw new Error(`No account with ${email} on this computer. Sign up in Era first.`);
  return u;
}

ipcMain.handle("era:codes", () => codes.slice().reverse().map((c) => ({ ...c, at: c.at.toLocaleTimeString() })));
ipcMain.handle("era:users", () => listUsers());
ipcMain.handle("era:credits", (_e, email, amount) => {
  const n = Number(amount);
  if (!Number.isFinite(n) || n === 0 || Math.abs(n) > 10000) throw new Error("Give a number of credits between -10000 and 10000.");
  const u = findUser(email);
  const out = convexCli(
    ["run", "rpc/claude:server_claude_admin_adjust", JSON.stringify({ p_user_id: u.id, p_delta_tenths: Math.round(n * 10), p_actor: "era-desktop", p_reason: "local credits" })],
    readState(),
    { timeout: 60_000 },
  );
  const bal = /"balance_tenths"\s*:\s*(-?\d+)/.exec(out);
  return `${n > 0 ? "Added" : "Removed"} ${Math.abs(n)} credits for ${u.email}.${bal ? ` Balance: ${Number(bal[1]) / 10} credits.` : ""}`;
});
ipcMain.handle("era:unlock", (_e, email) => {
  const u = findUser(email);
  const ref = `era-desktop-unlock-${u.id}-${new Date().toISOString().slice(0, 10)}`;
  convexCli(
    ["run", "rpc/claude:server_claude_grant_plan", JSON.stringify({ p_user_id: u.id, p_plan: "studio", p_payment_ref: ref, p_actor: "era-desktop", p_kind: "initial" })],
    readState(),
    { timeout: 60_000 },
  );
  return `${u.email} now has the Studio plan (every feature) for 35 days, with its monthly credits.`;
});
ipcMain.handle("era:retry", () => restart());

function buildMenu() {
  const isMac = process.platform === "darwin";
  const openSettings = () => {
    if (!fs.existsSync(SETTINGS_FILE)) fs.writeFileSync(SETTINGS_FILE, SETTINGS_TEMPLATE);
    shell.openPath(SETTINGS_FILE);
  };
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    { label: isMac ? "File" : "&File", submenu: [isMac ? { role: "close" } : { role: "quit" }] },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { label: "Home", accelerator: "CmdOrCtrl+Shift+H", click: () => mainWindow?.loadURL(SITE) },
        { label: "Back", accelerator: isMac ? "Cmd+[" : "Alt+Left", click: () => mainWindow?.webContents.navigationHistory.goBack() },
        { label: "Forward", accelerator: isMac ? "Cmd+]" : "Alt+Right", click: () => mainWindow?.webContents.navigationHistory.goForward() },
        { type: "separator" },
        { role: "reload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    {
      label: "Era",
      submenu: [
        { label: "Sign-up codes, accounts and credits...", accelerator: "CmdOrCtrl+Shift+K", click: openTools },
        { type: "separator" },
        { label: "Settings file (Claude key, Epoch)...", click: openSettings },
        { label: "Open Era's data folder", click: () => shell.openPath(DATA) },
        { label: "Open the logs", click: () => shell.openPath(LOGS) },
        { type: "separator" },
        { label: "Restart Era", click: () => restart() },
      ],
    },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// -- start / stop ------------------------------------------------------------------

async function boot() {
  stopAll();
  for (const p of [PORTS.web, PORTS.cloud, PORTS.site]) {
    if (await portOpen(p)) {
      await sleep(2000); // a previous run may still be closing
      if (await portOpen(p)) throw new Error(`Another program already uses port ${p} on this computer. Close it and open Era AI again.`);
    }
  }
  status("Starting Era's database...");
  const state = ensureSecrets();
  await startBackend(state);
  deployFunctions(state, status);
  followFunctionLogs(state);
  status("Starting Era...");
  await startWeb(state);
  status("Ready");
  if (mainWindow && !mainWindow.isDestroyed()) {
    const url = mainWindow.webContents.getURL();
    if (!url.startsWith(SITE)) await mainWindow.loadURL(SITE);
  }
}

async function restart() {
  if (mainWindow && !mainWindow.isDestroyed()) await mainWindow.loadFile(path.join(__dirname, "loading.html"));
  try {
    await boot();
  } catch (e) {
    showError(e);
  }
}

function showError(e) {
  log(`Start failed: ${e.stack ?? e}`);
  if (quitting) return;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents
      .executeJavaScript(`window.showError && window.showError(${JSON.stringify(String(e.message ?? e))}, ${JSON.stringify(LOGS)})`)
      .catch(() => {});
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setName("Era AI");
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
  app.whenReady().then(async () => {
    log(`Era AI desktop ${app.getVersion()} (${buildInfo().build}) on ${process.platform}-${process.arch}; data in ${DATA}`);
    if (!fs.existsSync(SETTINGS_FILE)) {
      fs.mkdirSync(DATA, { recursive: true });
      fs.writeFileSync(SETTINGS_FILE, SETTINGS_TEMPLATE);
    }
    buildMenu();
    createWindow();
    try {
      await boot();
    } catch (e) {
      showError(e);
    }
  });
  app.on("activate", () => {
    if (!mainWindow) {
      createWindow();
      if (children.has("web")) mainWindow.loadURL(SITE);
    }
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    quitting = true;
    stopAll();
  });
  process.on("exit", stopAll);
}
