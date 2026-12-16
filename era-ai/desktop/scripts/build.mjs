#!/usr/bin/env node
/**
 * Builds the Era AI desktop app (Electron) for one platform:
 *
 *   node scripts/build.mjs --platform win --arch x64       Windows installer   release/Era-AI-<v>-win-x64-setup.exe
 *   node scripts/build.mjs --platform mac --arch arm64     Mac disk image      release/Era-AI-<v>-mac-arm64.dmg (on a Mac)
 *   node scripts/build.mjs --platform linux --arch x64     Linux AppImage
 *   options: --skip-next (reuse era-ai/.next from an earlier desktop build), --dir (unpacked app only, no installer)
 *
 * Runs on Windows, macOS and Linux (plain Node, no shell scripts), and builds Windows and Linux apps from any of them.
 * A Mac .dmg needs a Mac. Needs `npm ci` in era-ai and in desktop first. What goes inside the app (desktop/dist/era):
 *   web/        Era's Next.js server (next build, standalone output), its static files and public/
 *   functions/  Era's Convex functions (convex/ and the src/ files they import) with only the packages they need
 *   backend/    the Convex backend program for that platform (the local database)
 *   node/       a Node.js runtime for that platform (runs the server, the Convex CLI and "use node" functions)
 * No .env file, key or account data goes in: every computer makes its own keys on first start.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DESKTOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ERA = path.resolve(DESKTOP, "..");
const OUT = path.join(DESKTOP, "dist", "era");
const CACHE = path.join(DESKTOP, ".cache");

const NODE_VERSION = "v24.24.0";
const BACKEND_VERSION = "precompiled-2026-11-30-e48d3c8";
const PORTS = { web: 3300, cloud: 3310 }; // keep in step with app/main.cjs
// Packages Era's Convex functions import (checked with esbuild over convex/), at the versions in era-ai's lockfile.
const FUNCTION_PACKAGES = ["convex", "@convex-dev/auth", "@auth/core", "bcryptjs", "jose", "lucia", "nodemailer"];

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : def;
};
const flag = (name) => argv.includes(`--${name}`);
const hostPlatform = { win32: "win", darwin: "mac", linux: "linux" }[process.platform];
const platform = opt("platform", hostPlatform);
const arch = opt("arch", process.arch);
if (!["win", "mac", "linux"].includes(platform) || !["x64", "arm64"].includes(arch)) {
  console.error(`Unsupported --platform ${platform} --arch ${arch}`);
  process.exit(1);
}
const npmOs = { win: "win32", mac: "darwin", linux: "linux" }[platform];

function step(msg) {
  console.log(`\n== ${msg}`);
}

function run(cmd, args, opts = {}) {
  const shell = process.platform === "win32" && /^(npm|npx)$/.test(cmd);
  const r = spawnSync(cmd, args, { stdio: "inherit", shell, ...opts });
  if (r.status !== 0) {
    console.error(`\n${cmd} ${args.join(" ")} failed (${r.status ?? r.error?.message})`);
    process.exit(1);
  }
}

function copy(from, to, filter) {
  fs.cpSync(from, to, { recursive: true, dereference: true, filter: filter ?? (() => true) });
}

async function download(url, file) {
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  console.log(`  downloading ${url}`);
  const r = await fetch(url, { redirect: "follow" });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const tmp = `${file}.part`;
  fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
  fs.renameSync(tmp, file);
  return file;
}

/** Unpacks .zip / .tar.gz / .tar.xz with the system tar (bsdtar on Windows and macOS reads zip too). */
function extract(archive, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  if (archive.endsWith(".zip") && process.platform === "linux") run("unzip", ["-q", "-o", archive, "-d", dir]);
  else run("tar", ["-xf", archive, "-C", dir]);
}

// -- 1. Era's web app ---------------------------------------------------------------

function buildWeb() {
  const env = {
    ...process.env,
    ERA_TARGET: "desktop",
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_ERA_BACKEND: "convex",
    NEXT_PUBLIC_CONVEX_URL: `http://127.0.0.1:${PORTS.cloud}`,
    NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${PORTS.web}`,
    NEXT_PUBLIC_ERA_ENGINES: "all",
    NEXT_PUBLIC_ERA_DESKTOP: "1", // app bar instead of the website header, opens on the workspace (src/lib/desktop.ts)
  };
  delete env.NEXT_PUBLIC_MEDIA_BASE; // the app serves its media from its own public/ folder
  if (!flag("skip-next")) {
    step("Building Era's web app (next build)");
    // .env*.local on the build machine would be read by next build and copied by the standalone output: keep them out.
    const hidden = [];
    for (const f of fs.readdirSync(ERA).filter((f) => /^\.env/.test(f))) {
      fs.renameSync(path.join(ERA, f), path.join(ERA, `${f}.desktop-build-hidden`));
      hidden.push(f);
    }
    try {
      run(process.execPath, [path.join(ERA, "node_modules", "next", "dist", "bin", "next"), "build"], { cwd: ERA, env });
    } finally {
      for (const f of hidden) fs.renameSync(path.join(ERA, `${f}.desktop-build-hidden`), path.join(ERA, f));
    }
  }
  step("Copying the web app");
  const standalone = path.join(ERA, ".next", "standalone");
  const serverDir = fs.existsSync(path.join(standalone, "server.js")) ? standalone : path.join(standalone, path.basename(ERA));
  if (!fs.existsSync(path.join(serverDir, "server.js"))) throw new Error("No standalone server.js: build with ERA_TARGET=desktop");
  const web = path.join(OUT, "web");
  copy(serverDir, web, (src) => {
    const rel = path.relative(serverDir, src).split(path.sep).join("/");
    if (/^\.env/.test(path.basename(src))) return false;
    // sharp is only for image optimisation, which the desktop build turns off, and its native parts are per platform.
    return !/^node_modules\/(@img|sharp)(\/|$)/.test(rel) && !/^\.data(\/|$)/.test(rel);
  });
  copy(path.join(ERA, ".next", "static"), path.join(web, ".next", "static"));
  copy(path.join(ERA, "public"), path.join(web, "public"));
}

// -- 2. Convex functions ------------------------------------------------------------

function buildFunctions() {
  step("Copying Era's Convex functions");
  const fn = path.join(OUT, "functions");
  copy(path.join(ERA, "convex"), path.join(fn, "convex"), (src) => !/node_modules/.test(src));
  copy(path.join(ERA, "src"), path.join(fn, "src"));
  for (const f of ["tsconfig.json", "convex.json"]) if (fs.existsSync(path.join(ERA, f))) fs.copyFileSync(path.join(ERA, f), path.join(fn, f));
  const lock = JSON.parse(fs.readFileSync(path.join(ERA, "package-lock.json"), "utf8"));
  const dependencies = {};
  for (const p of FUNCTION_PACKAGES) {
    const v = lock.packages[`node_modules/${p}`]?.version;
    if (!v) throw new Error(`${p} isn't in era-ai/package-lock.json`);
    dependencies[p] = v;
  }
  const appPkg = JSON.parse(fs.readFileSync(path.join(ERA, "package.json"), "utf8"));
  fs.writeFileSync(path.join(fn, "package.json"), JSON.stringify({ name: "era-functions", private: true, type: appPkg.type, dependencies }, null, 2));
  step(`Installing the functions' packages for ${npmOs}-${arch}`);
  // --os/--cpu pick esbuild's binary for the target; --ignore-scripts because its install check only runs on the host.
  run("npm", ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock", `--os=${npmOs}`, `--cpu=${arch}`], { cwd: fn });
}

// -- 3. Node runtime and the Convex backend --------------------------------------------

async function fetchNode() {
  step(`Adding Node ${NODE_VERSION} for ${platform}-${arch}`);
  const name = { win: `node-${NODE_VERSION}-win-${arch}.zip`, mac: `node-${NODE_VERSION}-darwin-${arch}.tar.gz`, linux: `node-${NODE_VERSION}-linux-${arch}.tar.xz` }[platform];
  const archive = await download(`https://nodejs.org/dist/${NODE_VERSION}/${name}`, path.join(CACHE, name));
  const tmp = path.join(CACHE, "node-unpacked");
  extract(archive, tmp);
  const root = path.join(tmp, fs.readdirSync(tmp)[0]);
  const exe = platform === "win" ? path.join(root, "node.exe") : path.join(root, "bin", "node");
  const dest = path.join(OUT, "node");
  fs.mkdirSync(dest, { recursive: true });
  fs.copyFileSync(exe, path.join(dest, platform === "win" ? "node.exe" : "node"));
  if (platform !== "win") fs.chmodSync(path.join(dest, "node"), 0o755);
  fs.copyFileSync(path.join(root, "LICENSE"), path.join(dest, "LICENSE"));
  fs.rmSync(tmp, { recursive: true, force: true });
}

async function fetchBackend() {
  step(`Adding the Convex backend ${BACKEND_VERSION} for ${platform}-${arch}`);
  const target = {
    "win-x64": "x86_64-pc-windows-msvc",
    "mac-arm64": "aarch64-apple-darwin",
    "mac-x64": "x86_64-apple-darwin",
    "linux-x64": "x86_64-unknown-linux-gnu",
    "linux-arm64": "aarch64-unknown-linux-gnu",
  }[`${platform}-${arch}`];
  if (!target) throw new Error(`No Convex backend for ${platform}-${arch}`);
  const name = `convex-local-backend-${target}.zip`;
  const archive = await download(`https://github.com/get-convex/convex-backend/releases/download/${BACKEND_VERSION}/${name}`, path.join(CACHE, BACKEND_VERSION, name));
  const dest = path.join(OUT, "backend");
  extract(archive, dest);
  if (platform !== "win") fs.chmodSync(path.join(dest, "convex-local-backend"), 0o755);
  else await addVcRuntime(dest);
}

/**
 * The Windows backend needs the Microsoft Visual C++ runtime, which not every PC has. Its three DLLs go next to the
 * program (Microsoft allows this "app-local" copy), taken from the msvc-runtime package on PyPI, checked by hash.
 */
async function addVcRuntime(dest) {
  const url = "https://files.pythonhosted.org/packages/98/33/be9ef68901200813fc174a06758b4ae48ca4eb58fa783280dd879d5fd048/msvc_runtime-14.51.36231-cp312-cp312-win_amd64.whl";
  const sha256 = "89f70d1a37bb64164cdb09d02dd82d6b1400e1310be2995b4ed5a9f23efe2222";
  const wheel = await download(url, path.join(CACHE, "msvc_runtime-14.51.36231-win_amd64.zip"));
  const got = createHash("sha256").update(fs.readFileSync(wheel)).digest("hex");
  if (got !== sha256) throw new Error(`msvc-runtime download doesn't match its hash (${got})`);
  const tmp = path.join(CACHE, "vc-unpacked");
  extract(wheel, tmp);
  const dir = path.join(tmp, "msvc_runtime-14.51.36231.data", "data", "Scripts");
  for (const dll of ["msvcp140.dll", "vcruntime140.dll", "vcruntime140_1.dll"]) fs.copyFileSync(path.join(dir, dll), path.join(dest, dll));
  fs.rmSync(tmp, { recursive: true, force: true });
}

// -- 4. the app itself ---------------------------------------------------------------

function gitSha() {
  const r = spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ERA, encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "nogit";
}

async function packageApp() {
  const pkg = JSON.parse(fs.readFileSync(path.join(DESKTOP, "package.json"), "utf8"));
  const build = `${pkg.version}-${gitSha()}-${new Date().toISOString().replace(/[-:]/g, "").slice(0, 13)}`;
  fs.writeFileSync(path.join(OUT, "version.json"), JSON.stringify({ version: pkg.version, build, platform, arch }, null, 2));
  step(`Packaging Era AI ${build} for ${platform}-${arch}`);
  // Windows: electron-builder makes the app folder, then build/installer.nsi makes the installer. electron-builder's own
  // NSIS target runs its uninstaller through Wine when the build machine isn't Windows; makensis alone needs nothing.
  const target = flag("dir") || platform === "win" ? ["--dir"] : [];
  run(process.execPath, [path.join(DESKTOP, "node_modules", "electron-builder", "cli.js"), `--${platform}`, `--${arch}`, "--publish", "never", ...target], {
    cwd: DESKTOP,
    env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" },
  });
  if (platform === "win" && !flag("dir")) await windowsInstaller(pkg.version);
}

async function windowsInstaller(version) {
  step("Making the Windows installer (makensis)");
  const require = createRequire(path.join(DESKTOP, "package.json"));
  const { getMakeNsisPath } = require("app-builder-lib/out/toolsets/windows.js");
  const nsis = await getMakeNsisPath(undefined, undefined);
  const appDir = path.join(DESKTOP, "release", arch === "x64" ? "win-unpacked" : `win-${arch}-unpacked`);
  const out = path.join(DESKTOP, "release", `Era-AI-${version}-win-${arch}-setup.exe`);
  // makensis takes /D options with a dash on every OS
  run(nsis.path, ["-V2", `-DAPP_DIR=${appDir}`, `-DOUT_FILE=${out}`, `-DVERSION=${version}`, `-DICON=${path.join(DESKTOP, "build", "icon.ico")}`, path.join(DESKTOP, "build", "installer.nsi")], {
    env: { ...process.env, ...(nsis.env ?? {}) },
  });
  console.log(`  installer: ${out} (${Math.round(fs.statSync(out).size / 1048576)} MB)`);
}

if (!fs.existsSync(path.join(ERA, "node_modules", "next"))) {
  console.error('Run "npm ci" in era-ai first.');
  process.exit(1);
}
if (!fs.existsSync(path.join(DESKTOP, "node_modules", "electron-builder"))) {
  console.error('Run "npm ci" in era-ai/desktop first.');
  process.exit(1);
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
buildWeb();
buildFunctions();
await fetchNode();
await fetchBackend();
await packageApp();
console.log(`\nDone: ${path.join(DESKTOP, "release")}`);
