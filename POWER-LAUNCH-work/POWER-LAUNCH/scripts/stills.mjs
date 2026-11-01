// Render stills of a composition: node scripts/stills.mjs <CompId> [every=4] [from] [to] [outDir]
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition, openBrowser } from '@remotion/renderer';
import path from 'node:path'; import fs from 'node:fs';
const [id, everyS = '4', fromS, toS, outS] = process.argv.slice(2);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const BROWSER = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public') });
const chromiumOptions = { gl: 'swangle', enableMultiProcessOnLinux: true };
const browser = await openBrowser('chrome', { browserExecutable: BROWSER, chromiumOptions });
const inputProps = {};
const comp = await selectComposition({ serveUrl, id, inputProps, puppeteerInstance: browser, browserExecutable: BROWSER, chromiumOptions });
const out = outS || path.join(root, 'production/stills', id);
fs.mkdirSync(out, { recursive: true });
const from = fromS ? +fromS : 0, to = toS ? +toS : comp.durationInFrames - 1, every = +everyS;
const list = process.env.FRAMES ? process.env.FRAMES.split(',').map(Number) : null;
const frames = list ?? Array.from({ length: Math.floor((to - from) / every) + 1 }, (_, i) => from + i * every);
for (const f of frames) {
  const t0 = Date.now();
  await renderStill({ composition: comp, serveUrl, frame: f, output: path.join(out, `f${String(f).padStart(4, '0')}.jpg`), imageFormat: 'jpeg', jpegQuality: 88, puppeteerInstance: browser, onBrowserLog: process.env.LOG ? (l) => console.log('[browser]', l.type, l.text.slice(0, 300)) : undefined, chromiumOptions, inputProps, browserExecutable: BROWSER });
  console.log('frame', f, Date.now() - t0, 'ms');
}
await browser.close({ silent: true });
