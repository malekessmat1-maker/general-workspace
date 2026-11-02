// node render.js stills t1 t2 …            -> production/contact-sheets/stills/t*.jpg
// node render.js seg <f0> <f1> <out.mp4>   (env: RES=1920x1080, SUB=3, PREVIEW=1, FPS=30)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const FPS = +(process.env.FPS || 30), [RW, RH] = (process.env.RES || '1920x1080').split('x').map(Number);
(async () => {
  const [mode, ...args] = process.argv.slice(2);
  const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: Math.min(RW, 1920), height: Math.min(RH, 1920) } });
  page.on('pageerror', e => console.error('PAGEERR', e.message));
  await page.addInitScript(o => { window.__RENDER__ = true; window.__SUB__ = o.sub; window.__RES__ = o.res; window.__PREVIEW__ = o.preview; window.__COMMERCIAL__ = o.commercial; }, { commercial: process.env.COMMERCIAL === '1', sub: +(process.env.SUB || 1), res: [RW, RH], preview: process.env.PREVIEW !== '0' });
  await page.goto('file://' + path.resolve(__dirname, 'index.html'));
  console.log('slots found:', JSON.stringify(await page.evaluate(() => window.ready)));
  const grab = async t => Buffer.from(await page.evaluate(async t => { await window.prepFrame(t); window.render(t); return document.getElementById('out').toDataURL('image/jpeg', 0.94).split(',')[1]; }, t), 'base64');
  if (mode === 'stills') { const d = path.join(__dirname, 'production/contact-sheets/stills'); fs.mkdirSync(d, { recursive: true }); for (const a of args) fs.writeFileSync(path.join(d, `t${(+a).toFixed(2)}.jpg`), await grab(+a)); }
  else { const [s, e, out] = [+args[0], +args[1], args[2]];
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '' + FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const t0 = Date.now(); for (let f = s; f < e; f++) { const b = await grab(f / FPS); if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); if ((f - s) % 90 === 0) console.log(`${out} ${f} ${((Date.now() - t0) / (f - s + 1)).toFixed(0)}ms/f`); }
    ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log('DONE', out); }
  await browser.close();
})();
