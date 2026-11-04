// v7 caption QC: loads formats/v7.html in headless Chromium, seeks the real GSAP timeline (window.__timelines.main) frame by frame
// and measures, for every word, the first frame its caption is visible vs its VO start (' + ((['v8', 'v82', 'v83', 'v84'].includes(process.env.PV)) ? 'src/v8/words.json' : 'src/v7/words.json') + '). Also checks that every
// caption box stays inside the frame and the title-safe area (5 % / 5 %). Writes production/reports/V7-CAPTION-SYNC.md + .json.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const words0 = JSON.parse(fs.readFileSync(path.join(ROOT, '' + ((['v8', 'v82', 'v83', 'v84'].includes(process.env.PV)) ? 'src/v8/words.json' : 'src/v7/words.json') + '')));
const words = words0.map((w) => (['v82', 'v83', 'v84'].includes(process.env.PV) ? Object.assign({}, w, { whisper: w.t0, t0: w.onset ?? w.t0 }) : w));
const scriptMd = fs.readFileSync(path.join(ROOT, 'production/scripts/' + ((['v8', 'v82', 'v83', 'v84'].includes(process.env.PV)) ? 'SCRIPT-V8-HISTORY-OF-THE-CUT.md' : 'SCRIPT-V7-REFERENCE-STYLE.md') + ''), 'utf8');
(async () => {
  const browser = await chromium.launch({ executablePath: '/root/.cache/hyperframes/chrome/chrome-headless-shell/linux-152.0.7977.30/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.addInitScript(() => { window.__timelines = {}; }); page.on('pageerror', (e) => console.log('PAGEERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
  fs.writeFileSync(path.join(ROOT, '.v7-qc.html'), fs.readFileSync(path.join(ROOT, ({ v71: 'formats/v71.html', v72: 'formats/v72.html', v8: 'formats/v8.html', v82: 'formats/v82.html', v83: 'formats/v83.html', v84: 'formats/v84.html' }[process.env.PV] || 'formats/v7.html')), 'utf8').replace(/ src="[^"]*\.(mp4|jpg)"/g, '')); await page.goto('file://' + path.join(ROOT, '.v7-qc.html')); fs.unlinkSync(path.join(ROOT, '.v7-qc.html'));
  await page.waitForTimeout(6000); await page.waitForFunction(() => !!(window.__timelines && window.__timelines.main), null, { timeout: 60000, polling: 500 });
  const res = await page.evaluate((W) => {
    const tl = window.__timelines.main; const out = [];
    const vis = (i) => { const e = document.getElementById('w' + i); let n = e, o = 1; while (n && n.id !== 'root') { const s = getComputedStyle(n); o *= parseFloat(s.opacity); if (s.visibility === 'hidden' || s.display === 'none') o = 0; n = n.parentElement; } return o > 0.5; };
    for (const w of W) {
      const f0 = Math.round(w.t0 * 24); let first = null;
      for (let f = Math.max(0, f0 - 4); f <= f0 + 4; f++) { tl.seek(f / 24, false); if (vis(w.i)) { first = f; break; } }
      tl.seek((first ?? f0) / 24 + 0.001, false);
      const r = document.getElementById('w' + w.i).getBoundingClientRect();
      out.push({ i: w.i, w: document.getElementById('w' + w.i).textContent, t0: w.t0, first, off_frames: first === null ? null : +(first - w.t0 * 24).toFixed(3),
                 box: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
    }
    return out;
  }, words);
  await browser.close();
  const offs = res.map((r) => r.off_frames).filter((x) => x !== null);
  const maxAbs = Math.max(...offs.map(Math.abs)); const early = res.filter((r) => r.first !== null && r.first < r.t0 * 24 - 1e-6); const maxEarly = early.length ? Math.max(...early.map((r) => r.t0 * 24 - r.first)) : 0; const maxLate = Math.max(...offs); const missing = res.filter((r) => r.first === null);
  const over = res.filter((r) => r.box[0] < 0 || r.box[2] > 1920 || r.box[1] < 0 || r.box[3] > 1080);
  const unsafe = res.filter((r) => r.box[0] < 96 || r.box[2] > 1824 || r.box[1] < 54 || r.box[3] > 1026);
  const norm = (s) => s.replace(/[^A-Za-z0-9']/g, '');
  const scriptWords = scriptMd.split('## VO SCRIPT')[1].split('\n').slice(1).join('\n').split((['v8', 'v82', 'v83', 'v84'].includes(process.env.PV)) ? '## Footage' : '---')[0].split(/\s+/).filter(Boolean).map((w) => ((['v8', 'v82', 'v83', 'v84'].includes(process.env.PV)) && /^nineteen$/i.test(w) ? '19' : w)).map(norm);
  const spell = res.filter((r, k) => norm(r.w) !== scriptWords[k]);
  const names = ((['v8', 'v82', 'v83', 'v84'].includes(process.env.PV)) ? ['Kuleshov', 'Eisenstein', 'Odessa', 'YouTube', 'MrBeast', 'POWER', '1903', '1925', '2005', '19'] : ['MrBeast', 'Casey', 'Neistat', 'Alex', 'Hormozi', 'POWER']).map((n) => [n, res.filter((r) => r.w.startsWith(n)).map((r) => r.w).join(' ')]);
  let md = `# V${({ v71: '7.1', v72: '7.2', v8: '8', v82: '8.2', v83: '8.3', v84: '8.4' })[process.env.PV] || '7'} caption sync QC\n\nMeasured on the built composition (${({ v71: 'formats/v71.html', v72: 'formats/v72.html', v8: 'formats/v8.html', v82: 'formats/v82.html', v83: 'formats/v83.html', v84: 'formats/v84.html' })[process.env.PV] || 'formats/v7.html'}): headless Chromium seeks the real GSAP timeline frame by frame (24 fps) and reads each caption word's computed visibility.\nReference times: ${['v82', 'v83', 'v84'].includes(process.env.PV) ? 'the SPOKEN ONSET of each word (src/v8/words.json "onset": the later of the VO-waveform onset and the Whisper start; see src/v8/onset_v8.py)' : process.env.PV === 'v8' ? 'src/v8/words.json (Whisper word starts aligned to the written v8 script: "Mr."+"Beast" merged to MrBeast, "Lincoln" split to Link + in, "nineteen" shown as 19)' : 'src/v7/words.json (Whisper word starts aligned to the script; 3 collapsed Whisper pairs re-timed from the VO energy onset: "Not" 29.48 -> 29.30, "Casey" 38.58 -> 38.38, "and" 57.38 -> 57.33)'}.\n\n`;
  md += `| metric | value |\n|---|---|\n| words | ${res.length} |\n| words never shown | ${missing.length} |\n| **words visible BEFORE their spoken onset** | **${early.length} (max early ${maxEarly.toFixed(3)} frames)** |\n| max late | ${maxLate.toFixed(3)} frames |\n| **max |offset|** | **${maxAbs.toFixed(3)} frames (${(maxAbs / 24 * 1000).toFixed(1)} ms)** |\n| mean |offset| | ${(offs.reduce((a, b) => a + Math.abs(b), 0) / offs.length).toFixed(3)} frames |\n| within ±1 frame | ${offs.filter((x) => Math.abs(x) <= 1).length}/${res.length} |\n| caption boxes outside the frame | ${over.length} |\n| caption boxes outside title-safe (5 %) | ${unsafe.length}${unsafe.length ? ' (' + unsafe.map((u) => u.w).join(', ') + ')' : ''} |\n| spelling vs script (punctuation ignored) | ${spell.length ? spell.map((s) => s.w).join(', ') : 'all ' + res.length + ' match'} |\n\n`;
  md += `Names on screen: ${names.map(([n, v]) => `${n} -> "${v}"`).join('; ')}\n\nOffset = first visible frame - VO start x 24 (negative = up to half a frame early, by design: each word is snapped to the nearest frame).\n\n| # | word | VO start (s) | first frame | offset (frames) | box (l,t,r,b) |\n|---|---|---|---|---|---|\n`;
  for (const r of res) md += `| ${r.i} | ${r.w} | ${r.t0.toFixed(3)} | ${r.first} | ${r.off_frames} | ${r.box.join(',')} |\n`;
  fs.writeFileSync(path.join(ROOT, ({ v71: 'production/reports/V7.1-CAPTION-SYNC.md', v72: 'production/reports/V7.2-CAPTION-SYNC.md', v8: 'production/reports/V8-CAPTION-SYNC.md', v82: 'production/reports/V8.2-CAPTION-SYNC.md', v83: 'production/reports/V8.3-CAPTION-SYNC.md', v84: 'production/reports/V8.4-CAPTION-SYNC.md' }[process.env.PV] || 'production/reports/V7-CAPTION-SYNC.md')), md);
  console.log('early', early.length, 'maxEarly', maxEarly.toFixed(3), 'maxLate', maxLate.toFixed(3), 'words', res.length, 'missing', missing.length, 'max|off|', maxAbs, 'frames; outside frame', over.length, 'unsafe', unsafe.length, 'spell', spell.length);
})();
