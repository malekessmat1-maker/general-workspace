// Dev harness (adapted from POWER-KINETIC-REEL): serve the project, load index.html in SwiftShader Chrome,
// seek given times (seconds) and save JPG stills. Usage: node src/tools/devshot.cjs OUTDIR t1 t2 ...
const path = require('path'), http = require('http'), fs = require('fs');
const puppeteer = require(process.env.PUP || '/root/.npm/_npx/702923228c2ce1e6/node_modules/puppeteer-core');
const ROOT = path.resolve(__dirname, '../..');
const CH = '/root/.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.json': 'application/json', '.jpg': 'image/jpeg', '.wav': 'audio/wav' };
const V = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('data-format="9x16"');
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port; const out = process.argv[2]; const ts = process.argv.slice(3).map(Number);
  fs.mkdirSync(out, { recursive: true });
  const b = await puppeteer.launch({ executablePath: CH, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'], defaultViewport: V ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 } });
  const pg = await b.newPage();
  pg.on('console', (m) => console.log('[console]', m.type(), m.text()));
  pg.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await pg.evaluateOnNewDocument((FLAGS) => { window.__timelines = {}; window.P3_FLAGS = FLAGS; }, process.env.FLAGS || '');
  const t0 = Date.now();
  await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
  for (let i = 0; i < 180 && !(await pg.evaluate(() => !!(window.__timelines && window.__timelines.main))); i++) await new Promise((r) => setTimeout(r, 1000));
  console.log('ready in', Date.now() - t0, 'ms');
  for (const t of ts) {
    const tf = Date.now();
    const ms = await pg.evaluate((t) => {
      document.querySelectorAll('[data-start]').forEach((e) => { if (e.id === 'root') return; const s = +e.dataset.start, d = +e.dataset.duration; e.style.visibility = t >= s && t < s + d ? 'visible' : 'hidden'; });
      const a = performance.now(); window.__timelines.main.seek(t); return performance.now() - a;
    }, t);
    await pg.screenshot({ path: path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`), type: 'jpeg', quality: 88 });
    console.log('t', t, 'render', ms.toFixed(0), 'ms', 'total', Date.now() - tf, 'ms');
  }
  await b.close(); srv.close();
});
