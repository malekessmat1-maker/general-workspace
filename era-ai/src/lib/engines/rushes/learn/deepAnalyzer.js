// The deep reference analyzer (4.7): how a finished edit was made, measured from every frame of it.
//
// 4.0 learned a style from a reference by looking at a frame or two a second inside the window. This reads the whole
// file with FFmpeg at full frame rate (up to 30 frames a second) and measures, on this computer and with no AI:
//   - every cut, to the frame (FFmpeg's scdet, or select=gt(scene) on an older FFmpeg, checked against the frames),
//     the length of every shot, how the pace of the hook differs from the body, and how many cuts land on the beat;
//   - what each cut is, from the six frames before and after it: a hard cut, a whip pan (directional blur), a glitch
//     slice, a film flash or burn, a zoom-through, a cross-dissolve, a page turn, a dip to black, a wipe or a slide;
//   - what the camera does inside each shot, from how the picture moves and scales from frame to frame: a punch-in,
//     a slow drift, a push, a handheld shake, a split screen, a picture card laid over the shot;
//   - the grade: the colour of the shadows, midtones and highlights, saturation, warmth, the brightness histogram,
//     lifted blacks, a vignette, grain, letterbox bars (cropdetect) and FFmpeg's own signalstats;
//   - the captions: where they sit, how many lines and words a line, how often they change, whether they sit on a
//     plate, their colours and how they come on (pop, bounce, slam, fade, slide, typed);
//   - the sound: loudness (ebur128), tempo and beats, bass hits, risers, whooshes on the cuts, how busy the effects
//     are, how much of it is speech and how far the music ducks under the voice.
//
// This file is plain JavaScript with no Node and no browser in it: it builds the FFmpeg arguments, takes the raw
// frames and the samples as they arrive, and returns the measures. Running FFmpeg is the host's business
// (desktop/learn.js in the app; the tests do it themselves). What is measured is numbers about the edit: nothing of
// the reference's pictures, words or sound is kept.

export const ANALYZER_VERSION = 4;
/** The longer side of an analysed frame, the most frames a second that are read, and the frames looked at each side of a cut. */
export const SCAN_LONG = 320;
/** Lettering is read at this many times the size the rest of the picture is measured at. */
export const CAP_K = 2;
export const SCAN_FPS = 30;
export const BOUNDARY = 6;
/** Sound is read as one channel at this rate. */
export const SCAN_SR = 22050;
/** No more of a file than this is read (a reference is a short edit; of a long one the first part is measured). */
export const MAX_SECONDS = 300;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r3 = (v) => Math.round(v * 1000) / 1000;
const r2 = (v) => Math.round(v * 100) / 100;
const hex2 = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
const hexOf = (r, g, b) => `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();
function median(list) {
  if (!list.length) return 0;
  const s = Array.from(list).sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function quantile(list, q) {
  if (!list.length) return 0;
  const s = Array.from(list).sort((a, b) => a - b);
  return s[clamp(Math.round(q * (s.length - 1)), 0, s.length - 1)];
}
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);

/** A list of numbers that grows as frames arrive. */
class Series {
  constructor(per = 1, Type = Float32Array) { this.per = per; this.Type = Type; this.a = new Type(1024 * per); this.n = 0; }
  need(n) { if (n * this.per > this.a.length) { const b = new this.Type(Math.max(this.a.length * 2, n * this.per)); b.set(this.a); this.a = b; } if (n > this.n) this.n = n; }
  set(i, v) { this.need(i + 1); this.a[i] = v; }
  row(i) { return this.a.subarray(i * this.per, (i + 1) * this.per); }
}

// ---- what FFmpeg is asked -------------------------------------------------------------------------------------------

/**
 * The size and rate a file is read at. `info`: { width, height, fps, duration } of the picture as it is shown
 * (upright). The longer side becomes SCAN_LONG, both sides even; a file faster than 30 frames a second is read at 30.
 */
export function scanPlan(info = {}) {
  const W = Math.max(2, Number(info.width) || 1080), H = Math.max(2, Number(info.height) || 1920);
  const k = SCAN_LONG / Math.max(W, H);
  const even = (v) => Math.max(16, Math.round((v * k) / 2) * 2);
  const native = Number(info.fps) || 30;
  const fps = native > SCAN_FPS + 1 ? SCAN_FPS : native < 10 ? SCAN_FPS : Math.round(native * 1000) / 1000;
  const w = even(W), h = even(H);
  const seconds = Math.min(MAX_SECONDS, Number(info.duration) || MAX_SECONDS);
  // (Frames come at CAP_K times the size the picture is measured at: lettering is read at the larger size, where a
  // small caption still has letters, and everything else on the frame shrunk back.)
  const k2 = Math.max(W, H) >= SCAN_LONG * CAP_K ? CAP_K : 1;
  return { w, h, fps, k: k2, fw: w * k2, fh: h * k2, bytes: w * k2 * h * k2 * 3, seconds, shape: W > H * 1.2 ? 'landscape' : H > W * 1.2 ? 'vertical' : 'square', srcW: W, srcH: H, srcFps: native };
}

/**
 * The arguments of the picture pass. One decode: every frame goes to the pipe as raw RGB (stdout) while FFmpeg's
 * own detectors run beside it and print what they find for each frame (stderr): scdet (or select=gte(scene), where
 * `scdet` is false), signalstats and cropdetect.
 */
export function videoArgs(file, plan, { scdet = true } = {}) {
  const scene = scdet ? 'scdet=threshold=6:sc_pass=0,' : "select='gte(scene\\,0)',";
  const k = plan.k || 1;
  // (The measures FFmpeg takes itself are taken at the small size; the frames it hands over are the larger ones.)
  const graph = k > 1
    ? `[0:v:0]fps=${plan.fps},scale=${plan.w * k}:${plan.h * k}:flags=bilinear,split=2[m0][f];[m0]scale=${plan.w}:${plan.h}:flags=bilinear,${scene}signalstats,cropdetect=limit=24:round=2:reset=0,metadata=mode=print[mo];[f]format=rgb24[fo]`
    : `[0:v:0]fps=${plan.fps},scale=${plan.w}:${plan.h}:flags=bilinear,split=2[m][f];[m]${scene}signalstats,cropdetect=limit=24:round=2:reset=0,metadata=mode=print[mo];[f]format=rgb24[fo]`;
  return ['-hide_banner', '-v', 'info', '-nostats', '-nostdin', '-t', String(plan.seconds), '-i', file, '-an', '-sn', '-dn', '-filter_complex', graph,
    '-map', '[fo]', '-f', 'rawvideo', 'pipe:1', '-map', '[mo]', '-f', 'null', '-'];
}

/** The arguments of the sound pass: loudness by ebur128 (printed on stderr) and the samples, one channel, to the pipe. */
export function audioArgs(file, { seconds = MAX_SECONDS } = {}) {
  return ['-hide_banner', '-v', 'info', '-nostats', '-nostdin', '-t', String(seconds), '-i', file, '-vn', '-sn', '-dn', '-af', `ebur128=peak=true,aresample=${SCAN_SR}`, '-ac', '1', '-f', 's16le', 'pipe:1'];
}

/**
 * The arguments that make one contact sheet (a JPEG on stdout) of the frames at `times` (seconds), each `cell`
 * pixels on its longer side, `cols` to a row: the dense look at the moments round the cuts and the captions that a
 * vision model is shown.
 */
export function sheetArgs(file, times, { cols = 6, cell = 256, plan = null, quality = 5 } = {}) {
  const list = times.slice(0, 48).map((t) => Math.max(0, Number(t) || 0));
  const wide = plan && plan.shape === 'landscape';
  const cw = wide ? cell : Math.round((cell * (plan ? plan.w / plan.h : 9 / 16)) / 2) * 2, ch = wide ? Math.round((cell * (plan ? plan.h / plan.w : 9 / 16)) / 2) * 2 : cell;
  const rows = Math.max(1, Math.ceil(list.length / cols));
  // One seek per frame keeps it exact and quick; the frames are stacked into a grid.
  const args = ['-hide_banner', '-v', 'error', '-nostdin'];
  for (const t of list) args.push('-ss', t.toFixed(3), '-t', '0.2', '-i', file);
  const chains = list.map((_, i) => `[${i}:v:0]scale=${cw}:${ch}:flags=bilinear,setsar=1,trim=end_frame=1,setpts=0[s${i}]`).join(';');
  const grid = list.length > 1 ? `${chains};${list.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${list.length}:grid=${Math.min(cols, list.length)}x${rows}:fill=black[o]` : `${chains};[s0]copy[o]`;
  args.push('-filter_complex', grid, '-map', '[o]', '-frames:v', '1', '-q:v', String(quality), '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1');
  return { args, cols: Math.min(cols, list.length), rows, cell: { w: cw, h: ch }, times: list };
}

// ---- what FFmpeg prints -----------------------------------------------------------------------------------------------

/**
 * Reads what the picture pass prints (stderr), a chunk at a time, into per-frame numbers: `score` (scdet's or
 * select's scene score, 0 to 100), `cut` (scdet said a scene began), `yavg`, `ylow`, `yhigh`, `sat`, `hue`
 * (signalstats) and the picture inside any black bars (cropdetect).
 */
export class MetaParser {
  constructor() {
    this.rest = '';
    this.frame = -1;
    this.score = new Series(); this.yavg = new Series(); this.ylow = new Series(); this.yhigh = new Series(); this.sat = new Series(); this.hue = new Series();
    this.cuts = [];
    this.crop = { n: 0, w: 0, h: 0, x: 0, y: 0, W: 0, H: 0, list: [] };
    this.frames = 0;
    this.select = false;
  }
  feed(text) {
    const all = this.rest + text;
    const lines = all.split(/\r?\n/);
    this.rest = lines.pop();
    for (const line of lines) this.line(line);
  }
  end() { if (this.rest) { this.line(this.rest); this.rest = ''; } }
  line(line) {
    let m = /frame:(\d+)\s+pts:\S+\s+pts_time:(-?[\d.]+)/.exec(line);
    if (m) { this.frame = Number(m[1]); this.frames = Math.max(this.frames, this.frame + 1); return; }
    m = /lavfi\.([a-z0-9_.]+)=(\S+)/i.exec(line);
    if (m && this.frame >= 0) {
      const k = m[1], v = Number(m[2]), f = this.frame;
      if (k === 'scd.score') this.score.set(f, v);
      else if (k === 'scene_score') { this.select = true; this.score.set(f, v * 100); }
      else if (k === 'scd.time') this.cuts.push(f);
      else if (k === 'signalstats.YAVG') this.yavg.set(f, v);
      else if (k === 'signalstats.YLOW') this.ylow.set(f, v);
      else if (k === 'signalstats.YHIGH') this.yhigh.set(f, v);
      else if (k === 'signalstats.SATAVG') this.sat.set(f, v);
      else if (k === 'signalstats.HUEMED') this.hue.set(f, v);
      return;
    }
    m = /x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+) w:(\d+) h:(\d+) x:(\d+) y:(\d+)/.exec(line);
    if (m) {
      // (cropdetect narrows as it goes, with reset=0: its last word is the picture common to every frame.)
      const c = this.crop;
      c.n++; c.w = Number(m[5]); c.h = Number(m[6]); c.x = Number(m[7]); c.y = Number(m[8]);
      if (c.n % 15 === 1) c.list.push([c.x, c.y, c.w, c.h]);
    }
  }
}

/** What the sound pass prints: { lufs, lra, peak, momentary: [LUFS, ten a second] }. */
export function parseEbur(text) {
  const mom = [];
  const re = /t:\s*([\d.]+)\s+TARGET:\S+\s+LUFS\s+M:\s*(-?[\d.]+)\s+S:\s*(-?[\d.]+)\s+I:\s*(-?[\d.]+)\s+LUFS/g;
  let m;
  while ((m = re.exec(text))) mom.push(Number(m[2]));
  const tail = text.slice(Math.max(0, text.lastIndexOf('Summary:')));
  const num = (rx) => { const x = rx.exec(tail); return x ? Number(x[1]) : null; };
  const lufs = num(/Integrated loudness:\s*I:\s*(-?[\d.]+)\s*LUFS/);
  return { lufs: lufs != null && lufs > -70 ? lufs : null, lra: num(/Loudness range:\s*LRA:\s*(-?[\d.]+)\s*LU/), peak: num(/True peak:\s*Peak:\s*(-?[\d.]+)\s*dBFS/), momentary: mom };
}

// ---- the frames -----------------------------------------------------------------------------------------------------

const HB = 24; // a frame's colour histogram: eight steps of each of red, green and blue
const TEXT_EDGE = 46; // a step in brightness this big, left to right, may be the edge of a letter

/**
 * Takes the frames of the picture pass in order (`push(rgb)`, each `w * h * 3` bytes) and, at the end, says what
 * was in them (`finish(meta)`, with what FFmpeg printed).
 */
// What plain footage looks like, in numbers: where a tenth, a quarter, half, three quarters and nine tenths of its
// pixels sit between black (0) and white (1), how much colour it has and how warm it is. (Set between what a phone
// or a camera gives untouched and the middle of two hundred finished edits measured with this file: an edit as a
// whole is darker than the footage it is cut from, and only part of that is its grade.)
const PLAIN_TONES = [0.08, 0.18, 0.36, 0.58, 0.77];
const TONE_AT = [0.1, 0.25, 0.5, 0.75, 0.9];
const PLAIN_SATURATION = 0.31, PLAIN_WARMTH = 0.06;

/**
 * The measured colour of an edit (FrameScan's `colour`) as a Rushes grade (styles.js GRADES): each part set so that
 * plain footage comes out looking like the edit. The tone curve is found by asking what contrast and brightness
 * carry plain footage's tones onto the edit's (the engine applies contrast about the middle first, then brightness);
 * half of what that asks is used, because an edit's darkness is as much what was filmed as how it was graded.
 */
export function gradeOfColour(c) {
  if (!c || !Array.isArray(c.hist)) return { contrast: 1, saturation: 1, brightness: 1, warmth: 0, vignette: 0, grain: 0, letterbox: false };
  const total = c.hist.reduce((a, b) => a + b, 0) || 1;
  const at = (q) => { let acc = 0; for (let k = 0; k < c.hist.length; k++) { const v = c.hist[k]; if (acc + v >= total * q) return ((k + (v > 0 ? (total * q - acc) / v : 0.5)) * (256 / c.hist.length)) / 255; acc += v; } return 1; };
  const tones = TONE_AT.map(at);
  // The straight line that best carries the plain tones onto these.
  const mx = mean(PLAIN_TONES), my = mean(tones);
  let sxy = 0, sxx = 0;
  for (let i = 0; i < tones.length; i++) { sxy += (PLAIN_TONES[i] - mx) * (tones[i] - my); sxx += (PLAIN_TONES[i] - mx) ** 2; }
  const slope = sxx > 0 ? sxy / sxx : 1, cross = my - slope * mx;
  // out = ((in - 0.5) * contrast + 0.5) * brightness, so slope = brightness * contrast and cross = brightness * (1 - contrast) / 2.
  const bright = clamp(slope + 2 * cross, 0.3, 2), contrast = clamp(slope / bright, 0.5, 2);
  const sat = Number(c.saturation) || 0, warmth = Number(c.warmth) || 0, vig = Number(c.vignette) || 0, noise = Number(c.noise) || 0;
  const chroma = (z) => (z ? [z[0] - (z[0] + z[1] + z[2]) / 3, z[1] - (z[0] + z[1] + z[2]) / 3, z[2] - (z[0] + z[1] + z[2]) / 3] : [0, 0, 0]);
  const shC = chroma(c.shadows), hiC = chroma(c.highs);
  const shMag = Math.hypot(...shC), hiMag = Math.hypot(...hiC);
  const alike = shMag > 1 && hiMag > 1 ? (shC[0] * hiC[0] + shC[1] * hiC[1] + shC[2] * hiC[2]) / (shMag * hiMag) : 1;
  // Split toning: the shadows pushed one colour and the highlights another. (Both pushed the same way is warmth, or
  // a wash of one colour over everything, which is a tint too when it is strong.)
  const toned = !!c.shadows && !!c.highs && ((shMag >= 8 && hiMag >= 8 && alike < 0.3) || (shMag >= 14 && hiMag >= 18 && Math.abs(warmth - PLAIN_WARMTH) < 0.08));
  const bars = c.bars || {};
  const p1 = Number(c.black) || 0;
  return {
    contrast: r2(clamp(1 + (contrast - 1) * 0.5, 0.88, 1.3)),
    saturation: r2(sat < 0.035 ? 0 : clamp(1 + (sat / PLAIN_SATURATION - 1) * 0.65, 0.4, 1.45)),
    brightness: r2(clamp(1 + (bright - 1) * 0.4, 0.9, 1.07)),
    warmth: r2(sat < 0.035 ? 0 : clamp((warmth - PLAIN_WARMTH) * 1.35, -0.28, 0.28)),
    vignette: r2(clamp((vig - 0.3) * 1.0, 0, 0.5)),
    grain: r2(clamp((noise - 0.9) / 12, 0, 0.3)),
    letterbox: (bars.top || 0) > 0.05 && (bars.bottom || 0) > 0.05,
    ...(p1 > 20 ? { fade: r2(clamp((p1 - 8) / 255, 0, 0.2)) } : null),
    ...(toned ? { tint: [hexOf(...c.shadows.map((v) => v * 0.9)), hexOf(...c.highs), r2(clamp((shMag + hiMag) / 110, 0.1, 0.4))] } : null),
  };
}

export class FrameScan {
  constructor({ w, h, fps, k = 1 }) {
    // (Frames are pushed at k times w x h: see scanPlan. The lettering is read on them as they come.)
    this.k = Math.max(1, Math.round(k)); this.cw = w * this.k; this.ch = h * this.k;
    this.small = this.k > 1 ? new Uint8Array(w * h * 3) : null;
    this.w = w; this.h = h; this.fps = fps; this.n = 0;
    const N = w * h;
    this.Y = new Uint8Array(N); this.Yp = new Uint8Array(N);
    this.hw = w >> 1; this.hh = h >> 1;
    this.H = new Uint8Array(this.hw * this.hh); this.Hp = new Uint8Array(this.hw * this.hh);
    const tk = 64 / Math.max(w, h);
    this.tw = Math.max(8, Math.round(w * tk)); this.th = Math.max(8, Math.round(h * tk));
    this.thumbs = new Series(this.tw * this.th, Uint8Array);
    this.hists = new Series(HB, Uint8Array);
    this.rgbm = new Series(3); // the mean colour of each frame
    for (const k of ['mafd', 'hd', 'my', 'sx', 'sy', 'tx', 'ty', 'zs', 'res', 'white', 'dark', 'band', 'bruns', 'wide', 'noise']) this[k] = new Series();
    this.part = new Series(6); // a change that fills only part of the frame: x0, y0, x1, y1 (0..1), how full, how still the rest
    this.histNow = new Float32Array(HB); this.histPrev = new Float32Array(HB);
    // The blocks the frame-to-frame change is measured in.
    this.gx = Math.max(4, Math.round(this.hw / 9)); this.gy = Math.max(4, Math.round(this.hh / 9));
    this.bd = new Float32Array(this.gx * this.gy);
    this.rowd = new Float32Array(this.hh);
    // Colour, summed over every third frame.
    this.col = { n: 0, sh: [0, 0, 0, 0], mid: [0, 0, 0, 0], hi: [0, 0, 0, 0], hist: new Float64Array(32), sat: 0, satN: 0, centre: 0, centreN: 0, corner: 0, cornerN: 0, cube: new Float64Array(512 * 4), bars: [0, 0, 0, 0] };
    // Lines that stay put across the frame (a split screen).
    this.rowLine = new Float32Array(this.hh); this.colLine = new Float32Array(this.hw); this.lineN = 0;
    // Captions.
    const CN = this.cw * this.ch;
    this.cY = new Uint8Array(CN); this.cYp = new Uint8Array(CN);
    this.run = new Uint8Array(CN);
    this.rowB = new Uint16Array(this.ch); this.colB = new Uint16Array(this.cw);
    this.ringN = 16; this.ringG = new Float32Array(this.ringN * this.ch); this.ringD = new Float32Array(this.ringN * this.ch);
    this.heat = new Float32Array(this.ch);
    this.capEvents = []; this.capPending = []; this.calm = 0; this.lastHard = -99;
    this.rgb = null;
  }

  push(frame) {
    const { w, h, hw, hh } = this;
    const n = this.n;
    // The frame at the size the picture is measured at: each pixel the mean of the k x k it stands for.
    let rgb = frame;
    if (this.k > 1) {
      rgb = this.small;
      const K = this.k, fw = this.cw, div = K * K;
      for (let y = 0, q = 0; y < h; y++) {
        for (let x = 0; x < w; x++, q += 3) {
          let r = 0, g = 0, b = 0;
          for (let j = 0; j < K; j++) { let p = ((y * K + j) * fw + x * K) * 3; for (let i = 0; i < K; i++, p += 3) { r += frame[p]; g += frame[p + 1]; b += frame[p + 2]; } }
          rgb[q] = r / div; rgb[q + 1] = g / div; rgb[q + 2] = b / div;
        }
      }
    }
    let t = this.Y; this.Y = this.Yp; this.Yp = t;
    t = this.H; this.H = this.Hp; this.Hp = t;
    const Y = this.Y, H = this.H, Hp = this.Hp;
    this.rgb = rgb;
    // Brightness of every pixel; the colour histogram and the mean colour from every third.
    const hist = this.histNow;
    hist.fill(0);
    let sy = 0, white = 0, dark = 0, sr = 0, sg = 0, sb = 0, sn = 0;
    for (let y = 0, i = 0, p = 0; y < h; y++) {
      const third = y % 3 === 0;
      for (let x = 0; x < w; x++, i++, p += 3) {
        const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2];
        const v = (r * 77 + g * 150 + b * 29) >> 8;
        Y[i] = v; sy += v;
        if (v > 232) white++; else if (v < 14) dark++;
        if (third && x % 3 === 0) { hist[r >> 5]++; hist[8 + (g >> 5)]++; hist[16 + (b >> 5)]++; sr += r; sg += g; sb += b; sn++; }
      }
    }
    const N = w * h;
    this.my.set(n, sy / N); this.white.set(n, white / N); this.dark.set(n, dark / N);
    this.rgbm.need(n + 1); const cm = this.rgbm.row(n); cm[0] = sr / sn; cm[1] = sg / sn; cm[2] = sb / sn;
    let hd = 0;
    this.hists.need(n + 1);
    const hrow = this.hists.row(n);
    for (let k = 0; k < HB; k++) { const v = hist[k] / sn; hrow[k] = Math.min(255, Math.round(v * 255)); if (n) hd += Math.abs(v - this.histPrev[k]); this.histPrev[k] = v; }
    this.hd.set(n, hd / 3);
    // Half-size brightness, how far it is from the frame before (in all, by row and by block), and how sharp it is each way.
    this.rowd.fill(0); this.bd.fill(0);
    let diff = 0, gxs = 0, gys = 0;
    const gx = this.gx, gy = this.gy;
    for (let y = 0; y < hh; y++) {
      const y2 = y * 2 * w, by = Math.min(gy - 1, (y * gy / hh) | 0) * gx;
      let rd = 0;
      for (let x = 0; x < hw; x++) {
        const j = y2 + x * 2;
        const v = (Y[j] + Y[j + 1] + Y[j + w] + Y[j + w + 1] + 2) >> 2;
        const i = y * hw + x;
        H[i] = v;
        if (n) { const d = v > Hp[i] ? v - Hp[i] : Hp[i] - v; rd += d; this.bd[by + Math.min(gx - 1, (x * gx / hw) | 0)] += d; }
        if (x) { const a = v - H[i - 1]; gxs += a < 0 ? -a : a; }
        if (y) { const a = v - H[i - hw]; gys += a < 0 ? -a : a; }
      }
      this.rowd[y] = rd / hw; diff += rd;
    }
    const mafd = n ? diff / (hw * hh) : 0;
    this.mafd.set(n, mafd); this.sx.set(n, gxs / (hw * hh)); this.sy.set(n, gys / (hw * hh));
    // Bands: a glitch moves a few slices of the frame and leaves the rest.
    let band = 0, bruns = 0;
    if (n && mafd > 1.5) {
      const s = Array.from(this.rowd).sort((a, b) => b - a);
      const top = Math.max(2, Math.round(hh * 0.2));
      let a = 0; for (let k = 0; k < top; k++) a += s[k];
      const lowN = Math.max(2, Math.round(hh * 0.4));
      let lo = 0; for (let k = hh - lowN; k < hh; k++) lo += s[k];
      band = (a / top) / (lo / lowN + 0.6);
      // How many separate bands of rows changed far more than the rest (a caption coming on is one band; a glitch is several).
      const thr = Math.max(8, s[hh >> 1] * 3);
      for (let y = 0, on = false, gap = 9; y < hh; y++) { if (this.rowd[y] >= thr) { if (!on && gap >= 3) bruns++; on = true; gap = 0; } else { on = false; gap++; } }
    }
    this.band.set(n, band); this.bruns.set(n, bruns);
    // A change that fills only part of the frame (a card, a picture in a corner, half of a split screen).
    this.part.need(n + 1);
    const cells = gx * gy, cellPx = (hw * hh) / cells;
    let noise = 0, wide = 0;
    if (n) {
      const vals = new Float32Array(cells);
      for (let c = 0; c < cells; c++) { vals[c] = this.bd[c] / cellPx; if (vals[c] >= 3.2) wide++; }
      wide /= cells;
      const sorted = Array.from(vals).sort((a, b) => a - b);
      const q = Math.max(1, cells >> 2);
      for (let k = 0; k < q; k++) noise += sorted[k];
      noise /= q;
      if (mafd > 2.5) {
        const thr = Math.max(4.5, sorted[cells - 1] * 0.12);
        let x0 = gx, y0 = gy, x1 = -1, y1 = -1, cnt = 0, out = 0, outN = 0;
        for (let c = 0; c < cells; c++) {
          if (vals[c] >= thr) { const cx = c % gx, cy = (c / gx) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; cnt++; } else { out += vals[c]; outN++; }
        }
        if (cnt) {
          const box = (x1 - x0 + 1) * (y1 - y0 + 1);
          const p = this.part.row(n);
          p[0] = x0 / gx; p[1] = y0 / gy; p[2] = (x1 + 1) / gx; p[3] = (y1 + 1) / gy; p[4] = cnt / box; p[5] = outN ? out / outN : 0;
        }
      }
    }
    this.noise.set(n, noise); this.wide.set(n, wide);
    // A small copy of the frame, kept: what the cuts are told apart by afterwards.
    this.thumbs.need(n + 1);
    const th = this.thumbs.row(n), tw = this.tw, tH = this.th;
    for (let ty = 0; ty < tH; ty++) {
      const ya = Math.floor((ty * hh) / tH), yb = Math.max(ya + 1, Math.floor(((ty + 1) * hh) / tH));
      for (let tx = 0; tx < tw; tx++) {
        const xa = Math.floor((tx * hw) / tw), xb = Math.max(xa + 1, Math.floor(((tx + 1) * hw) / tw));
        let s = 0;
        for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) s += H[y * hw + x];
        th[ty * tw + tx] = s / ((yb - ya) * (xb - xa));
      }
    }
    // How the picture moved and scaled since the frame before (not across a hard change: there is nothing to follow).
    const hard = n > 0 && (mafd > 22 || hd / 3 > 0.3);
    if (hard) this.lastHard = n;
    let mv = null;
    if (n && !hard) mv = this.motion();
    this.tx.set(n, mv ? mv.tx : NaN); this.ty.set(n, mv ? mv.ty : NaN); this.zs.set(n, mv ? mv.zs : NaN); this.res.set(n, mv ? mv.res : NaN);
    const still = !!mv && Math.abs(mv.tx) < 0.0035 && Math.abs(mv.ty) < 0.0035 && Math.abs(mv.zs) < 0.004;
    this.calm = still && n - this.lastHard > 3 ? this.calm + 1 : 0;
    if (n % 3 === 0) this.colour(rgb);
    if (n % 3 === 1) this.lines();
    this.captions(frame);
    this.n = n + 1;
  }

  /** Where blocks of the frame before are now: the move of the whole picture and how much it grew, as fractions of the width. */
  motion() {
    const { w, h, hw, hh, H, Hp, Y, Yp } = this;
    const B = 8, S = 3;
    const px = [], py = [], vx = [], vy = [];
    for (let by = B + S; by + B + S + 1 <= hh; by += 2 * B) {
      for (let bx = B + S; bx + B + S + 1 <= hw; bx += 2 * B) {
        let tex = 0;
        for (let y = 0; y < B; y++) { const o = (by + y) * hw + bx; for (let x = 1; x < B; x++) { const a = H[o + x] - H[o + x - 1]; tex += a < 0 ? -a : a; } }
        for (let y = 1; y < B; y++) { const o = (by + y) * hw + bx; for (let x = 0; x < B; x += 2) { const a = H[o + x] - H[o + x - hw]; tex += a < 0 ? -a : a; } }
        if (tex < B * B * 3) continue;
        let best = Infinity, bdx = 0, bdy = 0, zero = 0;
        for (let dy = -S; dy <= S; dy++) {
          for (let dx = -S; dx <= S; dx++) {
            let sad = 0;
            for (let y = 0; y < B && sad < best; y++) {
              const o = (by + y) * hw + bx, q = (by + y - dy) * hw + bx - dx;
              for (let x = 0; x < B; x++) { const a = H[o + x] - Hp[q + x]; sad += a < 0 ? -a : a; }
            }
            if (dx === 0 && dy === 0) zero = sad;
            // (A tie goes to staying put.)
            if (sad < best || (sad === best && dx === 0 && dy === 0)) { best = sad; bdx = dx; bdy = dy; }
          }
        }
        if (best > B * B * 14) continue;
        if (zero <= best * 1.02 + 2) { bdx = 0; bdy = 0; }
        // Finer, on the full-size frame: the nine places round it, then between them by a parabola.
        const fx = bx * 2, fy = by * 2, F = B * 2;
        const sadAt = (dx, dy) => {
          let sad = 0;
          for (let y = 0; y < F; y += 2) { const o = (fy + y) * w + fx, q = (fy + y - dy) * w + fx - dx; for (let x = 0; x < F; x += 2) { const a = Y[o + x] - Yp[q + x]; sad += a < 0 ? -a : a; } }
          return sad;
        };
        let cx = bdx * 2, cy = bdy * 2, c0 = Infinity;
        for (let ey = -1; ey <= 1; ey++) for (let ex = -1; ex <= 1; ex++) {
          const dx = bdx * 2 + ex, dy = bdy * 2 + ey;
          if (fx - dx < 0 || fy - dy < 0 || fx - dx + F > w || fy - dy + F > h) continue;
          const s = sadAt(dx, dy);
          if (s < c0 || (s === c0 && dx === 0 && dy === 0)) { c0 = s; cx = dx; cy = dy; }
        }
        // Between whole pixels: the two neighbours' sums of differences, as two straight lines meeting at the best place.
        // (A match that is all but exact sits on a whole pixel: there the neighbours say nothing about a part of one.)
        const part = (a, b) => { const lo = Math.min(a, b); if (lo <= 0) return 0; const trust = clamp(c0 / (lo * 0.3), 0, 1); const den = (a >= b ? a : b) - c0; return den > 0 ? clamp((0.5 * (a - b)) / den, -0.5, 0.5) * trust : 0; };
        let ox = 0, oy = 0;
        if (fx - cx - 1 >= 0 && fx - cx + 1 + F <= w) ox = part(sadAt(cx - 1, cy), sadAt(cx + 1, cy));
        if (fy - cy - 1 >= 0 && fy - cy + 1 + F <= h) oy = part(sadAt(cx, cy - 1), sadAt(cx, cy + 1));
        px.push(fx + B - w / 2); py.push(fy + B - h / 2); vx.push(cx + ox); vy.push(cy + oy);
      }
    }
    if (px.length < 6) return null;
    let use = px.map((_, i) => i), fit = null;
    for (let pass = 0; pass < 3; pass++) {
      const k = use.length;
      let mqx = 0, mqy = 0, mvx = 0, mvy = 0;
      for (const i of use) { mqx += px[i]; mqy += py[i]; mvx += vx[i]; mvy += vy[i]; }
      mqx /= k; mqy /= k; mvx /= k; mvy /= k;
      let num = 0, den = 0;
      for (const i of use) { const qx = px[i] - mqx, qy = py[i] - mqy; num += qx * (vx[i] - mvx) + qy * (vy[i] - mvy); den += qx * qx + qy * qy; }
      const s = den > 0 ? num / den : 0;
      const tx = mvx - s * mqx, ty = mvy - s * mqy;
      const res = use.map((i) => Math.hypot(vx[i] - tx - s * px[i], vy[i] - ty - s * py[i]));
      const med = median(res);
      fit = { tx: tx / w, ty: ty / w, zs: s, res: med, blocks: k };
      const keep = use.filter((_, j) => res[j] <= Math.max(0.6, med * 2.5));
      if (keep.length === use.length || keep.length < 6) break;
      use = keep;
    }
    return fit;
  }

  /** Colour, from one frame: shadows, midtones and highlights, the brightness histogram, saturation, the middle against the corners. */
  colour(rgb) {
    const { w, h, Y } = this, c = this.col;
    // The picture inside any black bars (looked for on every frame: a letterboxed edit keeps them throughout).
    const rowDark = (y) => { let m = 0; for (let x = 2; x < w; x += 6) if (Y[y * w + x] > m) m = Y[y * w + x]; return m < 18; };
    const colDark = (x, ya, yb) => { let m = 0; for (let y = ya; y < yb; y += 6) if (Y[y * w + x] > m) m = Y[y * w + x]; return m < 18; };
    let ya = 0, yb = h, xa = 0, xb = w;
    while (ya < h * 0.4 && rowDark(ya)) ya++;
    while (yb > h * 0.6 && rowDark(yb - 1)) yb--;
    while (xa < w * 0.4 && colDark(xa, ya, yb)) xa++;
    while (xb > w * 0.6 && colDark(xb - 1, ya, yb)) xb--;
    if (ya >= h * 0.4 - 1 || yb <= h * 0.6 + 1) { ya = 0; yb = h; } // a dark frame, not bars
    if (xa >= w * 0.4 - 1 || xb <= w * 0.6 + 1) { xa = 0; xb = w; }
    if (ya > 1) ya += 1; if (yb < h - 1) yb -= 1; if (xa > 1) xa += 1; if (xb < w - 1) xb -= 1;
    const aw = xb - xa, ah = yb - ya;
    const cx0 = xa + Math.round(aw * 0.3), cx1 = xa + Math.round(aw * 0.7), cy0 = ya + Math.round(ah * 0.3), cy1 = ya + Math.round(ah * 0.7);
    const kx = Math.round(aw * 0.14), ky = Math.round(ah * 0.14);
    c.bars[0] += ya / h; c.bars[1] += (h - yb) / h; c.bars[2] += xa / w; c.bars[3] += (w - xb) / w;
    for (let y = ya; y < yb; y += 2) {
      for (let x = xa; x < xb; x += 2) {
        const i = y * w + x, p = i * 3;
        const r = rgb[p], g = rgb[p + 1], b = rgb[p + 2], v = Y[i];
        const z = v < 70 ? c.sh : v > 185 ? c.hi : c.mid;
        z[0] += r; z[1] += g; z[2] += b; z[3]++;
        c.hist[v >> 3]++;
        const mx = r > g ? (r > b ? r : b) : g > b ? g : b, mn = r < g ? (r < b ? r : b) : g < b ? g : b;
        if (mx > 40) { c.sat += (mx - mn) / mx; c.satN++; }
        if (x >= cx0 && x < cx1 && y >= cy0 && y < cy1) { c.centre += v; c.centreN++; } else if ((x < xa + kx || x >= xb - kx) && (y < ya + ky || y >= yb - ky)) { c.corner += v; c.cornerN++; }
        const q = ((r >> 5) << 6 | (g >> 5) << 3 | (b >> 5)) * 4;
        c.cube[q] += r; c.cube[q + 1] += g; c.cube[q + 2] += b; c.cube[q + 3]++;
      }
    }
    c.n++;
  }

  /** Rows and columns where a hard line crosses the whole frame. */
  lines() {
    const { hw, hh, H } = this;
    for (let y = 1; y < hh; y++) {
      let s = 0, strong = 0;
      for (let x = 0; x < hw; x += 2) { const a = H[y * hw + x] - H[(y - 1) * hw + x]; const d = a < 0 ? -a : a; s += d; if (d > 12) strong++; }
      if (strong >= (hw >> 1) * 0.7) this.rowLine[y]++;
    }
    for (let x = 1; x < hw; x++) {
      let strong = 0;
      for (let y = 0; y < hh; y += 2) { const a = H[y * hw + x] - H[y * hw + x - 1]; if ((a < 0 ? -a : a) > 12) strong++; }
      if (strong >= (hh >> 1) * 0.7) this.colLine[x]++;
    }
    this.lineN++;
  }

  /**
   * Words on the picture. The edges of letters are steps in brightness that stay where they are; a caption is a
   * tight band of such edges that all appear together while the picture under them goes on as before.
   */
  captions(rgb) {
    const w = this.cw, h = this.ch, K = this.k, run = this.run, n = this.n;
    const t = this.cY; this.cY = this.cYp; this.cYp = t;
    const Y = this.cY, Yp = this.cYp;
    const rowB = this.rowB, colB = this.colB;
    rowB.fill(0); colB.fill(0);
    // (Kept for the last few frames: how strong the left-to-right steps of each row are, and how much each row
    // changed, for how a caption came on.)
    const ringRow = this.ringG.subarray((n % this.ringN) * h, (n % this.ringN + 1) * h);
    const ringCh = this.ringD.subarray((n % this.ringN) * h, (n % this.ringN + 1) * h);
    let births = 0;
    for (let y = 0; y < h; y++) {
      let g = 0, moved = 0;
      const o = y * w;
      for (let x = 0, p = o * 3; x < w; x++, p += 3) { const v = (rgb[p] * 77 + rgb[p + 1] * 150 + rgb[p + 2] * 29) >> 8; const d = v - Yp[o + x]; moved += d < 0 ? -d : d; Y[o + x] = v; }
      ringCh[y] = n ? moved / w : 0;
      if (y < 1 || y >= h - 1) { ringRow[y] = 0; continue; }
      for (let x = 1; x < w - 1; x++) {
        const i = o + x;
        let a = Y[i + 1] - Y[i - 1];
        if (a < 0) a = -a;
        if (a >= 14) g += a;
        if (a >= TEXT_EDGE) {
          const r = run[i] + 1;
          run[i] = r > 250 ? 250 : r;
          if (r === 3) { births++; rowB[y]++; colB[x]++; }
        } else run[i] = 0;
      }
      ringRow[y] = g;
    }
    // Text that came on while the picture held still (a picture that stops moving makes new edges everywhere). With
    // the camera on the move the picture's own edges do not stay put, so what does stay put is all the more likely
    // lettering: it is taken then too, when nearly all of it is in one band.
    const held = this.calm >= 3;
    if (n - this.lastHard > 3 && births >= 24 * K) {
      let best = null, y = 1;
      while (y < h - 1) {
        if (rowB[y] < 2) { y++; continue; }
        let y1 = y, gap = 0, sum = 0;
        for (let k = y; k < h - 1 && gap <= 3 * K; k++) { if (rowB[k] >= 2) { y1 = k; sum += rowB[k]; gap = 0; } else gap++; }
        if (!best || sum > best.sum) best = { y0: y, y1, sum };
        y = y1 + 1;
      }
      if (best && best.sum >= births * (held ? 0.55 : 0.72) && best.sum >= (held ? 20 : 26) * K && best.y1 - best.y0 + 1 <= h * 0.34) {
        // (The band's sides: the columns the new edges of these rows fall in.)
        let x0 = w, x1 = 0;
        for (let yy = best.y0; yy <= best.y1; yy++) { const o = yy * w; for (let x = 1; x < w - 1; x++) if (run[o + x] === 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
        const dense = best.sum / ((best.y1 - best.y0 + 1) * Math.max(1, x1 - x0 + 1));
        if (x1 > x0 && dense >= 0.02 / (K > 1 ? 1.6 : 1)) {
          for (let yy = best.y0; yy <= best.y1; yy++) this.heat[yy] += rowB[yy];
          // A caption that grows or bounces in settles over a few frames, a part at a time: those are one arrival.
          const last = this.capPending[this.capPending.length - 1];
          if (last && n - last.seen <= 5 && n - 2 - last.ev.n <= 12 && best.y0 <= last.ev.y1 + 6 * K && best.y1 >= last.ev.y0 - 6 * K) {
            const e = last.ev;
            e.y0 = Math.min(e.y0, best.y0); e.y1 = Math.max(e.y1, best.y1); e.x0 = Math.min(e.x0, x0); e.x1 = Math.max(e.x1, x1); e.count += best.sum; e.settled = n - 2;
            last.at = n + 4; last.seen = n;
          } else {
            const ev = { n: n - 2, settled: n - 2, y0: best.y0, y1: best.y1, x0, x1, count: best.sum };
            this.capEvents.push(ev);
            this.capPending.push({ at: n + 4, seen: n, ev });
          }
        }
      }
    }
    while (this.capPending.length && this.capPending[0].at <= n) this.readCaption(this.capPending.shift().ev, rgb);
  }

  /** A caption a few frames after it came on: its lines, its words, what it sits on, its colours and how it arrived. */
  readCaption(ev, rgb) {
    const w = this.cw, h = this.ch, run = this.run, K = this.k;
    // (How many edges a row of letters holds does not double when the frame is twice the size: it grows by about a half.)
    const KC = K > 1 ? 1.5 / K : 1;
    if (this.lastHard > ev.n + 1) return; // the picture was cut away under it: nothing sure to read
    // The whole block round what was new: rows above and below that also hold steady edges, and columns either side
    // no further off than a space between words.
    const cx0 = Math.max(1, ev.x0 - Math.round(w * 0.3)), cx1 = Math.min(w - 2, ev.x1 + Math.round(w * 0.3));
    const rowCount = (y) => { let c = 0; const o = y * w; for (let x = Math.max(1, ev.x0 - 12 * K); x <= Math.min(w - 2, ev.x1 + 12 * K); x++) if (run[o + x] >= 3) c++; return c; };
    const need = Math.max(3, (ev.x1 - ev.x0 + 1) * 0.05 * KC);
    let y0 = ev.y0, y1 = ev.y1;
    const reach = Math.round(h * 0.1);
    for (let gap = 0, y = ev.y0 - 1; y > 1 && y >= ev.y0 - reach && gap <= 4 * K; y--) { if (rowCount(y) >= need) { y0 = y; gap = 0; } else gap++; }
    for (let gap = 0, y = ev.y1 + 1; y < h - 1 && y <= ev.y1 + reach && gap <= 4 * K; y++) { if (rowCount(y) >= need) { y1 = y; gap = 0; } else gap++; }
    const colHas = (x) => { for (let y = y0; y <= y1; y++) if (run[y * w + x] >= 3) return true; return false; };
    const reachX = Math.max(5 * K, Math.round(Math.min(30 * K, ev.y1 - ev.y0 + 1) * 0.55));
    let x0 = ev.x0, x1 = ev.x1;
    for (let gap = 0, x = ev.x0 - 1; x >= cx0 && gap <= reachX; x--) { if (colHas(x)) { x0 = x; gap = 0; } else gap++; }
    for (let gap = 0, x = ev.x1 + 1; x <= cx1 && gap <= reachX; x++) { if (colHas(x)) { x1 = x; gap = 0; } else gap++; }
    if (x1 - x0 < 6 * K || y1 - y0 < 3 * K) return;
    // Lines: runs of rows with a good many edges in them (the upright side of a plate gives a row only one or two).
    // Between two lines the rows hold far fewer than the rows of the lines do, though seldom none (the tail of a
    // letter, the picture behind): a row counts when it holds a third of what the middle row of the block holds.
    const rowsC = [];
    for (let y = y0; y <= y1; y++) { let c = 0; const o = y * w; for (let x = x0; x <= x1; x++) if (run[o + x] >= 3) c++; rowsC.push(c); }
    const floorC = Math.max(4, (x1 - x0 + 1) * 0.045 * KC);
    const strong = rowsC.filter((c) => c >= floorC);
    const needC = Math.max(floorC, (strong.length ? median(strong) : 0) * 0.34);
    const lines = [];
    for (let y = y0, a = -1; y <= y1 + 1; y++) {
      const on = y <= y1 && rowsC[y - y0] >= needC;
      if (on && a < 0) a = y;
      if (!on && a >= 0) { if (y - a >= 3 * K) lines.push([a, y - 1]); a = -1; }
    }
    if (!lines.length || lines.length > 4) return;
    const lineH = median(lines.map((l) => l[1] - l[0] + 1));
    const ty0 = lines[0][0], ty1 = lines[lines.length - 1][1];
    const flatOf = (xa, xb, ya, yb) => {
      const acc = [0, 0, 0, 0, 0];
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const p = (y * w + x) * 3; acc[0] += rgb[p]; acc[1] += rgb[p + 1]; acc[2] += rgb[p + 2]; acc[3]++; acc[4] += rgb[p] * rgb[p] + rgb[p + 1] * rgb[p + 1] + rgb[p + 2] * rgb[p + 2]; }
      if (acc[3] < 6) return null;
      const m = [acc[0] / acc[3], acc[1] / acc[3], acc[2] / acc[3]];
      return { rgb: m, dev: Math.sqrt(Math.max(0, acc[4] / acc[3] - (m[0] * m[0] + m[1] * m[1] + m[2] * m[2])) / 3), n: acc[3] };
    };
    const apart = (c, d) => Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) + Math.abs(c[2] - d[2]);
    // A plate with a side that shows: the block reaches above and below the words, and what is there is one flat colour.
    let plateBox = null;
    if (ty0 - y0 >= 3 * K && y1 - ty1 >= 3 * K) {
      // (The middle of its width, clear of its corners and of anything the block took in beside it.)
      const xa = x0 + Math.round((x1 - x0) * 0.2), xb = x1 - Math.round((x1 - x0) * 0.2);
      const above = flatOf(xa, xb, y0 + 2 * K, ty0 - 2 * K), below = flatOf(xa, xb, ty1 + 2 * K, y1 - 2 * K);
      if (above && below && above.dev < 14 && below.dev < 14 && apart(above.rgb, below.rgb) < 36) plateBox = [0, 1, 2].map((k) => (above.rgb[k] + below.rgb[k]) / 2);
    }
    // Just outside the words, and well outside them: a plate is also one flat colour next to the letters that the picture beyond is not.
    // (Taken over the columns that hold letters: each word may have a plate of its own, with the picture between them.)
    const lettered = new Uint8Array(w);
    for (const [la, lb] of lines) for (let y = la; y <= lb; y++) { const o = y * w; for (let x = x0; x <= x1; x++) if (run[o + x] >= 3) lettered[x] = 1; }
    const ringOf = (d0, d1, all = false) => {
      const acc = [0, 0, 0, 0, 0];
      for (let y = Math.max(0, ty0 - d1); y <= Math.min(h - 1, ty1 + d1); y++) {
        const dy = y < ty0 ? ty0 - y : y > ty1 ? y - ty1 : 0;
        if (dy < d0 || dy > d1) continue;
        for (let x = x0 + 2 * K; x <= x1 - 2 * K; x++) { if (!all && !lettered[x]) continue; const p = (y * w + x) * 3; acc[0] += rgb[p]; acc[1] += rgb[p + 1]; acc[2] += rgb[p + 2]; acc[3]++; acc[4] += rgb[p] * rgb[p] + rgb[p + 1] * rgb[p + 1] + rgb[p + 2] * rgb[p + 2]; }
      }
      if (!acc[3]) return null;
      const m = [acc[0] / acc[3], acc[1] / acc[3], acc[2] / acc[3]];
      return { rgb: m, dev: Math.sqrt(Math.max(0, acc[4] / acc[3] - (m[0] * m[0] + m[1] * m[1] + m[2] * m[2])) / 3) };
    };
    // (How near "just outside" is goes by the size of the letters: a plate's padding is a part of their height.)
    const r0 = Math.max(K, Math.round(lineH * 0.1)), r1 = Math.max(r0 + K, Math.round(lineH * 0.28));
    const rim = ringOf(r0, r1), far = ringOf(Math.round(lineH * 1.3) + 2 * K, Math.round(lineH * 1.3) + 4 * K, true);
    const bg = plateBox || (rim ? rim.rgb : [0, 0, 0]);
    // The colour of the letters. On a plate: the side of each edge that is least like the plate. Over the picture
    // itself letters are light and whatever is drawn round them to make them readable (a stroke, a shadow) is dark:
    // there, the lighter side of each edge.
    const onPlate = !!plateBox || (!!rim && rim.dev < 14);
    const lum3 = (q) => rgb[q] * 77 + rgb[q + 1] * 150 + rgb[q + 2] * 29;
    const ink = new Map();
    let inkN = 0;
    for (const [la, lb] of lines) {
      for (let y = la; y <= lb; y++) {
        const o = y * w;
        for (let x = Math.max(1, x0); x <= Math.min(w - 2, x1); x++) {
          if (run[o + x] < 3) continue;
          const a = (o + Math.max(0, x - K)) * 3, b = (o + Math.min(w - 1, x + K)) * 3;
          let q;
          if (onPlate) {
            const da = Math.abs(rgb[a] - bg[0]) + Math.abs(rgb[a + 1] - bg[1]) + Math.abs(rgb[a + 2] - bg[2]);
            const db = Math.abs(rgb[b] - bg[0]) + Math.abs(rgb[b + 1] - bg[1]) + Math.abs(rgb[b + 2] - bg[2]);
            q = da > db ? a : b;
          } else q = lum3(a) > lum3(b) ? a : b;
          const key = (rgb[q] >> 5) << 6 | (rgb[q + 1] >> 5) << 3 | (rgb[q + 2] >> 5);
          const e = ink.get(key) || [0, 0, 0, 0];
          e[0] += rgb[q]; e[1] += rgb[q + 1]; e[2] += rgb[q + 2]; e[3]++;
          ink.set(key, e); inkN++;
        }
      }
    }
    const inks = [...ink.values()].sort((a, b) => b[3] - a[3]).map((e) => [e[0] / e[3], e[1] / e[3], e[2] / e[3], e[3] / Math.max(1, inkN)]).filter((c) => !onPlate || apart(c, bg) > 80);
    const main = inks[0] || [255, 255, 255, 1];
    const satOf = (c) => { const mx = Math.max(c[0], c[1], c[2]), mn = Math.min(c[0], c[1], c[2]); return mx > 30 ? (mx - mn) / mx : 0; };
    const accent = inks.find((c) => c !== main && c[3] >= 0.08 && satOf(c) > 0.45 && apart(c, main) > 90) || null;
    const letters = [main, ...inks.slice(1, 4).filter((c) => c[3] >= 0.08)];
    const isInk = (p) => { for (const c of letters) if (Math.abs(rgb[p] - c[0]) + Math.abs(rgb[p + 1] - c[1]) + Math.abs(rgb[p + 2] - c[2]) < 100) return true; return false; };
    // Words: a letter fills its columns somewhere from top to bottom, so the gaps left in a line are the spaces between
    // letters (narrow) and between words (wide).
    let words = 0, top = 0, mid = 0, tx0 = w, tx1 = 0;
    const perLine = [];
    // (A row that is ink from side to side is a ruled line across the words, the seam of a split screen: not letters.)
    const ruled = new Uint8Array(h);
    for (let y = ty0; y <= ty1; y++) { let c = 0; for (let x = x0; x <= x1; x++) if (isInk((y * w + x) * 3)) c++; if (c >= (x1 - x0 + 1) * 0.92) ruled[y] = 1; }
    for (const [a, b] of lines) {
      const hgt = b - a + 1;
      // The runs of columns with ink in them, and the gaps between the runs.
      const runs = [];
      for (let x = x0, on = -1; x <= x1 + 1; x++) {
        let c = 0;
        if (x <= x1) for (let y = a; y <= b; y++) if (!ruled[y] && isInk((y * w + x) * 3)) { c = 1; break; }
        if (c && on < 0) on = x;
        if (!c && on >= 0) { runs.push([on, x - 1]); on = -1; }
      }
      if (!runs.length) { perLine.push(0); continue; }
      if (runs[0][0] < tx0) tx0 = runs[0][0];
      if (runs[runs.length - 1][1] > tx1) tx1 = runs[runs.length - 1][1];
      const gaps = [];
      for (let i = 1; i < runs.length; i++) gaps.push(runs[i][0] - runs[i - 1][1] - 1);
      // A space between words is wider than one between letters. With the letters set close, only the spaces between
      // words show at all, and each is a fifth of the line's height or more; with the letters set wide apart there are
      // two kinds of gap, and the words are divided by the wider kind.
      let gapMin = Math.max(2 * K, Math.round(hgt * 0.2));
      const wide = gaps.filter((g) => g >= gapMin).sort((p, q) => p - q);
      const runW = median(runs.map((r) => r[1] - r[0] + 1));
      if (wide.length >= 4 && runW <= hgt * 1.15) {
        // (Runs no wider than a letter: the gaps counted so far are mostly between letters. The widest step up in their sizes divides the two kinds.)
        let bestAt = -1, bestRatio = 1.45;
        for (let i = Math.floor(wide.length * 0.35); i + 1 < wide.length; i++) { const ratio = wide[i + 1] / Math.max(1, wide[i]); if (ratio >= bestRatio) { bestRatio = ratio; bestAt = i; } }
        gapMin = bestAt >= 0 ? Math.ceil((wide[bestAt] + wide[bestAt + 1]) / 2) : wide[wide.length - 1] + 1;
      }
      let count = 1;
      for (const g of gaps) if (g >= gapMin) count++;
      perLine.push(count); words += count;
      // Capitals: every letter as tall as the line, so the top of the line holds as much ink as its middle.
      for (let y = a; y <= b; y++) { let c = 0; for (let x = x0; x <= x1; x++) if (isInk((y * w + x) * 3)) c++; const rel = (y - a) / hgt; if (rel < 0.28) top += c / (hgt * 0.28); else if (rel >= 0.38 && rel < 0.72) mid += c / (hgt * 0.34); }
    }
    if (!words || tx1 <= tx0) return;
    // Not lettering after all: a "line" more than a fifth of the frame tall, or no colour at all that its edges share.
    if (lineH > h * 0.22 || main[3] < 0.1) return;
    const entry = this.entryOf(ev, ty0, ty1);
    ev.read = {
      t: ev.n / this.fps, x0: tx0 / w, x1: tx1 / w, y0: ty0 / h, y1: ty1 / h, lines: lines.length, words, perLine, lineH: lineH / h,
      rim: rim ? rim.rgb.map(Math.round) : null, rimDev: rim ? rim.dev : 99, farGap: rim && far ? apart(rim.rgb, far.rgb) : 0, farDev: far ? far.dev : 0, plateBox: plateBox ? plateBox.map(Math.round) : null,
      ink: main.slice(0, 3).map(Math.round), accent: accent ? accent.slice(0, 3).map(Math.round) : satOf(main) > 0.5 ? main.slice(0, 3).map(Math.round) : null, upper: mid > 0 ? top / mid : 1, entry,
    };
  }

  /**
   * The way a caption arrived. The frames in which its part of the picture was changing, up to when it settled, are
   * its arrival (captions follow one another with nothing between, so there is no "before" to compare with); over
   * those frames, how tall the block of letters was against how it ended up, where it sat and how strong it was.
   */
  entryOf(ev, y0, y1) {
    const h = this.ch, n = this.n;
    const span = y1 - y0 + 1;
    const lo = Math.max(1, y0 - Math.round(span * 0.75)), hi = Math.min(h - 2, y1 + Math.round(span * 0.75));
    const ok = (f) => f >= 1 && f <= n && n - f < this.ringN;
    const rowOf = (f) => this.ringG.subarray((f % this.ringN) * h, (f % this.ringN + 1) * h);
    const now = rowOf(n);
    let full = 0, top = 0;
    for (let y = y0; y <= y1; y++) { full += now[y]; if (now[y] > top) top = now[y]; }
    if (full <= 0) return { type: 'cut', frames: 0, over: 1 };
    const c0 = y0 + Math.round(span * 0.35), c1 = y0 + Math.round(span * 0.65);
    let mid = 0;
    for (let y = c0; y <= c1; y++) mid += now[y];
    // How much the rows of the block (and a little round it) changed on a frame.
    const changeOf = (f) => { const row = this.ringD.subarray((f % this.ringN) * h, (f % this.ringN + 1) * h); let s2 = 0, k = 0; for (let y = lo; y <= hi; y++) { s2 += row[y]; k++; } return k ? s2 / k : 0; };
    let most = 0;
    for (let f = n; ok(f) && f >= ev.n - 8; f--) most = Math.max(most, changeOf(f));
    const thr = Math.max(0.8, most * 0.12);
    // The last frame it was still changing on, and back from there to the first.
    let g = n;
    while (ok(g) && g > ev.n - 8 && changeOf(g) < thr) g--;
    if (!ok(g) || changeOf(g) < thr) return { type: 'cut', frames: 0, over: 1 };
    let start = g;
    while (ok(start - 1) && g - (start - 1) < 10 && changeOf(start - 1) >= thr) start--;
    const at = (f) => {
      const row = rowOf(f);
      // (Rows against the strongest row of the same frame: a block that is faint all over is still its full height.)
      let peak = 0;
      for (let y = lo; y <= hi; y++) if (row[y] > peak) peak = row[y];
      let a = -1, b = -1, cy = 0, mass = 0, cm = 0;
      if (peak > top * 0.08) for (let y = lo; y <= hi; y++) { const d = row[y]; if (d >= peak * 0.4) { if (a < 0) a = y; b = y; mass += d; cy += d * y; } }
      for (let y = c0; y <= c1; y++) cm += row[y];
      return { f, s: a < 0 ? 0 : (b - a + 1) / span, d: mass ? (cy / mass - (y0 + y1) / 2) / span : 0, c: mid > 0 ? cm / mid : 1 };
    };
    const seq = [];
    for (let f = start; f <= g; f++) seq.push(at(f));
    // (Heights against the height it settled at, measured the same way.)
    const end = seq[seq.length - 1].s;
    if (end > 0) for (const x of seq) x.s /= end;
    // (The last changing frame is the block as it ended up; the ones before it are how it got there.)
    const rel = seq.slice(0, -1).filter((x) => x.s > 0);
    if (!rel.length) return { type: 'cut', frames: seq.length - 1, over: 1 };
    const first = rel[0];
    const peak = Math.max(...rel.map((x) => x.s));
    let type = 'cut';
    if (first.s >= 1.15) type = 'slam';
    else if (peak >= 1.1 && first.s < 1.05) type = 'bounce';
    else if (first.s <= 0.85) type = 'pop';
    else if (Math.abs(first.d) >= 0.2) type = 'slide';
    else if (rel.length >= 2 && first.c < 0.6) type = 'fade';
    return { type, frames: rel.length, over: r2(peak), start: r2(first.s), strength0: r2(first.c) };
  }

  // ---- after the last frame ---------------------------------------------------------------------------------------

  /** How unlike two kept frames are (0: the same picture; about 1: nothing in common), by their small copies and their colours. */
  unlike(a, b) {
    const ta = this.thumbs.row(a), tb = this.thumbs.row(b);
    let d = 0;
    for (let i = 0; i < ta.length; i++) { const x = ta[i] - tb[i]; d += x < 0 ? -x : x; }
    const ha = this.hists.row(a), hb = this.hists.row(b);
    let hd = 0;
    for (let k = 0; k < HB; k++) { const x = ha[k] - hb[k]; hd += x < 0 ? -x : x; }
    return Math.max(d / ta.length / 48, hd / 255 / 3 / 0.42);
  }
  /** How unlike the colours of two frames are, whatever is where (0: the same colours in the same amounts; 1: quite other colours). */
  histApart(a, b) {
    const ha = this.hists.row(a), hb = this.hists.row(b);
    let hd = 0;
    for (let k = 0; k < HB; k++) { const x = ha[k] - hb[k]; hd += x < 0 ? -x : x; }
    return hd / 255 / 3 / 0.42;
  }
  /** The brightness difference of two small copies alone. */
  thumbDiff(a, b) {
    const ta = this.thumbs.row(a), tb = this.thumbs.row(b);
    let d = 0;
    for (let i = 0; i < ta.length; i++) { const x = ta[i] - tb[i]; d += x < 0 ? -x : x; }
    return d / ta.length;
  }

  /**
   * How a shot ended against how it began: the scale and the shift (in widths) that best lay its first kept frame over
   * its last. A slow drift moves too little from one frame to the next to be measured there; over a whole shot it shows.
   */
  shotMove(a, b) {
    const ta = this.thumbs.row(a), tb = this.thumbs.row(b), tw = this.tw, th = this.th;
    const at = (s, ox, oy) => {
      let d = 0, cnt = 0;
      for (let y = 3; y < th - 3; y += 1) {
        const sy = (y - th / 2 - oy) / s + th / 2, y0 = Math.floor(sy);
        if (y0 < 0 || y0 + 1 >= th) continue;
        const fy = sy - y0;
        for (let x = 3; x < tw - 3; x++) {
          const sx = (x - tw / 2 - ox) / s + tw / 2, x0 = Math.floor(sx);
          if (x0 < 0 || x0 + 1 >= tw) continue;
          const fx = sx - x0, i = y0 * tw + x0;
          const v = (ta[i] * (1 - fx) + ta[i + 1] * fx) * (1 - fy) + (ta[i + tw] * (1 - fx) + ta[i + tw + 1] * fx) * fy;
          const e = v - tb[y * tw + x];
          d += e < 0 ? -e : e; cnt++;
        }
      }
      return cnt > tw * th * 0.4 ? d / cnt : Infinity;
    };
    const base = at(1, 0, 0);
    let best = { s: 1, ox: 0, oy: 0, d: base };
    for (let s = 0.8; s <= 1.3001; s += 0.02) { const d = at(s, 0, 0); if (d < best.d) best = { s, ox: 0, oy: 0, d }; }
    for (let pass = 0; pass < 2; pass++) {
      const c = { ...best };
      for (let oy = -3; oy <= 3; oy += 0.5) for (let ox = -3; ox <= 3; ox += 0.5) { const d = at(c.s, c.ox + ox, c.oy + oy); if (d < best.d) best = { s: c.s, ox: c.ox + ox, oy: c.oy + oy, d }; }
      const c2 = { ...best };
      for (let ds = -0.02; ds <= 0.0201; ds += 0.004) { const d = at(c2.s + ds, c2.ox, c2.oy); if (d < best.d) best = { s: c2.s + ds, ox: c2.ox, oy: c2.oy, d }; }
    }
    return { scale: best.s, x: best.ox / tw, y: best.oy / tw, fit: best.d, base, gain: base > 0 ? best.d / base : 1 };
  }

  /**
   * Whether frame b is frame a made bigger or smaller about its middle (a punch-in on the same shot): the scale
   * that fits best and how much better it fits than no scale at all.
   */
  scaleFit(a, b) {
    const ta = this.thumbs.row(a), tb = this.thumbs.row(b), tw = this.tw, th = this.th;
    const at = (s, ox, oy) => {
      // b(x) against a((x - c) / s + c): what was at the middle of a is spread out in b when s > 1.
      let d = 0, cnt = 0;
      for (let y = 2; y < th - 2; y++) {
        const sy = (y - th / 2 - oy) / s + th / 2;
        const y0 = Math.floor(sy);
        if (y0 < 0 || y0 + 1 >= th) continue;
        const fy = sy - y0;
        for (let x = 2; x < tw - 2; x++) {
          const sx = (x - tw / 2 - ox) / s + tw / 2;
          const x0 = Math.floor(sx);
          if (x0 < 0 || x0 + 1 >= tw) continue;
          const fx = sx - x0;
          const i = y0 * tw + x0;
          const v = (ta[i] * (1 - fx) + ta[i + 1] * fx) * (1 - fy) + (ta[i + tw] * (1 - fx) + ta[i + tw + 1] * fx) * fy;
          const e = v - tb[y * tw + x];
          d += e < 0 ? -e : e; cnt++;
        }
      }
      return cnt > tw * th * 0.3 ? d / cnt : Infinity;
    };
    const base = at(1, 0, 0);
    let best = { s: 1, d: base };
    for (const s of [1.06, 1.1, 1.14, 1.18, 1.22, 1.28, 1.35, 1.45, 1.6, 0.94, 0.9, 0.86, 0.82, 0.78, 0.72, 0.66]) {
      for (const oy of [0, -2, 2]) for (const ox of [0, -1, 1]) { const d = at(s, ox, oy); if (d < best.d) best = { s, d }; }
    }
    return { scale: best.s, fit: best.d, base, gain: base > 0 ? best.d / base : 1 };
  }

  finish(meta = null) {
    const n = this.n, fps = this.fps;
    const out = { frames: n, fps, seconds: r3(n / fps) };
    if (n < 4) return { ...out, cuts: { times: [], count: 0 }, transitions: { list: [], counts: {} }, camera: {}, colour: null, captions: { on: false }, layout: {} };
    const mafd = this.mafd.a, hd = this.hd.a;
    const score = meta && meta.score.n ? meta.score.a : null;
    // The part of the frame the picture is in: an edit of a wide clip in a tall frame keeps black bars throughout,
    // and what happens in the picture must not be taken for something happening in a part of the frame.
    const cb = this.col, bn = Math.max(1, cb.n);
    const bar = (v) => (v / bn >= 0.04 ? Math.min(0.45, v / bn) : 0);
    this.area = { top: bar(cb.bars[0]), bottom: bar(cb.bars[1]), left: bar(cb.bars[2]), right: bar(cb.bars[3]) };
    // ---- where the picture changes --------------------------------------------------------------------------------
    const medM = median(mafd.subarray(1, n)), medH = median(hd.subarray(1, n));
    // A hard change stands out from the frames round it: in a dissolve or a wipe every frame changes about as much
    // as the next, and none of them is a cut by itself.
    // (Against the frames before it and against those after it, whichever are the busier: the first frame of a ramp
    // stands out from what came before it, and is still not a cut.)
    const around = (arr, i) => { const u = [], v = []; for (let k = i - 6; k < i - 1; k++) if (k >= 1) u.push(arr[k]); for (let k = i + 2; k <= i + 6; k++) if (k < n) v.push(arr[k]); return Math.max(median(u), median(v)); };
    const act = new Float32Array(n);
    this.act = act;
    for (let i = 1; i < n; i++) {
      const MT = Math.max(14, medM * 5, around(mafd, i) * 3 + 6), HT = Math.max(0.2, medH * 6, around(hd, i) * 3 + 0.08);
      let a = Math.max(mafd[i] / MT, hd[i] / HT);
      // FFmpeg's own detector has a say: it sees the frames at the same size.
      if (score && score[i] >= 10 && score[i] >= (around(score, i) || 0) * 3 + 6) a = Math.max(a, Math.min(1.2, score[i] / 12));
      act[i] = a;
    }
    // Windows of change. First the hard ones: frames that stand out, joined when they are close together, each with
    // the frames either side that change a fair part as much (the blur of a whip, the ramp of a zoom).
    const wins = [];
    for (let i = 1; i < n; i++) {
      if (act[i] < 1) continue;
      // (Joined to the one before when there was no stillness between them.)
      const last = wins[wins.length - 1];
      let busy = !!last && i - last.b <= 3;
      if (busy) for (let k = last.b + 1; k < i; k++) if (mafd[k] < 1.5) { busy = false; break; }
      if (busy) last.b = i; else wins.push({ a: i, b: i, hard: true });
    }
    const SOFT = Math.max(2.2, medM * 2.2);
    const soft = (i, k = 1) => mafd[i] >= SOFT * k;
    for (const wn of wins) {
      let a = wn.a, b = wn.b, peak = 0;
      for (let i = wn.a; i <= wn.b; i++) if (mafd[i] > peak) peak = mafd[i];
      const part = (i) => soft(i) && mafd[i] >= peak * 0.07;
      while (a - 1 > 0 && wn.a - (a - 1) <= 18 && part(a - 1)) a--;
      while (b + 1 < n && (b + 1) - wn.b <= 18 && part(b + 1)) b++;
      wn.a0 = a; wn.b0 = b;
    }
    // Then the soft ones: four frames or more in a row changing more than usual, outside the hard ones, between two
    // pictures that differ (a dissolve, a wipe, a fade through black).
    const inHard = (i) => wins.some((x) => x.hard && i >= x.a0 && i <= x.b0);
    const softWins = [];
    for (let i = 1; i < n; i++) {
      if (!soft(i) || inHard(i)) continue;
      let j = i;
      while (j + 1 < n && soft(j + 1, 0.8) && !inHard(j + 1)) j++;
      if (j - i + 1 >= 4 && j - i + 1 <= 45) {
        // (The steady frames either side of it, not reaching into a cut next door.)
        let A = Math.max(0, i - 2), B = Math.min(n - 1, j + 2);
        for (const x of wins) { if (x.b0 < i && x.b0 >= A) A = Math.min(i, x.b0 + 1); if (x.a0 > j && x.a0 <= B) B = Math.max(j, x.a0 - 1); }
        // (Most of the frame has to have changed: a picture or a title coming on over a shot changes part of it. And not
        // by the camera moving: a pan ends on a different picture too, and is not a cut.)
        let moving = 0;
        for (let k = i; k <= j; k++) if (!Number.isNaN(this.res.a[k]) && this.res.a[k] < 0.9 && (Math.abs(this.tx.a[k]) > 0.004 || Math.abs(this.ty.a[k]) > 0.004 || Math.abs(this.zs.a[k]) > 0.004)) moving++;
        // (And an event: the frames either side of it change far less than the frames in it. People and cameras
        // move all the time; the stretch where they move most is not a transition. And between two pictures of
        // different colours, unless it passes through black or white: the same scene a second later has the same
        // colours however much has moved in it.)
        let inside = 0, outside = 0, outN = 0, extreme = false;
        // (Black or white that the pictures either side are not: a shot that is dark all through passes through nothing.)
        const lit = this.my.a[A] > 34 && this.my.a[B] > 34, unlit = this.white.a[A] < 0.3 && this.white.a[B] < 0.3;
        for (let k = i; k <= j; k++) { inside += mafd[k]; if ((lit && this.my.a[k] < 16) || (unlit && this.white.a[k] > 0.6)) extreme = true; }
        inside /= j - i + 1;
        for (let k = i - 8; k <= i - 2; k++) if (k >= 1 && !inHard(k)) { outside += mafd[k]; outN++; }
        for (let k = j + 2; k <= j + 8; k++) if (k < n && !inHard(k)) { outside += mafd[k]; outN++; }
        outside = outN ? outside / outN : 0;
        const event = outside <= inside * 0.45;
        if (this.unlike(A, B) >= 0.5 && this.changedShare(A, B) >= 0.55 && moving < (j - i + 1) * 0.6 && (extreme || (event && this.histApart(A, B) >= 0.9))) softWins.push({ a: i, b: j, hard: false });
      }
      i = j;
    }
    wins.push(...softWins);
    wins.sort((x, y) => x.a - y.a);
    // Two changes with only black (or only white) between them are one: a dip to black, a flash held for a moment.
    const my = this.my.a, whiteA = this.white.a;
    for (let k = 0; k + 1 < wins.length; k++) {
      const x = wins[k], y = wins[k + 1];
      const xb = x.b0 ?? x.b, ya = y.a0 ?? y.a;
      if (ya - xb > 8 || ya - xb < 1) continue;
      let extreme = true;
      for (let i = xb + 1; i < ya; i++) if (!(my[i] < 16 || whiteA[i] > 0.6)) { extreme = false; break; }
      if (ya - xb === 1) extreme = my[xb] < 16 || whiteA[xb] > 0.6;
      if (!extreme) continue;
      x.b = Math.max(x.b, y.b); if (x.b0 != null || y.b0 != null) x.b0 = y.b0 ?? y.b; else x.b = y.b;
      x.a0 = x.a0 ?? x.a; x.b0 = y.b0 ?? y.b; x.joined = true;
      if (y.hard && !x.hard) { x.hard = true; x.a = y.a; x.b = y.b; }
      wins.splice(k + 1, 1); k--;
    }
    const cuts = [], effects = [], trans = [];
    for (let k = 0; k < wins.length; k++) {
      const wn = wins[k];
      const a = wn.a0 ?? wn.a, b = wn.b0 ?? wn.b;
      const prevEnd = k ? (wins[k - 1].b0 ?? wins[k - 1].b) : -1, nextStart = k + 1 < wins.length ? (wins[k + 1].a0 ?? wins[k + 1].a) : n;
      const A = Math.max(prevEnd + 1, a - 2, 0), B = Math.min(nextStart - 1, b + 2, n - 1);
      if (A >= a || B <= b - 0) { if (A >= B) continue; }
      const apart = this.unlike(A, B);
      wn.A = A; wn.B = B; wn.apart = apart;
      // A hard change of one box of the frame with the rest standing still: a card coming on or going, or one half of
      // a split screen cutting. It is a change of picture (it counts for the pace), and it says how the frame is laid out.
      if (wn.hard && wn.b - wn.a <= 1) {
        const p = this.part.row(wn.a);
        const bw = p[2] - p[0], bh = p[3] - p[1];
        const ar = this.area;
        const ix = Math.max(0, Math.min(p[2], 1 - ar.right) - Math.max(p[0], ar.left)), iy = Math.max(0, Math.min(p[3], 1 - ar.bottom) - Math.max(p[1], ar.top));
        const covers = (ix * iy) / Math.max(1e-6, (1 - ar.left - ar.right) * (1 - ar.top - ar.bottom));
        if (p[4] >= 0.7 && bw * bh >= 0.08 && bw * bh <= 0.72 && covers < 0.8 && p[5] <= Math.max(2.2, mafd[wn.a] * 0.12)) {
          wn.partial = [p[0], p[1], p[2], p[3]];
          wn.frame = wn.a;
          cuts.push(wn.a);
          trans.push({ t: r3(wn.a / fps), frame: wn.a, type: 'hard-cut', frames: 1, part: wn.partial.map(r2) });
          continue;
        }
      }
      const info = this.classify(a, b, A, B, wn.hard && !wn.joined, apart, wn.hard && !wn.joined ? wn.a : a, wn.hard && !wn.joined ? wn.b : b);
      if (!info) { wn.same = true; continue; }
      if (info.same) { wn.same = true; effects.push({ t: r3(a / fps), frame: a, type: info.type, ...(info.scale ? { scale: info.scale } : null) }); continue; }
      wn.frame = info.frame; wn.type = info.type;
      cuts.push(info.frame);
      trans.push({ t: r3(info.frame / fps), frame: info.frame, type: info.type, frames: b - a + 1, ...(info.dir ? { dir: info.dir } : null) });
    }
    this.wins = wins;
    // ---- shots ----------------------------------------------------------------------------------------------------
    const edges = [0, ...cuts, n];
    const shots = [];
    for (let i = 0; i + 1 < edges.length; i++) if (edges[i + 1] - edges[i] >= 2) shots.push({ a: edges[i], b: edges[i + 1], len: (edges[i + 1] - edges[i]) / fps });
    const lens = shots.map((s) => s.len);
    const hookEnd = Math.min(3, n / fps * 0.34);
    const hookCuts = cuts.filter((c) => c / fps < hookEnd).length;
    const bodyCuts = cuts.length - hookCuts;
    const bodySecs = Math.max(0.5, n / fps - hookEnd);
    const tenth = [];
    for (let d = 0; d < 10; d++) { const t0 = (d * n) / 10, t1 = ((d + 1) * n) / 10; tenth.push(r2(cuts.filter((c) => c >= t0 && c < t1).length / Math.max(0.2, (t1 - t0) / fps))); }
    out.cuts = {
      times: cuts.map((c) => r3(c / fps)), frames: cuts, count: cuts.length, perMin: r2((cuts.length / (n / fps)) * 60),
      shots: { count: shots.length, min: r3(Math.min(...lens)), median: r3(median(lens)), mean: r3(mean(lens)), max: r3(Math.max(...lens)), p10: r3(quantile(lens, 0.1)), p90: r3(quantile(lens, 0.9)) },
      hook: { seconds: r2(hookEnd), cuts: hookCuts, rate: r2(hookCuts / Math.max(0.5, hookEnd)) }, body: { rate: r2(bodyCuts / bodySecs) },
      accel: r2((hookCuts / Math.max(0.5, hookEnd) + 0.05) / (bodyCuts / bodySecs + 0.05)), curve: tenth,
      detector: score ? (meta.select ? 'select' : 'scdet') : 'frames',
    };
    const counts = {};
    for (const t of trans) counts[t.type] = (counts[t.type] || 0) + 1;
    out.transitions = { list: trans, counts, share: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, r2(v / Math.max(1, trans.length))])) };
    out.effects = effects;
    // ---- the camera, shot by shot -----------------------------------------------------------------------------------
    // (The inside of a shot: clear of the frames of the cut at each end of it.)
    for (const sh of shots) {
      const before = wins.find((x) => !x.same && (x.frame === sh.a)), after = wins.find((x) => !x.same && (x.frame === sh.b));
      sh.ia = before ? Math.max(sh.a, before.b0 ?? before.b) + 2 + (before.type === 'smash-cut' ? 6 : 0) : sh.a + 1;
      sh.ib = after ? Math.min(sh.b, after.a0 ?? after.a) - 1 : sh.b - 1;
    }
    out.camera = this.camera(shots, effects, trans);
    // ---- colour ---------------------------------------------------------------------------------------------------
    out.colour = this.grade(meta);
    // ---- captions -------------------------------------------------------------------------------------------------
    out.captions = this.captionStats(cuts);
    // ---- layout: split screens and cards ------------------------------------------------------------------------------
    out.layout = this.layout(shots, wins, out.captions);
    // ---- which shots are the same place (a talking head come back to) ------------------------------------------------
    out.shots = this.homes(shots);
    return out;
  }

  /** The share of the small copy of the frame that differs between two kept frames (a cut changes most of it; a picture laid over a shot, part of it). */
  changedShare(a, b) {
    const ta = this.thumbs.row(a), tb = this.thumbs.row(b);
    let k = 0;
    for (let i = 0; i < ta.length; i++) { const d = ta[i] - tb[i]; if (d > 14 || d < -14) k++; }
    return k / ta.length;
  }

  /**
   * What the change over frames a..b is, given a steady frame before (A) and after (B) and how unlike those two are.
   * `hard`: it has a frame that stands out (ca..cb, the core). Said to be a plain cut unless something says otherwise.
   */
  classify(a, b, A, B, hard, apart, ca = a, cb = b) {
    const n = this.n;
    const my = this.my.a, white = this.white.a, dark = this.dark.a, sx = this.sx.a, sy = this.sy.a, zs = this.zs.a;
    const L = b - a + 1, core = cb - ca + 1;
    const lo = Math.max(1, a - 1), hi = Math.min(n - 1, b + 1);
    let maxWhite = 0, minY = 255, maxY = 0, warm = 0, brightAt = a, darkAt = a;
    for (let i = lo; i <= hi; i++) {
      if (white[i] > maxWhite) maxWhite = white[i];
      if (my[i] < minY) { minY = my[i]; darkAt = i; }
      if (my[i] > maxY) { maxY = my[i]; brightAt = i; const c = this.rgbm.row(i); warm = c[0] - c[2]; }
    }
    // Slices: frames in which bands of rows are the picture pushed sideways (a glitch).
    const slices = hard && L <= 10 ? this.sliced(lo, hi, A, B) : 0;
    const sideY = Math.max(my[A], my[B]), sideWhite = Math.max(white[A], white[B]);
    const sharp = (i) => sx[i] + sy[i];
    const sideSharp = Math.min(sharp(A), sharp(B));
    let minSharp = Infinity, anis = 0;
    for (let i = lo; i <= hi; i++) { const s = sharp(i); if (s < minSharp) { minSharp = s; anis = (sy[i] - sx[i]) / (s + 1e-6); } }
    const sideAnis = ((sy[A] - sx[A]) / (sharp(A) + 1e-6) + (sy[B] - sx[B]) / (sharp(B) + 1e-6)) / 2;
    const blur = sideSharp > 0 ? 1 - minSharp / sideSharp : 0;
    const bright = maxWhite - sideWhite > 0.42 || maxY - sideY > 64;
    const quick = hard && core <= 2;
    // The same picture after as before, only bigger or smaller: a punch-in on the shot, not a cut.
    if (quick) {
      const fit = this.scaleFit(A, B);
      if (fit.scale !== 1 && fit.base > 4 && (fit.gain < 0.5 || (apart < 0.5 && fit.gain < 0.72))) return { same: true, type: fit.scale > 1 ? 'punch-in' : 'punch-out', scale: fit.scale };
    }
    // The same picture after as before: something done to a shot (a flash over it, a glitch, a jolt), not a cut.
    if (apart < 0.08 || (!hard && apart < 0.5)) {
      if (bright) return { same: true, type: 'flash' };
      if (slices >= 1) return { same: true, type: 'glitch' };
      return { same: true, type: 'jolt' };
    }
    // Where the new picture takes over: the first frame nearer to what follows than to what was.
    let frame = a;
    for (let i = a; i <= b; i++) { if (this.thumbDiff(i, B) < this.thumbDiff(i, A)) { frame = i; break; } frame = i; }
    const base = { same: false, frame };
    if (minY < 14 && sideY > 34 && Math.min(my[A], my[B]) > 26 && dark[lo] + dark[hi] < 1.6 && this.darkest(lo, hi) > 0.82) {
      // The cut is in the dark: the middle of the frames that are all but black.
      let d0 = darkAt, d1 = darkAt;
      while (d0 - 1 >= lo && my[d0 - 1] < 16) d0--;
      while (d1 + 1 <= hi && my[d1 + 1] < 16) d1++;
      return { ...base, frame: Math.round((d0 + d1 + 1) / 2), type: 'dip' };
    }
    // A flash comes on with the cut and fades off the new picture; a burn swells to the cut and dies away after it.
    if (bright) return { ...base, frame: brightAt, type: warm > 22 || L > 7 ? 'burn' : 'flash' };
    if (slices >= 2) return { ...base, type: 'glitch' };
    if (blur > 0.33 && L >= 3) {
      if (Math.abs(anis - sideAnis) > 0.2) {
        const across = anis > sideAnis;
        const way = this.drift(Math.max(1, a - 1), Math.min(n - 1, b + 1), across);
        return { ...base, type: 'whip-pan', dir: across ? (way <= 0 ? 'left' : 'right') : (way <= 0 ? 'up' : 'down') };
      }
      // Blurred with the picture growing or shrinking through it: a zoom through the cut. Blurred and no more (the
      // new shot comes on soft and sharpens): a blur cut.
      let zooming = 0;
      for (let i = Math.max(1, a - 1); i <= Math.min(n - 2, b); i++) { const fit = this.scaleFit(i, i + 1); if (fit.scale !== 1 && fit.base > 3 && fit.gain < 0.7) zooming++; }
      return { ...base, type: zooming >= 2 ? 'zoom-through' : 'blur-cut' };
    }
    if (quick) {
      // A cut that lands a touch too big and settles: a smash cut. A cut to more of the same picture: a jump cut.
      const pre = ca - 3 >= 0 ? this.unlike(ca - 3, ca - 1) : 0;
      let settle = 0, k = 0;
      for (let i = cb + 1; i <= Math.min(n - 1, cb + 6); i++) if (!Number.isNaN(zs[i])) { settle += zs[i]; if (zs[i] < -0.006) k++; }
      if (pre < 0.2 && settle < -0.035 && settle > -0.2 && k >= 2) return { ...base, frame: ca, type: 'smash-cut' };
      return { ...base, frame: ca, type: apart < 0.4 && this.changedShare(A, B) < 0.6 ? 'jump-cut' : 'hard-cut' };
    }
    // Several frames with no blur and no flash: one picture giving way to the other. How it gives way says which.
    const how = this.giveWay(a, b, A, B);
    if (how) return { ...base, frame: how.frame ?? frame, type: how.type, ...(how.dir ? { dir: how.dir } : null) };
    return hard ? { ...base, type: 'hard-cut' } : null;
  }

  /**
   * How many of frames lo..hi are one of two pictures (the one before, A, or the one after, B) with bands of its rows
   * pushed sideways: the slices of a glitch. Looked for inside the picture area, row by row on the small copies: a
   * row is out of place when it is unlike its picture where it stands and like it some way along.
   */
  sliced(lo, hi, A, B) {
    const tw = this.tw, th = this.th;
    const TA = this.thumbs.row(A), TB = this.thumbs.row(B);
    const ar = this.area || { top: 0, bottom: 0 };
    const y0 = Math.round(ar.top * th), y1 = Math.round((1 - ar.bottom) * th), rows = y1 - y0;
    if (rows < 8) return 0;
    const dA = new Float32Array(th), dB = new Float32Array(th);
    let frames = 0;
    for (let f = lo; f <= hi; f++) {
      if (f === A || f === B) continue;
      const T = this.thumbs.row(f);
      let sa = 0, sb = 0;
      for (let y = y0; y < y1; y++) {
        let p = 0, q = 0;
        for (let x = 0, i = y * tw; x < tw; x++, i++) { const u = T[i] - TA[i], v = T[i] - TB[i]; p += u < 0 ? -u : u; q += v < 0 ? -v : v; }
        dA[y] = p / tw; dB[y] = q / tw; sa += dA[y]; sb += dB[y];
      }
      const R = sa <= sb ? TA : TB, d = sa <= sb ? dA : dB;
      const med = median(Array.from(d.subarray(y0, y1)));
      if (med > 7) continue; // not either picture, row for row: a mix, or everything on the move
      const limit = Math.max(12, med * 3 + 4), reach = tw >> 1;
      let odd = 0, pushed = 0;
      for (let y = y0; y < y1; y++) {
        if (d[y] <= limit) continue;
        odd++;
        let best = d[y];
        for (let sft = -reach; sft <= reach; sft++) {
          if (sft > -2 && sft < 2) continue;
          let e = 0, k = 0;
          for (let x = Math.max(0, sft); x < Math.min(tw, tw + sft); x++) { const v = T[y * tw + x] - R[y * tw + x - sft]; e += v < 0 ? -v : v; k++; }
          if (k >= tw * 0.5 && e / k < best) best = e / k;
        }
        if (best < d[y] * 0.55) pushed++;
      }
      if (odd >= Math.max(2, rows * 0.05) && odd <= rows * 0.65 && pushed >= odd * 0.5) frames++;
    }
    return frames;
  }

  /** Which way the picture travels over frames lo..hi: below zero, left (or up); above, right (or down). From the small copies. */
  drift(lo, hi, across = true) {
    const tw = this.tw, th = this.th, len = across ? tw : th;
    const prof = (f) => { const T = this.thumbs.row(f), p = new Float32Array(len); for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) p[across ? x : y] += T[y * tw + x]; return p; };
    let sum = 0;
    for (let f = lo + 1; f <= hi; f++) {
      const p = prof(f - 1), q = prof(f);
      let best = Infinity, bs = 0;
      const reach = Math.floor(len / 3);
      for (let sft = -reach; sft <= reach; sft++) {
        let d = 0, k = 0;
        for (let x = Math.max(0, sft); x < Math.min(len, len + sft); x++) { d += Math.abs(q[x] - p[x - sft]); k++; }
        d /= Math.max(1, k);
        if (d < best) { best = d; bs = sft; }
      }
      sum += bs;
    }
    return sum;
  }

  darkest(lo, hi) { let m = 0; for (let i = lo; i <= hi; i++) if (this.dark.a[i] > m) m = this.dark.a[i]; return m; }

  /**
   * Over frames a..b one picture gives way to another. A dissolve mixes them evenly everywhere; a wipe or a slide
   * swaps columns or rows in order; a page turn swaps along a slant, from a corner.
   */
  giveWay(a, b, A, B) {
    const tw = this.tw, th = this.th;
    const TA = this.thumbs.row(A), TB = this.thumbs.row(B);
    const steps = [];
    for (let f = a; f <= b; f++) {
      const T = this.thumbs.row(f);
      // The share of the new picture in this frame as a mix, and how well a mix explains it.
      let num = 0, den = 0;
      for (let i = 0; i < T.length; i++) { const d = TB[i] - TA[i]; num += (T[i] - TA[i]) * d; den += d * d; }
      const alpha = den > 0 ? clamp(num / den, 0, 1) : 0;
      let err = 0, span = 0, neither = 0;
      const col = new Float32Array(tw), row = new Float32Array(th);
      let swapped = 0, counted = 0, cx = 0, cy = 0, rr = 0;
      for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          const i = y * tw + x;
          const d = TB[i] - TA[i];
          const toA = Math.abs(T[i] - TA[i]), toB = Math.abs(T[i] - TB[i]);
          err += Math.abs(T[i] - (TA[i] + alpha * d)); span += Math.abs(d);
          if (Math.abs(d) < 18) continue;
          counted++;
          // (A cell of a wipe is one picture or the other; a cell of a moving shot is, as often as not, neither.)
          neither += Math.min(toA, toB) / Math.abs(d);
          if (toB < toA) { swapped++; col[x]++; row[y]++; cx += x; cy += y; }
        }
      }
      if (swapped) { cx /= swapped; cy /= swapped; for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const i = y * tw + x; if (Math.abs(TB[i] - TA[i]) >= 18 && Math.abs(T[i] - TB[i]) < Math.abs(T[i] - TA[i])) rr += Math.hypot((x - cx) / tw, (y - cy) / th); } rr /= swapped; }
      steps.push({ f, alpha, err: span > 0 ? err / span : 1, swapped: counted ? swapped / counted : 0, neither: counted ? neither / counted : 1, col, row, cx: (cx + 0.5) / tw, cy: (cy + 0.5) / th, rr });
    }
    if (steps.length < 3) return null;
    // One picture has to take over steadily, from nearly none of the frame to nearly all of it.
    let ups = 0;
    for (let i = 1; i < steps.length; i++) if (steps[i].swapped >= steps[i - 1].swapped - 0.03) ups++;
    const steady = ups >= (steps.length - 1) * 0.8 && steps[0].swapped <= 0.35 && steps[steps.length - 1].swapped >= 0.65;
    const mids = steps.filter((s) => s.swapped > 0.12 && s.swapped < 0.88);
    const half = steps.find((s) => s.alpha >= 0.5) || steps[steps.length >> 1];
    const mixErr = mean(steps.filter((s) => s.alpha > 0.15 && s.alpha < 0.85).map((s) => s.err));
    if (mids.length >= 2 && steady && mixErr > 0.3 && mean(mids.map((s) => s.neither)) <= 0.24) {
      // Rows and columns that are part one picture and part the other: an edge that runs straight up and down leaves
      // every row in two and no column; one on a slant, or a circle, leaves both in two.
      const partly = (arr) => { const mx = Math.max(...arr) || 1; let k = 0; for (const v of arr) { const f = v / mx; if (f > 0.15 && f < 0.85) k++; } return k / arr.length; };
      const pc = mean(mids.map((s) => partly(s.col))), pr = mean(mids.map((s) => partly(s.row)));
      const first = mids[0], last = mids[mids.length - 1];
      // Where the new picture is: its middle, and how far it reaches from there.
      const dx = last.cx - first.cx, dy = last.cy - first.cy;
      const dirX = mean(mids.map((s) => s.cx - 0.5)), dirY = mean(mids.map((s) => s.cy - 0.5));
      if (pc >= 0.22 && pr >= 0.22) {
        // A page turn comes from a corner: the new picture's middle starts well off centre both ways and travels in.
        if (Math.abs(first.cx - 0.5) >= 0.12 && Math.abs(first.cy - 0.5) >= 0.12 && Math.abs(dx) >= 0.08 && Math.abs(dy) >= 0.08 && Math.sign(dx) === -Math.sign(first.cx - 0.5) && Math.sign(dy) === -Math.sign(first.cy - 0.5)) return { type: 'page-turn', frame: half.f };
        // An iris opens from one place: the new picture's middle stays where it is while its reach grows.
        let grows = 0;
        for (let i = 1; i < mids.length; i++) if (mids[i].rr >= mids[i - 1].rr - 0.005) grows++;
        if (Math.hypot(dx, dy) <= 0.07 && grows >= (mids.length - 1) * 0.8 && last.rr >= first.rr * 1.25) return { type: 'iris', frame: half.f };
      }
      // An upright edge crossing the frame leaves every row in two and no column; a level one, the other way about.
      // The new picture's side: where the swapped cells sit.
      if (pr >= 0.3 && pc < 0.22) return { type: 'wipe', dir: dirX < 0 ? 'right' : 'left', frame: half.f };
      if (pc >= 0.3 && pr < 0.22) return { type: 'wipe', dir: dirY < 0 ? 'down' : 'up', frame: half.f };
    }
    if (mixErr <= 0.3 && steps.length >= 3) return { type: 'dissolve', frame: half.f };
    return null;
  }
  camera(shots, effects, trans) {
    const fps = this.fps, tx = this.tx.a, ty = this.ty.a, zs = this.zs.a;
    const kinds = { static: 0, drift: 0, push: 0, handheld: 0, whip: 0 };
    const zoomRates = [], shakes = [];
    let measured = 0, snapZooms = 0;
    for (const s of shots) {
      let a = s.ia ?? s.a + 3, b = s.ib ?? s.b - 3;
      // (A shot punched in on part of the way through is looked at over its longest stretch between punches.)
      const marks = effects.filter((e) => e.frame > a && e.frame < b).map((e) => e.frame);
      if (marks.length) { const edges = [a, ...marks.flatMap((m) => [m - 2, m + 3]), b]; let best = [a, a]; for (let i = 0; i + 1 < edges.length; i += 2) if (edges[i + 1] - edges[i] > best[1] - best[0]) best = [edges[i], edges[i + 1]]; [a, b] = best; }
      if (b - a < 6) continue;
      let z = 0, px = 0, py = 0, k = 0, fast = 0;
      const xs = [], ys = [];
      for (let i = a; i < b; i++) {
        if (Number.isNaN(zs[i])) continue;
        z += zs[i]; px += tx[i]; py += ty[i]; xs.push(tx[i]); ys.push(ty[i]); k++;
        if (Math.abs(tx[i]) > 0.03 || Math.abs(ty[i]) > 0.03) fast++;
        // A zoom that jumps in a few frames and then holds: a snap zoom inside the shot.
        if (Math.abs(zs[i]) > 0.02) { let run = 0, j = i; while (j < b && !Number.isNaN(zs[j]) && Math.abs(zs[j]) > 0.012) { run += zs[j]; j++; } if (Math.abs(run) > 0.06 && j - i <= 8) { snapZooms++; i = j; } }
      }
      if (k < 5) continue;
      measured++;
      const secs = k / fps;
      // Shake: what is left of the movement once its slow part is taken away.
      const hp = (v) => { let e = 0; for (let i = 2; i < v.length - 2; i++) { const m = (v[i - 2] + v[i - 1] + v[i] + v[i + 1] + v[i + 2]) / 5; e += (v[i] - m) * (v[i] - m); } return Math.sqrt(e / Math.max(1, v.length - 4)); };
      const shake = Math.hypot(hp(xs), hp(ys));
      // The slow part, over the whole shot: its last frame against its first (where that fits better than no move at all).
      const long = this.shotMove(a, b - 1);
      if (long.gain < 0.8 && long.base > 1.2) { z = Math.log(long.scale); px = long.x; py = long.y; }
      const zr = z / secs, pr = Math.hypot(px, py) / secs;
      s.zoom = r3(z); s.pan = r3(Math.hypot(px, py)); s.shake = r3(shake);
      let kind = 'static';
      if (fast >= 2) kind = 'whip';
      else if (shake > 0.0016) kind = 'handheld';
      else if (Math.abs(zr) >= 0.05) kind = 'push';
      else if (Math.abs(zr) >= 0.006 || pr >= 0.008) kind = 'drift';
      s.camera = kind;
      kinds[kind]++;
      if (kind === 'push' || kind === 'drift') zoomRates.push(zr);
      shakes.push(shake);
    }
    const punches = effects.filter((e) => e.type === 'punch-in' || e.type === 'punch-out');
    const total = Math.max(1, measured);
    const secs = this.n / fps;
    return {
      shots: measured, kinds, share: Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, r2(v / total)])),
      punchIns: punches.length, punchPerMin: r2((punches.length / secs) * 60), punchScale: punches.length ? r2(median(punches.map((p) => (p.scale > 1 ? p.scale : 1 / p.scale)))) : 0,
      snapZooms, snapPerMin: r2((snapZooms / secs) * 60), zoomRate: r3(median(zoomRates.map(Math.abs))), zoomIn: zoomRates.filter((z) => z > 0).length >= zoomRates.length / 2,
      shake: r3(median(shakes) * 1000) / 1000,
    };
  }

  /** The grade: what was measured, and the same as the parts of a Rushes grade. */
  grade(meta) {
    const c = this.col;
    if (!c.n) return null;
    const avg = (z) => (z[3] ? [z[0] / z[3], z[1] / z[3], z[2] / z[3]] : null);
    const sh = avg(c.sh), mid = avg(c.mid), hi = avg(c.hi);
    const total = c.hist.reduce((a, b) => a + b, 0) || 1;
    const hist = Array.from(c.hist, (v) => r3(v / total));
    const at = (q) => { let s = 0; for (let k = 0; k < 32; k++) { s += c.hist[k]; if (s >= total * q) return (k + 0.5) * 8; } return 255; };
    const p1 = at(0.01), p5 = at(0.05), p50 = at(0.5), p95 = at(0.95), p99 = at(0.99);
    const meanY = c.hist.reduce((a, v, k) => a + v * (k + 0.5) * 8, 0) / total;
    const sat = c.satN ? c.sat / c.satN : 0;
    const all = [c.sh, c.mid, c.hi].reduce((a, z) => [a[0] + z[0], a[1] + z[1], a[2] + z[2], a[3] + z[3]], [0, 0, 0, 0]);
    const m = mid || avg(all) || [128, 128, 128];
    const warmth = (m[0] - m[2]) / (m[0] + m[1] + m[2] + 1);
    const centre = c.centreN ? c.centre / c.centreN : 0, corner = c.cornerN ? c.corner / c.cornerN : 0;
    const vig = centre > 20 ? clamp(1 - corner / centre, -1, 1) : 0;
    const noise = median(this.noise.a.subarray(1, this.n));
    // Black bars: what cropdetect left of the frame.
    // (cropdetect's word where there is one; else what the frames themselves showed.)
    let bars = { top: r3(c.bars[0] / c.n), bottom: r3(c.bars[1] / c.n), left: r3(c.bars[2] / c.n), right: r3(c.bars[3] / c.n), by: 'frames' };
    if (meta && meta.crop.n && meta.crop.w > 0) {
      const k = meta.crop;
      bars = { top: r3(k.y / this.h), bottom: r3(Math.max(0, this.h - k.y - k.h) / this.h), left: r3(k.x / this.w), right: r3(Math.max(0, this.w - k.x - k.w) / this.w), by: 'cropdetect' };
    }
    // The colours that fill the most of it, most first (for a palette).
    const cube = [];
    for (let q = 0; q < 512; q++) { const k = c.cube[q * 4 + 3]; if (k) cube.push([c.cube[q * 4] / k, c.cube[q * 4 + 1] / k, c.cube[q * 4 + 2] / k, k]); }
    cube.sort((a, b) => b[3] - a[3]);
    const palette = [];
    for (const x of cube) { if (palette.length >= 6) break; if (!palette.some((p) => Math.abs(p[0] - x[0]) + Math.abs(p[1] - x[1]) + Math.abs(p[2] - x[2]) < 70)) palette.push(x); }
    const cubeN = cube.reduce((a, x) => a + x[3], 0) || 1;
    const chroma = (z) => (z ? [z[0] - (z[0] + z[1] + z[2]) / 3, z[1] - (z[0] + z[1] + z[2]) / 3, z[2] - (z[0] + z[1] + z[2]) / 3] : [0, 0, 0]);
    const shC = chroma(sh), hiC = chroma(hi);
    const shMag = Math.hypot(...shC), hiMag = Math.hypot(...hiC);
    const stats = meta && meta.yavg.n ? { yavg: r2(mean(Array.from(meta.yavg.a.subarray(0, meta.yavg.n)))), ylow: r2(median(meta.ylow.a.subarray(0, meta.ylow.n))), yhigh: r2(median(meta.yhigh.a.subarray(0, meta.yhigh.n))), sat: r2(mean(Array.from(meta.sat.a.subarray(0, meta.sat.n)))), hue: r2(median(meta.hue.a.subarray(0, meta.hue.n))) } : null;
    const spread = (p95 - p5) / 255;
    const raw = {
      shadows: sh ? sh.map(Math.round) : null, mids: mid ? mid.map(Math.round) : null, highs: hi ? hi.map(Math.round) : null,
      hist, black: Math.round(p1), white: Math.round(p99), median: Math.round(p50), mean: r2(meanY), spread: r3(spread), saturation: r3(sat), warmth: r3(warmth), vignette: r3(vig), noise: r3(noise), bars,
    };
    return { ...raw, palette: palette.map((x) => ({ hex: hexOf(x[0], x[1], x[2]), share: r3(x[3] / cubeN) })), signalstats: stats, grade: gradeOfColour(raw) };
  }

  captionStats(cuts) {
    const fps = this.fps, h = this.h, secs = this.n / fps;
    const evs = this.capEvents.filter((e) => e.read);
    if (evs.length < 3 || evs.length / secs < 0.12) return { on: false, events: evs.length };
    // The band most of them are in.
    const ys = evs.map((e) => (e.read.y0 + e.read.y1) / 2);
    const yMed = median(ys);
    const main = evs.filter((e) => Math.abs((e.read.y0 + e.read.y1) / 2 - yMed) < 0.12);
    if (main.length < 3) return { on: false, events: evs.length };
    const other = evs.filter((e) => !main.includes(e));
    const reads = main.map((e) => e.read);
    const gaps = [];
    for (let i = 1; i < main.length; i++) { const g = (main[i].n - main[i - 1].n) / fps; if (g > 0.05 && g < 4) gaps.push(g); }
    const y = median(reads.map((r) => (r.y0 + r.y1) / 2));
    const zone = y < 0.2 ? 'top' : y < 0.4 ? 'upper' : y < 0.6 ? 'center' : y < 0.8 ? 'lower' : 'bottom';
    const vote = (list) => { const m = new Map(); for (const v of list) m.set(v, (m.get(v) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]; };
    const medRgb = (list) => [0, 1, 2].map((k) => Math.round(median(list.map((c) => c[k]))));
    // A plate: next to the letters the same flat colour every time, and not the colour of the picture further out.
    const rims = reads.filter((r) => r.rim);
    let plate = null;
    if (rims.length >= 3) {
      const flat = rims.filter((r) => r.rimDev < 16);
      const m = medRgb(rims.map((r) => r.rim));
      const steady = median(rims.map((r) => Math.abs(r.rim[0] - m[0]) + Math.abs(r.rim[1] - m[1]) + Math.abs(r.rim[2] - m[2])));
      // (Unlike the picture further out: another colour there, or, where the picture happens to be of the plate's
      // colour, nothing like as flat.)
      const off = rims.filter((r) => r.farGap > 50 || (r.rimDev < 12 && r.farDev > r.rimDev * 2.5 + 8)).length;
      if (flat.length >= rims.length * 0.6 && steady < 30 && off >= rims.length * 0.5) plate = m;
    }
    const boxed = reads.filter((r) => r.plateBox);
    if (boxed.length >= reads.length * 0.5) plate = medRgb(boxed.map((r) => r.plateBox));
    const accents = reads.filter((r) => r.accent);
    const entries = reads.map((r) => r.entry.type);
    const lineH = median(reads.map((r) => r.lineH));
    // On screen: from each arrival to the next, or a second and a half after the last of a run.
    let shown = 0;
    for (let i = 0; i < main.length; i++) { const next = i + 1 < main.length ? (main[i + 1].n - main[i].n) / fps : 1.5; shown += Math.min(next, 2.5); }
    const lumOf = (c) => (c[0] * 77 + c[1] * 150 + c[2] * 29) >> 8;
    return {
      on: true, events: main.length, perMin: r2((main.length / secs) * 60), share: r2(clamp(shown / secs, 0, 1)),
      y: r3(y), zone, x: r3(median(reads.map((r) => (r.x0 + r.x1) / 2))), width: r3(median(reads.map((r) => r.x1 - r.x0))),
      lines: r2(mean(reads.map((r) => r.lines))), wordsPerLine: r2(mean(reads.map((r) => r.words / r.lines))), words: r2(median(reads.map((r) => r.words))),
      chunkSeconds: r2(median(gaps)), size: r3(lineH), sizeRel: r2(clamp(lineH / 0.034, 0.5, 2)),
      plate: plate ? { hex: hexOf(...plate), tone: lumOf(plate) < 90 ? 'dark' : lumOf(plate) > 170 ? 'light' : 'colour' } : null,
      ink: hexOf(...medRgb(reads.map((r) => r.ink))), accent: accents.length >= Math.max(2, reads.length * 0.15) ? hexOf(...medRgb(accents.map((r) => r.accent))) : null,
      upper: median(reads.map((r) => r.upper)) >= 0.62, upperScore: r2(median(reads.map((r) => r.upper))),
      entry: { type: vote(entries), frames: Math.round(median(reads.map((r) => r.entry.frames))), over: r2(median(reads.map((r) => r.entry.over))), kinds: Object.fromEntries([...new Set(entries)].map((k) => [k, entries.filter((e) => e === k).length])) },
      // Words somewhere else on the frame as well (a headline that stays): one caption layer is kept when this becomes a style.
      second: (() => {
        // (Words that keep coming on in one other place: not the odd thing read as lettering here and there.)
        if (other.length < 4 || other.length < main.length * 0.25) return null;
        const oy = median(other.map((e) => (e.read.y0 + e.read.y1) / 2));
        const near = other.filter((e) => Math.abs((e.read.y0 + e.read.y1) / 2 - oy) < 0.09);
        return near.length >= Math.max(4, other.length * 0.6) ? { y: r3(oy), events: near.length } : null;
      })(),
      source: 'frames',
    };
  }

  layout(shots, wins = [], caps = null) {
    const { hh, hw, rowLine, colLine, lineN } = this;
    const out = { split: null, cards: { count: 0, perMin: 0, box: null, kind: '' } };
    if (lineN > 6) {
      let by = -1, bv = 0;
      for (let y = Math.round(hh * 0.25); y < hh * 0.75; y++) if (rowLine[y] / lineN > bv) { bv = rowLine[y] / lineN; by = y; }
      let bx = -1, bw = 0;
      for (let x = Math.round(hw * 0.25); x < hw * 0.75; x++) if (colLine[x] / lineN > bw) { bw = colLine[x] / lineN; bx = x; }
      if (bv >= 0.55 && bv >= bw) out.split = { axis: 'rows', at: r3(by / hh), share: r2(bv) };
      else if (bw >= 0.55) out.split = { axis: 'columns', at: r3(bx / hw), share: r2(bw) };
    }
    // Cuts of one box of the frame with the rest standing still: a picture laid over the shot, or half of a split screen.
    const boxes = [];
    for (const x of wins) {
      if (!x.partial) continue;
      const [x0, y0, x1, y1] = x.partial;
      // (Not a caption changing: that is a box of the frame changing too, where the captions are.)
      if (caps && caps.on && y1 - y0 < 0.3 && (y0 + y1) / 2 > caps.y - 0.12 && (y0 + y1) / 2 < caps.y + 0.12) continue;
      boxes.push({ f: x.a, x0, y0, x1, y1, half: x1 - x0 > 0.9 && (y0 < 0.06 || y1 > 0.94) && y1 - y0 > 0.3 });
    }
    const secs = this.n / this.fps;
    const halves = boxes.filter((b) => b.half), cards = boxes.filter((b) => !b.half);
    if (cards.length) {
      const box = ['x0', 'y0', 'x1', 'y1'].map((k) => r2(median(cards.map((b) => b[k]))));
      out.cards = { count: cards.length, perMin: r2((cards.length / secs) * 60), box, kind: (box[2] - box[0]) * (box[3] - box[1]) < 0.16 ? 'pip' : 'card' };
    }
    out.halfCuts = halves.length;
    // (A split screen with no line drawn across it still shows in its halves cutting on their own.)
    if (!out.split && halves.length >= 3) { const top = halves.filter((b) => b.y0 < 0.06).length; const edge = median(halves.map((b) => (b.y0 < 0.06 ? b.y1 : b.y0))); out.split = { axis: 'rows', at: r3(edge), share: r2(Math.max(top, halves.length - top) / halves.length), by: 'cuts' }; }
    return out;
  }

  /** Shots that are the same place come back to (a talking head with pictures cut over it): how much of the edit is away from it. */
  homes(shots) {
    if (shots.length < 2) return { groups: shots.length, away: 0, home: 1 };
    const sig = shots.map((s) => Math.min(this.n - 1, Math.round((s.a + s.b) / 2)));
    const group = new Array(shots.length).fill(-1);
    let g = 0;
    for (let i = 0; i < shots.length; i++) {
      if (group[i] >= 0) continue;
      group[i] = g;
      for (let j = i + 1; j < shots.length; j++) if (group[j] < 0 && this.unlike(sig[i], sig[j]) < 0.42) group[j] = g;
      g++;
    }
    const time = new Array(g).fill(0), times = new Array(g).fill(0);
    shots.forEach((s, i) => { time[group[i]] += s.len; times[group[i]]++; });
    const total = time.reduce((a, b) => a + b, 0) || 1;
    let home = 0;
    for (let k = 1; k < g; k++) if (time[k] > time[home]) home = k;
    const isHome = times[home] >= 2 && time[home] / total >= 0.25;
    return { groups: g, home: r2(time[home] / total), returns: times[home], away: r2(isHome ? 1 - time[home] / total : 1), talking: isHome };
  }
}

// ---- the sound ------------------------------------------------------------------------------------------------------

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/**
 * What is in the sound. `pcm`: Int16Array, one channel at `sr`; `cuts`: where the picture cuts (seconds), for what
 * lands on them. Resolves tempo and beats, bass hits, risers, whooshes on the cuts, how busy the effects are, how
 * much is speech and how far the rest ducks under it.
 */
export function scanAudio(pcm, sr = SCAN_SR, { cuts = [] } = {}) {
  const N = 1024, HOP = 256;
  const frames = Math.max(0, Math.floor((pcm.length - N) / HOP) + 1);
  const rate = sr / HOP;
  const seconds = pcm.length / sr;
  if (frames < 16) return { seconds: r3(seconds), silent: true, bpm: 0, beats: [], onBeat: 0, onHit: 0, bassHitsPerMin: 0, risers: 0, whooshOnCuts: 0, hitsPerMin: 0, speechShare: 0, duckDb: null };
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const hz = sr / N;
  // (The lowest band stops under the pitch of a voice: what is in it is kick and bass.)
  const bandOf = (f) => (f < 90 ? 0 : f < 400 ? 1 : f < 2500 ? 2 : f < 6000 ? 3 : 4);
  const NB = 5;
  const energy = Array.from({ length: NB }, () => new Float32Array(frames));
  const flux = Array.from({ length: NB }, () => new Float32Array(frames));
  const total = new Float32Array(frames), flat = new Float32Array(frames), fluxAll = new Float32Array(frames);
  const re = new Float32Array(N), im = new Float32Array(N), prev = new Float32Array(N / 2);
  let peak = 0;
  for (let f = 0; f < frames; f++) {
    const o = f * HOP;
    for (let i = 0; i < N; i++) { const v = pcm[o + i] / 32768; re[i] = v * win[i]; im[i] = 0; if (v > peak) peak = v; else if (-v > peak) peak = -v; }
    fft(re, im);
    let logSum = 0, linSum = 0, cnt = 0;
    for (let k = 1; k < N / 2; k++) {
      const mag = Math.hypot(re[k], im[k]);
      const b = bandOf(k * hz);
      const p = mag * mag;
      energy[b][f] += p;
      const d = mag - prev[k];
      if (d > 0) { flux[b][f] += d; fluxAll[f] += d; }
      prev[k] = mag;
      if (k * hz > 300 && k * hz < 9000) { logSum += Math.log(p + 1e-9); linSum += p; cnt++; }
    }
    total[f] = energy[0][f] + energy[1][f] + energy[2][f] + energy[3][f] + energy[4][f];
    flat[f] = linSum > 1e-7 ? Math.exp(logSum / cnt) / (linSum / cnt) : 0;
  }
  if (peak < 0.003) return { seconds: r3(seconds), silent: true, bpm: 0, beats: [], onBeat: 0, onHit: 0, bassHitsPerMin: 0, risers: 0, whooshOnCuts: 0, hitsPerMin: 0, speechShare: 0, duckDb: null };
  const db = (v) => 10 * Math.log10(v + 1e-9);
  // Onsets: where the sound steps up, against what is usual round it.
  const peaksOf = (env, k = 2.2, minGap = 0.07, floor = 0) => {
    const out = [];
    const span = Math.round(rate * 0.6);
    const gap = Math.max(1, Math.round(minGap * rate));
    for (let f = 2; f < frames - 2; f++) {
      if (env[f] < env[f - 1] || env[f] < env[f + 1]) continue;
      const a = Math.max(0, f - span), b = Math.min(frames, f + span);
      const loc = Array.from(env.subarray(a, b)).sort((x, y) => x - y);
      const med = loc[loc.length >> 1], hi = loc[Math.floor(loc.length * 0.9)];
      if (env[f] > med * k + (hi - med) * 0.4 + 1e-6 && env[f] > floor) { if (out.length && f - out[out.length - 1].f < gap) { if (env[f] > out[out.length - 1].v) out[out.length - 1] = { f, v: env[f] }; } else out.push({ f, v: env[f] }); }
    }
    return out;
  };
  const onsets = peaksOf(fluxAll);
  // (A hit in the bass has to be a fair part of the sound as a whole: a voice alone has next to nothing down there,
  // and the little it has still rises and falls.)
  const strong = quantile(Array.from(fluxAll), 0.95);
  const bassAll = peaksOf(flux[0], 2.6, 0.12);
  const bass = bassAll.filter((o) => o.v > strong * 0.16);
  const highs = peaksOf(flux[3].map((v, i) => v + flux[4][i]), 2.4, 0.06);
  const tOf = (f) => (f * HOP + N / 2) / sr;
  // Tempo: the lag at which the onsets line up with themselves. Looked for in the whole sound, in its bass alone and
  // in its top alone (a voice over the music muddies the whole, and leaves the kick and the hats as they were); the
  // clearest of the three is taken.
  const tempoOf = (src) => {
    const env = new Float32Array(frames);
    let m = 0;
    for (let f = 0; f < frames; f++) m += src[f];
    m /= frames;
    let e0 = 0;
    for (let f = 0; f < frames; f++) { env[f] = Math.max(0, src[f] - m); e0 += env[f] * env[f]; }
    if (e0 <= 0) return { bpm: 0, conf: 0, beats: [] };
    const lagMin = Math.floor((60 / 200) * rate), lagMax = Math.min(frames - 2, Math.ceil((60 / 60) * rate));
    const scores = new Float32Array(lagMax + 2);
    let best = 0, bestLag = 0, plain = 0;
    for (let lag = lagMin; lag <= lagMax; lag++) {
      let s1 = 0, s2 = 0, s4 = 0;
      for (let f = lag; f < frames; f++) s1 += env[f] * env[f - lag];
      // (A bar of four lines up at twice and four times the lag as well.)
      if (lag * 2 < frames) for (let f = lag * 2; f < frames; f++) s2 += env[f] * env[f - lag * 2];
      if (lag * 4 < frames) for (let f = lag * 4; f < frames; f++) s4 += env[f] * env[f - lag * 4];
      const prior = Math.exp(-0.5 * Math.pow(Math.log2(((60 * rate) / lag) / 118) / 0.9, 2));
      const sc = (s1 + 0.5 * s2 + 0.25 * s4) * (0.4 + 0.6 * prior);
      scores[lag] = sc;
      if (sc > best) { best = sc; bestLag = lag; plain = s1; }
    }
    if (!bestLag) return { bpm: 0, conf: 0, beats: [] };
    const a = scores[bestLag - 1] || 0, c = scores[bestLag + 1] || 0, d = a - 2 * best + c;
    const lag = bestLag + (d < 0 ? clamp((0.5 * (a - c)) / d, -0.5, 0.5) : 0);
    const conf = clamp(plain / e0, 0, 1);
    // Where the beats fall: the offset that puts the most onset under them.
    let bo = 0, bs = -1;
    for (let off = 0; off < lag; off += 1) { let s1 = 0; for (let x = off; x < frames; x += lag) s1 += env[Math.round(x)] || 0; if (s1 > bs) { bs = s1; bo = off; } }
    const beats = [];
    for (let x = bo; x < frames; x += lag) beats.push(tOf(x));
    return { bpm: (60 * rate) / lag, conf, beats };
  };
  // And from the bass hits themselves, each counted once however loud it is (music turned down under a voice still
  // keeps its beat): the spacing that the most of them fall on.
  const gridOf = (times) => {
    if (times.length < 8) return { bpm: 0, conf: 0, beats: [] };
    let best = { score: 0, p: 0, t0: 0 };
    for (let b = 60; b <= 200; b += 0.25) {
      const p = 60 / b;
      for (const anchor of times.slice(0, 6)) {
        let hit = 0;
        for (const t of times) { const k = Math.round((t - anchor) / p); if (Math.abs(t - anchor - k * p) <= 0.035) hit++; }
        const grid = Math.max(1, Math.round((times[times.length - 1] - times[0]) / p) + 1);
        const score = hit / Math.max(times.length, grid);
        if (score > best.score + 1e-9) best = { score, p, t0: anchor };
      }
    }
    if (!best.p) return { bpm: 0, conf: 0, beats: [] };
    // The spacing and the start that fit the hits on that grid best (a straight line through them).
    let sk = 0, st = 0, skk = 0, skt = 0, m = 0;
    for (const t of times) { const k = Math.round((t - best.t0) / best.p); if (Math.abs(t - best.t0 - k * best.p) <= 0.035) { sk += k; st += t; skk += k * k; skt += k * t; m++; } }
    const den = m * skk - sk * sk;
    const p = den > 0 ? (m * skt - sk * st) / den : best.p, t0 = den > 0 ? (st - p * sk) / m : best.t0;
    const out = [];
    let t = t0;
    while (t - p >= 0) t -= p;
    for (; t < seconds; t += p) out.push(t);
    return { bpm: 60 / p, conf: best.score, beats: out };
  };
  let bpm = 0, conf = 0, beats = [];
  if (seconds > 3) {
    const top = new Float32Array(frames);
    for (let f = 0; f < frames; f++) top[f] = flux[3][f] + flux[4][f];
    const byHits = gridOf(bassAll.map((o) => tOf(o.f)));
    const tries = [tempoOf(flux[0]), tempoOf(fluxAll), tempoOf(top)].sort((x, y) => y.conf - x.conf);
    if (byHits.conf >= 0.7 && byHits.conf >= tries[0].conf) { bpm = byHits.bpm; conf = byHits.conf; beats = byHits.beats; }
    else if (tries[0].conf > 0.22) { bpm = tries[0].bpm; conf = tries[0].conf; beats = tries[0].beats; }
    else if (byHits.conf >= 0.7) { bpm = byHits.bpm; conf = byHits.conf; beats = byHits.beats; }
  }
  // Cuts on the beat (or on the half beat), and cuts on a hit of any kind.
  let onBeat = 0, onHit = 0;
  const hitTimes = onsets.map((o) => tOf(o.f));
  const period = bpm ? 60 / bpm : 0;
  for (const c of cuts) {
    if (period) { const first = beats[0] || 0; const ph = ((c - first) / (period / 2)) % 1; const dist = Math.min(Math.abs(ph), 1 - Math.abs(ph)) * (period / 2); if (dist <= 0.065) onBeat++; }
    if (hitTimes.some((t) => Math.abs(t - c) <= 0.07)) onHit++;
  }
  // Risers: the top of the sound climbing steadily for half a second to three, then falling away or hitting.
  let risers = 0, risersOnCut = 0;
  const riserAt = [];
  {
    const hiDb = new Float32Array(frames);
    for (let f = 0; f < frames; f++) hiDb[f] = db(energy[3][f] + energy[4][f]);
    const step = Math.round(rate * 0.1);
    let f = 0;
    while (f + step * 6 < frames) {
      // Grow a window while it keeps climbing.
      let len = step * 5, bestEnd = -1;
      for (; f + len < frames && len <= rate * 3.2; len += step) {
        let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0, k = 0;
        for (let i = f; i < f + len; i += 2) { const x = (i - f) / rate; sx += x; sy += hiDb[i]; sxx += x * x; sxy += x * hiDb[i]; syy += hiDb[i] * hiDb[i]; k++; }
        const den = k * sxx - sx * sx;
        if (den <= 0) break;
        const slope = (k * sxy - sx * sy) / den;
        const r = (k * sxy - sx * sy) / Math.sqrt(Math.max(1e-9, den * (k * syy - sy * sy)));
        // (Steadily: by half way it is a good part of the way up. A whoosh is flat and then leaps.)
        const q0 = hiDb[f], q1 = hiDb[Math.min(frames - 1, f + len - 1)], qm = hiDb[f + (len >> 1)];
        const steady = q1 - q0 > 6 && (qm - q0) / (q1 - q0) >= 0.3;
        if (slope >= 5 && r >= 0.82 && slope * (len / rate) >= 9 && steady && len >= rate * 0.6) bestEnd = f + len; else if (bestEnd >= 0) break; else if (len >= step * 9) break;
      }
      if (bestEnd >= 0) {
        // It has to end: a drop, or a hit, within a fifth of a second.
        let after = -200;
        for (let i = bestEnd + Math.round(rate * 0.12); i < Math.min(frames, bestEnd + Math.round(rate * 0.4)); i++) after = Math.max(after, hiDb[i]);
        const end = hiDb[Math.min(frames - 1, bestEnd - 1)];
        const hit = onsets.some((o) => Math.abs(o.f - bestEnd) <= rate * 0.2);
        if (end - after >= 5 || hit || bestEnd >= frames - step * 3) { risers++; const t = tOf(bestEnd); riserAt.push([r3(tOf(f)), r3(t)]); if (cuts.some((c) => Math.abs(c - t) <= 0.25)) risersOnCut++; f = bestEnd + step * 2; continue; }
      }
      f += step * 2;
    }
  }
  // Whooshes: a swell of noise (not a note, not a drum) across a cut.
  const noiseEnv = new Float32Array(frames);
  for (let f = 0; f < frames; f++) noiseEnv[f] = (energy[2][f] + energy[3][f] + energy[4][f]) * Math.min(1, flat[f] * 3.2);
  const medNoise = median(noiseEnv) + 1e-9;
  let whoosh = 0;
  const whooshAt = [];
  const half = Math.round(rate * 0.32);
  for (const c of cuts) {
    // (The end of a riser is not a whoosh.)
    if (riserAt.some(([, end]) => Math.abs(end - c) <= 0.35)) continue;
    const cf = Math.round((c * sr - N / 2) / HOP);
    let top = 0, at = 0, flatSum = 0, k = 0;
    for (let f = Math.max(0, cf - half); f <= Math.min(frames - 1, cf + half); f++) { if (noiseEnv[f] > top) { top = noiseEnv[f]; at = f; } }
    if (top < medNoise * 5) continue;
    // A swell has width: it stays above half its height for a good part of a quarter second.
    let wide = 0;
    for (let f = Math.max(0, at - half); f <= Math.min(frames - 1, at + half); f++) { if (noiseEnv[f] > top * 0.4) { wide++; flatSum += flat[f]; k++; } }
    const edgeA = noiseEnv[Math.max(0, at - half)], edgeB = noiseEnv[Math.min(frames - 1, at + half)];
    if (wide / rate >= 0.09 && k && flatSum / k > 0.2 && edgeA < top * 0.3 && edgeB < top * 0.3) { whoosh++; whooshAt.push(r3(c)); }
  }
  // Speech: the middle of the sound rising and falling a few times a second, the way syllables do. Judged an eighth of
  // a second at a time from the half second round it.
  const speech = new Uint8Array(frames);
  let speechN = 0;
  {
    const mid = new Float32Array(frames);
    for (let f = 0; f < frames; f++) mid[f] = db(energy[1][f] + energy[2][f]);
    const W = Math.round(rate * 0.5), step = Math.max(1, Math.round(rate * 0.125));
    const floor = quantile(Array.from(mid), 0.1);
    const raw = new Uint8Array(frames);
    for (let f = 0; f + W <= frames; f += step) {
      const sm = [];
      let m = 0;
      for (let i = f; i + 2 < f + W; i += 2) { const v = (mid[i] + mid[i + 1] + mid[i + 2]) / 3; sm.push(v); m += v; }
      m /= sm.length;
      const sorted = [...sm].sort((x, y) => x - y);
      const swing = sorted[Math.floor(sorted.length * 0.9)] - sorted[Math.floor(sorted.length * 0.1)];
      let turns = 0;
      for (let i = 1; i < sm.length; i++) if ((sm[i - 1] - m) * (sm[i] - m) < 0) turns++;
      const c = f + (W >> 1);
      let midE = 0, allE = 0;
      for (let i = f; i < f + W; i++) { midE += energy[1][i] + energy[2][i]; allE += total[i]; }
      if (swing >= 7 && turns >= 3 && turns <= 9 && m > floor + 6 && midE / (allE + 1e-9) > 0.4) for (let i = c - (step >> 1); i < c + step - (step >> 1) && i < frames; i++) raw[i] = 1;
    }
    // Short gaps inside talk are talk (a breath, a stop between words); a blip of it alone is not.
    const gapMax = Math.round(rate * 0.3), runMin = Math.round(rate * 0.35);
    for (let f = 0; f < frames; f++) {
      if (!raw[f]) continue;
      let g = f;
      while (g < frames) { let k = g; while (k < frames && raw[k]) k++; let z = k; while (z < frames && !raw[z] && z - k <= gapMax) z++; if (z < frames && raw[z] && z - k <= gapMax) g = z; else { g = k; break; } }
      if (g - f >= runMin) for (let i = f; i < g; i++) speech[i] = 1;
      f = g;
    }
    for (let f = 0; f < frames; f++) speechN += speech[f];
  }
  // Ducking: what is not voice (the lowest and the highest of the sound) while someone speaks, against when no one does.
  let duckDb = null;
  {
    let a = 0, an = 0, b = 0, bn = 0;
    for (let f = 0; f < frames; f++) { const v = energy[0][f] + energy[4][f]; if (speech[f]) { a += v; an++; } else if (total[f] > 1e-7) { b += v; bn++; } }
    if (an / rate >= 1.5 && bn / rate >= 1.5) duckDb = r2(db(b / bn) - db(a / an));
  }
  const mins = seconds / 60;
  // Effects: sharp sounds at the top that are neither on the beat (the hats) nor part of someone talking.
  // (And a fair part of the sound as a whole, well clear of a voice: the edges of talk are full of small sharp sounds.)
  const nearTalk = new Uint8Array(frames);
  { const pad = Math.round(rate * 0.25); for (let f = 0; f < frames; f++) if (speech[f]) for (let i = Math.max(0, f - pad); i <= Math.min(frames - 1, f + pad); i++) nearTalk[i] = 1; }
  const offGrid = highs.filter((o) => { if (nearTalk[o.f] || o.v <= strong * 0.2) return false; if (!period) return true; const t = tOf(o.f), first = beats[0] || 0; const ph = ((t - first) / (period / 2)) % 1; return Math.min(Math.abs(ph), 1 - Math.abs(ph)) * (period / 2) > 0.05; });
  const lowShare = mean(Array.from(energy[0])) / (mean(Array.from(total)) + 1e-9);
  return {
    seconds: r3(seconds), silent: false, bpm: bpm ? r2(bpm) : 0, tempoConfidence: r2(conf), beats: beats.slice(0, 600).map(r3),
    onBeat: cuts.length && period ? r2(onBeat / cuts.length) : 0, onHit: cuts.length ? r2(onHit / cuts.length) : 0,
    hits: onsets.length, hitsPerMin: r2(onsets.length / mins), bassHits: bass.length, bassHitsPerMin: r2(bass.length / mins), bassShare: r3(lowShare),
    sfxPerMin: r2(offGrid.length / mins), risers, risersOnCut, riserAt, whooshes: whoosh, whooshAt, whooshOnCuts: cuts.length ? r2(whoosh / cuts.length) : 0,
    speechShare: r2(speechN / frames), duckDb,
  };
}

// ---- one file, start to end -----------------------------------------------------------------------------------------

// ---- the small movements (5.0) --------------------------------------------------------------------------------------
/** The version of the small-movement measures below (they ride along with an analysis; an older one has none). */
export const MICRO_VERSION = 1;

/**
 * How things move between the cuts, from the frame-to-frame series the scan keeps (every frame, up to 30 a second):
 *   - each zoom, and how it moves: a snap (done in three frames or fewer), a spring (it overshoots and comes back)
 *     or an eased move, with how far a spring overshoots;
 *   - bursts of camera shake (the frame jolting back and forth for a few frames), where and how hard;
 *   - moments that may be a speed ramp: the motion inside one shot swelling to several times its usual and back,
 *     with no cut near. (A guess from motion alone, and said to be one wherever it is shown.)
 * `series`: { zs, tx, ty, mafd } per frame (NaN where the motion could not be read), `n` frames at `fps`, and the
 * frames the cuts are on. Plain numbers out; nothing of the picture.
 */
export function microMotion({ zs, tx, ty, mafd, n, fps, cuts = [] } = {}) {
  const none = { v: MICRO_VERSION, zooms: { n: 0, perMin: 0, snap: 0, spring: 0, eased: 0, overshoot: 0, frames: 0, at: [] }, shake: { bursts: 0, perMin: 0, amount: 0, at: [], handheld: 0 }, ramps: { n: 0, perMin: 0, at: [] } };
  if (!zs || !n || n < 8 || !fps) return none;
  const secs = n / fps;
  const cutAt = new Uint8Array(n + 2);
  for (const c of cuts) { const f = Math.round(c); for (let d = -2; d <= 2; d++) if (f + d >= 0 && f + d <= n) cutAt[f + d] = 1; }
  const ok = (i) => i > 0 && i < n && !cutAt[i] && !Number.isNaN(zs[i]);
  // ---- zooms ----
  const zooms = [];
  for (let i = 1; i < n; i++) {
    if (!ok(i) || Math.abs(zs[i]) < 0.006) continue;
    const sign = Math.sign(zs[i]);
    let j = i, sum = 0, peak = 0, peakAt = i;
    while (j < n && ok(j) && Math.sign(zs[j]) === sign && Math.abs(zs[j]) >= 0.004) { sum += zs[j]; if (Math.abs(zs[j]) > peak) { peak = Math.abs(zs[j]); peakAt = j; } j++; }
    const len = j - i;
    if (Math.abs(sum) >= 0.035 && len >= 1) {
      // What follows it: a move back the other way, within a quarter of a second, is the overshoot of a spring.
      let back = 0, k = j;
      const until = Math.min(n, j + Math.max(4, Math.round(fps * 0.25)));
      while (k < until && ok(k)) { if (Math.sign(zs[k]) === -sign && Math.abs(zs[k]) >= 0.002) back += Math.abs(zs[k]); k++; }
      const over = back / Math.abs(sum);
      const kind = over >= 0.08 && over <= 0.7 ? 'spring' : len <= 3 ? 'snap' : 'eased';
      zooms.push({ t: i / fps, len, sum, over: kind === 'spring' ? over : 0, kind, early: (peakAt - i) / Math.max(1, len - 1) });
      i = kind === 'spring' ? k : j;
    } else i = Math.max(i, j - 1);
  }
  const count = (k) => zooms.filter((z) => z.kind === k).length;
  const springs = zooms.filter((z) => z.kind === 'spring');
  // ---- shake ----
  // A shake is the frame jolting about for a fifth of a second: two or more frames that jump by more than one
  // percent of the frame, not all one way (that is a pan) but back and forth, or with a still frame between them.
  // (The motion reader loses a frame or two of a hard shake; those are let pass.)
  const bursts = [];
  const win = Math.max(5, Math.round(fps * 0.2));
  for (let i = 1; i + win <= n; i++) {
    let jolts = 0, lost = 0, spiky = false, last = -1, lastX = 0, lastY = 0, sum = 0, bad = false;
    for (let k = i; k < i + win; k++) {
      if (cutAt[k]) { bad = true; break; }
      if (Number.isNaN(tx[k]) || Number.isNaN(ty[k])) { lost++; continue; }
      const amp = Math.abs(tx[k]) + Math.abs(ty[k]);
      if (amp < 0.01) continue;
      const sx = Math.abs(tx[k]) > 0.002 ? Math.sign(tx[k]) : 0, sy = Math.abs(ty[k]) > 0.002 ? Math.sign(ty[k]) : 0;
      if (last >= 0 && (k - last > 1 || (sx && lastX && sx !== lastX) || (sy && lastY && sy !== lastY))) spiky = true;
      jolts++; last = k; lastX = sx; lastY = sy; sum += amp;
    }
    if (bad || jolts < 2 || !spiky || lost > 2) continue;
    bursts.push({ t: i / fps, amp: sum / jolts });
    i += win;
  }
  // Windows that follow one another are one stretch of shaking. A short one is a hit (a shake laid on a moment);
  // one that goes on for most of a second or more is a camera held in the hand, which is the camera's business.
  const runs = [];
  for (const b of bursts) { const r = runs[runs.length - 1]; if (r && b.t - r.end <= 0.35) { r.end = b.t + win / fps; r.amp = Math.max(r.amp, b.amp); } else runs.push({ t: b.t, end: b.t + win / fps, amp: b.amp }); }
  const hits = runs.filter((r) => r.end - r.t < 0.8);
  const held = runs.filter((r) => r.end - r.t >= 0.8).reduce((a, r) => a + (r.end - r.t), 0);
  // ---- speed ramps (a guess) ----
  const ramps = [];
  if (mafd && n > fps * 2) {
    const env = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = Math.max(1, i - 2); k <= Math.min(n - 1, i + 2); k++) if (!cutAt[k]) { s += mafd[k]; c++; } env[i] = c ? s / c : 0; }
    const edges = [0, ...cuts.map((c) => Math.round(c)).filter((c) => c > 0 && c < n), n].sort((a, b) => a - b);
    for (let e = 0; e + 1 < edges.length; e++) {
      const a = edges[e] + 3, b = edges[e + 1] - 3;
      if (b - a < fps) continue;
      const base = median(env.subarray(a, b));
      if (base <= 0.15) continue;
      for (let i = a + 4; i < b - 4; i++) {
        if (env[i] < base * 2.8 || env[i] < 1.2) continue;
        let lo = i, hi = i;
        while (lo > a && env[lo - 1] > base * 1.5) lo--;
        while (hi < b - 1 && env[hi + 1] > base * 1.5) hi++;
        let top = i; for (let k = lo; k <= hi; k++) if (env[k] > env[top]) top = k;
        if (top - lo >= 4 && hi - top >= 4 && hi - lo <= fps * 2.5 && lo > a && hi < b - 1) ramps.push({ t: top / fps });
        i = hi + 1;
      }
    }
  }
  const at = (list) => list.slice(0, 12).map((x) => r3(x.t));
  return {
    v: MICRO_VERSION,
    zooms: { n: zooms.length, perMin: r2((zooms.length / secs) * 60), snap: count('snap'), spring: count('spring'), eased: count('eased'), overshoot: springs.length ? r2(median(springs.map((z) => z.over))) : 0, frames: zooms.length ? Math.round(median(zooms.map((z) => z.len))) : 0, at: at(zooms) },
    shake: { bursts: hits.length, perMin: r2((hits.length / secs) * 60), amount: hits.length ? r3(median(hits.map((b) => b.amp))) : 0, at: at(hits), handheld: r2(held) },
    ramps: { n: ramps.length, perMin: r2((ramps.length / secs) * 60), at: at(ramps) },
  };
}

/**
 * Measure one reference file. `host` runs FFmpeg:
 *   host.probe(file) -> { width, height, fps, duration, hasAudio, hasVideo }
 *   host.video(args, { onFrameBytes(chunk: Uint8Array), onText(text), signal }) -> Promise (the picture pass)
 *   host.audio(args, { onPcm(chunk: Uint8Array), onText(text), signal }) -> Promise (the sound pass)
 *   host.scdet: whether this FFmpeg has scdet (else select=gte(scene) is used)
 * `onProgress(0..1)`. Resolves the analysis (plain data, a few kilobytes).
 */
export async function analyzeVideo(file, host, { signal = null, onProgress = null, name = '' } = {}) {
  const t0 = Date.now();
  const info = await host.probe(file);
  if (!info || !info.hasVideo) throw new Error('A reference has to be a video.');
  const plan = scanPlan(info);
  const scan = new FrameScan(plan);
  const meta = new MetaParser();
  // Frames arrive in pieces of any size: they are put together here, one frame at a time.
  const frame = new Uint8Array(plan.bytes);
  let have = 0;
  const expect = Math.max(1, Math.round(plan.seconds * plan.fps));
  const onFrameBytes = (chunk) => {
    let o = 0;
    while (o < chunk.length) {
      const k = Math.min(plan.bytes - have, chunk.length - o);
      frame.set(chunk.subarray(o, o + k), have);
      have += k; o += k;
      if (have === plan.bytes) { scan.push(frame); have = 0; if (onProgress && scan.n % 30 === 0) onProgress(Math.min(0.8, (scan.n / expect) * 0.8)); }
    }
  };
  const pcmParts = [];
  let pcmBytes = 0, eburText = '';
  const sound = info.hasAudio
    ? host.audio(audioArgs(file, { seconds: plan.seconds }), { onPcm: (c) => { pcmParts.push(c.slice()); pcmBytes += c.length; }, onText: (t) => { eburText = (eburText + t).slice(-400000); }, signal }).catch((e) => { if (e && e.cancelled) throw e; return null; })
    : Promise.resolve(null);
  await host.video(videoArgs(file, plan, { scdet: host.scdet !== false }), { onFrameBytes, onText: (t) => meta.feed(t), signal });
  meta.end();
  if (!scan.n) throw new Error('No picture could be read from this file.');
  const picture = scan.finish(meta);
  if (onProgress) onProgress(0.85);
  await sound;
  let audio = { silent: true, seconds: 0, bpm: 0, beats: [], onBeat: 0, onHit: 0, bassHitsPerMin: 0, risers: 0, whooshOnCuts: 0, hitsPerMin: 0, sfxPerMin: 0, speechShare: 0, duckDb: null };
  if (pcmBytes >= 2) {
    const all = new Uint8Array(pcmBytes - (pcmBytes % 2));
    let o = 0;
    for (const p of pcmParts) { const k = Math.min(p.length, all.length - o); all.set(p.subarray(0, k), o); o += k; if (o >= all.length) break; }
    const pcm = new Int16Array(all.buffer, 0, all.length >> 1);
    audio = scanAudio(pcm, SCAN_SR, { cuts: picture.cuts.times });
    const eb = parseEbur(eburText);
    audio.lufs = eb.lufs; audio.lra = eb.lra; audio.peak = eb.peak;
    // The loudness of the opening against the rest (the hook is often pushed harder).
    const m = eb.momentary.filter((v) => v > -70);
    if (m.length > 40) { const head = m.slice(4, 30), rest = m.slice(30); audio.hookLift = r2(mean(head) - mean(rest)); audio.loudCurve = Array.from({ length: 10 }, (_, d) => r2(mean(m.slice(Math.floor((d * m.length) / 10), Math.floor(((d + 1) * m.length) / 10))))); }
  }
  if (onProgress) onProgress(1);
  return {
    v: ANALYZER_VERSION, name: name || '', file: { seconds: r3(info.duration || picture.seconds), width: plan.srcW, height: plan.srcH, fps: r3(plan.srcFps), shape: plan.shape, hasAudio: !!info.hasAudio, read: { w: plan.w, h: plan.h, fps: plan.fps, frames: picture.frames, seconds: picture.seconds } },
    cuts: picture.cuts, transitions: picture.transitions, effects: picture.effects, camera: picture.camera, colour: picture.colour, captions: picture.captions, layout: picture.layout, shots: picture.shots,
    audio, micro: microMotion({ zs: scan.zs.a, tx: scan.tx.a, ty: scan.ty.a, mafd: scan.mafd.a, n: scan.n, fps: plan.fps, cuts: (picture.cuts && picture.cuts.frames) || [] }), ms: Date.now() - t0,
  };
}

/**
 * The moments worth a look by a vision model: just after cuts and where captions came on, a few frames apart
 * (four to eight a second there), spread over the edit. `analysis` is what analyzeVideo() gave; resolves up to `n` times.
 */
export function sheetMoments(analysis, n = 24) {
  const secs = analysis.file.read.seconds;
  const cuts = analysis.cuts.times;
  const out = [];
  const add = (t) => { if (t >= 0 && t < secs - 0.05 && !out.some((x) => Math.abs(x - t) < 0.1)) out.push(r3(t)); };
  // The opening second closely (the hook), then round a spread of the cuts: just before, on, just after.
  for (const t of [0.1, 0.3, 0.55, 0.8]) add(t);
  const step = Math.max(1, Math.ceil(cuts.length / Math.max(1, Math.floor((n - 6) / 3))));
  for (let i = 0; i < cuts.length; i += step) { add(cuts[i] - 0.14); add(cuts[i] + 0.04); add(cuts[i] + 0.2); }
  for (let k = 1; out.length < n && k < 12; k++) add((secs * k) / 12);
  return out.sort((a, b) => a - b).slice(0, n);
}
