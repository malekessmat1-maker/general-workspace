// Read-only capture of https://power-studio.vercel.app (v2): records the real folder intro interaction, skips it, then
// takes per-section screenshots at 1920 and 3840 (DSF 2), full-page 1920, smooth-scroll recording, logo + font download.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'); const path = require('path');
const OUT = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/website';
const URL = 'https://power-studio.vercel.app';
const SECTIONS = ['top', 'work', 'services', 'pricing', 'how-it-works', 'boost', 'portal', 'about', 'faq', 'contact'];
async function skipIntro(p) {
  await p.waitForTimeout(1500);
  try { await p.getByText('Skip intro').click({ timeout: 4000 }); } catch (e) { await p.keyboard.press('Escape'); }
  await p.waitForTimeout(2500);
}
async function prime(p) { const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 500) { await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(150); } await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800); return H; }
(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const browser = await chromium.launch({ proxy, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const mode = process.argv[2] || 'all';
  if (mode === 'all' || mode === 'video') {
    // 1) intro interaction recording: wait, hover, click the folder, watch it open
    const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true, recordVideo: { dir: path.join(OUT, 'video/raw'), size: { width: 1920, height: 1080 } } });
    const p = await c.newPage(); await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
    await p.waitForTimeout(3500); await p.mouse.move(700, 500); await p.mouse.move(960, 600, { steps: 40 }); await p.waitForTimeout(1200);
    await p.mouse.click(960, 620); await p.waitForTimeout(7000);
    // 2) then smooth wheel scroll through hero, work, services
    await p.mouse.move(960, 540); for (let i = 0; i < 1300; i++) { await p.mouse.wheel(0, 7); await p.waitForTimeout(14); }
    await p.waitForTimeout(1000); await c.close();
    // 3) hero hover + card drag
    const c2 = await browser.newContext({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true, recordVideo: { dir: path.join(OUT, 'video/raw'), size: { width: 1920, height: 1080 } } });
    const p2 = await c2.newPage(); await p2.goto(URL, { waitUntil: 'networkidle', timeout: 90000 }); await skipIntro(p2);
    await p2.waitForTimeout(2500);
    for (const [x, y] of [[400, 300], [1500, 400], [1300, 700], [600, 800], [960, 540]]) { await p2.mouse.move(x, y, { steps: 45 }); await p2.waitForTimeout(300); }
    await p2.mouse.move(1350, 560); await p2.mouse.down(); await p2.mouse.move(1000, 520, { steps: 50 }); await p2.mouse.up(); await p2.waitForTimeout(1500);
    await p2.evaluate(() => document.getElementById('services').scrollIntoView()); await p2.waitForTimeout(1500);
    for (const [x, y] of [[500, 600], [960, 600], [1400, 600], [500, 850], [960, 850], [1400, 850]]) { await p2.mouse.move(x, y, { steps: 30 }); await p2.waitForTimeout(700); }
    await p2.evaluate(() => document.getElementById('pricing').scrollIntoView()); await p2.waitForTimeout(1200);
    for (let i = 0; i < 500; i++) { await p2.mouse.wheel(0, 6); await p2.waitForTimeout(14); }
    await c2.close();
  }
  if (mode === 'all' || mode === 'shots') {
    for (const dsf of [1, 2]) {
      const c = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: dsf, ignoreHTTPSErrors: true });
      const p = await c.newPage(); await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
      const W = dsf === 1 ? 1920 : 3840;
      if (dsf === 1) { await p.screenshot({ path: path.join(OUT, `screens/intro-folder-${W}.png`) }); }
      await skipIntro(p); await prime(p);
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(1500);
      await p.screenshot({ path: path.join(OUT, `screens/hero-viewport-${W}.png`) });
      for (const id of SECTIONS) {
        try {
          await p.evaluate(i => document.getElementById(i).scrollIntoView(), id); await p.waitForTimeout(1300);
          await p.screenshot({ path: path.join(OUT, `screens/section-${id}-viewport-${W}.png`) });
          if (dsf === 1) { const el = await p.$('#' + id); await el.screenshot({ path: path.join(OUT, `screens/section-${id}-full-${W}.png`) }); }
        } catch (e) { console.log('sec fail', id, e.message.slice(0, 100)); }
      }
      if (dsf === 1) { await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(800); await p.screenshot({ path: path.join(OUT, 'screens/full-page-1920.png'), fullPage: true }); }
      await c.close();
    }
  }
  if (mode === 'all' || mode === 'assets') {
    const c = await browser.newContext({ ignoreHTTPSErrors: true }); const p = await c.newPage();
    for (const [u, f] of [['/icon.svg', 'logos/power-icon.svg'], ['/opengraph-image', 'logos/power-og.png'], ['/_next/static/media/e91e1ff17da97c42-s.p.woff2', 'fonts/GeistSans.woff2'], ['/_next/static/media/f5cb94a89b585f0b.p.woff2', 'fonts/GeistMono.woff2']]) {
      try { const r = await p.request.get(URL + u); fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), await r.body()); console.log('got', f, r.status()); } catch (e) { console.log('asset fail', u, e.message); }
    }
    await c.close();
  }
  await browser.close(); console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
