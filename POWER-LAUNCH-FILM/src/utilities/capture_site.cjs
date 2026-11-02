// Captures https://power-studio.vercel.app (read-only): full-page + per-section screenshots at 1920/3840, DOM brand extraction, scroll videos.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'); const path = require('path');
const OUT = '/home/user/general-workspace/POWER-LAUNCH-FILM/assets/website';
const URL = 'https://power-studio.vercel.app';
(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const browser = await chromium.launch({ proxy, args: ['--no-sandbox'] });
  // ignoreHTTPSErrors scoped to this capture context only (agent proxy re-signs TLS)
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await page.waitForTimeout(2500);
  const info = await page.evaluate(() => {
    const cs = (el) => getComputedStyle(el);
    const colors = {}, fonts = {};
    document.querySelectorAll('*').forEach((el) => { const s = cs(el); [s.color, s.backgroundColor, s.borderColor].forEach(c => { if (c && c !== 'rgba(0, 0, 0, 0)') colors[c] = (colors[c] || 0) + 1; }); fonts[s.fontFamily] = (fonts[s.fontFamily] || 0) + 1; });
    const sections = [...document.querySelectorAll('section, header, footer, nav, main > div')].map((el, i) => { const r = el.getBoundingClientRect(); return { i, tag: el.tagName, id: el.id, cls: el.className && el.className.baseVal === undefined ? String(el.className).slice(0, 80) : '', y: r.top + scrollY, h: r.height, text: el.innerText.slice(0, 400) }; });
    const svgs = [...document.querySelectorAll('svg')].slice(0, 30).map(s => ({ w: s.getBoundingClientRect().width, h: s.getBoundingClientRect().height, html: s.outerHTML.slice(0, 4000), aria: s.getAttribute('aria-label') }));
    const imgs = [...document.querySelectorAll('img')].map(i => ({ src: i.currentSrc || i.src, alt: i.alt, w: i.naturalWidth, h: i.naturalHeight }));
    const links = [...document.querySelectorAll('a')].map(a => ({ t: a.innerText.trim().slice(0, 60), h: a.href }));
    const vids = [...document.querySelectorAll('video')].map(v => ({ src: v.currentSrc || v.src, poster: v.poster }));
    const vars = {}; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) { if (r.selectorText === ':root' || r.selectorText === 'html') { for (const p of r.style) if (p.startsWith('--')) vars[p] = r.style.getPropertyValue(p).trim(); } } } catch (e) {} }
    const fontFaces = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.constructor.name === 'CSSFontFaceRule') fontFaces.push(r.cssText.slice(0, 300)); } catch (e) {} }
    return { title: document.title, meta: [...document.querySelectorAll('meta')].map(m => [m.name || m.getAttribute('property'), m.content]).filter(x => x[0]), H: document.documentElement.scrollHeight, text: document.body.innerText, colors: Object.entries(colors).sort((a, b) => b[1] - a[1]).slice(0, 40), fonts: Object.entries(fonts).sort((a, b) => b[1] - a[1]).slice(0, 12), sections, svgs, imgs, links, vids, vars, fontFaces, favicon: [...document.querySelectorAll('link[rel*=icon]')].map(l => l.href) };
  });
  fs.writeFileSync(path.join(OUT, 'extracted/site-info.json'), JSON.stringify(info, null, 1));
  console.log('title', info.title, 'H', info.H, 'sections', info.sections.length);
  // scroll through once to trigger lazy/reveal animations
  for (let y = 0; y < info.H; y += 400) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(250); }
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, 'screens/full-1920.png'), fullPage: true });
  // viewport-by-viewport section screens at 1920
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  let k = 0;
  for (let y = 0; y < H; y += 1080) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(900); await page.screenshot({ path: path.join(OUT, `screens/s1920-${String(k).padStart(2, '0')}.png`) }); k++; }
  await ctx.close();
  // 3840-wide renders: 1920 CSS viewport at deviceScaleFactor 2
  const ctx2 = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
  const p2 = await ctx2.newPage(); await p2.goto(URL, { waitUntil: 'networkidle', timeout: 90000 }); await p2.waitForTimeout(2000);
  for (let y = 0; y < H; y += 400) { await p2.evaluate(v => window.scrollTo(0, v), y); await p2.waitForTimeout(200); }
  k = 0;
  for (let y = 0; y < H; y += 1080) { await p2.evaluate(v => window.scrollTo(0, v), y); await p2.waitForTimeout(900); await p2.screenshot({ path: path.join(OUT, `screens/s3840-${String(k).padStart(2, '0')}.png`) }); k++; }
  await p2.evaluate(() => window.scrollTo(0, 0)); await p2.waitForTimeout(800);
  await p2.screenshot({ path: path.join(OUT, 'screens/full-3840.png'), fullPage: true }).catch(e => console.log('full3840 fail', e.message));
  await ctx2.close();
  // smooth-scroll + interaction recordings
  const ctx3 = await browser.newContext({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true, recordVideo: { dir: path.join(OUT, 'video'), size: { width: 1920, height: 1080 } } });
  const p3 = await ctx3.newPage(); await p3.goto(URL, { waitUntil: 'networkidle', timeout: 90000 }); await p3.waitForTimeout(2500);
  await p3.mouse.move(960, 540);
  for (let y = 0; y < H - 1080; y += 6) { await p3.mouse.wheel(0, 6); await p3.waitForTimeout(16); }
  await p3.waitForTimeout(1500);
  // hover links/buttons in view of the top
  await p3.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await p3.waitForTimeout(2500);
  const btns = await p3.$$('a, button');
  for (const b of btns.slice(0, 10)) { try { const bb = await b.boundingBox(); if (bb && bb.y < 1000 && bb.y > 0) { await p3.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 25 }); await p3.waitForTimeout(500); } } catch (e) {} }
  await ctx3.close();
  await browser.close();
  console.log('done');
})().catch(e => { console.error(e); process.exit(1); });
