// Deterministic capture of the live site: frozen page clock, advanced 1/30 s per frame; eased scrolls; typed prompts.
// node capture.js <clipName>   (clips defined below) -> rec/<clip>.mp4 (1920x1200, 30fps)
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
const SITE = 'https://power-studio.vercel.app', FPS = 30;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const CLIPS = {
  intro: { url: '/', pre: [], steps: [['hold', 0, 2.2], ['click', 'text=Click the folder to open', 0], ['hold', null, 4.5]] },
  hero: { url: '/', pre: ['text=Skip intro'], steps: [['hold', 0, 5.0]] },
  services: { url: '/', pre: ['text=Skip intro'], steps: [['jump', 6700], ['hold', null, .6], ['glide', 7350, 3.0], ['hold', null, 1.2]] },
  pricing: { url: '/', pre: ['text=Skip intro'], steps: [['jump', 8650], ['hold', null, .8], ['glide', 8900, 2.6], ['hold', null, 1.0]] },
  process: { url: '/', pre: ['text=Skip intro'], steps: [['jump', 10100], ['hold', null, .6], ['glide', 11600, 4.0], ['hold', null, .8]] },
  about: { url: '/', pre: ['text=Skip intro'], steps: [['jump', 16700], ['hold', null, .6], ['glide', 17000, 2.5], ['hold', null, .8]] },
};
(async () => {
  const name = process.argv[2], C = CLIPS[name]; fs.mkdirSync('assets/website/rec', { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.2, colorScheme: 'light' });
  const p = await ctx.newPage();
  await p.goto(SITE + C.url, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(2500);
  for (const sel of (C.pre || [])) { const el = await p.$(sel); if (el) { await el.click(); await p.waitForTimeout(2500); } }
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.clock.install(); await p.clock.pauseAt(Date.now() + 1000);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '' + FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', `assets/website/rec/${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let y = 0, frames = 0;
  const shot = async () => { await p.clock.runFor(1000 / FPS); const buf = await p.screenshot({ type: 'jpeg', quality: 92 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); frames++; };
  for (const st of C.steps) {
    const [kind, a, dur, sel] = st;
    if (kind === 'click') { const el = await p.$(a); if (el) await el.click({ noWaitAfter: true, timeout: 5000 }).catch(() => {}); else console.log('no', a); continue; }
    if (kind === 'jump') { y = a; await p.evaluate(y => window.scrollTo(0, y), y); await p.clock.runFor(800); continue; }
    if (kind === 'hold') { if (a != null) { y = a; await p.evaluate(y => window.scrollTo(0, y), y); } for (let i = 0; i < Math.round(dur * FPS); i++) await shot(); }
    if (kind === 'glide') { const y0 = y, n = Math.round(dur * FPS); for (let i = 1; i <= n; i++) { y = y0 + (a - y0) * ease(i / n); await p.evaluate(y => window.scrollTo(0, y), y); await shot(); } }
    if (kind === 'type') { await p.focus(sel); const n = Math.round(dur * FPS), txt = a; let typed = 0;
      for (let i = 1; i <= n; i++) { const want = Math.round(txt.length * Math.min(1, i / (n * .85))); if (want > typed) { await p.keyboard.insertText(txt.slice(typed, want)); typed = want; } await shot(); } }
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(name, frames, 'frames'); await b.close();
})();
