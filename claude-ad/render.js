// Renders index.html frame-by-frame into frames/ for ffmpeg.
// Usage: node render.js [fps]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const fps = +process.argv[2] || 30, dur = 32;
  const out = path.join(__dirname, 'frames');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto('file://' + path.join(__dirname, 'index.html') + '?render=1');
  await page.waitForFunction(() => window.__ready);
  const canvas = await page.$('canvas');
  for (let f = 0; f < fps * dur; f++) {
    await page.evaluate(t => renderAt(t), f / fps);
    await canvas.screenshot({ path: path.join(out, String(f).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 });
    if (f % 60 === 0) console.log(`frame ${f}/${fps * dur}`);
  }
  await browser.close();
})();
