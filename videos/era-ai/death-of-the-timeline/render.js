// usage: node render.js stills t1 t2 ...   |   node render.js seg <startFrame> <endFrame> <out.mp4>
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const FPS = 30;
(async () => {
  const [mode, ...args] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--disable-web-security', '--allow-file-access-from-files', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
  await page.addInitScript(() => { window.__RENDER__ = true; });
  await page.goto('file://' + path.resolve(__dirname, 'ad.html'));
  const cues = JSON.parse(fs.readFileSync(path.join(__dirname, 'build/cues.json')));
  await page.evaluate(async c => { await window.ready; window.setCues(c); }, cues);
  const grab = async t => {
    const b64 = await page.evaluate(t => { window.render(t); return document.getElementById('c').toDataURL('image/jpeg', 0.93).split(',')[1]; }, t);
    return Buffer.from(b64, 'base64');
  };
  if (mode === 'stills') {
    fs.mkdirSync(path.join(__dirname, 'build/stills'), { recursive: true });
    for (const a of args) { const t = parseFloat(a); fs.writeFileSync(path.join(__dirname, `build/stills/t${t.toFixed(2)}.jpg`), await grab(t)); }
  } else {
    const [s, e, out] = [parseInt(args[0]), parseInt(args[1]), args[2]];
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = s; f < e; f++) {
      const buf = await grab(f / FPS);
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((f - s) % 150 === 0) console.log(`[${out}] frame ${f} (${((Date.now() - t0) / (f - s + 1)).toFixed(0)} ms/f)`);
    }
    ff.stdin.end(); await new Promise(r => ff.on('close', r));
  }
  await browser.close();
})();
