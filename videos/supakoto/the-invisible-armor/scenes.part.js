// ================= SCENES — SupaKoto · "The Invisible Armor" =================
const PEARL = '#F4F1EA', SUMI = '#0B0B0C', CRIMSON = [0x8a / 255 * 1.0, 0.04, 0.07];
const S = { ink: 0, paint: bar(0), road: bar(2), film: bar(4), heal: bar(6), water: bar(8), layers: bar(10), lineup: bar(12), trust: bar(14), end: bar(16) };
// car paint panel: sweep = softbox position, wipe = film edge (0..1 of screen width), filmK = extra gloss, wet
function paint(c, t, o = {}) {
  gl.useProgram(SP);
  c.drawImage(glDraw(3, t, [o.sweep ?? Math.sin(t * .35) * 1.2, o.wipe ?? 0, o.filmK ?? 0, o.wet ?? 0], [o.zoom ?? 1.0, o.pan ?? 0, 0, 0], ['#6E0712', '#8A0A12', PEARL]), 0, 0, W, H);
}
function kicker(c, s, x, y, a = 1, col = GOLD, align = 'left') { T(c, s, x, y, { fam: MONO, w: 500, size: 21, ls: 6, align, col, a }); }
function jp(c, s, x, y, size, a = 1, col = PEARL, align = 'left') { T(c, s, x, y, { fam: BRUSH, w: 400, size, align, col, a }); }
const ground = c => { const g = c.createLinearGradient(0, 560, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)'); c.fillStyle = g; c.fillRect(0, 560, W, H - 560); };
const vign = (c, k = .55) => { ground(c); const g = c.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * 1.0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`); c.fillStyle = g; c.fillRect(0, 0, W, H); };

// 0 — INK: 守 brushed in, the promise (0 – 5)
function sInk(c, t) {
  bg(c, SUMI);
  const pg2 = c.createRadialGradient(W / 2, 520, 0, W / 2, 520, 900); pg2.addColorStop(0, 'rgba(244,241,234,0.06)'); pg2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = pg2; c.fillRect(0, 0, W, H);
  // brush reveal: a diagonal mask sweeps across the kanji, with an ink-bleed blur at its edge
  const k = eIOC(seg(t, .5, 2.4));
  LX.clearRect(0, 0, W, H); LX.save(); font(LX, BRUSH, 560, 400); LX.textAlign = 'center'; LX.fillStyle = PEARL; LX.fillText('守', W / 2, 700); LX.restore();
  c.save(); c.beginPath(); const r = k * 1500; c.moveTo(W / 2 - 700, 80); c.lineTo(W / 2 - 700 + r * 1.4, 80); c.lineTo(W / 2 - 700 + r * .6, 900); c.lineTo(W / 2 - 700, 900); c.clip();
  c.globalAlpha = 1 - seg(t, 3.3, 4.2) * .75; c.drawImage(layer, 0, 0); c.restore();
  if (k > 0 && k < 1) { c.save(); c.filter = 'blur(10px)'; c.globalAlpha = .5; c.beginPath(); c.rect(W / 2 - 700 + r * .6 - 40, 80, r * .8 + 80, 820); c.clip(); c.drawImage(layer, 0, 0); c.restore(); }
  // ink splatter dots
  for (let i = 0; i < 26; i++) { const a = seg(t, .6 + hs(i) * 1.6, .7 + hs(i) * 1.6); if (a <= 0) continue; c.fillStyle = rgba(PEARL, .7 * a * (1 - seg(t, 3.3, 4.2) * .75)); c.beginPath(); c.arc(W / 2 + (hs(i + 3) - .5) * 900, 430 + (hs(i + 5) - .5) * 560, 2 + hs(i + 7) * 7, 0, 7); c.fill(); }
  kicker(c, 'MAMORU  ·  TO PROTECT', W / 2, 820, seg(t, 1.8, 2.3) * (1 - seg(t, 4.2, 4.8)), GOLD, 'center');
  reveal(c, 'Japan perfected the art of protection.', W / 2, 950, t, 3.25, { fam: SERIF, w: 400, size: 78, stagger: .018, out: 4.55 });
}
// 1 — PAINT: the masterpiece (5 – 10)
function sPaint(c, t) {
  const lt = t - S.paint;
  paint(c, t, { sweep: lerp(-1.6, 1.4, eIOC(seg(lt, 0, 4.8))), zoom: lerp(1.25, 1.05, eOC(seg(lt, 0, 5))) });
  vign(c, .6);
  kicker(c, '01  ·  THE PAINT', 140, 220, seg(lt, .3, .6));
  reveal(c, 'Your paint is', 132, 760, t, S.paint + .5, { fam: SERIF, w: 400, size: 120, align: 'left', stagger: .02 });
  reveal(c, 'a masterpiece.', 132, 890, t, S.paint + .9, { fam: SERIF, w: 700, size: 120, align: 'left', stagger: .02, col: PEARL });
  jp(c, '美', W - 200, 300, 150, seg(lt, 1.2, 1.8) * .85, PEARL, 'center');
}
// 2 — ROAD: chips and scratches land on the beat (10 – 15)
const HITS = Array.from({ length: 8 }, (_, i) => ({ t: S.road + .35 + i * BEAT * .5 + (i > 3 ? BEAT : 0), x: 300 + hs(i * 3) * 1320, y: 260 + hs(i * 7) * 560, scratch: i % 3 === 1 }));
function drawDamage(c, t, alphaFn) {
  for (const [i, h] of HITS.entries()) {
    if (t < h.t) continue; const d = t - h.t, a = alphaFn(i);
    if (a <= 0) continue;
    c.save(); c.globalAlpha = a;
    if (h.scratch) { c.strokeStyle = 'rgba(255,240,235,0.85)'; c.lineWidth = 2.2; c.beginPath(); let x = h.x - 180, y = h.y; c.moveTo(x, y); for (let k = 0; k < 14; k++) { x += 26; y += (hs(i * 13 + k) - .5) * 9 + 3; c.lineTo(x, y); } c.stroke(); c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.stroke(); }
    else { const g = c.createRadialGradient(h.x, h.y, 0, h.x, h.y, 22); g.addColorStop(0, 'rgba(230,225,220,0.95)'); g.addColorStop(.35, 'rgba(120,110,110,0.8)'); g.addColorStop(1, 'rgba(60,0,5,0)'); c.fillStyle = g; c.beginPath(); c.arc(h.x, h.y, 22, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.2; for (let k = 0; k < 5; k++) { const an = hs(i + k) * 6.3; c.beginPath(); c.moveTo(h.x, h.y); c.lineTo(h.x + Math.cos(an) * (24 + hs(k) * 20), h.y + Math.sin(an) * (24 + hs(k) * 20)); c.stroke(); } }
    c.restore();
    if (d < .5 && alphaFn === dmgFull) burst(c, h.x, h.y, h.t, t, 22, { sp: 900, g: 1400, r: 2.2, col: '#ffe6c8', life: .45, add: 1, seed: i * 17 });
  }
}
const dmgFull = () => 1;
function burst(c, x, y, t0, t, n, o = {}) {
  const d = t - t0; if (d < 0 || d > (o.life || 1)) return; c.save(); if (o.add) c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const a = hs(i + (o.seed || 0)) * 6.283, sp = (o.sp || 500) * (.3 + hs(i + 40 + (o.seed || 0))); c.globalAlpha = 1 - d / (o.life || 1); c.fillStyle = o.col || '#fff'; c.beginPath(); c.arc(x + Math.cos(a) * sp * d, y + Math.sin(a) * sp * d + .5 * (o.g || 0) * d * d, (o.r || 3) * (.5 + hs(i + 9)), 0, 7); c.fill(); }
  c.restore();
}
function sRoad(c, t) {
  const lt = t - S.road, sh = HITS.reduce((a, h) => a + (t > h.t && t < h.t + .25 ? 7 * Math.exp(-(t - h.t) * 20) : 0), 0);
  c.save(); c.translate((hs(Math.floor(t * 60)) - .5) * sh, (hs(Math.floor(t * 60) + 1) - .5) * sh);
  paint(c, t, { sweep: .6 + Math.sin(lt * .5) * .3, zoom: 1.12 });
  drawDamage(c, t, dmgFull);
  c.restore();
  vign(c, .7);
  kicker(c, '02  ·  THE ROAD', 140, 220, seg(lt, .2, .5));
  reveal(c, 'The road is not kind.', 132, 900, t, S.road + .3, { fam: SERIF, w: 700, size: 110, align: 'left', stagger: .02 });
  T(c, 'STONE CHIPS  ·  SCRATCHES  ·  SUN  ·  SAND', 140, 970, { fam: MONO, w: 500, size: 19, ls: 5, align: 'left', a: seg(lt, 1.6, 2) * .6 });
}
// 3 — FILM: the clear shield goes on (15 – 20)
function sFilm(c, t) {
  const lt = t - S.film, wipe = eIOC(seg(lt, .4, 2.6));
  paint(c, t, { sweep: lerp(-.4, 1.2, seg(lt, 0, 5)), wipe, zoom: 1.08, wet: 1 - seg(lt, 2.6, 4.5) });
  // damage only visible ahead of the film edge; under the film the paint is pristine
  c.save(); c.beginPath(); c.rect(wipe * W, 0, W, H); c.clip(); drawDamage(c, S.road + 4.9, dmgFull); c.restore();
  // squeegee + spray at the edge
  if (wipe > 0 && wipe < 1) {
    const x = wipe * W; c.fillStyle = 'rgba(20,20,22,0.9)'; c.fillRect(x - 6, 0, 12, H);
    c.fillStyle = GOLD; c.fillRect(x - 6, 0, 3, H);
    for (let i = 0; i < 40; i++) { const y = hs(i + Math.floor(t * 30)) * H, d = hs(i * 3 + Math.floor(t * 30)) * 60; c.fillStyle = 'rgba(230,240,255,0.55)'; c.beginPath(); c.arc(x + 12 + d, y, 1.5 + hs(i) * 2.5, 0, 7); c.fill(); }
  }
  vign(c, .55);
  kicker(c, '03  ·  THE SHIELD', 140, 220, seg(lt, .2, .5));
  reveal(c, 'A clear shield that takes the hit', 132, 820, t, S.film + 2.4, { fam: SERIF, w: 400, size: 84, align: 'left', stagger: .014 });
  reveal(c, 'instead of your paint.', 132, 920, t, S.film + 2.75, { fam: SERIF, w: 700, size: 84, align: 'left', stagger: .014 });
  // TAKAI · Made in Japan badge
  const ba = eOE(seg(lt, .8, 1.4));
  c.save(); c.globalAlpha = ba; c.translate(W - 150, 210); T(c, 'TAKAI', 0, 0, { fam: GROT, w: 700, size: 64, ls: 10, align: 'right' }); jp(c, '日本製', 0, 66, 46, 1, RED, 'right'); T(c, 'MADE IN JAPAN', -150, 58, { fam: MONO, w: 500, size: 16, ls: 4, align: 'right', a: .7 }); c.restore();
}
// 4 — HEAL: scratches disappear on their own (20 – 25)
function sHeal(c, t) {
  const lt = t - S.heal, heat = seg(lt, 1.2, 3.4);
  paint(c, t, { sweep: .2 + lt * .25, wipe: 1, zoom: 1.0 + lt * .02 });
  // fresh scratches drawn by a key across the film, then they heal
  c.save();
  for (let k = 0; k < 3; k++) {
    const y0 = 380 + k * 120, draw = seg(lt, .15 + k * .12, .55 + k * .12), heal = eIOC(seg(lt, 1.4 + k * .25, 3.2 + k * .25));
    if (draw <= 0) continue; c.globalAlpha = 1 - heal;
    c.strokeStyle = 'rgba(255,245,240,0.9)'; c.lineWidth = 2.5 * (1 - heal * .6); c.beginPath();
    for (let i = 0; i <= 40 * draw; i++) { const x = 380 + i * 30, y = y0 + Math.sin(i * .3 + k) * 18 + (hs(i + k * 50) - .5) * 4; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  }
  c.restore();
  // heat shimmer band
  if (heat > 0 && heat < 1) { c.save(); c.globalCompositeOperation = 'screen'; const g = c.createLinearGradient(0, 300, 0, 720); g.addColorStop(0, 'rgba(255,170,90,0)'); g.addColorStop(.5, `rgba(255,170,90,${.18 * Math.sin(heat * Math.PI)})`); g.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = g; c.fillRect(0, 300, W, 420); c.restore(); }
  vign(c, .55);
  kicker(c, '04  ·  SELF-HEALING', 140, 220, seg(lt, .2, .5));
  reveal(c, 'Scratches heal.', 132, 860, t, S.heal + 1.3, { fam: SERIF, w: 700, size: 120, align: 'left', stagger: .02 });
  reveal(c, 'On their own.', 140, 950, t, S.heal + 1.9, { fam: SERIF, w: 400, size: 64, align: 'left', stagger: .02, col: GOLD });
  jp(c, '癒', W - 200, 300, 150, seg(lt, 2, 2.6) * .85, PEARL, 'center');
}
// 5 — WATER: hydrophobic beading (25 – 30)
const DROPS = Array.from({ length: 70 }, (_, i) => ({ x: hs(i) * W, y: hs(i + 1) * H * .9, r: 6 + Math.pow(hs(i + 2), 2) * 34, t0: hs(i + 3) * 1.2, v: 60 + hs(i + 4) * 260 }));
function sWater(c, t) {
  const lt = t - S.water;
  paint(c, t, { sweep: -.3 + lt * .2, wipe: 1, zoom: 1.15, wet: 1 });
  for (const d of DROPS) {
    const a = seg(lt, d.t0, d.t0 + .2); if (a <= 0) continue;
    const roll = Math.max(0, lt - 2.2 - d.t0 * .4), y = d.y + roll * roll * d.v * (d.r > 18 ? 1.6 : .8), x = d.x - roll * 20;
    const r = d.r * eOE(a);
    c.save(); c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(x + r * .25, y + r * .35, r, r * .92, 0, 0, 7); c.fill();
    const g = c.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(.25, 'rgba(255,220,220,0.25)'); g.addColorStop(.8, 'rgba(90,0,10,0.25)'); g.addColorStop(1, 'rgba(255,255,255,0.55)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
  }
  vign(c, .55);
  kicker(c, '05  ·  HYDROPHOBIC', 140, 220, seg(lt, .2, .5));
  reveal(c, 'Water just leaves.', 132, 880, t, S.water + .6, { fam: SERIF, w: 700, size: 120, align: 'left', stagger: .02 });
  T(c, 'HYDROPHOBIC  R9–R10  ·  ANTI-YELLOWING  ΔE < 1', 140, 950, { fam: MONO, w: 500, size: 19, ls: 4, align: 'left', a: seg(lt, 1.4, 1.8) * .7 });
  jp(c, '水', W - 200, 300, 150, seg(lt, 1, 1.6) * .85, PEARL, 'center');
}
// 6 — LAYERS: exploded film (30 – 35)
const LAYERS = [['Self-healing top coat', '15 μm', 'rgba(244,241,234,0.55)'], ['TPU film', 'up to 240 μm', 'rgba(200,220,235,0.35)'], ['Adhesive', '25 μm', 'rgba(201,163,90,0.45)'], ['Your paint', '', 'rgba(138,10,18,0.95)']];
function sLayers(c, t) {
  const lt = t - S.layers;
  bg(c, SUMI); const g = c.createRadialGradient(1250, 560, 0, 1250, 560, 900); g.addColorStop(0, 'rgba(200,16,46,0.16)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const sep = eIOC(seg(lt, .3, 1.8)), cx = 1250, cy = 600;
  for (let i = LAYERS.length - 1; i >= 0; i--) {
    const [name, th, col] = LAYERS[i], y = cy + (i - 1.5) * lerp(26, 140, sep) + Math.sin(t * 1.2 + i) * 4 * sep;
    const w = 620, d = 260, hgt = i === 1 ? 46 : i === 3 ? 30 : 14;
    c.save(); c.translate(cx, y);
    c.fillStyle = col; c.strokeStyle = 'rgba(244,241,234,0.5)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(0, -d / 2); c.lineTo(w / 2, 0); c.lineTo(0, d / 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = col.replace(/[\d.]+\)$/, m => (parseFloat(m) * .7).toFixed(2) + ')'); c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(0, d / 2); c.lineTo(0, d / 2 + hgt); c.lineTo(-w / 2, hgt); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(0, d / 2); c.lineTo(0, d / 2 + hgt); c.lineTo(w / 2, hgt); c.fill(); c.stroke();
    c.restore();
    const la = seg(lt, .9 + i * .18, 1.3 + i * .18);
    c.save(); c.globalAlpha = la; c.strokeStyle = 'rgba(244,241,234,0.4)'; c.beginPath(); c.moveTo(cx + 320, y); c.lineTo(cx + 420, y); c.stroke(); c.restore();
    T(c, name, cx + 436, y + 8, { fam: GROT, w: 500, size: 28, align: 'left', a: la });
    if (th) T(c, th, cx + 436, y + 40, { fam: MONO, w: 500, size: 20, align: 'left', a: la * .7, col: GOLD });
  }
  kicker(c, '06  ·  ENGINEERED IN JAPAN', 140, 220, seg(lt, .2, .5));
  reveal(c, 'Up to', 132, 470, t, S.layers + .3, { fam: SERIF, w: 400, size: 70, align: 'left' });
  const n = Math.round(270 * eOE(seg(lt, .5, 2.2)));
  T(c, `${n}`, 120, 680, { fam: SERIF, w: 700, size: 250, align: 'left' }); T(c, 'μm', 120 + (n >= 100 ? 470 : n >= 10 ? 320 : 170), 680, { fam: SERIF, w: 400, size: 90, align: 'left', col: GOLD });
  reveal(c, 'of Japanese film.', 132, 780, t, S.layers + 1.2, { fam: SERIF, w: 400, size: 70, align: 'left' });
}
// 7 — LINEUP: everything worth protecting (35 – 40)
const CARDS = [['Paint Protection', 'A clear shield that takes the hit', 'ppf'], ['Heat Isolation', 'A cooler cabin, interior protected from the sun', 'sun'], ['Colour Change', 'A whole new colour, original paint safe underneath', 'swatch'], ['Nano Ceramic', 'Deep gloss that repels water and dust', 'drop'], ['Buildings', 'Less sun, lower bills', 'building'], ['Marine', 'For hulls and marine surfaces', 'wave']];
function icon(c, k, x, y, s) {
  c.save(); c.translate(x, y); c.strokeStyle = PEARL; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  if (k === 'ppf') { c.moveTo(-s, -s * .6); c.quadraticCurveTo(0, -s * 1.2, s, -s * .6); c.lineTo(s * .8, s * .4); c.quadraticCurveTo(0, s * 1.1, -s * .8, s * .4); c.closePath(); }
  if (k === 'sun') { c.arc(0, 0, s * .45, 0, 7); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(Math.cos(a) * s * .7, Math.sin(a) * s * .7); c.lineTo(Math.cos(a) * s, Math.sin(a) * s); } }
  if (k === 'swatch') { c.rect(-s * .8, -s * .8, s * .9, s * 1.6); c.rect(-s * .1, -s * .5, s * .9, s * 1.3); }
  if (k === 'drop') { c.moveTo(0, -s); c.quadraticCurveTo(s * .9, s * .1, 0, s * .8); c.quadraticCurveTo(-s * .9, s * .1, 0, -s); }
  if (k === 'building') { c.rect(-s * .6, -s, s * 1.2, s * 2); for (let i = 0; i < 3; i++) { c.moveTo(-s * .6, -s * .4 + i * s * .5); c.lineTo(s * .6, -s * .4 + i * s * .5); } }
  if (k === 'wave') { for (let j = 0; j < 2; j++) { c.moveTo(-s, j * s * .6 - s * .2); for (let i = 0; i <= 20; i++) c.lineTo(-s + i * s / 10, j * s * .6 - s * .2 + Math.sin(i * .9) * s * .2); } }
  c.stroke(); c.restore();
}
function sLineup(c, t) {
  const lt = t - S.lineup;
  bg(c, SUMI);
  kicker(c, '07  ·  WHAT WE PROTECT', 140, 200, seg(lt, .1, .4));
  reveal(c, 'Everything worth protecting.', 132, 330, t, S.lineup + .1, { fam: SERIF, w: 700, size: 96, align: 'left', stagger: .014 });
  CARDS.forEach(([title, line, ic], i) => {
    const tb = S.lineup + .55 + i * BEAT * .5, k = cl(spring(t - tb, 14, 8), 0, 1.06); if (t < tb) return;
    const col = i % 3, row = Math.floor(i / 3), x = 140 + col * 560, y = 430 + row * 280;
    c.save(); c.globalAlpha = cl(k); c.translate(0, (1 - cl(k)) * 40);
    c.fillStyle = 'rgba(244,241,234,0.045)'; c.strokeStyle = 'rgba(244,241,234,0.14)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x, y, 520, 240, 22); c.fill(); c.stroke();
    c.fillStyle = i === 0 ? RED : 'rgba(244,241,234,0.08)'; c.beginPath(); c.arc(x + 70, y + 72, 40, 0, 7); c.fill(); icon(c, ic, x + 70, y + 72, 20);
    T(c, title, x + 40, y + 160, { fam: GROT, w: 700, size: 36, align: 'left' });
    T(c, line, x + 40, y + 202, { fam: GROT, w: 500, size: 21, align: 'left', a: .6 });
    c.restore();
  });
}
// 8 — TRUST (40 – 45)
function stars(c, x, y, s, k) { for (let i = 0; i < 5; i++) { const f = cl(k * 5 - i) * (i < 4 ? 1 : .8); c.save(); c.translate(x + i * s * 2.3, y); c.fillStyle = rgba(GOLD, .25); starPath(c, s); c.fill(); c.beginPath(); c.rect(-s, -s, 2 * s * f, 2 * s); c.clip(); c.fillStyle = GOLD; starPath(c, s); c.fill(); c.restore(); } }
function starPath(c, s) { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .45 : s, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); }
function sTrust(c, t) {
  const lt = t - S.trust;
  paint(c, t, { sweep: Math.sin(lt * .4) * 1.1, wipe: 1, zoom: .9, pan: lt * .03 });
  c.fillStyle = 'rgba(11,11,12,0.72)'; c.fillRect(0, 0, W, H);
  kicker(c, '08  ·  THE GENUINE ARTICLE', 140, 200, seg(lt, .1, .4));
  reveal(c, 'Sole authorized TAKAI distributor.', 132, 330, t, S.trust + .1, { fam: SERIF, w: 700, size: 86, align: 'left', stagger: .013 });
  const cols = [['6', 'branches', 'Egypt & UAE'], ['4.8', 'on Google', '1,570 reviews'], ['日本製', 'made in Japan', 'genuine TAKAI film']];
  cols.forEach(([big, a, b], i) => {
    const tb = S.trust + .7 + i * BEAT, k = eOE(seg(t, tb, tb + .6)); if (k <= 0) return;
    const x = 140 + i * 560;
    c.save(); c.globalAlpha = k; c.translate(0, (1 - k) * 30);
    if (i === 2) jp(c, big, x, 640, 150, 1, RED); else T(c, big, x, 640, { fam: SERIF, w: 700, size: 190, align: 'left' });
    if (i === 1) stars(c, x + 300, 560, 18, seg(t, tb + .3, tb + 1.1));
    T(c, a, x, 720, { fam: GROT, w: 700, size: 34, align: 'left' }); T(c, b, x, 764, { fam: MONO, w: 500, size: 20, align: 'left', a: .6 });
    c.restore();
  });
}
// 9 — END: hanko stamp + wordmark (45 – 52.5)
function sEnd(c, t) {
  const lt = t - S.end;
  bg(c, SUMI); const g = c.createRadialGradient(W / 2, 480, 0, W / 2, 480, 900); g.addColorStop(0, 'rgba(200,16,46,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // hanko press
  const p = seg(lt, .2, .55), sc = lerp(1.8, 1, eIC(p)), land = lt > .55;
  if (p > 0) {
    c.save(); c.translate(W / 2, 330); c.scale(sc, sc); c.rotate(-.04); c.globalAlpha = cl(p * 3);
    c.fillStyle = RED; c.beginPath(); c.roundRect(-92, -92, 184, 184, 18); c.fill();
    c.strokeStyle = 'rgba(11,11,12,0.25)'; c.lineWidth = 6; c.beginPath(); c.roundRect(-78, -78, 156, 156, 12); c.stroke();
    font(c, BRUSH, 150, 400); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = PEARL; c.fillText('守', 0, 8);
    // ink texture speckle
    c.fillStyle = 'rgba(11,11,12,0.18)'; for (let i = 0; i < 90; i++) c.fillRect((hs(i) - .5) * 184, (hs(i + 1) - .5) * 184, 2 + hs(i + 2) * 3, 1 + hs(i + 3) * 2);
    c.restore();
    if (land) burst(c, W / 2, 330, S.end + .55, t, 30, { sp: 380, r: 3, col: RED, life: .6, seed: 4 });
  }
  reveal(c, 'SUPAKOTO', W / 2, 610, t, S.end + .7, { fam: SERIF, w: 700, size: 150, ls: 26, stagger: .05 });
  T(c, 'スパコト', W / 2, 680, { fam: SERIF, w: 400, size: 36, ls: 20, a: seg(lt, 1.3, 1.8) * .7, col: GOLD });
  reveal(c, 'Japanese protection films  ·  Egypt & UAE', W / 2, 770, t, S.end + 1.6, { fam: GROT, w: 500, size: 34, stagger: .01 });
}

// ---------------- master ----------------
const SCENES_LIST = [[S.ink, sInk], [S.paint, sPaint], [S.road, sRoad], [S.film, sFilm], [S.heal, sHeal], [S.water, sWater], [S.layers, sLayers], [S.lineup, sLineup], [S.trust, sTrust], [S.end, sEnd]];
function pick(tk) { let f = sInk; for (const [t0, fn] of SCENES_LIST) if (tk >= t0) f = fn; return f; }
const BOUNDS = window.__NOXF__ ? [] : SCENES_LIST.slice(1).map(x => x[0]);
const TA = mk(), TAX = TA.getContext('2d'), TB = mk(), TBX = TB.getContext('2d'), HALF = .28;
function drawScaled(c, src, s, a, blur) { c.save(); c.globalAlpha = a; if (blur > .3) c.filter = `blur(${blur.toFixed(1)}px)`; c.translate(W / 2, H / 2); c.scale(s, s); c.translate(-W / 2, -H / 2); c.drawImage(src, 0, 0); c.restore(); }
function scene(c, t) {
  for (const b of BOUNDS) if (t > b - HALF && t < b + HALF) {
    const u = eIOC(seg(t, b - HALF, b + HALF)); TAX.save(); pick(b - .001)(TAX, t); TAX.restore(); TBX.save(); pick(b + .001)(TBX, t); TBX.restore();
    bg(c, SUMI); drawScaled(c, TA, 1 + u * .03, 1, u * 12); drawScaled(c, TB, 1.03 - u * .03, u, (1 - u) * 12); return;
  }
  (window.__FORCE__ != null ? pick(window.__FORCE__) : pick(t))(c, t);
}
function postParams(t) {
  const flash = Math.max(0, 1 - Math.abs(t - DROP) * 5) * .25 + Math.max(0, 1 - Math.abs(t - (S.end + .55)) * 6) * .18;
  return { grain: .06, bloom: .85, ca: .006, vig: .7, flash, warm: .2 };
}
function shake(t) { const hits = [[DROP, 6], [S.end + .55, 6]]; let x = 0, y = 0; for (const [h, a] of hits) { const d = t - h; if (d < 0 || d > .8) continue; const e = a * Math.exp(-d * 6); x += e * Math.sin(d * 40); y += e * Math.cos(d * 33); } return [x, y]; }
function fadeIO(c, t) { const a = Math.max(1 - eIOC(seg(t, 0, .8)), eIOC(seg(t, DUR - 1.2, DUR))); if (a > 0) { c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, W, H); } }
const ACC = mk(), AX = ACC.getContext('2d'), SHUTTER = 1 / 60;
function frame(t) {
  X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.filter = 'none'; bg(X, '#000');
  const [sx, sy] = shake(t), drift = 1.01 + .008 * Math.sin(t * .29);
  X.save(); X.translate(W / 2 + sx + Math.sin(t * .21) * 5, H / 2 + sy + Math.cos(t * .17) * 3); X.scale(drift, drift); X.translate(-W / 2, -H / 2); scene(X, t); X.restore(); fadeIO(X, t);
}
function render(t) {
  const SUB = window.__SUB__ || 1;
  if (SUB === 1) frame(t); else { for (let i = 0; i < SUB; i++) { frame(t + (i / (SUB - 1) - .5) * SHUTTER); AX.globalAlpha = 1 / (i + 1); AX.drawImage(comp, 0, 0); } X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.drawImage(ACC, 0, 0); }
  postPass(t, postParams(t));
}
window.render = render; window.SCENE_STARTS = SCENES_LIST.map(x => x[0]); window.DUR = DUR;
window.ready = Promise.all([`400 100px Brush`, `400 100px Mincho`, `700 100px Mincho`, `700 100px Grot`, `500 100px Grot`, `500 20px Mono`].map(f => document.fonts.load(f, '守日本製スパコトAa')));
if (!window.__RENDER__) {
  const a = new Audio('build/audio.wav'); let t0 = null;
  out.onclick = () => { t0 = performance.now(); a.currentTime = 0; a.play().catch(() => { }); };
  const loop = () => { render(t0 == null ? 0 : ((performance.now() - t0) / 1000) % DUR); requestAnimationFrame(loop); };
  window.ready.then(loop);
}
</script></body></html>
