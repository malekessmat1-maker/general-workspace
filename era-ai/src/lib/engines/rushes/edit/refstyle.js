// What a finished video is like to watch, measured on this computer with no AI: how fast it cuts and whether
// the cuts fall on the beat, its colours and how hard it is graded, whether it has big captions and where, how
// much of it is somebody talking to camera, how busy its sound is. From those measures a style preset is made
// that Rushes can cut another video to. Nothing here looks at what the video says or shows: only at how it is
// made. Every function is plain arithmetic on pixels and samples, so the same file always gives the same answer.
import { CAPTION_MODES } from '../engine/kit-base.js';
import { GRADES } from './styles.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const hex2 = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0');
const hexOf = (c) => '#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2]);
const lumaOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const satOf = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx <= 0 ? 0 : (mx - mn) / mx; };
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0; };

/**
 * One frame, measured. `rgba`: its pixels (any small size; 96 to 256 wide is plenty), `w`, `h`.
 * Returns { luma (0-1 mean), lo, hi (5th and 95th percentile of luma), sat (0-1 mean), warm (-1 to 1: red over
 * blue), samples: [[r, g, b] ...] (a grid of colours for the palette), rows: Float32Array(h) (how much fine
 * detail each row holds across the middle of the frame: lettering shows up as a band of it) }.
 */
export function frameStats(rgba, w, h) {
  const n = w * h;
  const hist = new Uint32Array(256);
  let sl = 0, ss = 0, sw = 0;
  for (let i = 0; i < n; i++) {
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    const l = lumaOf(r, g, b);
    hist[Math.min(255, Math.round(l))]++;
    sl += l; ss += satOf(r, g, b); sw += (r - b) / 255;
  }
  const pct = (p) => { let acc = 0; const want = n * p; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= want) return i / 255; } return 1; };
  const samples = [];
  const gx = 10, gy = Math.max(6, Math.round((10 * h) / w));
  for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) {
    const px = Math.min(w - 1, Math.floor(((x + 0.5) / gx) * w)), py = Math.min(h - 1, Math.floor(((y + 0.5) / gy) * h));
    const i = (py * w + px) * 4;
    samples.push([rgba[i], rgba[i + 1], rgba[i + 2]]);
  }
  // Fine detail along each row, in the middle 80% of the width: the sum of sharp steps in brightness.
  const rows = new Float32Array(h);
  const x0 = Math.floor(w * 0.1), x1 = Math.ceil(w * 0.9);
  for (let y = 0; y < h; y++) {
    let e = 0, prev = -1;
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      const l = lumaOf(rgba[i], rgba[i + 1], rgba[i + 2]);
      if (prev >= 0) { const d = Math.abs(l - prev); if (d > 40) e += 1; }
      prev = l;
    }
    rows[y] = e / Math.max(1, x1 - x0);
  }
  return { luma: sl / n / 255, lo: pct(0.05), hi: pct(0.95), sat: ss / n, warm: sw / n, samples, rows };
}

/**
 * The colours of a video: `samples` [[r, g, b] ...] from many frames, grouped into `k` by k-means from a fixed
 * start (so the answer never changes). Returns [{ hex, share, sat, luma }] with the most common first.
 */
export function paletteOf(samples, k = 5) {
  const pts = samples.filter((c) => c && c.length >= 3);
  if (!pts.length) return [];
  // Start from the colour of middling brightness, then each time from the one furthest from those chosen so far:
  // colours that are really different each get a group, and the same samples always start the same way.
  const sorted = [...pts].sort((a, b) => lumaOf(...a) - lumaOf(...b) || a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  let cents = [sorted[Math.floor(sorted.length / 2)].slice(0, 3)];
  const far = new Float64Array(sorted.length).fill(Infinity);
  while (cents.length < Math.min(k, sorted.length)) {
    const c = cents[cents.length - 1];
    let best = -1, bd = 0;
    for (let i = 0; i < sorted.length; i++) {
      const d = (sorted[i][0] - c[0]) ** 2 + (sorted[i][1] - c[1]) ** 2 + (sorted[i][2] - c[2]) ** 2;
      if (d < far[i]) far[i] = d;
      if (far[i] > bd) { bd = far[i]; best = i; }
    }
    // Nothing further than a shade away: there are no more colours to tell apart.
    if (best < 0 || bd < 400) break;
    cents.push(sorted[best].slice(0, 3));
  }
  let owner = new Int32Array(pts.length);
  for (let it = 0; it < 12; it++) {
    const sum = cents.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < pts.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < cents.length; c++) { const d = (pts[i][0] - cents[c][0]) ** 2 + (pts[i][1] - cents[c][1]) ** 2 + (pts[i][2] - cents[c][2]) ** 2; if (d < bd) { bd = d; best = c; } }
      owner[i] = best;
      const s = sum[best]; s[0] += pts[i][0]; s[1] += pts[i][1]; s[2] += pts[i][2]; s[3]++;
    }
    cents = cents.map((c, i) => (sum[i][3] ? [sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]] : c));
  }
  const count = cents.map(() => 0);
  for (let i = 0; i < pts.length; i++) count[owner[i]]++;
  return cents.map((c, i) => ({ hex: hexOf(c), share: r3(count[i] / pts.length), sat: r3(satOf(c[0], c[1], c[2])), luma: r3(lumaOf(c[0], c[1], c[2]) / 255) })).filter((c) => c.share > 0).sort((a, b) => b.share - a.share);
}

/**
 * Captions, from the detail found along the rows of many frames. Lettering laid over a picture is a band of
 * very fine detail, a few percent of the frame high, in about the same place from frame to frame.
 * `frames`: [{ rows, h? }] as frameStats gives. Returns { on, share (of frames with such a band), y (its
 * middle, 0 top to 1 bottom), size (its height as a part of the frame), where: 'top'|'center'|'bottom' }.
 */
export function captionsOf(frames) {
  const bands = [];
  for (const f of frames) {
    const rows = f.rows, h = rows.length;
    if (h < 12) continue;
    // Only what stands clear of the rest of this frame counts: a busy picture has detail everywhere.
    const base = median(Array.from(rows));
    const thr = Math.max(0.06, base * 3 + 0.03);
    let best = null, run = null;
    for (let y = Math.floor(h * 0.08); y < Math.ceil(h * 0.94); y++) {
      if (rows[y] > thr) { if (!run) run = { y0: y, sum: 0 }; run.sum += rows[y]; run.y1 = y; } else if (run) {
        // Rows of lettering have gaps between lines: a short gap does not end the band.
        let gap = 0;
        while (y + gap < h && rows[y + gap] <= thr && gap < Math.max(2, h * 0.02)) gap++;
        if (y + gap < h && rows[y + gap] > thr && gap < Math.max(2, h * 0.02)) { y += gap - 1; continue; }
        const height = (run.y1 - run.y0 + 1) / h;
        if (height >= 0.018 && height <= 0.24 && (!best || run.sum > best.sum)) best = { ...run, height };
        run = null;
      }
    }
    if (best) bands.push({ y: (best.y0 + best.y1 + 1) / 2 / h, size: best.height });
  }
  const share = frames.length ? bands.length / frames.length : 0;
  if (share < 0.3) return { on: false, share: r2(share), y: 0, size: 0, where: '' };
  const y = median(bands.map((b) => b.y)), size = median(bands.map((b) => b.size));
  // In the same place most of the time, or it is not captions but whatever each shot happens to hold.
  const steady = bands.filter((b) => Math.abs(b.y - y) < 0.12).length / bands.length;
  if (steady < 0.55) return { on: false, share: r2(share), y: 0, size: 0, where: '' };
  return { on: true, share: r2(share), y: r2(y), size: r2(size), where: y < 0.36 ? 'top' : y > 0.62 ? 'bottom' : 'center' };
}

/**
 * The rhythm of the cutting. `cuts`: seconds where the picture changes; `beats`: seconds of the music's beats
 * (may be empty). Returns { shots, avgShot, medianShot, shortest, longest, perMinute, pace: [low, high] (the
 * shot lengths to cut to), onBeat (0-1: how many cuts land within 80 ms of a beat, when there are beats) }.
 */
export function rhythmOf(cuts, duration, beats = []) {
  const marks = [0, ...cuts.filter((t) => t > 0.05 && t < duration - 0.05).sort((a, b) => a - b), duration];
  const lens = [];
  for (let i = 1; i < marks.length; i++) lens.push(marks[i] - marks[i - 1]);
  const avg = lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length);
  const med = median(lens);
  let hit = 0;
  if (beats.length >= 4 && cuts.length) {
    for (const c of cuts) { let near = Infinity; for (const b of beats) { const d = Math.abs(b - c); if (d < near) near = d; } if (near <= 0.08) hit++; }
  }
  const mid = lens.length >= 4 ? med : avg;
  return {
    shots: lens.length, avgShot: r2(avg), medianShot: r2(med), shortest: r2(Math.min(...lens)), longest: r2(Math.max(...lens)),
    perMinute: duration > 0 ? r2((cuts.length / duration) * 60) : 0,
    pace: [Math.max(0.6, Math.round(mid * 0.6 * 10) / 10), Math.max(1.2, Math.round(mid * 1.5 * 10) / 10)],
    onBeat: beats.length >= 4 && cuts.length ? r2(hit / cuts.length) : 0,
  };
}

/**
 * How the sound is filled. `mono`: samples (-1 to 1), `sr`: their rate. Returns { loud (dBFS, RMS of the whole),
 * range (dB between the quiet and the loud tenths of a second), hits (sharp sounds a second: effects, claps,
 * drum hits), energy: [ten numbers 0-1, the loudness along the video], level: 'calm'|'lively'|'loud' }.
 */
export function soundOf(mono, sr) {
  const win = Math.max(1, Math.round(sr * 0.05));
  const n = Math.floor(mono.length / win);
  if (n < 10) return { loud: -90, range: 0, hits: 0, energy: [], level: 'calm' };
  const db = new Float32Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < win; k++) { const x = mono[i * win + k]; s += x * x; }
    total += s;
    db[i] = 10 * Math.log10(s / win + 1e-10);
  }
  const sorted = Array.from(db).sort((a, b) => a - b);
  const q = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  // A sharp sound: a twentieth of a second at least 9 dB louder than the one before it, and not in near silence.
  let hits = 0, last = -9;
  for (let i = 1; i < n; i++) if (db[i] - db[i - 1] >= 9 && db[i] > q(0.5) && i - last >= 3) { hits++; last = i; }
  const energy = [];
  const top = q(0.98), floor = Math.max(top - 40, q(0.05));
  for (let b = 0; b < 10; b++) {
    let s = 0, c = 0;
    for (let i = Math.floor((b / 10) * n); i < Math.floor(((b + 1) / 10) * n); i++) { s += db[i]; c++; }
    energy.push(r2(clamp((s / Math.max(1, c) - floor) / Math.max(1, top - floor), 0, 1)));
  }
  const loud = 10 * Math.log10(total / (n * win) + 1e-10);
  const perSecond = hits / (mono.length / sr);
  return { loud: r2(loud), range: r2(q(0.95) - q(0.1)), hits: r2(perSecond), energy, level: perSecond > 1.2 || loud > -14 ? 'loud' : perSecond > 0.45 || loud > -20 ? 'lively' : 'calm' };
}

/**
 * The grade of a video from its frames' measures: how it differs from a plain picture, as the numbers a grade
 * is made of, and the named grade nearest to it. `stats`: [{ luma, lo, hi, sat, warm }].
 */
export function gradeOf(stats) {
  if (!stats.length) return { name: 'none', contrast: 1, saturation: 1, brightness: 1, warmth: 0, spread: 0, sat: 0, luma: 0 };
  const m = (k) => stats.reduce((a, s) => a + s[k], 0) / stats.length;
  const spread = m('hi') - m('lo'), sat = m('sat'), luma = m('luma'), warm = m('warm');
  // Against an ungraded phone picture: its tones span about 0.72 of the range, a third saturated, mid grey at 0.45.
  const g = {
    contrast: r2(clamp(1 + (spread - 0.72) * 0.6, 0.9, 1.2)),
    saturation: r2(sat < 0.06 ? 0 : clamp(1 + (sat - 0.32) * 0.9, 0.75, 1.3)),
    brightness: r2(clamp(1 + (luma - 0.45) * 0.12, 0.96, 1.05)),
    warmth: r2(clamp(warm * 0.9, -0.16, 0.18)),
  };
  let name = 'natural', best = Infinity;
  // Named after the nearest of the first grades: the 4.3 theme grades (archival, analog and the rest) are part of
  // their themes, and a measured video is described in the words it always was.
  for (const [id, x] of Object.entries(GRADES)) {
    if (id === 'none' || !['natural', 'warm', 'cool', 'punchy', 'film', 'mono'].includes(id)) continue;
    const d = Math.abs(x.contrast - g.contrast) * 2 + Math.abs(x.saturation - g.saturation) + Math.abs(x.warmth - g.warmth) * 3;
    if (d < best) { best = d; name = id; }
  }
  return { name, ...g, spread: r2(spread), sat: r2(sat), luma: r2(luma) };
}

/**
 * A style preset from the measures of a reference video.
 *   m: { name, seconds, cuts: [seconds], beats: [seconds], bpm, frames: [frameStats], faces (0-1: the part of
 *        the sampled frames with somebody facing the camera, or null when not looked for), sound (soundOf) }
 * Returns the preset: what Rushes can apply to another video, and `lines`, the measures in words.
 */
export function styleFrom(m) {
  const rhythm = rhythmOf(m.cuts || [], m.seconds || 0, m.beats || []);
  const grade = gradeOf(m.frames || []);
  const palette = paletteOf((m.frames || []).flatMap((f) => f.samples || []), 5);
  const captions = captionsOf(m.frames || []);
  const sound = m.sound || { loud: -90, range: 0, hits: 0, energy: [], level: 'calm' };
  // The colour that stands out: strong and neither nearly black nor nearly white. The ground: the commonest dark one.
  const strong = [...palette].filter((c) => c.sat >= 0.35 && c.luma >= 0.2 && c.luma <= 0.9).sort((a, b) => b.sat * Math.sqrt(b.share) - a.sat * Math.sqrt(a.share))[0];
  const dark = [...palette].filter((c) => c.luma < 0.3).sort((a, b) => b.share - a.share)[0];
  // How much of it is not somebody talking to camera: pictures laid over, or cut to.
  const away = m.faces == null ? null : r2(clamp(1 - m.faces, 0, 1));
  const brollRate = away == null ? 'balanced' : away >= 0.45 ? 'rich' : away >= 0.2 ? 'balanced' : 'light';
  // Which of the editing styles it is nearest to, from how fast it cuts and how full its sound is.
  const fast = rhythm.avgShot > 0 && rhythm.avgShot <= 2.2, slow = rhythm.avgShot >= 5;
  const style = fast && sound.level === 'loud' ? 'energy' : fast ? (sound.hits > 0.8 ? 'funny' : 'energy') : slow ? (grade.name === 'film' || grade.saturation < 0.95 ? 'cinematic' : 'documentary') : sound.level === 'calm' ? 'formal' : 'clean';
  const motion = { energy: 'electric', funny: 'collage', cinematic: 'editorial', documentary: 'editorial', formal: 'tilt', clean: 'launch' }[style];
  const sfxGain = sound.level === 'loud' ? 3 : sound.level === 'calm' ? -3 : 0;
  const lines = [
    `${rhythm.shots} shots in ${Math.round(m.seconds || 0)} seconds: ${rhythm.avgShot.toFixed(1)} s each on average (half are under ${rhythm.medianShot.toFixed(1)} s), ${rhythm.perMinute.toFixed(0)} cuts a minute.`,
    m.bpm ? `Music near ${Math.round(m.bpm)} BPM${rhythm.onBeat >= 0.5 ? `, and ${Math.round(rhythm.onBeat * 100)}% of the cuts land on a beat` : rhythm.onBeat > 0 ? `; ${Math.round(rhythm.onBeat * 100)}% of the cuts land on a beat` : ''}.` : 'No steady beat was found in its sound.',
    `Graded ${grade.name === 'natural' ? 'lightly' : grade.name}: contrast ${grade.contrast.toFixed(2)}, colour ${grade.saturation.toFixed(2)}, ${grade.warmth > 0.03 ? 'warm' : grade.warmth < -0.03 ? 'cool' : 'neutral'}. Its colours: ${palette.slice(0, 4).map((c) => c.hex).join(', ')}.`,
    captions.on ? `Captions on screen about ${Math.round(captions.share * 100)}% of the time, ${captions.size >= 0.07 ? 'large' : 'small'}, near the ${captions.where === 'center' ? 'middle' : captions.where}.` : 'No steady band of captions was found.',
    away == null ? '' : `Somebody faces the camera in about ${Math.round((1 - away) * 100)}% of it; the rest is other pictures.`,
    `Sound: ${sound.level}, ${sound.hits.toFixed(1)} sharp sounds a second.`,
  ].filter(Boolean);
  return {
    v: 1, name: String(m.name || 'Reference').replace(/\.[a-z0-9]{2,5}$/i, '').slice(0, 60), seconds: r2(m.seconds || 0),
    style, motion, pace: rhythm.pace, rhythm, bpm: m.bpm ? Math.round(m.bpm) : 0,
    grade: { name: grade.name, contrast: grade.contrast, saturation: grade.saturation, brightness: grade.brightness, warmth: grade.warmth },
    palette: palette.map((c) => c.hex), ...(strong ? { accent: strong.hex } : null), ...(dark ? { bg: dark.hex } : null),
    captions: captions.on ? { on: true, where: captions.where, size: captions.size >= 0.07 ? 'large' : 'small', mode: fast ? 'pop' : 'clean' } : { on: false },
    brollRate, away, sfxGain, sound: { level: sound.level, hits: sound.hits, loud: sound.loud, energy: sound.energy },
    lines,
  };
}

/**
 * What a preset changes for a cut: the pace, the look laid over the style's own, how much B-roll and how loud
 * the effects. Returns { style, mstyle, pace, look: { grade, captionMode?, accent?, bg? }, brollRate, sfxGain, captionWhere }.
 * `own`: { brand } - a brand kit's colours are never replaced by a reference's.
 */
export function applyOf(preset, own = {}) {
  if (!preset || typeof preset !== 'object') return null;
  const g = preset.grade || {};
  const base = GRADES[g.name] || GRADES.natural;
  const look = { grade: { ...base, contrast: clamp(Number(g.contrast) || base.contrast, 0.85, 1.25), saturation: clamp(g.saturation === 0 ? 0 : Number(g.saturation) || base.saturation, 0, 1.35), brightness: clamp(Number(g.brightness) || base.brightness, 0.9, 1.1), warmth: clamp(Number(g.warmth) || 0, -0.2, 0.2) } };
  const cap = preset.captions || {};
  if (cap.on && CAPTION_MODES.includes(cap.mode)) look.captionMode = cap.mode;
  const branded = own.brand && (own.brand.accent || own.brand.background);
  if (!branded && /^#[0-9a-f]{6}$/i.test(preset.accent || '')) look.accent = preset.accent;
  return {
    style: preset.style || '', mstyle: preset.motion || '',
    pace: Array.isArray(preset.pace) && preset.pace.length === 2 ? [Number(preset.pace[0]) || 1, Number(preset.pace[1]) || 3] : null,
    look, brollRate: ['light', 'balanced', 'rich'].includes(preset.brollRate) ? preset.brollRate : '',
    sfxGain: clamp(Number(preset.sfxGain) || 0, -6, 6), captionWhere: cap.on ? cap.where || '' : '',
  };
}
