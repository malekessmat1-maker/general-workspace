// Read-only element captures for Act 7 panels (service cards, BOOST, portal, work, before/after levels).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', 'assets/website/elements'); fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  await p.goto('https://power-studio.vercel.app', { waitUntil: 'networkidle', timeout: 90000 }); await p.keyboard.press('Escape'); await p.waitForTimeout(2000);
  const log = [];
  const card = async (text, name, up = 3) => {
    const h = p.locator('h3', { hasText: text }).first(); if (!(await h.count())) { log.push(name + ': not found'); return; }
    let el = h; for (let i = 0; i < up; i++) el = el.locator('xpath=..');
    await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(1200); await el.screenshot({ path: path.join(OUT, name + '.png') }); log.push(name);
  };
  for (const [t, n] of [['Long-form editing', 'svc_longform'], ['Short-form editing', 'svc_shortform'], ['Motion design', 'svc_motion'], ['Content strategy', 'svc_strategy'], ['Content production support', 'svc_production'], ['Distribution', 'svc_distribution']]) await card(t, n, 2);
  // section panels
  for (const [sel, n] of [['#boost', 'sec_boost'], ['#portal', 'sec_portal']]) { const s = p.locator(sel); await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); await s.screenshot({ path: path.join(OUT, n + '.png') }); log.push(n); }
  // work: chess film card (POWER's own Blender piece)
  const chess = p.getByText('Puppeteer', { exact: false }).first(); let el = chess; for (let i = 0; i < 3; i++) el = el.locator('xpath=..');
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500); await el.screenshot({ path: path.join(OUT, 'work_chess_card.png') }); log.push('work_chess_card');
  // before/after: find the comparison block, then each level button
  const head = p.getByText('Same moment. Three levels.').first(); await head.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500);
  const box = await p.evaluate(() => { const h = [...document.querySelectorAll('h3')].find(x => x.innerText.includes('Same moment')); const sec = h.closest('section') || h.parentElement.parentElement.parentElement; const r = sec.getBoundingClientRect(); return { y: r.top + scrollY }; });
  await p.evaluate(y => scrollTo(0, y - 60), box.y); await p.waitForTimeout(1500);
  const buttons = await p.locator('button').evaluateAll(bs => bs.map((b, i) => ({ i, t: b.innerText.replace(/\s+/g, ' ').trim() })).filter(x => /Light|Medium|Complex/.test(x.t)));
  log.push('level buttons: ' + JSON.stringify(buttons));
  for (const lv of ['Light', 'Medium', 'Complex']) {
    const btn = buttons.find(x => x.t.includes(lv)); if (!btn) continue;
    await p.locator('button').nth(btn.i).click(); await p.waitForTimeout(3000);
    await p.screenshot({ path: path.join(OUT, 'ba_' + lv.toLowerCase() + '.png') }); log.push('ba_' + lv.toLowerCase());
  }
  fs.writeFileSync(path.join(OUT, 'LOG.json'), JSON.stringify({ captured: new Date().toISOString(), log }, null, 1)); console.log(log.join('\n')); await b.close();
})();
