// Dev harness: serve the project, load a page in SwiftShader Chrome, seek the Three.js layer to given times,
// print console + per-frame timing, save screenshots. Usage: node scripts/probe.mjs <page.html> <outdir> t1,t2,...
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire("/root/.npm/_npx/702923228c2ce1e6/node_modules/hyperframes/package.json");
const puppeteer = require("puppeteer-core");
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const [page_, out, times, full] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".glb": "model/gltf-binary", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".mp4": "video/mp4", ".wav": "audio/wav" };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); s.end(d); }); });
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;
const browser = await puppeteer.launch({ executablePath: "/root/.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
try {
  const pg = await browser.newPage();
  await pg.setViewport({ width: 1920, height: 1080 });
  pg.on("console", (m) => console.log("[page]", m.text()));
  pg.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await pg.evaluateOnNewDocument(() => { window.__timelines = {}; window.__hf = { buildReady: {} }; });
  await pg.goto(`http://localhost:${port}/${page_}`, { waitUntil: "load", timeout: 120000 });
  const t0 = Date.now();
  await pg.evaluate(async () => { await Promise.all(Object.values(window.__hf.buildReady)); await document.fonts.ready; });
  console.log("build ms", Date.now() - t0);
  if (process.env.PROBE_JS) await pg.evaluate(process.env.PROBE_JS);
  for (const t of times.split(",").map(Number)) {
    const a = Date.now();
    await pg.evaluate((t) => { const tl = window.__timelines.main; if (tl && tl.seek) tl.seek(t, false); window.__hfThreeTime = t; window.dispatchEvent(new CustomEvent("hf-seek", { detail: { time: t } })); }, t);
    const b = Date.now();
    await pg.screenshot({ path: `${out}/t${t.toFixed(2).padStart(6, "0")}.jpg`, type: "jpeg", quality: 85, ...(full ? {} : { clip: { x: 0, y: 0, width: 1920, height: 1080 } }) });
    console.log(`t=${t} seek+render ${b - a}ms, total ${Date.now() - a}ms`);
  }
} finally { await browser.close(); srv.close(); }
