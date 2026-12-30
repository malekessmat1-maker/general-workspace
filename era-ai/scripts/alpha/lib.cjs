/* eslint-disable @typescript-eslint/no-require-imports -- run by node as they are, like the stack they drive */
// Shared by the checks of the private alpha. They drive the real pages of the private stack (scripts/private-stack.mjs)
// in a browser, and read what the engine wrote on this computer. Never point them at the live site: they make edits.
//   ERA_STACK_HOME  the stack's folder (as for private-stack.mjs)      ALPHA_OUT  where screenshots and results go
//   EMAIL, PROFILE  the test account and its browser folder            ALPHA_PASSWORD  one password for the test accounts
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");

const HOME = process.env.ERA_STACK_HOME, OUT = process.env.ALPHA_OUT, PASSWORD = process.env.ALPHA_PASSWORD;
if (!HOME || !OUT || !PASSWORD) throw new Error("set ERA_STACK_HOME, ALPHA_OUT and ALPHA_PASSWORD");
const B = process.env.ALPHA_URL || "http://localhost:3100";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(B)) throw new Error("only a stack on this computer");

exports.B = B;
exports.PASSWORD = PASSWORD;
exports.hash = (x) => crypto.createHash("sha256").update(typeof x === "string" || Buffer.isBuffer(x) ? x : JSON.stringify(x)).digest("hex").slice(0, 12);
exports.out = (name) => { const d = path.join(OUT, name); fs.mkdirSync(d, { recursive: true }); return d + "/"; };
/** The folder in which the engine keeps this project's timeline and films. */
exports.media = (project) => {
  const owners = path.join(HOME, "genesis/projects/owners");
  for (const o of fs.readdirSync(owners)) { const d = path.join(owners, o, "projects", project, "media"); if (fs.existsSync(d)) return d + "/"; }
  throw new Error("no such project here: " + project);
};
exports.rows = () => {
  const rows = [];
  const ok = (check, pass, what = "") => { rows.push({ check, pass: !!pass, what }); console.log(pass ? "PASS" : "FAIL", check, what); };
  return { rows, ok };
};
exports.code = (email) => execFileSync(process.execPath, [path.join(__dirname, "../private-stack.mjs"), "code", email]).toString().trim();
/** A browser of its own, signed in as EMAIL. */
exports.open = async (_state, opt = {}) => {
  const { profile, nologin, email, ...rest } = opt;
  const c = await chromium.launchPersistentContext(path.join(OUT, "profiles", profile || process.env.PROFILE || "one"), { args: ["--no-proxy-server"], viewport: { width: 1360, height: 850 }, ...rest });
  const p = c.pages()[0] || (await c.newPage());
  p.setDefaultTimeout(20_000);
  if (!nologin) {
    await p.goto(B + "/genesis");
    await p.waitForTimeout(2500);
    if (p.url().includes("/login")) {
      await p.fill("input[name=email]", email || process.env.EMAIL);
      await p.fill("input[name=password]", PASSWORD);
      await p.click('main button:has-text("Log in")');
      await p.waitForTimeout(5000);
    }
  }
  return { b: c, c, p };
};
