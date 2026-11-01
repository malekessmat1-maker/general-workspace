// Read-only capture of https://power-studio.vercel.app for Act 7 (Playwright). Never modifies the site.
// Usage: node scripts/capture_site.cjs   → assets/website/*.png + *.webm, logged in assets/website/CAPTURE_LOG.json
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', 'assets/website'); fs.mkdirSync(OUT, { recursive: true });
const URL = 'https://power-studio.vercel.app';
const log = { url: URL, captured: new Date().toISOString(), viewport: '1920x1080@2x', shots: [] };
const smooth = (p, y, ms) => p.evaluate(([y, ms]) => new Promise(r => { const s = scrollY, t0 = performance.now(); const e = t => 1 - Math.pow(1 - t, 3);
  const step = now => { const k = Math.min(1, (now - t0) / ms); scrollTo(0, s + (y - s) * e(k)); k < 1 ? requestAnimationFrame(step) : r(); }; requestAnimationFrame(step); }), [y, ms]);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } } });
  const p = await ctx.newPage();
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(3500); // let the real intro play
  await p.screenshot({ path: path.join(OUT, 'intro_folder.png') }); log.shots.push('intro_folder.png');
  await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  const shot = async (name) => { await p.screenshot({ path: path.join(OUT, name + '.png') }); log.shots.push(name + '.png'); };
  await shot('hero');
  const top = async (sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + scrollY : null; }, sel);
  const textTop = async (txt) => p.evaluate(t => { const e = [...document.querySelectorAll('h1,h2,h3,p,span')].find(x => x.innerText && x.innerText.replace(/\s+/g, ' ').includes(t)); return e ? e.getBoundingClientRect().top + scrollY : null; }, txt);
  // Work
  await smooth(p, await top('#work') - 40, 1800); await p.waitForTimeout(1200); await shot('work_top');
  const chess = await textTop('Puppeteer'); if (chess) { await smooth(p, chess - 600, 1500); await p.waitForTimeout(1500); await shot('work_chess'); }
  const mg = await textTop('3D YouTube homepage'); if (mg) { await smooth(p, mg - 650, 1500); await p.waitForTimeout(1500); await shot('work_motion'); }
  // Before / After
  const ba = await textTop('Same moment. Three levels.');
  if (ba) {
    await smooth(p, ba - 140, 1800); await p.waitForTimeout(2500); await shot('ba_light');
    for (const lvl of ['Medium', 'Complex']) {
      const btn = p.getByText(lvl, { exact: true }).first();
      if (await btn.count()) { await btn.click().catch(() => {}); await p.waitForTimeout(2500); await shot('ba_' + lvl.toLowerCase()); }
    }
  }
  // Services, BOOST, Portal
  await smooth(p, await top('#services') - 20, 2000); await p.waitForTimeout(1500); await shot('services');
  await smooth(p, (await top('#services')) + 700, 1500); await p.waitForTimeout(1200); await shot('services_grid');
  await smooth(p, await top('#boost') - 20, 2500); await p.waitForTimeout(1800); await shot('boost');
  await smooth(p, (await top('#boost')) + 500, 1500); await p.waitForTimeout(1200); await shot('boost_2');
  await smooth(p, await top('#portal') - 20, 2000); await p.waitForTimeout(2000); await shot('portal');
  await smooth(p, (await top('#portal')) + 300, 1500); await p.waitForTimeout(1500); await shot('portal_2');
  await smooth(p, 0, 3000); await p.waitForTimeout(1000);
  const vid = await p.video().path(); await ctx.close();
  fs.renameSync(vid, path.join(OUT, 'site_tour.webm')); log.video = 'site_tour.webm';
  // grab the site's own media POWER made (posters) for the work beat
  for (const m of ['chess-3d.jpg']) {
    const r = await fetch(URL + '/media/real/' + m); if (r.ok) { fs.writeFileSync(path.join(OUT, 'media_' + m), Buffer.from(await r.arrayBuffer())); log.shots.push('media_' + m); }
  }
  fs.writeFileSync(path.join(OUT, 'CAPTURE_LOG.json'), JSON.stringify(log, null, 1));
  await b.close(); console.log(JSON.stringify(log));
})();
