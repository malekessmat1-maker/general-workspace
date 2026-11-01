// node scripts/render.mjs <CompId> [--out file] [--props '{"json":1}'] [--scale 1] [--frames a-b]
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition, openBrowser } from '@remotion/renderer';
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
const args = process.argv.slice(2); const id = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const BROWSER = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const chromiumOptions = { gl: 'swangle', enableMultiProcessOnLinux: true };
const inputProps = JSON.parse(opt('--props', '{}'));
const serveUrl = await bundle({ entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public') });
const browser = await openBrowser('chrome', { browserExecutable: BROWSER, chromiumOptions });
const comp = await selectComposition({ serveUrl, id, inputProps, puppeteerInstance: browser, browserExecutable: BROWSER, chromiumOptions });
const out = opt('--out', path.join(root, 'exports/preview', `${id}.mp4`));
fs.mkdirSync(path.dirname(out), { recursive: true });
const fr = opt('--frames'); const frameRange = fr ? fr.split('-').map(Number) : null;
let last = 0; const t0 = Date.now();
await renderMedia({ composition: comp, serveUrl, codec: 'h264', crf: 18, outputLocation: out, inputProps, puppeteerInstance: browser, browserExecutable: BROWSER,
  chromiumOptions, concurrency: Math.max(1, os.cpus().length - 1), scale: Number(opt('--scale', '1')), frameRange, audioCodec: 'aac', audioBitrate: '320k', timeoutInMilliseconds: 120000,
  onProgress: ({ progress }) => { const p = Math.floor(progress * 20); if (p !== last) { last = p; console.log(`${id} ${Math.round(progress * 100)}% ${((Date.now() - t0) / 1000).toFixed(0)}s`); } } });
await browser.close({ silent: true });
console.log('wrote', out);
