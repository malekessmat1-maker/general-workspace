// Dev harness: serve the project, load index.html in SwiftShader Chrome, time PK.render and
// screenshot given frames. Usage: node src/tools/devshot.cjs OUTDIR f1 f2 ...   (frames @60)
const path = require('path'), http = require('http'), fs = require('fs');
const PUP = process.env.PUP || '/root/.npm/_npx/702923228c2ce1e6/node_modules/puppeteer-core';
const puppeteer = require(PUP);
const ROOT = path.resolve(__dirname, '../..');
const CH = '/root/.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.json': 'application/json', '.wav': 'audio/wav' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port; const out = process.argv[2]; const frames = process.argv.slice(3).map(Number);
  fs.mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: CH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'], defaultViewport: { width: 1080, height: 1920 } });
  const pg = await b.newPage();
  pg.on('console', (m) => console.log('[console]', m.type(), m.text()));
  pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.evaluateOnNewDocument(() => { window.__timelines = {}; });
  const t0 = Date.now();
  await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
  await pg.waitForFunction(() => window.__timelines && window.__timelines.main, { timeout: 120000 });
  console.log('ready in', Date.now() - t0, 'ms');
  // hide clips outside their window like the runtime does
  for (const f of frames) {
    const ms = await pg.evaluate((f) => {
      const t = f / 60;
      document.querySelectorAll('[data-start]').forEach((e) => { if (e.id === 'root') return; const s = +e.dataset.start, d = +e.dataset.duration; e.style.visibility = t >= s && t < s + d ? 'visible' : 'hidden'; });
      const a = performance.now(); window.__timelines.main.seek(t); return performance.now() - a;
    }, f);
    await pg.screenshot({ path: path.join(out, `f${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 85 });
    console.log('frame', f, 'render', ms.toFixed(0), 'ms');
  }
  await b.close(); srv.close();
});
