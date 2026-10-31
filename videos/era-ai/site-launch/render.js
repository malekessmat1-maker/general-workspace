// node render.js stills t1 t2 ...  |  node render.js seg <f0> <f1> <out.mp4>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const FPS = 30;
(async () => {
  const [mode, ...args] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', e => console.error('PAGEERR', e.message)); page.on('console', m => console.log('CONSOLE', m.text()));
  await page.addInitScript(o => { window.__RENDER__ = true; window.__SUB__ = o.sub; window.__NOXF__ = o.noxf; if (o.force !== '') window.__FORCE__ = +o.force; }, { sub: +(process.env.SUB || 1), noxf: !!process.env.NOXF, force: process.env.FORCE || '' });
  await page.goto('file://' + path.resolve(__dirname, 'site.html'));
  await page.evaluate(() => window.ready);
  const grab = async t => Buffer.from(await page.evaluate(async t => { if (window.prepPlates) await window.prepPlates(t); window.render(t); return document.getElementById('out').toDataURL('image/jpeg', 0.95).split(',')[1]; }, t), 'base64');
  if (mode === 'stills') {
    fs.mkdirSync(path.join(__dirname, 'build/stills'), { recursive: true });
    for (const a of args) { const t0 = Date.now(); fs.writeFileSync(path.join(__dirname, `build/stills/t${(+a).toFixed(2)}.jpg`), await grab(+a)); console.log(a, Date.now() - t0, 'ms'); }
  } else {
    const [s, e, out] = [+args[0], +args[1], args[2]];
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '' + FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now();
    for (let f = s; f < e; f++) { const b = await grab(f / FPS); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if ((f - s) % 60 === 0) console.log(`${out} ${f} ${((Date.now() - t0) / (f - s + 1)).toFixed(0)}ms/f`); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log('DONE', out);
  }
  await browser.close();
})();
