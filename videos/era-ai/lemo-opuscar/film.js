// film.js: "Idea In", a 30 s launch film for Era AI (Dark Tech Keynote style).
// Every frame is a pure function of t. World coordinates are centred on the era chip.
import * as E from './engine.js';
import { clamp, lerp, seg, ss, eo, ei, eio, back, mulberry, hash, TAU, monotone } from '/core/lib.js';
const { PAL, W, H, rr, font, rgba, glow, panel, caret } = E;

export const DUR = 30.0;
const ACC = PAL.accent;          // Era orange, the one accent
const BEAT = 0.5;

// ───────────────────────── key times (one timeline) ─────────────────────────
export const K = {
  d1in: [0, 1.25], promptType: [1.35, 2.45], promptSend: 2.75,
  d2in: [3.0, 4.25], clips: [4.35, 5.95],
  d3in: [5.0, 6.25], swatch0: 6.5,
  run: [7.0, 7.9], intake: [8.0, 8.45], silence: [8.5, 9.0], chip: 9.0, whip: [9.0, 9.5],
  outNodes: [9.75, 10.0, 10.25], headIn: 9.75, labelIn: 9.6,
  expand1: 12.0, streams: 12.375, snap: 14.0, tlHead: 13.0, tlLabel: 12.5,
  expand2: 17.0, reveal: [17.4, 18.7], lower: 18.5, capIn: 18.9, ratios: [19.5, 20.25, 21.0],
  crt1: 21.5, numStart: 21.75, locks: [22.25, 22.125, 22.0], numLabel: 22.4,
  crt2: 25.5, chipEnd: 25.75, endHead: 26.0, button: 26.5, url: 26.9,
};

// ───────────────────────── geometry ─────────────────────────
const NODE = 96;
const IN = [
  { id: 'prompt', label: 'Prompt', icon: 'prompt', pos: [-860, -330], pre: [[-1800, -330], [-908, -330]], main: [[-812, -330], [-420, -330], [-420, -60], [-150, -60]] },
  { id: 'footage', label: 'Footage', icon: 'film', pos: [-860, 0], pre: [[-1800, 0], [-908, 0]], main: [[-812, 0], [-150, 0]] },
  { id: 'brand', label: 'Brand', icon: 'palette', pos: [-860, 330], pre: [[-1800, 330], [-908, 330]], main: [[-812, 330], [-420, 330], [-420, 60], [-150, 60]] },
];
const OUT = [
  { id: 'captions', label: 'Captions', icon: 'T', pos: [860, -330], main: [[150, -60], [420, -60], [420, -330], [812, -330]] },
  { id: 'motion', label: 'Motion', icon: 'spark', pos: [860, 0], main: [[150, 0], [812, 0]] },
  { id: 'video', label: 'Your video', icon: 'clap', pos: [860, 330], main: [[150, 60], [420, 60], [420, 330], [812, 330]] },
];
function plen(P) { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return L; }
function pat(P, d) {
  for (let i = 1; i < P.length; i++) {
    const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (d <= l || i === P.length - 1) { const u = l ? clamp(d / l) : 0; return [lerp(P[i - 1][0], P[i][0], u), lerp(P[i - 1][1], P[i][1], u)]; }
    d -= l;
  }
  return P[P.length - 1];
}
function wirePath(g, P, prog = 1, r = 26) {
  const L = plen(P) * prog; let acc = 0; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) {
    const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    if (acc + l >= L) { const q = pat(P, L); g.lineTo(q[0], q[1]); return; }
    if (i < P.length - 1) g.arcTo(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], r); else g.lineTo(P[i][0], P[i][1]);
    acc += l;
  }
}

// ───────────────────────── content: clips and swatches ─────────────────────────
const CLIPS = (() => {
  const R = mulberry(41), out = [], xs = [-730, -590, -450, -310], ys = [-150, -52, 52, 150];
  const names = ['CLIP_0041.MOV', 'IMG_2209.MP4', 'take_03.mov', 'broll_city.mp4', 'CLIP_0057.MOV', 'interview_A.mov', 'GX010233.MP4', 'phone_vert.mp4', 'take_07.mov', 'CLIP_0060.MOV', 'drone_02.mp4', 'cam_b_0012.mov', 'IMG_2214.MP4', 'outro_raw.mov'];
  let k = 0;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    if ((i === 3 && j === 0) || (i === 0 && j === 3)) continue;
    out.push({ x: xs[i] + (R() - 0.5) * 36, y: ys[j] + (R() - 0.5) * 22, rot: (R() - 0.5) * 0.3, seed: 3 + k * 5, name: names[k] }); k++;
  }
  // spawn order: shuffled, times accelerate
  const order = out.map((_, i) => i).sort((a, b) => hash(a * 7.3) - hash(b * 7.3));
  order.forEach((ci, n) => { out[ci].t = K.clips[0] + (K.clips[1] - K.clips[0]) * Math.pow(n / (out.length - 1), 0.62); });
  return out;
})();
const SWATCH = [
  ['Ember', '#FF5A1F', '#B8340A'], ['Signal', '#F2DC4B', '#1C1C1C'], ['Pastel Pop', '#F4B6CF', '#A8D5F2'],
  ['Night Drive', '#6C5CFF', '#17163A'], ['Earth', '#B98656', '#56653A'], ['Mono', '#F3F0E8', '#3A3731'],
].map((s, i) => ({ name: s[0], c1: s[1], c2: s[2], x: -760 + i * 110, y: 432, t: K.swatch0 + i * 0.25 * 0.5 * 2 / 2 + i * 0.0 }));
SWATCH.forEach((s, i) => { s.t = K.swatch0 + i * 0.25; });   // on eighths
const PROMPT = 'a launch film for my podcast';
const PCARD = { x: -790, y: -478, w: 580, h: 96 };

// ───────────────────────── camera for the world scene (0–12 s) ─────────────────────────
const CK = [[0, -1600, -380, 2.1], [1.25, -648, -390, 2.1], [1.9, -560, -405, 2.05], [3.75, -560, -400, 2.0], [4.6, -560, -175, 1.4], [5.9, -560, -150, 1.33], [6.7, -560, 0, 1.0], [7.95, -330, 0, 1.06], [8.5, 0, 0, 2.4], [9.0, 0, 0, 2.4]];
const cx_ = monotone(CK.map(k => [k[0], k[1]])), cy_ = monotone(CK.map(k => [k[0], k[2]])), cz_ = monotone(CK.map(k => [k[0], Math.log(k[3])]));
function worldCam(t) {
  if (t < K.whip[0]) return E.camera({ x: cx_(t), y: cy_(t), zoom: Math.exp(cz_(t)) });
  const p = seg(t, K.whip[0], K.whip[1]);
  const q = back(p, 1.1);
  return E.camera({ x: 0, y: lerp(0, -40, eo(p)), zoom: Math.exp(lerp(Math.log(2.4), Math.log(0.75), q)) });
}
function applyCam(g, cam) { const s = cam.apply(g, 0); return s; }

// ───────────────────────── icons, nodes, chip, dots ─────────────────────────
function icon(g, kind, x, y, s, col) {
  g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.4; g.lineCap = 'round'; g.lineJoin = 'round';
  const u = s;
  g.beginPath();
  if (kind === 'prompt') { rr(g, x - u, y - u * 0.8, u * 2, u * 1.5, 5); g.stroke(); g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(x - u * 0.55, y - u * 0.35 + i * u * 0.4); g.lineTo(x + u * (i === 2 ? 0.1 : 0.55), y - u * 0.35 + i * u * 0.4); } g.stroke(); }
  else if (kind === 'film') { rr(g, x - u * 0.8, y - u, u * 1.6, u * 2, 4); g.stroke(); g.beginPath(); g.moveTo(x - u * 0.4, y - u); g.lineTo(x - u * 0.4, y + u); g.moveTo(x + u * 0.4, y - u); g.lineTo(x + u * 0.4, y + u); g.moveTo(x - u * 0.4, y); g.lineTo(x + u * 0.4, y); g.stroke(); }
  else if (kind === 'palette') { g.arc(x, y, u, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { g.beginPath(); const a = -2.4 + i * 0.75; g.arc(x + Math.cos(a) * u * 0.55, y + Math.sin(a) * u * 0.55, u * 0.13, 0, TAU); g.fill(); } }
  else if (kind === 'T') { g.moveTo(x - u * 0.8, y - u * 0.8); g.lineTo(x + u * 0.8, y - u * 0.8); g.moveTo(x, y - u * 0.8); g.lineTo(x, y + u * 0.9); g.stroke(); }
  else if (kind === 'spark') { g.fill(E.sparklePath(x - u * 0.15, y + u * 0.1, u * 0.85, 0.22)); g.fill(E.sparklePath(x + u * 0.65, y - u * 0.6, u * 0.35, 0.25)); }
  else if (kind === 'clap') { rr(g, x - u, y - u * 0.35, u * 2, u * 1.25, 4); g.stroke(); g.beginPath(); g.moveTo(x - u, y - u * 0.35); g.lineTo(x - u * 0.9, y - u); g.lineTo(x + u * 0.95, y - u * 0.7); g.lineTo(x + u, y - u * 0.35); g.stroke(); }
  g.restore();
}
function node(g, n, t, appear, lit) {
  const a = clamp((t - appear) / 0.22); if (a <= 0 && appear > -50) return;
  const s = appear > -50 ? back(a, 1.6) : 1;
  const [x, y] = n.pos;
  g.save(); g.translate(x, y); g.scale(s, s);
  panel(g, -NODE / 2, -NODE / 2, NODE, NODE, { r: 24, fill: PAL.surf2, shadow: 0.8, stroke: lit > 0 ? `rgba(255,255,255,${0.1 + 0.12 * lit})` : PAL.line });
  icon(g, n.icon, 0, 0, 20, lit > 0 ? '#F3F1EC' : '#A9A7A2');
  g.font = font(22, 500); g.fillStyle = PAL.dim; g.textAlign = 'center'; g.textBaseline = 'top';
  g.fillText(n.label, 0, NODE / 2 + 16);
  g.restore();
}
function ring(g, x, y, t0, t, r0 = 50, r1 = 130) {
  const p = (t - t0) / 0.45; if (p < 0 || p > 1) return;
  g.save(); g.strokeStyle = rgba(ACC, 0.6 * (1 - p)); g.lineWidth = 3 * (1 - p) + 0.5;
  g.beginPath(); g.arc(x, y, lerp(r0, r1, eo(p)), 0, TAU); g.stroke(); g.restore();
}
function chip(g, x, y, s, lit, o = {}) {
  const w = 300 * s, h = 170 * s;
  g.save();
  if (lit > 0) glow(g, x, y, 420 * s * (o.glowR || 1), ACC, 0.22 * lit);
  // pins
  g.strokeStyle = lit > 0.5 ? rgba(ACC, 0.55) : 'rgba(255,255,255,.18)'; g.lineWidth = 2 * s;
  for (let i = -2; i <= 2; i++) { const px = x + i * 30 * s; g.beginPath(); g.moveTo(px, y - h / 2 - 14 * s); g.lineTo(px, y - h / 2); g.moveTo(px, y + h / 2); g.lineTo(px, y + h / 2 + 14 * s); g.stroke(); }
  panel(g, x - w / 2, y - h / 2, w, h, { r: 28 * s, fill: '#141416', shadow: 1, stroke: lit > 0 ? rgba(ACC, 0.25 + 0.65 * lit) : PAL.line });
  if (lit > 0) { g.strokeStyle = rgba(ACC, 0.9 * lit); g.lineWidth = 2.5 * s; g.shadowColor = rgba(ACC, 0.8 * lit); g.shadowBlur = 24 * s; rr(g, x - w / 2 + 1, y - h / 2 + 1, w - 2, h - 2, 28 * s); g.stroke(); g.shadowColor = 'transparent'; }
  wordmark(g, x, y + 30 * s, 92 * s, lit);
  g.restore();
}
function wordmark(g, x, y, px, lit = 1) {
  g.save(); g.font = `600 ${px}px Bricolage`; g.textBaseline = 'alphabetic';
  if (g.letterSpacing !== undefined) g.letterSpacing = `${-0.02 * px}px`;
  const w = g.measureText('era').width, sup = px * 0.24;
  const x0 = x - (w + sup * 0.9) / 2;
  g.fillStyle = lit > 0 ? `rgba(243,241,236,${0.55 + 0.45 * lit})` : 'rgba(170,168,163,.55)';
  g.fillText('era', x0, y);
  if (g.letterSpacing !== undefined) g.letterSpacing = '0px';
  g.font = `700 ${sup}px Inter`; g.fillStyle = lit > 0 ? ACC : 'rgba(170,168,163,.55)';
  g.fillText('AI', x0 + w + px * 0.06, y - px * 0.52);
  g.restore();
  return w;
}
function dot(g, P, d, L, t, o = {}) {
  const { trail = 140, a = 1, r = 7 } = o;
  const pts = []; for (let k = 10; k >= 0; k--) { const dd = d - trail * k / 10; if (dd < 0) continue; pts.push(pat(P, Math.min(dd, L))); }
  if (pts.length > 1) E.trail(g, pts, { color: ACC, width: r * 1.1, alpha: 0.8 * a });
  const [x, y] = pat(P, Math.min(d, L));
  g.save(); g.globalAlpha *= a; glow(g, x, y, r * 6, ACC, 0.45); g.fillStyle = '#FFD9C7'; g.shadowColor = ACC; g.shadowBlur = r * 3;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.restore();
}
function flowDots(g, P, t, t0, dir = 1, a = 1) {
  const L = plen(P), sp = 230, v = 420, al = a * clamp((t - t0) / 0.4);
  if (al <= 0) return;
  for (let k = 0; k < Math.ceil(L / sp) + 1; k++) {
    let d = ((t - t0) * v + k * sp) % (Math.ceil(L / sp) * sp);
    if (d > L) continue;
    if (dir < 0) d = L - d;
    const [x, y] = pat(P, d);
    g.save(); g.globalAlpha *= al; glow(g, x, y, 26, ACC, 0.4); g.fillStyle = '#FFB590'; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); g.restore();
  }
}

// ───────────────────────── world props ─────────────────────────
function promptCard(g, t, a) {
  const { x, y, w, h } = PCARD;
  const p = clamp((t - K.d1in[1]) / 0.24); if (p <= 0) return;
  const s = back(p, 1.5);
  g.save(); g.globalAlpha *= a; g.translate(x + 40, y + h / 2); g.scale(s, s); g.translate(-(x + 40), -(y + h / 2));
  panel(g, x, y, w, h, { r: 22, fill: PAL.surf2, shadow: 1 });
  g.font = font(15, 500, 'mono'); g.fillStyle = PAL.mute; g.textBaseline = 'alphabetic'; g.letterSpacing = '2px';
  g.fillText('DESCRIBE A VIDEO', x + 28, y + 30); g.letterSpacing = '0px';
  const n = Math.floor(PROMPT.length * clamp(seg(t, K.promptType[0], K.promptType[1])));
  const typed = PROMPT.slice(0, n);
  g.font = font(31, 500); g.fillStyle = PAL.text; g.fillText(typed, x + 28, y + 72);
  const tw = g.measureText(typed).width;
  const blink = t < K.promptType[1] + 0.05 ? 1 : (Math.floor((t - K.promptType[1]) / 0.25) % 2 === 0 ? 1 : 0.15);
  if (t < K.promptSend) caret(g, x + 31 + tw, y + 62, 34, { on: blink, glow: 0.4, wr: 1 / 12 });
  // send button
  const bx = x + w - 44, by = y + h / 2, ready = clamp((t - K.promptType[1]) / 0.15);
  const press = t >= K.promptSend ? Math.exp(-(t - K.promptSend) * 10) : 0;
  g.fillStyle = ready > 0 ? rgba(ACC, 0.25 + 0.75 * ready) : 'rgba(255,255,255,.08)';
  g.beginPath(); g.arc(bx, by, 22 * (1 - 0.15 * press), 0, TAU); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx, by + 9); g.lineTo(bx, by - 9); g.moveTo(bx - 7, by - 2); g.lineTo(bx, by - 9); g.lineTo(bx + 7, by - 2); g.stroke();
  g.restore();
}
function clipTile(g, c, x, y, rot, s, a = 1) {
  const w = 132, h = 76;
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.rotate(rot); g.scale(s, s);
  E.photo(g, -w / 2, -h / 2, w, h, c.seed, { cheap: true });
  // play glyph
  g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(-7, -9); g.lineTo(10, 0); g.lineTo(-7, 9); g.fill();
  // RAW badge (the problem colour)
  g.font = font(12, 700, 'mono'); const bw = 40;
  g.fillStyle = PAL.red; g.shadowColor = rgba(PAL.red, 0.5); g.shadowBlur = 8; rr(g, w / 2 - bw - 6, -h / 2 + 6, bw, 18, 9); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RAW', w / 2 - bw / 2 - 6, -h / 2 + 15.5);
  g.font = font(12, 500, 'mono'); g.fillStyle = PAL.dim; g.textBaseline = 'top'; g.fillText(c.name, 0, h / 2 + 6);
  g.restore();
}
function swatch(g, s, x, y, k, a = 1) {
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(k, k);
  g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; g.shadowOffsetY = 5;
  g.fillStyle = s.c2; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill(); g.shadowColor = 'transparent';
  g.fillStyle = s.c1; g.beginPath(); g.arc(0, 0, 30, -Math.PI * 0.75, Math.PI * 0.25); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.stroke();
  g.font = font(14, 500); g.fillStyle = PAL.dim; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillText(s.name, 0, 40);
  g.restore();
}
// intake: an item flies from (x,y) into the chip
function intake(i, n) { const s = K.intake[0] + (K.intake[1] - K.intake[0] - 0.18) * (i / Math.max(1, n - 1)); return [s, s + 0.2]; }
function intakePose(x, y, t, win) {
  const p = seg(t, win[0], win[1]); if (p <= 0) return { x, y, s: 1, a: 1 };
  const q = ei(p) * 0.6 + eio(p) * 0.4; const mx = lerp(x, 0, 0.5), my = lerp(y, 0, 0.5) - 120 * Math.sign(y || 1);
  const bx = (1 - q) * (1 - q) * x + 2 * (1 - q) * q * mx + q * q * 0, by = (1 - q) * (1 - q) * y + 2 * (1 - q) * q * my + q * q * 0;
  return { x: bx, y: by, s: lerp(1, 0.12, q), a: p >= 1 ? 0 : 1 };
}

// ───────────────────────── stage ─────────────────────────
function stage(g, cam, o = {}) {
  E.bg(g, { cool: 0 });
  // faint orange light streak on the right (the site's own)
  g.save(); g.globalCompositeOperation = 'lighter';
  const gr = g.createLinearGradient(W * 0.72, 0, W * 1.05, H); gr.addColorStop(0, 'rgba(255,90,31,0)'); gr.addColorStop(0.55, 'rgba(255,90,31,0.045)'); gr.addColorStop(1, 'rgba(255,90,31,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(W * 0.95, 0); g.lineTo(W, 0); g.lineTo(W * 0.86, H); g.lineTo(W * 0.74, H); g.fill(); g.restore();
  if (cam) { const p = cam.proj(0, 0, 0); E.grid(g, { ox: p.x, oy: p.y, scale: p.s, alpha: o.grid ?? 1 }); }
  else E.grid(g, { ox: W / 2, oy: H / 2, alpha: o.grid ?? 1 });
}

// ───────────────────────── scene 1: the machine (0–12.3) ─────────────────────────
function sceneWorld(g, t, o = {}) {
  const cam = o.cam || worldCam(t);
  if (!o.noStage) stage(g, cam);
  g.save(); applyCam(g, cam);
  const end = !!o.end;
  // wires
  g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.13)';
  for (const n of IN) { wirePath(g, n.pre); g.stroke(); wirePath(g, n.main); g.stroke(); }
  const outProg = end ? 1 : seg(t, 9.3, 10.1);
  if (outProg > 0) for (const n of OUT) { wirePath(g, n.main, eo(outProg)); g.stroke(); }
  // lit input wires after the dots ran them
  for (let i = 0; i < 3; i++) {
    const p = end ? 1 : seg(t, K.run[0], K.run[1]); if (p <= 0) continue;
    g.strokeStyle = rgba(ACC, 0.22); g.lineWidth = 2; wirePath(g, IN[i].main, Math.pow(p, 1.5)); g.stroke();
  }
  if (outProg > 0) { g.strokeStyle = rgba(ACC, 0.22); for (const n of OUT) { wirePath(g, n.main, eo(outProg)); g.stroke(); } }
  // ambient flow (after the turn, and behind the end card)
  if (t >= 9.2) {
    for (const n of IN) { flowDots(g, n.pre, t, 9.2); flowDots(g, n.main, t, 9.2); }
    for (const n of OUT) flowDots(g, n.main, t, 9.9);
  }
  // nodes
  const arrive = [K.d1in[1], K.d2in[1], K.d3in[1]];
  IN.forEach((n, i) => { const lit = t >= arrive[i] ? 1 : 0; node(g, n, t, -99, lit); ring(g, n.pos[0], n.pos[1], arrive[i], t); });
  OUT.forEach((n, i) => { node(g, n, t, end ? -99 : K.outNodes[i], 1); if (!end) ring(g, n.pos[0], n.pos[1], K.outNodes[i], t); });
  // chip
  if (!end) {
    let lit = 0;
    if (t >= K.intake[0] && t < K.chip) lit = 0.15 + 0.25 * seg(t, K.intake[0], K.silence[0]);
    if (t >= K.chip) lit = 1;
    const burst = t >= K.chip ? Math.exp(-(t - K.chip) * 3) : 0;
    chip(g, 0, 0, 1 + 0.06 * burst, lit, { glowR: 1 + 1.6 * burst });
  }
  if (!end && t < K.chip) {
    // props
    const items = [];
    if (t >= K.d1in[1]) items.push({ kind: 'card' });
    CLIPS.forEach(c => { if (t >= c.t) items.push({ kind: 'clip', c }); });
    SWATCH.forEach(s => { if (t >= s.t) items.push({ kind: 'sw', s }); });
    const n = items.length;
    items.forEach((it, i) => {
      const win = intake(i, n);
      if (it.kind === 'card') {
        if (t < win[0]) promptCard(g, t, 1);
        else { const ps = intakePose(PCARD.x + PCARD.w / 2, PCARD.y + PCARD.h / 2, t, win); if (ps.a > 0) { g.save(); g.translate(ps.x, ps.y); g.scale(ps.s, ps.s); g.translate(-(PCARD.x + PCARD.w / 2), -(PCARD.y + PCARD.h / 2)); promptCard(g, t, 1); g.restore(); } }
      } else if (it.kind === 'clip') {
        const c = it.c, p = clamp((t - c.t) / 0.3), q = back(p, 1.4);
        let x = lerp(-860, c.x, q), y = lerp(0, c.y, q), rot = lerp(0, c.rot, eo(p));
        if (t > 7.0 && t < K.intake[0]) { const tr = 2.2 * seg(t, 7.0, 8.0); x += (hash(Math.floor(t * 24) + c.seed) - 0.5) * tr * 2; y += (hash(Math.floor(t * 24) * 1.7 + c.seed) - 0.5) * tr * 2; }
        const ps = intakePose(x, y, t, win); if (ps.a > 0) clipTile(g, c, ps.x, ps.y, rot, lerp(0.55, 1, eo(p)) * ps.s);
      } else {
        const s = it.s, p = clamp((t - s.t) / 0.24), q = back(p, 1.6);
        const x = lerp(-860, s.x, eo(p)), y = lerp(330, s.y, eo(p));
        const ps = intakePose(x, y, t, win); if (ps.a > 0) swatch(g, s, ps.x, ps.y, q * ps.s);
      }
    });
    // the travelling dots
    const pres = [K.d1in, K.d2in, K.d3in];
    IN.forEach((nd, i) => {
      const [a, b] = pres[i];
      if (t >= a && t < b + 0.05) { const L = plen(nd.pre); dot(g, nd.pre, L * seg(t, a, b), L, t); }
      if (t >= K.run[0] && t < K.run[1] + 0.05) { const L = plen(nd.main); dot(g, nd.main, L * Math.pow(seg(t, K.run[0], K.run[1]), 1.5), L, t, { trail: 220 }); }
    });
  }
  g.restore();
  return cam;
}

// ───────────────────────── scene 2: the edit timeline (12–17.3) ─────────────────────────
const PANEL = { x: 300, y: 370, w: 1480, h: 490 };
const ROWS = ['POP-UPS', 'FULL MOTION', 'HYBRID', 'CAPTIONS'];
const TYPE_COL = ['#FFB04A', '#F0607A', '#4F7BFF', '#F3F0E8'];
const rowY = r => PANEL.y + 50 + 52 + r * 105;
const BLOCKS = [
  [0, 560, 170, 'STICKER'], [0, 900, 200, 'LOWER THIRD'], [0, 1330, 170, 'CALLOUT'],
  [1, 700, 250, 'KINETIC TYPE'], [1, 1170, 200, 'DATA VIZ'], [1, 1510, 230, 'LOGO REVEAL'],
  [2, 560, 240, 'SPLIT SCREEN'], [2, 960, 220, 'TEXT BEHIND'], [2, 1330, 250, 'SCREEN INSERT'],
  [3, 560, 300, 'THIS IS YOUR SHOW'], [3, 1020, 260, 'EP 12'], [3, 1420, 300, 'SUBSCRIBE'],
].map((b, i) => ({ row: b[0], x: b[1], w: b[2], tag: b[3] }));
const FLY_ORDER = [0, 3, 6, 9, 1, 4, 7, 10, 2, 5, 8, 11];
FLY_ORDER.forEach((bi, n) => { BLOCKS[bi].t0 = K.streams + n * 0.1; BLOCKS[bi].t1 = BLOCKS[bi].t0 + 0.42; });
const MINI = { x: 170, y: 615 };
function tlPose(b, t) {
  const p = seg(t, b.t0, b.t1); const tx = b.x + 24, ty = rowY(b.row);
  const q = back(p, 1.3);
  const bend = [-220, -90, 90, 220][b.row];
  const mx = (MINI.x + tx) / 2, my = (MINI.y + ty) / 2 + bend;
  const u = clamp(q, 0, 1.2);
  const x = (1 - u) * (1 - u) * MINI.x + 2 * (1 - u) * u * mx + u * u * tx, y = (1 - u) * (1 - u) * MINI.y + 2 * (1 - u) * u * my + u * u * ty;
  return { x, y, p, mx, my, tx, ty };
}
function sceneTimeline(g, t) {
  stage(g, null);
  const pan = lerp(30, -30, ss(seg(t, 12.3, 17.2)));
  g.save(); g.translate(pan, 0);
  // headline
  const la = clamp((t - K.tlLabel) / 0.2), ha = clamp((t - K.tlHead) / 0.22);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (la > 0) { g.globalAlpha = la; g.font = font(20, 500, 'mono'); g.letterSpacing = '5px'; g.fillStyle = PAL.dim; g.fillText('AI DIRECTOR · EDIT ASSEMBLY', W / 2, 160 + (1 - eo(la)) * 10); g.letterSpacing = '0px'; }
  if (ha > 0) { g.globalAlpha = ha; g.font = font(66, 600); g.letterSpacing = '-1.5px'; g.fillStyle = PAL.text; g.fillText('Captions. Motion. Your colours.', W / 2, 252 + (1 - eo(ha)) * 14); g.letterSpacing = '0px'; }
  g.globalAlpha = 1; g.textAlign = 'left';
  // panel
  panel(g, PANEL.x, PANEL.y, PANEL.w, PANEL.h, { r: 22, fill: PAL.surf, shadow: 1 });
  g.fillStyle = PAL.line; g.fillRect(PANEL.x, PANEL.y + 50, PANEL.w, 1); g.fillRect(PANEL.x + 220, PANEL.y + 50, 1, PANEL.h - 50);
  g.font = font(14, 500, 'mono'); g.fillStyle = PAL.mute; g.textBaseline = 'middle';
  const tcs = ['00:00:00:00', '00:00:04:12', '00:00:09:00', '00:00:13:12', '00:00:18:00', '00:00:22:12'];
  tcs.forEach((s, i) => { const x = 560 + i * 200; g.fillText(s, x, PANEL.y + 26); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, PANEL.y + 51, 1, PANEL.h - 51); g.fillStyle = PAL.mute; });
  g.fillStyle = PAL.dim; g.fillText('TIMELINE · 00:00:30:00', PANEL.x + 24, PANEL.y + 26);
  ROWS.forEach((r, i) => {
    const y = rowY(i);
    g.font = font(15, 600, 'mono'); g.letterSpacing = '2px'; g.fillStyle = '#B5B3AE'; g.fillText(r, PANEL.x + 28, y); g.letterSpacing = '0px';
    if (i < 3) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(PANEL.x + 1, y + 52, PANEL.w - 2, 1); }
  });
  // snap: slot outlines flash at the beat
  const snapA = t >= K.snap ? Math.exp(-(t - K.snap) * 4) : 0;
  // blocks
  for (const b of BLOCKS) {
    if (t < b.t0) continue;
    const ps = tlPose(b, t);
    const grow = back(seg(t, K.snap - 1 / 24, K.snap + 0.22), 1.25);
    const y = rowY(b.row);
    if (ps.p < 1) {
      // trail along the curve
      const pts = []; for (let k = 0; k <= 12; k++) { const tt = t - 0.22 * (12 - k) / 12; if (tt < b.t0) continue; const q = tlPose(b, tt); pts.push([q.x, q.y]); }
      if (pts.length > 1) E.trail(g, pts, { color: TYPE_COL[b.row], width: 6, alpha: 0.9 });
    }
    const w = lerp(48, b.w, clamp(grow, 0, 1.15)), h = lerp(30, 72, clamp(grow, 0, 1.1));
    const x = ps.p < 1 ? ps.x - 24 : b.x, yy = ps.p < 1 ? ps.y : y;
    panel(g, x, yy - h / 2, w, h, { r: 12, fill: PAL.surf3, shadow: 0.6, cheap: true });
    const flash = Math.max(snapA, ps.p < 1 ? 0.7 : 0);
    if (flash > 0) { g.strokeStyle = rgba(TYPE_COL[b.row], 0.8 * flash); g.lineWidth = 2; rr(g, x + 1, yy - h / 2 + 1, w - 2, h - 2, 12); g.stroke(); }
    if (grow > 0.6) {
      g.save(); g.globalAlpha = clamp((grow - 0.6) / 0.4); g.beginPath(); g.rect(x, yy - h / 2, w, h); g.clip();
      g.font = font(13, 600, 'mono'); g.letterSpacing = '1.5px'; g.fillStyle = '#CFCDC8'; g.textBaseline = 'middle'; g.fillText(b.tag, x + 16, yy - 12); g.letterSpacing = '0px';
      g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 16, yy + 10, (w - 32) * 0.8, 6); g.fillRect(x + 16, yy + 22, (w - 32) * 0.5, 6);
      g.restore();
    }
  }
  // mini chip
  chip(g, MINI.x, MINI.y, 0.58, 1, { glowR: 0.8 });
  // playhead
  if (t > K.snap + 0.25) {
    const ph = lerp(560, 1290, eio(seg(t, K.snap + 0.25, K.expand2)));
    g.fillStyle = ACC; g.shadowColor = rgba(ACC, 0.8); g.shadowBlur = 12; g.fillRect(ph - 1, PANEL.y + 40, 2, PANEL.h - 50);
    g.beginPath(); g.moveTo(ph - 9, PANEL.y + 34); g.lineTo(ph + 9, PANEL.y + 34); g.lineTo(ph, PANEL.y + 46); g.fill(); g.shadowColor = 'transparent';
  }
  g.restore();
}

// ───────────────────────── the finished video (content, any ratio) ─────────────────────────
function videoContent(g, w, h, t) {
  const R = mulberry(7);
  // warm studio
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#24170F'); gr.addColorStop(1, '#0B0908'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { const x = R() * 1600 - 800 + w / 2, y = R() * h * 0.7, r = 30 + R() * 90; glow(g, x + Math.sin(t * 0.4 + i) * 6, y, r, i % 3 ? '#FF8A3D' : '#FFD2A0', 0.08 + R() * 0.12); }
  const cx = w / 2 + (w > h * 1.2 ? w * 0.08 : 0), base = h;
  // text behind subject
  const tb = Math.min(w * 0.22, h * 0.36);
  g.save(); g.font = `800 ${tb}px Inter`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(255,236,220,.16)'; g.letterSpacing = `${-0.03 * tb}px`;
  g.fillText('PODCAST', w / 2, h * 0.5); g.letterSpacing = '0px'; g.restore();
  // subject silhouette (head + shoulders), rim lit
  const s = h / 756;
  g.save(); g.translate(cx, base);
  const body = new Path2D();
  body.moveTo(-260 * s, 0); body.bezierCurveTo(-250 * s, -170 * s, -170 * s, -235 * s, -70 * s, -255 * s); body.lineTo(70 * s, -255 * s);
  body.bezierCurveTo(170 * s, -235 * s, 250 * s, -170 * s, 260 * s, 0); body.closePath();
  const head = new Path2D(); head.ellipse(0, -385 * s, 92 * s, 115 * s, 0, 0, TAU);
  const neck = new Path2D(); neck.rect(-38 * s, -300 * s, 76 * s, 60 * s);
  g.fillStyle = '#0D0A09'; g.shadowColor = 'rgba(255,110,40,.55)'; g.shadowBlur = 30 * s;
  g.fill(body); g.fill(neck); g.fill(head); g.shadowColor = 'transparent';
  g.strokeStyle = 'rgba(255,140,70,.55)'; g.lineWidth = 3 * s; g.stroke(head);
  // mic on a boom
  g.strokeStyle = '#2A2522'; g.lineWidth = 10 * s; g.beginPath(); g.moveTo(-420 * s, -620 * s); g.lineTo(-150 * s, -330 * s); g.stroke();
  g.fillStyle = '#3A3330'; rr(g, -165 * s, -360 * s, 62 * s, 110 * s, 30 * s); g.fill();
  g.strokeStyle = 'rgba(255,170,110,.35)'; g.lineWidth = 2 * s; rr(g, -165 * s, -360 * s, 62 * s, 110 * s, 30 * s); g.stroke();
  g.restore();
  // lower third
  const la = clamp((t - K.lower) / 0.28);
  if (la > 0) {
    const lx = Math.max(24, w * 0.05), ly = h * 0.12, q = eo(la), lw = Math.min(380, w - lx * 2);
    g.save(); g.beginPath(); g.rect(lx, ly - 10, lw * q + 20, 90); g.clip();
    g.fillStyle = ACC; g.fillRect(lx, ly, 6, 64);
    g.fillStyle = 'rgba(10,10,11,.75)'; g.fillRect(lx + 6, ly, lw - 6, 64);
    g.font = `700 ${Math.min(26, lw * 0.07)}px Inter`; g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText('THE ERA PODCAST', lx + 24, ly + 24);
    g.font = font(15, 500, 'mono'); g.fillStyle = '#FFB590'; g.fillText('EP 12 · LIVE', lx + 24, ly + 48);
    g.restore();
  }
  // caption
  const ca = clamp((t - K.capIn) / 0.18);
  if (ca > 0) {
    const words = ['THIS', 'IS', 'YOUR', 'SHOW'];
    const fs = Math.min(w * 0.078, 72); g.save(); g.font = `800 ${fs}px Inter`; g.textBaseline = 'middle';
    const sp = fs * 0.28, ws = words.map(x => g.measureText(x).width);
    const narrow = w < h; const lines = narrow ? [[0, 1], [2, 3]] : [[0, 1, 2, 3]];
    lines.forEach((ln, li) => {
      const tot = ln.reduce((a, k) => a + ws[k], 0) + sp * (ln.length - 1);
      let x = w / 2 - tot / 2; const y = h * (narrow ? 0.66 : 0.78) + li * fs * 1.15;
      ln.forEach((k, j) => {
        const wa = clamp((t - K.capIn - (li * 2 + j) * 0.08) / 0.14); const sc = back(wa, 2);
        if (wa > 0) {
          g.save(); g.translate(x + ws[k] / 2, y); g.scale(sc, sc);
          if (k === 2) { g.fillStyle = ACC; rr(g, -ws[k] / 2 - fs * 0.14, -fs * 0.62, ws[k] + fs * 0.28, fs * 1.2, fs * 0.18); g.fill(); }
          g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 12; g.textAlign = 'center'; g.fillText(words[k], 0, fs * 0.04); g.restore();
        }
        x += ws[k] + sp;
      });
    });
    g.restore();
  }
}
const FR = { cx: W / 2, cy: 540, h: 720 };
function ratioW(t) {
  const rs = [16 / 9, 9 / 16, 1, 16 / 9]; let r = rs[0];
  const [a, b, c] = K.ratios;
  const step = (t0, r0, r1) => lerp(r0, r1, back(seg(t, t0 - 1 / 24, t0 + 0.22), 1.3));
  if (t < a - 0.05) r = rs[0]; else if (t < b - 0.05) r = step(a, rs[0], rs[1]); else if (t < c - 0.05) r = step(b, rs[1], rs[2]); else r = step(c, rs[2], rs[3]);
  return [FR.h * r, rs.indexOf(r)];
}
function sceneVideo(g, t) {
  stage(g, null);
  // expand from the playhead to full frame, then settle into the framed player
  const pe = seg(t, K.expand2 - 1 / 24, K.expand2 + 0.3), ps = seg(t, K.expand2 + 0.3, K.expand2 + 0.62);
  let [fw] = ratioW(t), fh = FR.h;
  let x0 = FR.cx - fw / 2, y0 = FR.cy - fh / 2, x1 = x0 + fw, y1 = y0 + fh;
  if (ps < 1) {
    const full = [0, 0, W, H], small = [1290 - 30, 630 - 18, 1290 + 30, 630 + 18], fr = [x0, y0, x1, y1];
    const A = pe < 1 ? small : full, B = pe < 1 ? full : fr, q = pe < 1 ? eo(pe) : eio(ps);
    [x0, y0, x1, y1] = A.map((v, i) => lerp(v, B[i], q));
  }
  // CRT-off at the end of the section
  let crt = 0;
  if (t >= K.crt1) { const a = seg(t, K.crt1, K.crt1 + 0.12), b = seg(t, K.crt1 + 0.12, K.crt1 + 0.22); const cy = (y0 + y1) / 2, cxm = (x0 + x1) / 2; const hh = lerp((y1 - y0) / 2, 2, ei(a)), ww = lerp((x1 - x0) / 2, 0, ei(b)); y0 = cy - hh; y1 = cy + hh; x0 = cxm - ww; x1 = cxm + ww; crt = a; }
  const w = Math.max(2, Math.round(x1 - x0)), h = Math.max(2, Math.round(y1 - y0));
  if (x1 - x0 < 1) return;
  // content
  const cw = Math.round(ratioW(t)[0]), ch = FR.h;
  const [cv, cg] = E.buf('video', cw, ch);
  videoContent(cg, cw, ch, t);
  g.save(); rr(g, x0, y0, w, h, ps >= 1 ? 18 : 18 * ps); g.clip();
  g.fillStyle = '#050505'; g.fillRect(x0, y0, w, h);
  const rp = seg(t, K.reveal[0], K.reveal[1]);
  if (t < K.reveal[1]) E.lightReveal(g, cv, x0, y0, w, h, rp, { base: 0.07, soft: 520, band: 120, glint: 0.18 });
  else g.drawImage(cv, x0, y0, w, h);
  if (crt > 0) { g.fillStyle = `rgba(255,240,230,${0.8 * crt})`; g.fillRect(x0, y0, w, h); }
  g.restore();
  if (ps >= 1 && crt === 0) { g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1; rr(g, x0 + 0.5, y0 + 0.5, w - 1, h - 1, 18); g.stroke(); }
  // export label (unchanged text, active ratio lit)
  if (ps >= 1 && t < K.crt1) {
    const la = clamp((t - (K.expand2 + 0.62)) / 0.2);
    const items = ['16:9', '9:16', '1:1']; const idx = t < K.ratios[0] ? 0 : t < K.ratios[1] ? 1 : t < K.ratios[2] ? 2 : 0;
    g.save(); g.globalAlpha = la; g.font = font(20, 600, 'mono'); g.letterSpacing = '4px'; g.textBaseline = 'middle';
    const parts = ['EXPORT', ...items]; const ws = parts.map(p => g.measureText(p).width); const gap = 40; const tot = ws.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
    let x = W / 2 - tot / 2;
    parts.forEach((p, i) => { g.fillStyle = i === 0 ? PAL.mute : (i - 1 === idx ? ACC : PAL.dim); g.fillText(p, x, 1000); x += ws[i] + gap; });
    g.restore();
  }
}

// ───────────────────────── number + end card ─────────────────────────
function sceneNumber(g, t) {
  stage(g, null);
  const push = 1 + 0.04 * seg(t, K.numStart, K.crt2);
  g.save(); g.translate(W / 2, 560); g.scale(push, push);
  let sy = 1, sx = 1;
  if (t >= K.crt2) { sy = lerp(1, 0.02, ei(seg(t, K.crt2, K.crt2 + 0.12))); sx = lerp(1, 0, ei(seg(t, K.crt2 + 0.12, K.crt2 + 0.22))); }
  g.scale(Math.max(sx, 0.001), sy);
  if (t >= K.numStart) {
    glow(g, 0, -120, 520, ACC, 0.12 * clamp((t - K.locks[2]) / 0.3));
    E.scramble(g, '208', 0, 40, t, K.locks, { px: 420, wt: 600, fam: 'disp', tracking: -0.045, align: 'center', color: ACC, start: K.numStart });
  }
  g.restore();
  const la = clamp((t - K.numLabel) / 0.2);
  if (la > 0 && t < K.crt2) {
    const s = 'MOTION STYLES · 25 FIELDS', n = Math.ceil(s.length * clamp((t - K.numLabel) / 0.4));
    g.save(); g.font = font(30, 500, 'mono'); g.letterSpacing = '7px'; g.fillStyle = PAL.dim; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const full = g.measureText(s).width; g.textAlign = 'left'; g.fillText(s.slice(0, n), W / 2 - full / 2, 720); g.restore();
  }
}
const ENDCAM = E.camera({ x: 0, y: 40, zoom: 0.75 });
function sceneEnd(g, t) {
  stage(g, null);
  // the machine keeps running quietly behind the card
  g.save(); g.globalAlpha = 0.22 * clamp((t - K.chipEnd) / 0.5); sceneWorld(g, t, { cam: ENDCAM, noStage: true, end: true }); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0);
  const a = clamp((t - K.chipEnd) / 0.3); const s = back(a, 1.5);
  if (a > 0) { g.save(); g.translate(W / 2, 380); g.scale(s, s); chip(g, 0, 0, 1.25, 1, { glowR: 1.1 }); g.restore(); }
  const ha = clamp((t - K.endHead) / 0.22);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (ha > 0) { g.save(); g.globalAlpha = ha; g.font = font(70, 600); g.letterSpacing = '-1.5px'; g.fillStyle = PAL.text; g.fillText('Your idea in. A finished video out.', W / 2, 640 + (1 - eo(ha)) * 14); g.restore(); }
  const ba = clamp((t - K.button) / 0.24);
  if (ba > 0) {
    const q = back(ba, 1.6), bw = 380, bh = 90, by = 760;
    g.save(); g.translate(W / 2, by); g.scale(q, q);
    glow(g, 0, 10, 300, ACC, 0.3);
    g.fillStyle = ACC; g.shadowColor = rgba(ACC, 0.7); g.shadowBlur = 40; rr(g, -bw / 2, -bh / 2, bw, bh, bh / 2); g.fill(); g.shadowColor = 'transparent';
    const gr = g.createLinearGradient(0, -bh / 2, 0, bh / 2); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; rr(g, -bw / 2, -bh / 2, bw, bh, bh / 2); g.fill();
    g.font = font(34, 600); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText('Start creating', -18, 2);
    g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(118, 2); g.lineTo(146, 2); g.moveTo(136, -8); g.lineTo(146, 2); g.lineTo(136, 12); g.stroke();
    g.restore();
  }
  const ua = clamp((t - K.url) / 0.2);
  if (ua > 0) { g.save(); g.globalAlpha = ua; g.font = font(24, 500, 'mono'); g.letterSpacing = '3px'; g.fillStyle = PAL.dim; g.textAlign = 'center'; g.fillText('eraaistudio.vercel.app', W / 2, 880); g.restore(); }
}

// ───────────────────────── plan-view headline (9.6–12) ─────────────────────────
function planHead(g, t) {
  const la = clamp((t - K.labelIn) / 0.2), ha = clamp((t - K.headIn) / 0.22);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (la > 0) { g.globalAlpha = la; g.font = font(20, 500, 'mono'); g.letterSpacing = '6px'; g.fillStyle = PAL.dim; g.fillText('INPUT  →  OUTPUT', W / 2, 108); }
  if (ha > 0) { g.globalAlpha = ha; g.font = font(66, 600); g.letterSpacing = '-1.5px'; g.fillStyle = PAL.text; g.fillText('Your idea in.', W / 2, 190 + (1 - eo(ha)) * 14); }
  g.restore();
}

// ───────────────────────── render ─────────────────────────
export function renderFilm(g, t) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (t < K.expand1 + 0.3) {
    const cam = sceneWorld(g, Math.min(t, K.expand1 + 0.3));
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (t >= K.chip) planHead(g, t);
    if (t >= K.expand1 - 1 / 24) {
      // UI expand: the timeline opens out of the chip
      const p = eo(seg(t, K.expand1 - 1 / 24, K.expand1 + 0.3));
      const c = cam.proj(0, 0, 0), cw = 300 * c.s, chh = 170 * c.s;
      const x0 = lerp(c.x - cw / 2, 0, p), y0 = lerp(c.y - chh / 2, 0, p), x1 = lerp(c.x + cw / 2, W, p), y1 = lerp(c.y + chh / 2, H, p);
      g.save(); rr(g, x0, y0, x1 - x0, y1 - y0, lerp(28 * c.s, 0, p)); g.clip(); sceneTimeline(g, t); g.restore();
      g.strokeStyle = rgba(ACC, 0.7 * (1 - p)); g.lineWidth = 2; rr(g, x0, y0, x1 - x0, y1 - y0, lerp(28 * c.s, 0, p)); g.stroke();
    }
  } else if (t < K.expand2 - 1 / 24) sceneTimeline(g, t);
  else if (t < K.expand2 + 0.3) { sceneTimeline(g, t); sceneVideoOver(g, t); }
  else if (t < K.crt1 + 0.25) sceneVideo(g, t);
  else if (t < K.crt2 + 0.25) sceneNumber(g, t);
  else sceneEnd(g, t);
  g.setTransform(1, 0, 0, 1, 0, 0); E.vignette(g, 0.5);
}
// during the expand, draw the video frame over the timeline (no stage)
function sceneVideoOver(g, t) {
  const pe = seg(t, K.expand2 - 1 / 24, K.expand2 + 0.3), q = eo(pe);
  const small = [1290 - 30 - 30 * (1 - 0) * 0, 630 - 18, 1290 + 30, 630 + 18];
  const x0 = lerp(small[0] - 30 * 0, 0, q), y0 = lerp(small[1], 0, q), x1 = lerp(small[2], W, q), y1 = lerp(small[3], H, q);
  g.save(); rr(g, x0, y0, x1 - x0, y1 - y0, 18 * (1 - q)); g.clip(); g.fillStyle = '#060606'; g.fillRect(0, 0, W, H);
  const [cv, cg] = E.buf('video', 1280, 720); videoContent(cg, 1280, 720, t); g.globalAlpha = 0.07; g.drawImage(cv, x0, y0, x1 - x0, y1 - y0); g.restore();
  g.strokeStyle = rgba(ACC, 0.8 * (1 - q)); g.lineWidth = 2; rr(g, x0, y0, x1 - x0, y1 - y0, 18 * (1 - q)); g.stroke();
}

// ───────────────────────── texts for readcheck ─────────────────────────
export function texts(t) {
  const out = [];
  if (t >= K.d1in[1] + 0.1 && t < K.intake[0]) {
    const cam = worldCam(t); const a = cam.proj(PCARD.x, PCARD.y, 0), b = cam.proj(PCARD.x + PCARD.w, PCARD.y + PCARD.h, 0);
    out.push({ id: 'prompt', text: PROMPT, x0: a.x, y0: a.y, x1: b.x, y1: b.y });
  }
  if (t >= K.labelIn && t < K.expand1) out.push({ id: 'io', text: 'INPUT → OUTPUT', x0: 760, y0: 85, x1: 1160, y1: 115 });
  if (t >= K.headIn && t < K.expand1) out.push({ id: 'h1', text: 'Your idea in.', x0: 760, y0: 130, x1: 1160, y1: 205 });
  if (t >= K.tlLabel && t < K.expand2) out.push({ id: 'tl', text: 'AI DIRECTOR · EDIT ASSEMBLY', x0: 620, y0: 135, x1: 1300, y1: 170 });
  if (t >= K.tlHead && t < K.expand2) out.push({ id: 'h2', text: 'Captions. Motion. Your colours.', x0: 440, y0: 190, x1: 1480, y1: 270 });
  if (t >= K.lower && t < K.crt1) out.push({ id: 'lt', text: 'THE ERA PODCAST', x0: 300, y0: 250, x1: 700, y1: 330 });
  if (t >= K.capIn && t < K.crt1) out.push({ id: 'cap', text: 'THIS IS YOUR SHOW', x0: 500, y0: 600, x1: 1420, y1: 900 });
  if (t >= K.expand2 + 0.62 && t < K.crt1) out.push({ id: 'exp', text: 'EXPORT 16:9 9:16 1:1', x0: 600, y0: 985, x1: 1320, y1: 1015 });
  if (t >= K.numStart && t < K.crt2) out.push({ id: 'num', text: '208', x0: 560, y0: 300, x1: 1360, y1: 620 });
  if (t >= K.numLabel && t < K.crt2) out.push({ id: 'numl', text: 'MOTION STYLES · 25 FIELDS', x0: 480, y0: 690, x1: 1440, y1: 730 });
  if (t >= K.endHead) out.push({ id: 'end', text: 'Your idea in. A finished video out.', x0: 360, y0: 580, x1: 1560, y1: 660 });
  if (t >= K.button) out.push({ id: 'btn', text: 'Start creating', x0: 770, y0: 715, x1: 1150, y1: 805 });
  if (t >= K.url) out.push({ id: 'url', text: 'eraaistudio.vercel.app', x0: 760, y0: 855, x1: 1160, y1: 890 });
  return out;
}

// ───────────────────────── events for the mix ─────────────────────────
export function buildEvents() {
  const ev = [];
  const e = (t, type, x = {}) => ev.push({ t: +t.toFixed(4), type, ...x });
  for (let b = 0; b < 16; b++) e(b * BEAT * 0 + b * BEAT, 'tick', { v: 0.5 });   // dot ticks across the grid, 0–8 s
  ev.length = 0;
  for (let tt = 0; tt < 8.0; tt += BEAT) e(tt, 'tick', { v: tt < 5.5 ? 0.45 : 0.55 });
  [K.d1in[1], K.d2in[1], K.d3in[1]].forEach(tt => e(tt, 'nodehit'));
  e(K.d1in[1] + 0.02, 'cardpop');
  for (let i = 0; i < PROMPT.length; i++) if (PROMPT[i] !== ' ') e(K.promptType[0] + (K.promptType[1] - K.promptType[0]) * i / PROMPT.length, 'key');
  e(K.promptSend, 'send');
  CLIPS.forEach((c, i) => e(c.t, 'clip', { pan: (hash(i * 3.3) - 0.5) * 1.6, det: (hash(i * 9.1) - 0.5) * 90, f: 300 + hash(i * 5.7) * 500 }));
  SWATCH.forEach((s, i) => e(s.t, 'swatch', { i }));
  e(K.run[0], 'run');
  e(K.intake[0], 'whoosh');
  e(K.chip, 'chip');
  K.outNodes.forEach((tt, i) => e(tt, 'outnode', { i }));
  e(K.expand1, 'expand');
  BLOCKS.forEach(b => e(b.t1 - 0.05, 'stream', { row: b.row }));
  e(K.snap, 'snap');
  e(K.expand2, 'expand');
  e(K.reveal[0] - 0.2, 'shimmer');
  e(K.lower, 'lower'); e(K.capIn, 'caption');
  K.ratios.forEach(tt => e(tt, 'ratio'));
  e(K.crt1, 'crt');
  K.locks.forEach(tt => e(tt, 'lock'));
  e(K.numStart, 'grains');
  e(K.numLabel, 'label');
  e(K.crt2, 'crt');
  e(K.chipEnd, 'chipend');
  e(K.button, 'button');
  e(K.url, 'label');
  return ev.sort((a, b) => a.t - b.t);
}
