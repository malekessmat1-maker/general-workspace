// POWER-EXPLAIN "This video is unedited.": the film starts as a raw grey draft and edits itself as it names each service.
// Every frame is a pure function of the frame index (canvas 2D). Timing comes from production/cues.json (src/cues.py).
const W = 1920, H = 1080, RED = '#E31737', YEL = '#FFD400', NB = '#0B0B0D', GREY = '#8a8a8a';
const PMARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
let C, T, out, octx, grainC, snapC, clips = {}, BOKEH = [], vignC, tmpC, tctx;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;
const eo = u => 1 - Math.pow(1 - cl(u), 3), eio = u => { u = cl(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const back = (u, c = 1.9) => { u = cl(u); return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const loadImg = p => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + p)); i.src = p; });
const F = (w, s) => `${w} ${s}px Mont`, RF = (w, s) => `${w} ${s}px Raw`;
const fr = (name, k) => { const a = clips[name]; return a[Math.max(0, Math.min(a.length - 1, Math.round(k)))]; };
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function txt(g, s, x, y, font, col, o = {}) {
  g.save(); g.font = font; g.textAlign = o.al || 'left'; g.textBaseline = o.bl || 'middle'; g.letterSpacing = (o.ls || 0) + 'px'; if (o.a != null) g.globalAlpha *= cl(o.a);
  if (o.sh) { g.shadowColor = o.shc || 'rgba(0,0,0,.7)'; g.shadowBlur = o.sh; g.shadowOffsetY = o.shy ?? 4; }
  g.fillStyle = col; g.fillText(s, x, y); const w = g.measureText(s).width; g.restore(); return w;
}
function tw(g, s, font, ls = 0) { g.save(); g.font = font; g.letterSpacing = ls + 'px'; const w = g.measureText(s).width; g.restore(); return w; }
// words of [text, colour] runs, revealed one by one: o = {t, t0, stag, dur, al:'left'|'center', rise, maxW, blur}
function wordsLine(g, parts, x, y, font, o = {}) {
  const ws = []; for (const [s, c] of parts) for (const w of s.split(' ').filter(Boolean)) ws.push([w, c]);
  g.save(); g.font = font; g.letterSpacing = (o.ls || 0) + 'px'; const sp = g.measureText(' ').width; let tot = 0; const wd = ws.map(([w]) => g.measureText(w).width); tot = wd.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
  const sc = o.maxW && tot > o.maxW ? o.maxW / tot : 1; g.translate(x, y); g.scale(sc, sc); let cx = o.al === 'center' ? -tot / 2 : 0; g.textBaseline = 'middle'; g.textAlign = 'left';
  ws.forEach(([w, c], i) => {
    const u = o.t == null ? 1 : cl((o.t - o.t0 - i * (o.stag ?? .06)) / (o.dur ?? .22));
    if (u > 0) {
      g.save(); g.globalAlpha *= o.hard ? (u > 0 ? 1 : 0) : eo(u); const dy = (o.rise ?? 24) * (1 - eo(u)), s2 = o.pop ? lerp(1.35, 1, back(u)) : 1;
      g.translate(cx + wd[i] / 2, dy); g.scale(s2, s2);
      if (o.blur && u < 1) { g.globalAlpha *= .5; g.fillStyle = c; for (let k = 1; k <= 3; k++) g.fillText(w, -wd[i] / 2 + k * 14 * (1 - u), 0); g.globalAlpha /= .5; }
      if (o.sh) { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = o.sh; g.shadowOffsetY = 5; }
      g.fillStyle = c; g.fillText(w, -wd[i] / 2, 0); g.restore();
    }
    cx += wd[i] + sp;
  });
  g.restore(); return tot * sc;
}
function pmark(g, x, y, s, col = RED, dot = '#F4F4F6') { g.save(); g.translate(x - s / 2, y - s / 2); g.scale(s / 100, s / 100); g.fillStyle = col; g.fill(PMARK, 'evenodd'); g.fillStyle = dot; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); }
function cover(g, img, x, y, w, h, fx = .5, fy = .5) {
  if (!img) return; const s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s; g.drawImage(img, x + (w - iw) * fx, y + (h - ih) * fy, iw, ih);
}
function cursor(g, x, y, press = 0, sc = 1) {
  g.save(); g.translate(x, y); g.scale(sc * (1 - .12 * press), sc * (1 - .12 * press));
  const p = new Path2D('M0 0 L0 46 L11 35 L19 54 L27 50 L19 32 L34 32 Z');
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10; g.shadowOffsetY = 4; g.fillStyle = '#fff'; g.fill(p); g.shadowColor = 'transparent'; g.lineWidth = 2.5; g.strokeStyle = '#111'; g.lineJoin = 'round'; g.stroke(p); g.restore();
}
function ripple(g, x, y, t0, t, col = 'rgba(255,255,255,', R0 = 10, R1 = 70) { const k = (t - t0) / .35; if (k < 0 || k > 1) return; g.save(); g.globalAlpha = (1 - k) * .8; g.strokeStyle = col + '1)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, lerp(R0, R1, eo(k)), 0, 7); g.stroke(); g.restore(); }
// ---------- chrome: the EDIT progress bar ----------
function pctAt(t) {
  let v = 0, pv = 0, t0 = -9; for (const [ts, p] of C.PCT) if (t >= ts) { pv = v; v = p; t0 = ts; }
  return lerp(pv, v, eo((t - t0) / .4));
}
function chrome(g, t, raw, o = {}) {
  const p = raw ? 0 : (o.pct ?? pctAt(t)), x0 = 60, x1 = 1860, by = 100;
  if (raw) {
    txt(g, 'EDIT 0%', x0, 56, RF(400, 44), '#1c1c1c');
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x0, by, x1 - x0, 8); g.fillStyle = '#3a3a3a'; g.fillRect(x0, by, 3, 8); return;
  }
  const done = t >= T.end && o.pct == null; let x = x0;
  x += txt(g, 'EDIT', x, 56, F(800, 44), '#fff', { ls: 4 }) + 18;
  const ps = Math.round(p) + '%'; x += txt(g, ps, x, 56, F(900, 44), p >= 100 ? YEL : '#fff') + 30;
  if (done) txt(g, 'DONE.', x, 56, F(900, 44), YEL, { a: eo((t - T.end - .3) / .3), ls: 2 });
  // applied chips
  for (const G of (o.pct == null ? C.CHIPS : [])) {           // only the newest chip of the active group
    const ga = Math.min(cl((t - G.items[0][0]) / .15), 1 - cl((t - G.until) / .25)); if (ga <= 0) continue;
    let cur = null; for (const it of G.items) if (t >= it[0]) cur = it; if (!cur) continue;
    const [ts, lb] = cur, u = cl((t - ts) / .2), cx = Math.max(x, 400); g.save(); g.globalAlpha = ga * u; const w = tw(g, '+ ' + lb, F(800, 44), 2), sc = lerp(1.25, 1, back(u, 2.2));
    g.translate(cx, 57); g.scale(sc, sc); rr(g, -14, -27, w + 28, 54, 27); g.fillStyle = 'rgba(255,212,0,.14)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,212,0,.6)'; g.stroke();
    txt(g, '+ ' + lb, 0, 1, F(800, 44), YEL, { ls: 2 }); g.restore();
  }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x0, by, x1 - x0, 8);
  const fx = x0 + (x1 - x0) * p / 100, gr = g.createLinearGradient(x0, 0, fx, 0); gr.addColorStop(0, '#8e0d22'); gr.addColorStop(1, p >= 100 ? YEL : RED);
  g.save(); g.shadowColor = p >= 100 ? 'rgba(255,212,0,.8)' : 'rgba(227,23,55,.9)'; g.shadowBlur = 18; g.fillStyle = gr; g.fillRect(x0, by, fx - x0, 8); g.restore();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(fx, by + 4, 7, 0, 7); g.fill();
}
// ---------- backgrounds and the grade ----------
function bg(g, t) {
  g.fillStyle = NB; g.fillRect(0, 0, W, H);
  const k2 = eo((t - T.s2grade) / .5), k3 = eo((t - T.s4) / .6), km = eo((t - T.mis) / .8);
  if (k2 > 0) {
    let gr = g.createRadialGradient(260, H + 120, 40, 260, H + 120, 1150); gr.addColorStop(0, `rgba(227,23,55,${.30 * k2 + .12 * km})`); gr.addColorStop(.5, `rgba(120,10,30,${.10 * k2})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    gr = g.createRadialGradient(1700, -150, 40, 1700, -150, 1000); gr.addColorStop(0, `rgba(255,190,110,${.10 * k2 + .06 * km})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  if (k3 > 0) {
    g.save(); g.globalCompositeOperation = 'screen';
    for (const b of BOKEH) { const x = ((b.x + t * b.vx) % (W + 300) + W + 300) % (W + 300) - 150, y = b.y + 30 * Math.sin(t * b.f + b.p), a = b.a * k3 * (.6 + .4 * Math.sin(t * b.f * 1.7 + b.p));
      const gr = g.createRadialGradient(x, y, 0, x, y, b.r); gr.addColorStop(0, `rgba(${b.c},${a})`); gr.addColorStop(1, `rgba(${b.c},0)`); g.fillStyle = gr; g.fillRect(x - b.r, y - b.r, 2 * b.r, 2 * b.r); }
    g.restore();
  }
}
function post(g, t, i) {
  const k = eo((t - T.s2grade) / .5); if (k <= 0) return;
  g.save(); g.globalAlpha = k; g.drawImage(vignC, 0, 0); g.restore();
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .08 * k; const gx = Math.floor(hash(i, 11) * 256), gy = Math.floor(hash(i, 12) * 256); for (let y = -gy; y < H; y += 512) for (let x = -gx; x < W; x += 512) g.drawImage(grainC, x, y); g.restore();
}
function header(g, t, t0, num, title, kin = 0, a = 1) {
  const u = cl((t - t0) / .2); if (u <= 0) return; g.save(); g.globalAlpha *= a;
  if (!kin) { g.globalAlpha *= u; const x = 60 + 30 * (1 - eo(u)); const w = txt(g, num, x, 190, F(900, 56), RED); txt(g, title, x + w + 26, 190, F(800, 56), '#fff', { ls: 3 }); g.restore(); return; }
  // kinetic: letters drop in with depth
  const s = num + '  ' + title; g.font = F(900, 56); g.letterSpacing = '3px'; let x = 60;
  for (let j = 0; j < s.length; j++) {
    const ch = s[j], w = g.measureText(ch).width + 3, uu = cl((t - t0 - j * .022) / .32);
    if (uu > 0 && ch !== ' ') {
      const sc = lerp(2.6, 1, back(uu, 2.4)), rot = (hash(j, 3) - .5) * 1.2 * (1 - eo(uu)), yy = 190 - 90 * (1 - eo(uu));
      g.save(); g.translate(x + w / 2, yy); g.rotate(rot); g.scale(sc, sc); g.globalAlpha *= cl(uu * 3); g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let d = 6; d >= 1; d--) { g.fillStyle = `rgba(${120 - d * 10},8,24,1)`; g.fillText(ch, d * 1.3, d * 1.3); }
      g.fillStyle = j < num.length ? RED : '#fff'; g.fillText(ch, 0, 0); g.restore();
    }
    x += w;
  }
  g.restore();
}
// ---------- 0: the raw draft (after the rewind) ----------
const DRAFT_BOX = { x: 210, y: 300, w: 1500, h: 330 }, MCLIP = { x0: 1600, y0: 932, x1: 300, y1: 1004 };
function draftCursor(t) {             // where the mouse is during the draft
  const gu = eio((t - T.grab) / (T.mdrop - T.grab - .04));
  if (t < T.grab) { const u = eio((t - T.rw1) / (T.grab - T.rw1)); return [lerp(1760, MCLIP.x0 + 40, u), lerp(860, MCLIP.y0 + 4, u), 0]; }
  if (t < T.mdrop) return [lerp(MCLIP.x0 + 40, MCLIP.x1 + 40, gu), lerp(MCLIP.y0 + 4, MCLIP.y1 + 4, gu), 1];
  const u = eio((t - T.mdrop - .03) / (T.dsel - T.mdrop - .06)); return [lerp(MCLIP.x1 + 40, 1500, u), lerp(MCLIP.y1 + 4, 560, u), 0];
}
function rawFrame(g, t) {
  g.fillStyle = GREY; g.fillRect(0, 0, W, H);
  const { x: bx, y: by, w: bw, h: bh } = DRAFT_BOX;
  g.save(); g.strokeStyle = '#2f6fdf'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh); g.fillStyle = '#fff';
  for (const [px, py] of [[bx, by], [bx + bw / 2, by], [bx + bw, by], [bx, by + bh / 2], [bx + bw, by + bh / 2], [bx, by + bh], [bx + bw / 2, by + bh], [bx + bw, by + bh]]) { g.fillRect(px - 7, py - 7, 14, 14); g.strokeRect(px - 7, py - 7, 14, 14); }
  g.restore();
  let cw = 0; const su = eio((t - T.dsel) / .22);
  if (su > 0) { g.fillStyle = 'rgba(47,111,223,.62)'; g.fillRect(bx + 12, 336, (bw - 24) * su, 128); g.fillRect(bx + 12, 482, (bw - 24) * cl(su * 1.3 - .3), 116); }
  if (t >= T.l1) cw = txt(g, 'That was the finished version.', 960, 400, RF(700, 112), su > .5 ? '#fff' : '#141414', { al: 'center' });
  if (t >= T.l2) cw = txt(g, 'Now watch it edit itself.', 960, 540, RF(400, 100), su > .8 ? '#fff' : '#1b1b1b', { al: 'center' });
  if (Math.floor(t * 2.6) % 2 === 0 && t >= T.l1 && su <= 0) { g.fillStyle = '#141414'; const ly = t >= T.l2 ? 540 : 400; g.fillRect(960 + cw / 2 + 8, ly - 56, 5, 112); }
  // the timeline
  const ty = 846; g.fillStyle = '#5c5c5c'; g.fillRect(0, ty, W, H - ty); g.fillStyle = '#4b4b4b'; g.fillRect(0, ty, W, 3); g.fillStyle = '#545454'; g.fillRect(0, ty + 3, 220, H - ty);
  g.fillStyle = '#6a6a6a'; g.fillRect(220, ty + 3, 1320, 34);
  for (let k = 0; k < 23; k++) { const x = 230 + k * 60; g.fillStyle = '#8a8a8a'; g.fillRect(x, ty + 20, 2, 17); if (k % 2 === 0) txt(g, `00:0${Math.floor(k / 4)}`, x + 6, ty + 18, RF(400, 20), '#b5b5b5'); }
  const lt = Math.max(0, t - T.rw1), fno = Math.floor(lt * 30), tc = `00:00:${String(Math.floor(lt)).padStart(2, '0')}:${String(fno % 30).padStart(2, '0')}`;
  txt(g, tc, 18, ty + 50, RF(400, 34), '#e6e6e6'); txt(g, 'V1', 30, 935, RF(700, 28), '#cfcfcf'); txt(g, 'A1', 30, 1005, RF(700, 28), '#cfcfcf');
  g.fillStyle = '#7e8ea3'; g.fillRect(230, 905, 1290, 58); g.fillStyle = '#93a2b5'; g.fillRect(230, 905, 1290, 4); txt(g, 'draft_v1.mov', 244, 934, RF(400, 26), '#1e2633');
  g.fillStyle = '#525252'; g.fillRect(230, 975, 1290, 58);
  g.fillStyle = '#4e4e4e'; g.fillRect(1550, ty + 3, 370, H - ty); txt(g, 'MEDIA', 1570, ty + 28, RF(700, 24), '#bdbdbd');
  const grabbed = t >= T.grab;
  if (!grabbed) { g.fillStyle = '#6b6b6b'; g.fillRect(1570, 900, 320, 64); txt(g, 'music.wav', 1640, 932, RF(400, 26), '#e2e2e2'); for (let k = 0; k < 12; k++) { const h = 8 + 30 * hash(k, 7); g.fillStyle = '#9fc7a6'; g.fillRect(1584 + k * 4, 932 - h / 2, 2, h); } }
  const [mx, my, holding] = draftCursor(t);
  if (grabbed) {
    const on = t >= T.mdrop, cx = on ? MCLIP.x1 : mx - 40, cy = on ? MCLIP.y1 : my - 4, lift = on ? 0 : 10;
    g.save(); g.globalAlpha = on ? 1 : .9; g.fillStyle = '#5f9a6a'; g.fillRect(cx - 30, cy - 28 - lift, 900, 56); g.fillStyle = '#7fbf8b'; g.fillRect(cx - 30, cy - 28 - lift, 900, 4);
    for (let k = 0; k < 220; k++) { const h = 6 + 36 * Math.abs(Math.sin(k * .37) * hash(k, 9)); g.fillStyle = 'rgba(20,45,26,.7)'; g.fillRect(cx - 24 + k * 4, cy - lift - h / 2, 2, h); }
    txt(g, 'music.wav', cx - 20, cy - 14 - lift, RF(700, 20), '#0f2614'); g.restore();
    if (on) { const bk = ((t - T.mdrop) / T.B) % 1; g.save(); g.globalAlpha = .55 * (1 - bk) ** 2; g.fillStyle = '#c8ffd2'; g.fillRect(cx - 30, cy - 28, 900, 56); g.restore(); }
    if (on) { const k = (t - T.mdrop) / .3; if (k < 1) { g.save(); g.globalAlpha = 1 - k; g.strokeStyle = '#d9ffe0'; g.lineWidth = 4; g.strokeRect(cx - 30 - 8 * k, cy - 28 - 8 * k, 900 + 16 * k, 56 + 16 * k); g.restore(); } }
  }
  const phx = 230 + lt * 260; g.fillStyle = '#f2f2f2'; g.fillRect(phx - 1, ty + 3, 3, H - ty); g.beginPath(); g.moveTo(phx - 11, ty + 3); g.lineTo(phx + 12, ty + 3); g.lineTo(phx + .5, ty + 18); g.fill();
  cursor(g, mx, my, holding || (t >= T.dsel && t < T.dsel + .12) ? 1 : 0);
  for (const c of [T.grab, T.mdrop, T.dsel]) ripple(g, ...draftCursor(c).slice(0, 2), c, t, 'rgba(30,30,30,');
}
// ---------- 1: who we are ----------
function who(g, t) {
  const m = eio((t - T.drums) / .45), size = lerp(170, 128, m), y = lerp(470, 330, m);
  g.save(); g.font = F(900, size); const w = g.measureText("We're POWER").width; g.restore();
  txt(g, "We're POWER", 140, y, F(900, size), '#fff');
  // the red dot lands
  const du = (t - T.dot + .17) / .17, r = size * .105, dx = 140 + w + r * 1.25 + 4, dyRest = y + size * .27;
  if (du > 0) {
    const fall = du < 1 ? lerp(-260, 0, du * du) : 0, sq = du >= 1 ? Math.exp(-(t - T.dot) * 9) * Math.sin((t - T.dot) * 30) : 0;
    g.save(); g.translate(dx, dyRest + fall); g.scale(1 + .35 * sq, 1 - .35 * sq); g.fillStyle = RED; g.shadowColor = 'rgba(227,23,55,.8)'; g.shadowBlur = 24; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
    ripple(g, dx, dyRest, T.dot, t, 'rgba(227,23,55,', r, r * 5);
  }
  wordsLine(g, [['A content production studio.', 'rgba(255,255,255,.85)']], 140, 455, F(600, 66), { t, t0: T.drums + .15, stag: .07, dur: .2, rise: 18 });
  wordsLine(g, [['We make content that', '#fff']], 140, 650, F(800, 92), { t, t0: T.who3, stag: .07, dur: .2, rise: 20 });
  wordsLine(g, [['commands attention.', YEL]], 140, 760, F(800, 92), { t, t0: T.who3 + .3, stag: .1, dur: .2, rise: 20 });
}
// ---------- 2: 01 ideas and scripts ----------
function s1(g, t) {
  header(g, t, T.s1, '01', 'IDEAS & SCRIPTS');
  const cu = eo((t - T.s1) / .25); g.save(); g.globalAlpha = cu; g.translate(0, 20 * (1 - cu));
  rr(g, 60, 260, 1800, 400, 18); g.fillStyle = '#141417'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.09)'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(60, 260, 1800, 2);
  for (let k = 0; k < 3; k++) { g.fillStyle = ['#ff5f57', '#febc2e', '#28c840'][k]; g.globalAlpha = cu * .55; g.beginPath(); g.arc(96 + k * 30, 296, 9, 0, 7); g.fill(); } g.globalAlpha = cu;
  txt(g, 'script_v1', 200, 296, F(600, 26), 'rgba(255,255,255,.4)');
  const ok = t >= T.s1ok, ou = eo((t - T.s1ok) / .2);
  const tagW = tw(g, ok ? 'HOOK  ✓' : 'HOOK', F(800, 44), 3) + 40; rr(g, 110, 340, tagW, 62, 31); g.fillStyle = ok ? YEL : RED; g.fill();
  txt(g, ok ? 'HOOK  ✓' : 'HOOK', 130, 373, F(800, 44), ok ? NB : '#fff', { ls: 3 });
  if (ok && ou < 1) { g.save(); g.globalAlpha = 1 - ou; rr(g, 110 - 14 * ou, 340 - 14 * ou, tagW + 28 * ou, 62 + 28 * ou, 45); g.strokeStyle = YEL; g.lineWidth = 4; g.stroke(); g.restore(); }
  const ly = 490; let caretX = 120, blink = Math.floor(t * 2.6) % 2 === 0;
  if (t < T.dele) {
    const s = 'Hi, we are a studio that edits videos', w = tw(g, s, RF(400, 72)); const su = eio((t - T.sel) / .3);
    if (su > 0) { g.fillStyle = 'rgba(47,111,223,.65)'; g.fillRect(116, ly - 46, (w + 8) * su, 92); }
    txt(g, s, 120, ly, RF(400, 72), su > 0 ? '#fff' : '#cfcfcf'); caretX = 120 + w + 6; blink = blink || t < T.sel;
  } else {
    const s = 'This video is unedited.', n = Math.round(s.length * cl((t - T.type0) / (T.type1 - T.type0)));
    caretX = 120 + txt(g, s.slice(0, n), 120, ly, F(800, 84), '#fff') + 6; if (t < T.type1) blink = true;
    if (ok) { g.fillStyle = YEL; g.fillRect(120, ly + 52, tw(g, s, F(800, 84)) * eio((t - T.s1ok) / .3), 6); blink = false; }
  }
  if (blink) { g.fillStyle = '#fff'; g.fillRect(caretX, ly - 44, 4, 88); }
  for (const [y, w2] of [[580, 1260], [618, 980]]) { g.fillStyle = 'rgba(255,255,255,.07)'; rr(g, 120, y, w2, 16, 8); g.fill(); }
  g.restore();
  wordsLine(g, [['No footage yet?', YEL], ['We write the idea,', '#fff']], 60, 800, F(700, 70), { t, t0: T.s1lab, stag: .05, dur: .2, rise: 16 });
  wordsLine(g, [['the hook and the script.', '#fff']], 60, 892, F(700, 70), { t, t0: T.s1lab + .3, stag: .05, dur: .2, rise: 16 });
}
// ---------- 3: 02 long-form ----------
const P2 = { x: 60, y: 255, w: 1100, h: 619 };
function s2Panel(g, t, o = {}) {           // draws the long-form panel content into the current transform, rect centred at 0,0
  const { w, h } = P2; let k = (t - T.s2) * 30; if (t >= T.s2cut) k += 24;
  const punch = t >= T.s2cut ? 1.06 + .02 * cl((t - T.s2cut) / 3.5) : 1 + .01 * cl((t - T.s2) / 1.5);
  g.save(); g.scale(punch, punch);
  const rawI = fr('rr', k), edI = fr('re', k), wu = eio((t - T.s2grade) / .28);
  if (wu < 1) { g.filter = 'saturate(.78) contrast(.88) brightness(1.04)'; g.drawImage(rawI, -w / 2, -h / 2, w, h); g.filter = 'none'; }
  if (wu > 0) { g.save(); g.beginPath(); g.rect(-w / 2 - 40, -h / 2 - 40, (w + 80) * wu, h + 80); g.clip(); g.drawImage(edI, -w / 2, -h / 2, w, h); g.restore();
    if (wu < 1) { const lx = -w / 2 - 40 + (w + 80) * wu; g.fillStyle = '#fff'; g.shadowColor = YEL; g.shadowBlur = 30; g.fillRect(lx - 3, -h / 2 - 40, 6, h + 80); g.shadowBlur = 0; } }
  g.restore();
  if (o.flash) { const fu = (t - T.s2cut) / .12; if (fu > 0 && fu < 1) { g.fillStyle = `rgba(255,255,255,${.35 * (1 - fu)})`; g.fillRect(-w / 2, -h / 2, w, h); } }
}
function chipsOn(g, t, x, y, list, until) {
  let yy = y; for (const [ts, lb] of list) { if (t < ts) break; const u = cl((t - ts) / .22), a = 1 - cl((t - until) / .2); if (a <= 0) return;
    g.save(); g.globalAlpha = a * cl(u * 2); const sc = lerp(1.5, 1, back(u, 2.2)), w = tw(g, lb, F(900, 46), 3) + 40; g.translate(x, yy + 34); g.scale(sc, sc);
    rr(g, 0, -34, w, 68, 12); g.fillStyle = 'rgba(11,11,13,.86)'; g.fill(); g.lineWidth = 3; g.strokeStyle = YEL; g.stroke(); txt(g, lb, 20, 2, F(900, 46), YEL, { ls: 3 }); g.restore(); yy += 82; }
}
function s2(g, t) {
  header(g, t, T.s2, '02', 'LONG-FORM EDITING');
  const { x, y, w, h } = P2, cu = eo((t - T.s2) / .3);
  g.save(); g.translate(x + w / 2, y + h / 2 + 30 * (1 - cu)); g.globalAlpha = cu;
  g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 50; g.shadowOffsetY = 20; rr(g, -w / 2, -h / 2, w, h, 14); g.fillStyle = '#000'; g.fill(); g.restore();
  g.save(); rr(g, -w / 2, -h / 2, w, h, 14); g.clip(); s2Panel(g, t, { flash: 1 }); g.restore();
  rr(g, -w / 2, -h / 2, w, h, 14); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.18)'; g.stroke();
  g.restore();
  chipsOn(g, t, x + 24, y + 24, [[T.s2cut, 'CUT'], [T.s2grade, 'GRADE'], [T.s2sound, 'SOUND']], T.s3 - .25);
  // sound strip: messy grey, then clean red
  const su = eio((t - T.s2sound) / .25), sy = y + h + 52;
  g.save(); g.globalAlpha = cu;
  for (let k = 0; k < 220; k++) { const xx = x + k * 5; if (xx > x + w) break; const ph = t * 30 + k;
    const messy = (4 + 40 * hash(k, Math.floor(t * 15))) * (hash(k, 77) > .7 ? 1.2 : .6), clean = 6 + 34 * Math.abs(Math.sin(k * .21 + t * 4)) * (.6 + .4 * Math.sin(k * .05 + 1));
    const hh = lerp(messy, clean, su); g.fillStyle = su > .5 ? (xx < x + (t - T.s2) / (T.s3 - T.s2) * w ? RED : 'rgba(227,23,55,.45)') : 'rgba(200,200,200,.45)'; g.fillRect(xx, sy - hh / 2, 3, hh); }
  g.restore();
  const cx = 1230; const ra = 1 - cl((t - (T.s3 - .2)) / .2);
  g.save(); g.globalAlpha = ra;
  [['YouTube.', 0], ['Podcasts.', 1], ['Interviews.', 2]].forEach(([s, j]) => wordsLine(g, [[s, '#fff']], cx, 330 + j * 92, F(800, 72), { t, t0: T.s2yt + j * T.B, dur: .2, rise: 16 }));
  wordsLine(g, [['Cut for the', '#fff']], cx, 650, F(900, 80), { t, t0: T.s2lab, stag: .08, dur: .2, rise: 18 });
  wordsLine(g, [['long watch.', YEL]], cx, 745, F(900, 80), { t, t0: T.s2lab + .25, stag: .1, dur: .2, rise: 18 });
  g.restore();
}
// ---------- 4: 03 short-form ----------
const PH = { cx: 500, cy: 600, w: 400, h: 711 };
function phoneFrame(g, cx, cy, w, h, drawFn, o = {}) {
  const bz = o.bz ?? 14, rad = o.rad ?? 44;
  g.save(); g.translate(cx, cy); if (o.rot) g.rotate(o.rot); if (o.sc) g.scale(o.sc, o.sc);
  g.save(); g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 60; g.shadowOffsetY = 30; rr(g, -w / 2 - bz, -h / 2 - bz, w + 2 * bz, h + 2 * bz, rad + bz); const bg2 = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); bg2.addColorStop(0, '#3a3a42'); bg2.addColorStop(.5, '#111114'); bg2.addColorStop(1, '#2c2c33'); g.fillStyle = bg2; g.fill(); g.restore();
  g.save(); rr(g, -w / 2, -h / 2, w, h, rad); g.clip(); g.fillStyle = '#000'; g.fillRect(-w / 2, -h / 2, w, h); drawFn(g, w, h);
  const gl = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); gl.addColorStop(0, 'rgba(255,255,255,.12)'); gl.addColorStop(.35, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(-w / 2, -h / 2, w, h);
  g.fillStyle = '#050506'; rr(g, -w * .14, -h / 2 + 12, w * .28, 26, 13); g.fill(); g.restore();
  rr(g, -w / 2 - bz, -h / 2 - bz, w + 2 * bz, h + 2 * bz, rad + bz); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.22)'; g.stroke();
  g.restore();
}
function lukeImg(t, edited) { const k = (t - T.s3) * 30; return fr(edited ? 'le' : 'lr', k); }
function s3(g, t) {
  header(g, t, T.s3 + T.s3turn, '03', 'SHORT-FORM EDITING');
  const u = eio((t - T.s3) / T.s3turn), a = u * Math.PI / 2, P = P2, c0x = P.x + P.w / 2, c0y = P.y + P.h / 2, s = lerp(1, PH.h / P.w, u), cx = lerp(c0x, PH.cx, u), cy = lerp(c0y, PH.cy, u) + 8 * Math.sin(t * 2.2) * cl((t - T.s3 - .8) / .5);
  const out = eio((t - (T.s4 - .3)) / .3);
  if (u < 1) {
    g.save(); g.translate(cx, cy); g.rotate(-a); g.scale(s, s);
    g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 50; g.shadowOffsetY = 20; rr(g, -P.w / 2, -P.h / 2, P.w, P.h, lerp(14, 44 / s, u)); g.fillStyle = '#000'; g.fill(); g.restore();
    g.save(); rr(g, -P.w / 2, -P.h / 2, P.w, P.h, lerp(14, 44 / s, u)); g.clip();
    const ra = 1 - cl((a * 180 / Math.PI - 12) / 40); if (ra > 0) { g.save(); g.globalAlpha = ra; s2Panel(g, t); g.restore(); }
    if (ra < 1) { g.save(); g.globalAlpha = 1 - ra; g.rotate(a); const needW = P.w * Math.cos(a) + P.h * Math.sin(a), needH = P.w * Math.sin(a) + P.h * Math.cos(a), lw = Math.max(needW, needH * 9 / 16), lh = lw * 16 / 9; g.drawImage(lukeImg(t, false), -lw / 2, -lh / 2, lw, lh); g.restore(); }
    g.restore(); g.restore();
  } else {
    const wu = eio((t - T.s3caps) / .3);
    phoneFrame(g, cx - 900 * out, cy, PH.w, PH.h, (q, w, h) => {
      q.drawImage(lukeImg(t, false), -w / 2, -h / 2, w, h);
      if (wu > 0) { q.save(); q.beginPath(); q.rect(-w / 2, -h / 2, w, h * wu); q.clip(); q.drawImage(lukeImg(t, true), -w / 2, -h / 2, w, h); q.restore();
        if (wu < 1) { q.fillStyle = '#fff'; q.shadowColor = YEL; q.shadowBlur = 24; q.fillRect(-w / 2, -h / 2 + h * wu - 3, w, 6); q.shadowBlur = 0; } }
    }, { bz: 14 * cl((t - T.s3 - T.s3turn) / .2) });
  }
  if (out < 1) chipsOn(g, t, PH.cx + PH.w / 2 + 40, 300, [[T.s3 + T.s3turn, '9:16'], [T.s3caps, 'CAPTIONS']], T.s4 - .25);
  g.save(); g.globalAlpha = 1 - out; const cxl = 1000;
  wordsLine(g, [['Reels.', '#fff'], ['TikTok.', '#fff'], ['Shorts.', '#fff']], cxl, 560, F(800, 76), { t, t0: T.s3w, stag: .3, dur: .2, rise: 18 });
  wordsLine(g, [['Cut for', '#fff']], cxl, 690, F(900, 104), { t, t0: T.s3lab, stag: .1, dur: .2, rise: 20 });
  wordsLine(g, [['the scroll.', YEL]], cxl, 800, F(900, 104), { t, t0: T.s3lab + .25, stag: .12, dur: .2, rise: 20 });
  g.restore();
}
// ---------- 5: 04 motion design & 3D ----------
function mark3d(g, cx, cy, s, th) {
  const N = 16, depth = s * .2, sx = Math.max(.06, Math.abs(Math.cos(th))), dirx = Math.sin(th);
  for (let d = N; d >= 0; d--) {
    g.save(); g.translate(cx + dirx * depth * d / N, cy + depth * .25 * d / N); g.scale(sx, 1);
    if (d > 0) { const sh = 90 - d * 3; g.translate(-s / 2, -s / 2); g.scale(s / 100, s / 100); g.fillStyle = `rgb(${sh + 40},${8},${22 + d})`; g.fill(PMARK, 'evenodd'); }
    else { g.translate(-s / 2, -s / 2); g.scale(s / 100, s / 100); const gr = g.createLinearGradient(0, 0, 100, 100); gr.addColorStop(0, '#ff3d5a'); gr.addColorStop(.55, RED); gr.addColorStop(1, '#a50d27'); g.fillStyle = gr; g.fill(PMARK, 'evenodd');
      const hl = g.createLinearGradient(0, 0, 0, 60); hl.addColorStop(0, 'rgba(255,255,255,.35)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fill(PMARK, 'evenodd'); g.fillStyle = '#F4F4F6'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); }
    g.restore();
  }
}
function bell(g, x, y, s, rot) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s / 40, s / 40); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-14, 10); g.quadraticCurveTo(-14, -16, 0, -16); g.quadraticCurveTo(14, -16, 14, 10); g.lineTo(18, 14); g.lineTo(-18, 14); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 18, 5, 0, 7); g.fill(); g.fillRect(-2, -21, 4, 6); g.restore(); }
function streamCard(g, x, y, w, h, t) {
  g.save(); rr(g, x, y, w, h, 16); g.clip();
  const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#2b1350'); gr.addColorStop(.6, '#0f3c55'); gr.addColorStop(1, '#0c1f2c'); g.fillStyle = gr; g.fillRect(x, y, w, h);
  for (let k = 0; k < 4; k++) { g.fillStyle = `rgba(${[90, 40, 255, 60][k]},${[220, 120, 80, 200][k]},${[255, 255, 120, 140][k]},.22)`; g.beginPath(); const px = x + ((k * 130 + t * 60 * (k + 1)) % (w + 200)) - 100; g.moveTo(px, y + h); g.lineTo(px + 80, y + h * .45 + k * 12); g.lineTo(px + 190, y + h); g.fill(); }
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + h * .78, w, h * .22);
  g.restore();
  rr(g, x + 18, y + 16, 126, 58, 10); g.fillStyle = RED; g.fill(); txt(g, 'LIVE', x + 32, y + 46, F(900, 44), '#fff', { ls: 2 });
  g.save(); g.beginPath(); g.arc(x + w - 62, y + 64, 44, 0, 7); g.fillStyle = '#1b1b20'; g.fill(); g.lineWidth = 5; g.strokeStyle = YEL; g.stroke(); g.clip(); g.fillStyle = '#4a4a55'; g.beginPath(); g.arc(x + w - 62, y + 54, 15, 0, 7); g.fill(); g.beginPath(); g.arc(x + w - 62, y + 98, 29, Math.PI, 0); g.fill(); g.restore();
  rr(g, x, y, w, h, 16); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
  const au = (t - T.s4alert) / .3; if (au > 0) { const bw = tw(g, 'NEW FOLLOWER', F(900, 44)) + 40, ax = lerp(x - 120, x + 20, back(au, 1.6)); g.save(); g.globalAlpha *= cl(au * 3); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; rr(g, ax, y + h - 44, bw, 70, 14); g.fillStyle = YEL; g.fill(); g.restore(); g.save(); g.globalAlpha *= cl(au * 3); txt(g, 'NEW FOLLOWER', ax + 20, y + h - 7, F(900, 44), NB); g.restore(); }
}
function endCard(g, x, y, w, h, t) {
  rr(g, x, y, w, h, 16); const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#18181d'); gr.addColorStop(1, '#0d0d10'); g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
  const tw2 = 168, th2 = 95;
  [['le', 70, 0], ['re', 120, 1]].forEach(([n, k, j]) => { const u = back(cl((t - T.s4end - .15 - j * .15) / .3)), tx = x + 22 + j * (tw2 + 18), ty = y + 30;
    g.save(); g.translate(tx + tw2 / 2, ty + th2 / 2); g.scale(u, u); rr(g, -tw2 / 2, -th2 / 2, tw2, th2, 8); g.save(); g.clip(); cover(g, fr(n, k), -tw2 / 2, -th2 / 2, tw2, th2, .5, .3); g.restore(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.35)'; g.stroke(); g.restore(); });
  const mu = back(cl((t - T.s4end - .45) / .3)); g.save(); g.translate(x + w - 64, y + 78); g.scale(mu, mu); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.fill(); pmark(g, 0, 0, 56); g.restore();
  for (const [yy, ww] of [[y + 160, 300], [y + 192, 220]]) { g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, x + 22, yy, ww, 14, 7); g.fill(); }
}
function s4(g, t) {
  // layered kinetic type in depth behind everything
  g.save(); g.font = F(900, 400); g.textBaseline = 'middle';
  for (let L = 0; L < 3; L++) { const sc = 1 + L * .35, sp = [40, 90, 160][L], a = [.05, .035, .025][L] * eo((t - T.s4) / .4); g.save(); g.translate(960, 560); g.scale(sc, sc); g.globalAlpha = a; g.lineWidth = 2 / sc; g.strokeStyle = '#fff'; g.strokeText('MOTION', -900 + 40 - (t - T.s4) * sp / sc, 0); g.restore(); }
  g.restore();
  header(g, t, T.s4, '04', 'MOTION DESIGN & 3D', 1);
  const mu = (t - T.s4mark) / .7; if (mu > 0) { const th = mu < 1 ? lerp(-Math.PI * 1.8, 0, back(mu, 1.4)) : .38 * Math.sin((t - T.s4mark - .7) * 1.8); const s = lerp(.3, 1, back(cl(mu * 1.4), 1.8)) * 340;
    g.save(); g.globalAlpha = cl(mu * 4); const gl = g.createRadialGradient(470, 600, 20, 470, 600, 420); gl.addColorStop(0, 'rgba(227,23,55,.35)'); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(50, 180, 840, 840); mark3d(g, 470, 580, s, th); g.restore(); }
  // subscribe
  const su = (t - T.s4sub) / .3, clicked = t >= T.s4click;
  if (su > 0) { const sc = back(su, 2.2), x = 1000, y = 300, w = 460, h = 100; g.save(); g.translate(x + w / 2, y + h / 2); g.scale(sc * (clicked && t < T.s4click + .1 ? .94 : 1), sc);
    rr(g, -w / 2, -h / 2, w, h, 50); g.fillStyle = clicked ? '#2a2a30' : RED; g.shadowColor = clicked ? 'transparent' : 'rgba(227,23,55,.6)'; g.shadowBlur = 30; g.fill(); g.shadowBlur = 0;
    txt(g, clicked ? 'SUBSCRIBED  ✓' : 'SUBSCRIBE', 0, 2, F(800, 44), '#fff', { al: 'center', ls: 2 }); g.restore();
    const bu = clicked ? Math.exp(-(t - T.s4click) * 4) * Math.sin((t - T.s4click) * 38) * .5 : 0; g.save(); g.globalAlpha = cl(su * 2); g.beginPath(); g.arc(x + w + 70, y + h / 2, 48, 0, 7); g.fillStyle = clicked ? YEL : '#2a2a30'; g.fill(); bell(g, x + w + 70, y + h / 2, 48, bu); g.restore();
    if (clicked) { const k = t - T.s4click; if (k < .6) { g.save(); g.globalCompositeOperation = 'screen'; for (let j = 0; j < 18; j++) { const an = hash(j, 5) * 6.28, d = 60 + 200 * eo(k / .6) * (.5 + hash(j, 6)); g.fillStyle = j % 2 ? `rgba(255,212,0,${1 - k / .6})` : `rgba(227,23,55,${1 - k / .6})`; g.fillRect(x + w / 2 + Math.cos(an) * d - 5, y + h / 2 + Math.sin(an) * d * .6 - 5, 10, 10); } g.restore(); } }
  }
  const stu = (t - T.s4stream) / .35; if (stu > 0) { g.save(); const e = back(stu, 1.6); g.translate(0, 120 * (1 - e)); g.globalAlpha = cl(stu * 3); streamCard(g, 1000, 450, 420, 236, t); g.restore(); }
  const enu = (t - T.s4end) / .35; if (enu > 0) { g.save(); const e = back(enu, 1.6); g.translate(120 * (1 - e), 0); g.globalAlpha = cl(enu * 3); endCard(g, 1450, 450, 410, 236, t); g.restore(); }
  // the cursor that subscribes
  const cu = (t - (T.s4click - .5)) / .45; if (cu > 0 && t < T.s4click + .6) { const px = lerp(1500, 1250, eio(cu)), py = lerp(760, 360, eio(cu)); cursor(g, px, py, t >= T.s4click && t < T.s4click + .12 ? 1 : 0); ripple(g, px, py, T.s4click, t); }
  wordsLine(g, [['Kinetic type.', '#fff'], ['Overlays.', '#fff'], ['3D intros.', YEL]], 1000, 860, F(900, 76), { t, t0: T.s4lab, stag: .12, dur: .25, rise: 0, pop: 1, maxW: 1700, al: 'center' });
}
// ---------- 6/7: 05 content strategy, 06 distribution (the calendar) ----------
const CAL = { x: 60, y: 330, cw: 257, th: 135 }, DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const tileRect = i => ({ x: CAL.x + i * CAL.cw + 12, y: CAL.y, w: CAL.cw - 24, h: CAL.th });
function calendar(g, t, a) {
  g.save(); g.globalAlpha *= a;
  for (let i = 0; i < 7; i++) {
    const r = tileRect(i), u = eo((t - T.s5 - .25 - i * .04) / .3); g.save(); g.globalAlpha *= u; g.translate(0, 20 * (1 - u));
    txt(g, DAYS[i], r.x + r.w / 2, CAL.y - 46, F(800, 44), i === 3 ? '#fff' : 'rgba(255,255,255,.45)', { al: 'center', ls: 3 });
    rr(g, r.x, r.y, r.w, r.h, 12); g.fillStyle = '#151519'; g.fill(); g.lineWidth = 2; g.setLineDash(i === 3 ? [] : [8, 8]); g.strokeStyle = 'rgba(255,255,255,.14)'; g.stroke(); g.setLineDash([]);
    if (i !== 3) { const fill = (i === 4 && t >= T.s5fill) ? ['le', 80] : (i === 5 && t >= T.s5fill + .25) ? ['re', 110] : null;
      if (fill) { const fu = back(cl((t - (i === 4 ? T.s5fill : T.s5fill + .25)) / .3)); g.save(); g.translate(r.x + r.w / 2, r.y + r.h / 2); g.scale(fu, fu); rr(g, -r.w / 2, -r.h / 2, r.w, r.h, 12); g.clip(); cover(g, fr(fill[0], fill[1]), -r.w / 2, -r.h / 2, r.w, r.h, .5, .3); g.restore(); }
      else { g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 4; g.beginPath(); g.moveTo(r.x + r.w / 2 - 16, r.y + r.h / 2); g.lineTo(r.x + r.w / 2 + 16, r.y + r.h / 2); g.moveTo(r.x + r.w / 2, r.y + r.h / 2 - 16); g.lineTo(r.x + r.w / 2, r.y + r.h / 2 + 16); g.stroke(); } }
    g.restore();
  }
  g.restore();
}
function chip(g, cx, cy, s, style, u) {
  if (u <= 0) return; const w = tw(g, s, F(900, 44), 3) + 44, sc = lerp(1.6, 1, back(u, 2.4)); g.save(); g.translate(cx, cy); g.scale(sc, sc); g.globalAlpha *= cl(u * 3);
  rr(g, -w / 2, -32, w, 64, 32); if (style === 'y') { g.fillStyle = YEL; g.fill(); } else { g.fillStyle = 'rgba(11,11,13,.9)'; g.fill(); g.lineWidth = 3; g.strokeStyle = style === 'w' ? '#fff' : 'rgba(255,255,255,.5)'; g.stroke(); }
  txt(g, s, 0, 2, F(900, 44), style === 'y' ? NB : style === 'w' ? '#fff' : 'rgba(255,255,255,.75)', { al: 'center', ls: 3 }); g.restore();
}
function s56(g, t) {
  const th = tileRect(3), pu = eio((t - T.s5) / .75);
  // the film itself becomes a tile on THU
  const x = lerp(0, th.x, pu), y = lerp(0, th.y, pu), w = lerp(W, th.w, pu), h = lerp(H, th.h, pu);
  calendar(g, t, cl((t - T.s5 - .2) / .3));
  g.save(); rr(g, x, y, w, h, lerp(0, 12, pu)); g.clip(); g.drawImage(snapC, x, y, w, h); g.restore();
  if (pu >= 1) { rr(g, th.x, th.y, th.w, th.h, 12); g.lineWidth = 4; g.strokeStyle = t >= T.s5pick ? YEL : '#fff'; g.stroke(); }
  if (t < T.s6) header(g, t, T.s5 + .3, '05', 'CONTENT STRATEGY'); else header(g, t, T.s6, '06', 'DISTRIBUTION');
  // 05: three hooks, one is picked
  const vo = 1 - cl((t - T.s6 + .05) / .25);
  if (vo > 0) {
    g.save(); g.globalAlpha = vo;
    wordsLine(g, [['What to post,', '#fff']], 60, 620, F(900, 100), { t, t0: T.s5lab, stag: .1, dur: .22, rise: 20 });
    wordsLine(g, [['when, and', '#fff'], ['why.', YEL]], 60, 735, F(900, 100), { t, t0: T.s5lab + .3, stag: .1, dur: .22, rise: 20 });
    const V = [['A', 'This video is unedited.'], ['B', 'Watch it edit itself.'], ['C', 'Hi, we edit videos.']];
    V.forEach(([L, s], j) => { const u = eo((t - T.s5var - j * .14) / .35); if (u <= 0) return; const vx = 1040, vy = 560 + j * 124, vw = 800, vh = 104, picked = t >= T.s5pick, pu2 = eo((t - T.s5pick) / .2);
      const sx = lerp(th.x + th.w / 2, vx + vw / 2, u), sy = lerp(th.y + th.h / 2, vy + vh / 2, u);
      g.save(); g.translate(sx, sy); g.scale(lerp(.3, 1, u), lerp(.3, 1, u)); g.globalAlpha *= (j > 0 ? lerp(1, .38, pu2) : 1);
      rr(g, -vw / 2, -vh / 2, vw, vh, 18); g.fillStyle = j === 0 && picked ? 'rgba(255,212,0,.12)' : '#151519'; g.fill(); g.lineWidth = j === 0 && picked ? 4 : 2; g.strokeStyle = j === 0 && picked ? YEL : 'rgba(255,255,255,.16)'; g.stroke();
      g.beginPath(); g.arc(-vw / 2 + 56, 0, 32, 0, 7); g.fillStyle = j === 0 && picked ? YEL : '#2a2a30'; g.fill(); txt(g, L, -vw / 2 + 56, 2, F(900, 40), j === 0 && picked ? NB : '#fff', { al: 'center' });
      txt(g, s, -vw / 2 + 112, 2, F(700, 46), '#fff');
      if (j === 2 && picked) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(-vw / 2 + 108, 0, (tw(g, s, F(700, 46)) + 8) * pu2, 4); }
      if (j === 0 && picked) { g.save(); g.translate(vw / 2 - 50, 0); g.scale(back(pu2, 2.5), back(pu2, 2.5)); g.strokeStyle = YEL; g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(-5, 14); g.lineTo(20, -14); g.stroke(); g.restore(); }
      g.restore(); });
    g.restore();
  }
  // 06: posted, scheduled, queued; then it lands on phones
  if (t >= T.s6) {
    const cx3 = tileRect(3).x + tileRect(3).w / 2, cx4 = tileRect(4).x + tileRect(4).w / 2, cx5 = tileRect(5).x + tileRect(5).w / 2;
    chip(g, cx3, 520, 'POSTED', 'y', cl((t - T.s6posted) / .25)); chip(g, cx4, 590, 'SCHEDULED', 'w', cl((t - T.s6sched) / .25)); chip(g, cx5, 520, 'QUEUED', 'g', cl((t - T.s6queue) / .25));
    wordsLine(g, [['We set up, schedule', '#fff']], 60, 760, F(900, 72), { t, t0: T.s6lab, stag: .08, dur: .22, rise: 18, maxW: 900 });
    wordsLine(g, [['and post it', '#fff'], ['for you.', YEL]], 60, 850, F(900, 72), { t, t0: T.s6lab + .35, stag: .08, dur: .22, rise: 18, maxW: 900 });
    const imgs = [[snapC, .62], [fr('le', 100), .5], [fr('re', 140), .4]];
    imgs.forEach(([im, fx], j) => { const u = eo((t - T.s6phones - j * .15) / .45); if (u <= 0) return; const px = 1180 + j * 300, py = lerp(1400, 830, u) + 10 * Math.sin(t * 2 + j);
      phoneFrame(g, px, py, 230, 409, (q, w, h) => { cover(q, im, -w / 2, -h / 2, w, h, fx, .5);
        const nu = eo((t - T.s6phones - .45 - j * .15) / .3); if (nu > 0) { q.save(); q.globalAlpha = nu; q.translate(0, -h / 2 + 70 - 30 * (1 - nu)); rr(q, -w / 2 + 14, -26, w - 28, 52, 14); q.fillStyle = 'rgba(255,255,255,.92)'; q.fill(); pmark(q, -w / 2 + 42, 0, 30); q.fillStyle = 'rgba(20,20,24,.6)'; rr(q, -w / 2 + 66, -8, w - 110, 8, 4); q.fill(); rr(q, -w / 2 + 66, 6, (w - 110) * .6, 6, 3); q.fill(); q.restore(); }
        // a like
        const lu = (t - T.s6phones - .9 - j * .2) / .5; if (lu > 0 && lu < 1) { q.save(); q.globalAlpha = 1 - lu; q.translate(w / 2 - 50, h / 2 - 90 - 80 * lu); q.scale(1 + lu, 1 + lu); q.fillStyle = RED; q.beginPath(); q.moveTo(0, 8); q.bezierCurveTo(-22, -8, -10, -24, 0, -12); q.bezierCurveTo(10, -24, 22, -8, 0, 8); q.fill(); q.restore(); }
      }, { bz: 10, rad: 30 }); });
  }
}
// ---------- 8: how it works ----------
function how(g, t) {
  txt(g, 'HOW IT WORKS', 60, 190, F(800, 56), RED, { ls: 6, a: eo((t - T.how) / .2) });
  const L = [[['Send it', '#fff'], ['raw.', '#fff']], [['First edit in', '#fff'], ['24 hours.', YEL]], [['Unlimited', YEL], ['revisions.', '#fff']], [['Posted.', '#fff']]];
  L.forEach((parts, j) => { const t0 = T.h[j], u = (t - t0) / .28; if (u <= 0) return; const y = 340 + j * 165, e = eo(u), xo = 260 * (1 - e);
    g.save(); g.globalAlpha = (j < 3 && t > T.h[j + 1] ? lerp(1, .62, cl((t - T.h[j + 1]) / .3)) : 1);
    g.save(); g.translate(130 + xo * .4, y); const bs = back(cl(u * 1.2), 2.6); g.scale(bs, bs); rr(g, -56, -56, 112, 112, 34); g.fillStyle = RED; g.fill(); txt(g, String(j + 1), 0, 4, F(900, 70), '#fff', { al: 'center' }); g.restore();
    if (u < 1) { g.save(); g.globalAlpha *= .25 * (1 - e); for (let k = 1; k <= 3; k++) wordsLine(g, parts, 240 + xo + k * 40 * (1 - e), y, F(900, 104), { maxW: 1600 }); g.restore(); }
    g.save(); g.globalAlpha *= cl(u * 2.5); wordsLine(g, parts, 240 + xo, y, F(900, 104), { maxW: 1600 }); g.restore();
    g.restore(); });
}
// ---------- 9: the mission ----------
const MIS = [['To be the content team behind every'], ['creator and brand who has more ideas'], ['than time, so', 'no good idea ever'], ['', 'dies in the edit.']];
function mission(g, t) {
  const lu = eo((t - T.mis) / .35); txt(g, 'OUR MISSION', 960, 250, F(800, 48), RED, { al: 'center', ls: 14, a: lu });
  g.fillStyle = RED; g.globalAlpha = lu; g.fillRect(960 - 60 * lu, 292, 120 * lu, 4); g.globalAlpha = 1;
  const font = F(700, 78), sp = tw(g, ' ', font); let wi = 0, hk = 0;
  g.save(); g.font = font; g.textBaseline = 'middle';
  MIS.forEach((parts, li) => {
    const y = 410 + li * 118; const words = []; parts.forEach((s, pi) => s.split(' ').filter(Boolean).forEach(w => words.push([w, pi === 1])));
    const ws = words.map(([w]) => g.measureText(w).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (words.length - 1); let x = 960 - tot / 2;
    words.forEach(([w, hi], k) => {
      const t0 = T.misW0 + wi * T.misStep, u = cl((t - t0) / .3); wi++;
      let dark = false;
      if (hi) { const hu = eio((t - t0 + .02) / .14); hk++; dark = hu > .45;
        if (hu > 0) { g.save(); g.fillStyle = YEL; g.shadowColor = 'rgba(255,212,0,.35)'; g.shadowBlur = 24; g.fillRect(x - 12, y - 48, (ws[k] + 24 + (k < words.length - 1 ? sp - 24 : 0)) * hu, 96); g.restore(); } }
      if (u > 0) { g.save(); g.globalAlpha = eo(u); g.fillStyle = dark ? NB : '#fff'; g.fillText(w, x, y + 18 * (1 - eo(u))); g.restore(); }
      x += ws[k] + sp;
    });
  });
  g.restore();
}
// ---------- 10: the end ----------
function endScene(g, t) {
  const u = (t - T.end) / .45, e = back(u, 1.8);
  if (u > 0) { g.save(); g.translate(960, 290); g.scale(lerp(.4, 1, e), lerp(.4, 1, e)); g.globalAlpha = cl(u * 3); const gl = g.createRadialGradient(0, 0, 10, 0, 0, 260); gl.addColorStop(0, 'rgba(227,23,55,.45)'); gl.addColorStop(1, 'rgba(227,23,55,0)'); g.fillStyle = gl; g.fillRect(-260, -260, 520, 520); pmark(g, 0, 0, 170); g.restore(); }
  txt(g, 'POWER', 960, 455, F(900, 64), '#fff', { al: 'center', ls: 18, a: cl((t - T.end - .2) / .3) });
  const uu = eo((t - T.end - .35) / .35), click = t >= T.endClick, cu = cl((t - T.endClick) / .12);
  g.save(); g.translate(960, 625 + 30 * (1 - uu)); g.globalAlpha = uu; const sc = click ? lerp(.96, 1, eo((t - T.endClick - .1) / .3)) : 1; g.scale(sc, sc);
  const w = tw(g, 'powerstudios.online', F(800, 128)); txt(g, 'powerstudios.online', 0, 0, F(800, 128), '#fff', { al: 'center', sh: 30 });
  const lu = eio((t - T.end - .6) / .4); g.fillStyle = YEL; g.fillRect(-w / 2, 82, w * lu, 10); g.restore();
  wordsLine(g, [['Send us your footage.', 'rgba(255,255,255,.88)']], 960, 790, F(600, 56), { t, t0: T.end + .8, stag: .07, dur: .25, rise: 14, al: 'center' });
  if (t >= T.endCur) { const k = eio((t - T.endCur) / (T.endClick - T.endCur - .05)); const px = lerp(1640, 1530, k), py = lerp(1000, 700, k); g.save(); g.globalAlpha = 1 - cl((t - T.endClick - .7) / .4); cursor(g, px, py, click && t < T.endClick + .14 ? 1 : 0); g.restore(); ripple(g, px, py, T.endClick, t, 'rgba(255,212,0,', 14, 90); }
}
// ---------- the film ----------
function cam(g, t, a, b, amt = .025) { const u = cl((t - a) / (b - a)), s = 1 + amt * u; g.translate(960, 540); g.scale(s, s); g.translate(-960, -540); }
function scene(g, t) {
  bg(g, t); g.save();
  if (t < T.s1) { cam(g, t, T.drop, T.s1, .06); who(g, t); }
  else if (t < T.s2) { cam(g, t, T.s1, T.s2, .04); s1(g, t); }
  else if (t < T.s3) { cam(g, t, T.s2, T.s3, .035); s2(g, t); }
  else if (t < T.s4) { s3(g, t); }
  else if (t < T.s5) { cam(g, t, T.s4, T.s5, .03); s4(g, t); }
  else if (t < T.how) { s56(g, t); }
  else if (t < T.mis) { cam(g, t, T.how, T.mis, .03); how(g, t); }
  else if (t < T.end) { cam(g, t, T.mis, T.end, .035); mission(g, t); }
  else { cam(g, t, T.end, C.D, .025); endScene(g, t); }
  g.restore();
}
// ---------- cold open: the finished film, five hard cuts on the beat ----------
function coldOpen(g, t, i) {
  let j = 0; for (let k = 0; k < T.co.length; k++) if (t >= T.co[k]) j = k;
  const lt = t - T.co[j], src = T.cosrc[j] + lt, u = cl(lt / .18);
  g.save(); const sc = lerp(1.08, 1, eo(u)); g.translate(960, 540); g.scale(sc, sc); g.translate(-960, -540); scene(g, src); post(g, src, i); g.restore();
  if (lt < 2 / 30) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, W, H); }
  chrome(g, t, false, { pct: 100 });
}
// ---------- the hard stop: everything rewinds to the grey draft ----------
function rewind(g, t, i) {
  const u = cl((t - T.stop) / (T.rw1 - T.stop)), a = T.cosrc[4];
  let src; if (u < .7) { const v = u / .7; src = lerp(a, T.drop + .9, v * v * (3 - 2 * v)); } else src = lerp(T.drop + .9, T.drop + .06, (u - .7) / .3);
  tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.globalAlpha = 1; tctx.filter = 'none'; render(tctx, src, i, false);
  g.fillStyle = GREY; g.fillRect(0, 0, W, H);
  const shake = (1 - u) * 14 * (hash(i, 31) - .5), sm = 40 * (1 - u * .6);
  g.save(); g.translate(shake, 0); g.filter = `saturate(${1 - .95 * u}) contrast(${1 - .25 * u})`;
  g.globalAlpha = .45; g.drawImage(tmpC, -sm, 0); g.drawImage(tmpC, sm, 0); g.globalAlpha = 1; g.drawImage(tmpC, 0, 0); g.filter = 'none'; g.restore();
  g.fillStyle = `rgba(138,138,138,${.6 * u * u})`; g.fillRect(0, 0, W, H);
  // tape tracking lines
  for (let k = 0; k < 4; k++) { const y = hash(i, 40 + k) * H, h = 4 + 26 * hash(i, 50 + k); g.fillStyle = `rgba(255,255,255,${.22 + .2 * hash(i, 60 + k)})`; for (let x = 0; x < W; x += 120) if (hash(i * 7 + k, x) > .35) g.fillRect(x, y, 70 + 50 * hash(k, x), h); }
  // rewind glyph
  g.save(); g.globalAlpha = .9; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 12;
  for (const ox of [0, 64]) { g.beginPath(); g.moveTo(1740 + ox, 160); g.lineTo(1740 + ox, 240); g.lineTo(1680 + ox, 200); g.closePath(); g.fill(); } g.restore();
  if (u < .88) chrome(g, t, false, { pct: 100 * (1 - eio(u / .88)) }); else chrome(g, t, true);
}
function render(g, t, i, chromeOn = true) {
  if (t < T.stop) { coldOpen(g, t, i); return; }
  if (t < T.rw1) { rewind(g, t, i); return; }
  if (t < T.drop) { rawFrame(g, t); if (chromeOn) chrome(g, t, true); return; }
  scene(g, t); post(g, t, i); if (chromeOn) chrome(g, t, false);
  const wu = eio((t - T.drop) / T.wipe);
  if (wu < 1) {             // the edit sweeps across the raw frame
    const wx = W * wu; g.save(); g.beginPath(); g.rect(wx, 0, W - wx, H); g.clip(); rawFrame(g, t); chrome(g, t, true); g.restore();
    g.save(); g.fillStyle = '#fff'; g.shadowColor = RED; g.shadowBlur = 40; g.fillRect(wx - 4, 0, 8, H); g.restore();
  }
}
window.boot = async (c) => {
  C = c; T = c.T; out = cv(W, H); octx = out.getContext('2d');
  await document.fonts.load('900 40px Mont'); await document.fonts.load('400 40px Raw'); await document.fonts.load('700 40px Raw');
  for (const k of Object.keys(c.clips)) clips[k] = await Promise.all(Array.from({ length: c.clips[k] }, (_, i) => loadImg(`clips/${k}/${String(i).padStart(3, '0')}.jpg`)));
  grainC = cv(512, 512); const q = grainC.getContext('2d'), id = q.createImageData(512, 512); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (hash(i, 99) - .5) * 200; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } q.putImageData(id, 0, 0);
  vignC = cv(W, H); const v = vignC.getContext('2d'), gr = v.createRadialGradient(W / 2, H / 2, 520, W / 2, H / 2, 1200); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.6)'); v.fillStyle = gr; v.fillRect(0, 0, W, H);
  for (let k = 0; k < 26; k++) BOKEH.push({ x: hash(k, 1) * W, y: hash(k, 2) * H, r: 40 + 160 * hash(k, 3), vx: 10 + 40 * hash(k, 4), f: .3 + hash(k, 5), p: hash(k, 6) * 6, a: .04 + .1 * hash(k, 7), c: hash(k, 8) > .7 ? '255,212,0' : hash(k, 8) > .25 ? '227,23,55' : '255,255,255' });
  tmpC = cv(W, H); tctx = tmpC.getContext('2d');
  snapC = cv(W, H); const sg = snapC.getContext('2d'); render(sg, T.s5 - 1 / 30, Math.round((T.s5 - 1 / 30) * 30), false);
  return { clips: Object.fromEntries(Object.entries(clips).map(([k, a]) => [k, a.length])) };
};
window.frame = (i, q) => {
  const t0 = performance.now(), t = i / C.FPS; octx.setTransform(1, 0, 0, 1, 0, 0); octx.globalAlpha = 1; octx.filter = 'none';
  render(octx, t, i); window.lastMs = performance.now() - t0; return out.toDataURL('image/jpeg', q);
};
