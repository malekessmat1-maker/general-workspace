// Act 6 stand-ins: real captures of Malek's own project "Era AI" (run locally from a COPY of era-ai/; original untouched).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const OUT = path.join(__dirname, '..', 'assets/personal/old-startups'); fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.ERA_URL || 'http://localhost:3111';
(async () => {
  const b = await chromium.launch(); const log = [];
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, colorScheme: 'dark' });
  for (const [name, route, full] of [['era_home', '/', true], ['era_create', '/create', false], ['era_pricing', '/pricing', false], ['era_creators', '/creators', false], ['era_stylelab', '/style-lab', false], ['era_earlyaccess', '/early-access', false], ['era_developers', '/developers', false]]) {
    try {
      await p.goto(BASE + route, { waitUntil: 'networkidle', timeout: 120000 }); await p.waitForTimeout(2500);
      if (full) { const h = await p.evaluate(() => Math.min(document.body.scrollHeight, 9000)); await p.setViewportSize({ width: 1920, height: 1080 }); await p.screenshot({ path: path.join(OUT, name + '_full.png'), fullPage: true, clip: { x: 0, y: 0, width: 1920, height: h } }); }
      await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: path.join(OUT, name + '.png') });
      log.push({ name, route, title: await p.title() });
    } catch (e) { log.push({ name, route, error: String(e).slice(0, 100) }); }
  }
  fs.writeFileSync(path.join(OUT, 'CAPTURE_LOG.json'), JSON.stringify({ source: 'era-ai (local copy, unmodified)', captured: new Date().toISOString(), pages: log }, null, 1));
  console.log(JSON.stringify(log)); await b.close();
})();
