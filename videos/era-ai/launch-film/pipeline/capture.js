// Deterministic capture of the live site: frozen page clock, advanced 1/30 s per frame; eased scrolls; typed prompts.
// node capture.js <clipName>   (clips defined below) -> rec/<clip>.mp4 (1920x1200, 30fps)
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs');
const SITE = 'https://eraaistudio.vercel.app', FPS = 30;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const CLIPS = {
  hero: { url: '/', steps: [['hold', 0, 7]] },
  home_tour: { url: '/', steps: [['hold', 0, .6], ['glide', 1000, 1.4], ['type', 'A 30-second launch film for my coffee brand. Warm film look, captions that pop.', 3.2, 'textarea'], ['hold', null, .8], ['glide', 3650, 1.6], ['hold', null, 1.2], ['glide', 5300, 1.6], ['hold', null, 1.0], ['glide', 7000, 1.6], ['hold', null, 1.0]] },
  captions: { url: '/', steps: [['jump', 8700], ['hold', null, .6], ['glide', 8950, 3.0], ['hold', null, 1.0]] },
  looks: { url: '/', steps: [['jump', 10000], ['hold', null, 4.5]] },
  motion: { url: '/', steps: [['jump', 12300], ['hold', null, .5], ['glide', 12700, 3.0], ['hold', null, .8]] },
  create: { url: '/create', steps: [['hold', 0, .5], ['type', 'Make a launch film for my brand that feels like Apple meets anime.', 3.4, 'textarea'], ['hold', null, 1.6]] },
  stylelab: { url: '/style-lab', steps: [['hold', 0, 1.2], ['glide', 600, 2.6], ['hold', null, 1.2]] },
  developers: { url: '/developers', steps: [['hold', 0, 1.5], ['glide', 500, 2.5], ['hold', null, 1.0]] },
  pricing: { url: '/pricing', steps: [['hold', 0, 1.0], ['glide', 420, 2.4], ['hold', null, 1.6]] },
};
(async () => {
  const name = process.argv[2], C = CLIPS[name]; fs.mkdirSync('rec', { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.2, colorScheme: 'dark' });
  const p = await ctx.newPage();
  await p.goto(SITE + C.url, { waitUntil: 'networkidle', timeout: 60000 }); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important} *{caret-color:#FF5A1F}' });
  await p.clock.install(); await p.clock.pauseAt(Date.now() + 1000);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '' + FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', `rec/${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  let y = 0, frames = 0;
  const shot = async () => { await p.clock.runFor(1000 / FPS); const buf = await p.screenshot({ type: 'jpeg', quality: 92 }); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); frames++; };
  for (const st of C.steps) {
    const [kind, a, dur, sel] = st;
    if (kind === 'jump') { y = a; await p.evaluate(y => window.scrollTo(0, y), y); await p.clock.runFor(800); continue; }
    if (kind === 'hold') { if (a != null) { y = a; await p.evaluate(y => window.scrollTo(0, y), y); } for (let i = 0; i < Math.round(dur * FPS); i++) await shot(); }
    if (kind === 'glide') { const y0 = y, n = Math.round(dur * FPS); for (let i = 1; i <= n; i++) { y = y0 + (a - y0) * ease(i / n); await p.evaluate(y => window.scrollTo(0, y), y); await shot(); } }
    if (kind === 'type') { await p.focus(sel); const n = Math.round(dur * FPS), txt = a; let typed = 0;
      for (let i = 1; i <= n; i++) { const want = Math.round(txt.length * Math.min(1, i / (n * .85))); if (want > typed) { await p.keyboard.insertText(txt.slice(typed, want)); typed = want; } await shot(); } }
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(name, frames, 'frames'); await b.close();
})();
