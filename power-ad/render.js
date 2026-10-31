// Renders index.html frame-by-frame with parallel headless pages.
// Usage: node render.js [--v] [--stills 1,5.5,...]   (serve this folder first: python3 -m http.server 8765)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const vertical = args.includes('--v');
const si = args.indexOf('--stills');
const stills = si >= 0 ? args[si + 1].split(',').map(Number) : null;
const FPS = 30, DUR = 34, WORKERS = 4;
const out = path.join(__dirname, stills ? 'frames-stills' : vertical ? 'frames-v' : 'frames');
fs.mkdirSync(out, { recursive: true });
const url = `http://127.0.0.1:8765/index.html?render${vertical ? '&v' : ''}`;
const times = stills || Array.from({ length: FPS * DUR }, (_, f) => f / FPS);

(async () => {
  const browser = await chromium.launch();
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(WORKERS, times.length) }, async () => {
    const page = await browser.newPage({ viewport: vertical ? { width: 540, height: 960 } : { width: 960, height: 540 } });
    page.on('pageerror', e => console.error('page error:', e.message));
    await page.goto(url); await page.waitForFunction(() => window.__ready);
    while (next < times.length) {
      const i = next++, t = times[i];
      await page.evaluate(t => renderAt(t), t);
      const data = await page.evaluate(() => frameData());
      const name = stills ? `s_${t}${vertical ? '_v' : ''}.jpg` : String(i).padStart(4, '0') + '.jpg';
      fs.writeFileSync(path.join(out, name), Buffer.from(data.split(',')[1], 'base64'));
      if (++done % 120 === 0) console.log(`frame ${done}/${times.length}`);
    }
  }));
  await browser.close();
  console.log('done', done);
})();
