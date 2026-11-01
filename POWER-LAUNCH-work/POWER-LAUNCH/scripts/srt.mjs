// node scripts/srt.mjs [out.srt] — captions from the live timeline (VO lines + key on-screen text), re-timed with vo:sync.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const T = JSON.parse(execFileSync('node', [path.join(root, 'scripts/timeline_dump.mjs')]).toString());
const vo = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, 'src/data/vo-map.json'))).parts.map((p) => [p.id, p]));
const ts = (f) => { const ms = Math.round((f / 30) * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const subs = [];
for (const b of T.beats) for (const v of b.vo) subs.push([b.from + v.at, b.from + v.at + Math.max(v.dur, 36), vo[v.id].text.replace('...', '…')]);
subs.sort((a, b) => a[0] - b[0]);
for (let i = 0; i < subs.length - 1; i++) subs[i][1] = Math.min(subs[i][1], subs[i + 1][0] - 2);
const out = process.argv[2] || path.join(root, 'exports/preview/POWER_MAINFILM_PREVIEW.srt');
fs.writeFileSync(out, subs.map((s, i) => `${i + 1}\n${ts(s[0])} --> ${ts(s[1])}\n${s[2]}\n`).join('\n'));
console.log('wrote', out, subs.length, 'captions');
