// Read-only: discover the work videos hosted by power-studio.vercel.app (network capture + <video>/<source> attributes after triggering playback).
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs');
(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const b = await chromium.launch({ proxy, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true });
  const p = await c.newPage(); const media = new Set();
  p.on('response', r => { const ct = r.headers()['content-type'] || ''; const u = r.url(); if (ct.startsWith('video/') || /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(u)) media.add(u.split('#')[0]); });
  await p.goto('https://power-studio.vercel.app', { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(1500); try { await p.getByText('Skip intro').click({ timeout: 4000 }); } catch (e) { await p.keyboard.press('Escape'); }
  await p.waitForTimeout(2000);
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += 300) { await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(250); }
  // force-load every video element and hover every card
  const info = await p.evaluate(async () => {
    const out = []; const vids = [...document.querySelectorAll('video')];
    for (const v of vids) { v.preload = 'auto'; try { v.muted = true; await v.play().catch(() => {}); } catch (e) {} }
    await new Promise(r => setTimeout(r, 3000));
    for (const v of vids) { const srcs = [v.currentSrc, v.src, ...[...v.querySelectorAll('source')].map(s => s.src), v.getAttribute('data-src') || ''].filter(Boolean);
      const card = v.closest('article, li, [class*=card], div'); const txt = card ? card.innerText.slice(0, 120).replace(/\n+/g, ' | ') : '';
      out.push({ srcs, poster: v.poster, txt, w: v.videoWidth, h: v.videoHeight, dur: v.duration }); }
    return out;
  });
  const cards = await p.$$('video'); for (const v of cards) { try { await v.scrollIntoViewIfNeeded(); await v.hover({ timeout: 1500 }); await p.waitForTimeout(400); } catch (e) {} }
  await p.waitForTimeout(3000);
  // also scan JS bundles / HTML for media paths
  const html = await p.content(); const paths = [...new Set((html.match(/\/media\/[A-Za-z0-9_\-\/\.]+\.(mp4|webm|mov|jpg|png|webp)/g) || []))];
  fs.writeFileSync('/home/user/general-workspace/POWER-LAUNCH-FILM/assets/portfolio/discovery.json', JSON.stringify({ network: [...media], videos: info, htmlPaths: paths }, null, 1));
  console.log('network media', media.size, 'video els', info.length, 'html paths', paths.length);
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
