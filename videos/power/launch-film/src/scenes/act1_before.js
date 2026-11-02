// ACT 1 — BEFORE THE WORLD KNEW (0:00–0:20)
// Two versions, same timing:
//  · PREVIEW (default): the founder-supplied archival photographs, projected as aged B&W plates. Third-party
//    photographs — rights NOT cleared; every frame carries a visible notice (see UNRESOLVED-RIGHTS.md).
//  · COMMERCIAL-SAFE (window.__COMMERCIAL__ = true): original hand-drawn plates + true, unbranded facts.
// Captions state when/where each company began; they do not claim the date or place of the photograph itself.
const ARCH_PLATES = [
  { id: 'ford', t0: 4.3, t1: 6.1, year: '1908', place: 'THE MODEL T · DETROIT, MICHIGAN', A: [.5, .5, 1.0], B: [.62, .44, 1.16] },
  { id: 'disney', t0: 6.1, t1: 7.9, year: '1923', place: 'DISNEY · BEGAN IN LOS ANGELES', A: [.5, .42, 1.0], B: [.5, .36, 1.14] },
  { id: 'apple76', t0: 7.9, t1: 9.8, year: '1976', place: 'APPLE · LOS ALTOS, CALIFORNIA', A: [.5, .48, 1.0], B: [.56, .4, 1.14] },
  { id: 'amazon', t0: 9.8, t1: 11.7, year: '1994', place: 'AMAZON · SEATTLE, WASHINGTON', A: [.58, .42, 1.25], B: [.6, .45, 1.42] },
  { id: 'google98', t0: 11.7, t1: 13.5, year: '1998', place: 'GOOGLE · A GARAGE IN MENLO PARK', A: [.6, .5, 1.05], B: [.68, .5, 1.32] },
  { id: 'spacex', t0: 13.5, t1: 15.3, year: '2002', place: 'SPACEX · NO ROCKET YET', A: [.3, .62, 2.0], B: [.5, .27, 1.3] },
  { id: 'facebook', t0: 15.3, t1: 17.1, year: '2004', place: 'FACEBOOK · CAMBRIDGE, MASSACHUSETTS', A: [.5, .5, 1.0], B: [.47, .38, 1.3] },
];
// "Before anyone believed." — the projector races: every face, faster and faster, then the lamp dies
const ARCH_STUTTER = ['mac84', 'bezosyoung', 'googlesign', 'modelt', 'fblaptop', 'fbhouse', 'disney', 'apple76', 'amazon', 'facebook', 'ford', 'spacex', 'mac84', 'google98'];
function archPhoto(c, im, k, A, B, fx, fw) {
  const cx = lerp(A[0], B[0], k), cy = lerp(A[1], B[1], k), z = lerp(A[2], B[2], k);
  const [cw, ch] = coverRect(im.width, im.height, fw, H), sw = cw * z, sh = ch * z;
  c.save(); c.beginPath(); c.rect(fx, 0, fw, H); c.clip(); c.filter = 'grayscale(1) contrast(1.18) brightness(.92) sepia(.12)';
  c.drawImage(im, fx + fw / 2 - (cx - .5) * sw - sw / 2, H / 2 - (cy - .5) * sh - sh / 2, sw, sh); c.restore();
}
function archFrame(c, t, im, k, A, B, a) {
  const weave = [noise1(t * 9) * 2.2 * S, noise1(t * 7 + 5) * 3 * S], fw = H * 1.25, fx = (W - fw) / 2;
  c.save(); c.globalAlpha = a; c.translate(weave[0], weave[1]); c.fillStyle = '#16140f'; c.fillRect(fx, 0, fw, H);
  if (im) archPhoto(c, im, k, A, B, fx, fw);
  const g = c.createLinearGradient(0, H * .6, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)'); c.fillStyle = g; c.fillRect(fx, 0, fw, H);
  c.restore();
}
function rightsTag(c, a) {
  T(c, 'ARCHIVAL · THIRD-PARTY PHOTOGRAPHS · RIGHTS NOT CLEARED · PREVIEW ONLY', W - 28 * S, 34 * S, { fam: MONO, size: 13 * S, w: 500, ls: 2 * S, align: 'right', col: BRAND.rose, a: .75 * a });
}
const ACT1_PLATES = [
  { t0: 4.3, t1: 8.0, year: '1976', place: 'A GARAGE · LOS ALTOS, CALIFORNIA', draw: drawGarage },
  { t0: 8.0, t1: 11.7, year: '1975', place: 'TWO FRIENDS · ALBUQUERQUE, NEW MEXICO', draw: drawDesk },
  { t0: 11.7, t1: 15.4, year: '2002', place: 'A ROCKET COMPANY · NO ROCKET YET', draw: drawGantry },
  { t0: 15.4, t1: 19.0, year: '2004', place: 'A DORM ROOM · CAMBRIDGE, MASSACHUSETTS', draw: drawDorm },
];
function pen(c, pts, w = 2.4) { // a hand-inked stroke: drawn twice with a hair of offset
  for (const o of [[0, 0], [.7, -.5]]) { c.beginPath(); pts.forEach(([x, y], i) => { const X = (x + o[0]) * S, Y = (y + o[1]) * S; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.lineWidth = w * S; c.stroke(); }
}
function drawGarage(c, k) {
  c.strokeStyle = '#d9d2c4'; c.lineCap = 'round';
  pen(c, [[-420, 180], [-420, -90], [0, -300], [420, -90], [420, 180]]); pen(c, [[-470, 180], [470, 180]]);
  pen(c, [[-300, 180], [-300, -40], [300, -40], [300, 180]]);
  const open = 60 + k * 40; for (let i = 0; i < 6; i++) pen(c, [[-300, -40 + i * 22], [300, -40 + i * 22]], 1.4);
  const g = c.createLinearGradient(0, 180 * S - open * S, 0, 180 * S); g.addColorStop(0, 'rgba(255,248,230,0.95)'); g.addColorStop(1, 'rgba(255,248,230,0.15)');
  c.fillStyle = g; c.fillRect(-298 * S, (180 - open) * S, 596 * S, open * S);
  pen(c, [[-300, 180], [-520, 330]], 1.6); pen(c, [[300, 180], [520, 330]], 1.6);
}
function drawDesk(c, k) {
  c.strokeStyle = '#d9d2c4'; c.lineCap = 'round';
  pen(c, [[-460, 120], [460, 120]]); pen(c, [[-420, 120], [-420, 300]]); pen(c, [[420, 120], [420, 300]]);
  pen(c, [[-230, 120], [-230, -110], [90, -110], [90, 120]]); pen(c, [[-200, -80], [60, -80], [60, 60], [-200, 60], [-200, -80]], 1.6);
  for (let i = 0; i < 4; i++) { const w = 60 + hs(i) * 160 * k; pen(c, [[-180, -50 + i * 26], [-180 + w, -50 + i * 26]], 1.2); }
  pen(c, [[160, 120], [160, 60], [360, 60], [380, 120]], 1.8);
  pen(c, [[180, -300], [430, -300], [430, -60], [180, -60], [180, -300]], 1.8); pen(c, [[180, -130], [250, -190], [320, -150], [430, -220]], 1.2);
}
function drawGantry(c, k) {
  c.strokeStyle = '#d9d2c4'; c.lineCap = 'round';
  pen(c, [[-80, 300], [-80, -320]]); pen(c, [[40, 300], [40, -320]]);
  for (let i = 0; i < 12; i++) { const y = 300 - i * 52; pen(c, [[-80, y], [40, y - 52]], 1.2); pen(c, [[40, y], [-80, y - 52]], 1.2); }
  pen(c, [[40, -200], [220, -200], [220, -170]], 1.8); pen(c, [[-560, 300], [560, 300]]);
  pen(c, [[150, 300], [150, 250], [330, 250], [330, 300]], 1.6);
  c.fillStyle = '#d9d2c4'; for (let i = 0; i < 70; i++) { const x = (hs(i) - .5) * 1700, y = -480 + hs(i + 3) * 380; c.globalAlpha = .25 + .5 * hs(i + 9) * (.6 + .4 * Math.sin(k * 6 + i)); c.fillRect(x * S, y * S, 2 * S, 2 * S); } c.globalAlpha = 1;
  T(c, '?', 140 * S, -40 * S, { fam: MONO, size: 46 * S, col: '#d9d2c4', a: .55 * k });
}
function drawDorm(c, k) {
  c.strokeStyle = '#d9d2c4'; c.lineCap = 'round';
  pen(c, [[-380, -300], [380, -300], [380, 140], [-380, 140], [-380, -300]]); pen(c, [[0, -300], [0, 140]], 1.6); pen(c, [[-380, -80], [380, -80]], 1.6);
  c.fillStyle = '#d9d2c4'; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) if (hs(i * 7 + j) < .5) c.fillRect((-340 + i * 170) * S, (-260 + j * 120) * S, 40 * S, 30 * S);
  pen(c, [[-520, 210], [520, 210]]); pen(c, [[-120, 210], [-100, 120], [140, 120], [160, 210]], 1.8);
  const g = c.createRadialGradient(20 * S, 150 * S, 0, 20 * S, 150 * S, 260 * S); g.addColorStop(0, `rgba(255,252,240,${.55 * k + .2})`); g.addColorStop(1, 'rgba(255,252,240,0)');
  c.fillStyle = g; c.fillRect(-300 * S, -100 * S, 640 * S, 420 * S);
}
function act1(c, t) {
  bg(c, '#050505');
  // projector warming up: a cone of light and the film leader
  if (t < 4.3) {
    const k = seg(t, .6, 2.0);
    const g = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .6); g.addColorStop(0, `rgba(230,222,206,${.22 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (t > 1.4) { // classic academy leader: 3 · 2 with a sweeping hand
      const n = t < 2.4 ? 3 : t < 3.4 ? 2 : 1, ph = ((t - 1.4) % 1);
      c.save(); c.translate(W / 2, H / 2); c.strokeStyle = 'rgba(230,222,206,0.75)'; c.lineWidth = 3 * S;
      c.beginPath(); c.arc(0, 0, 300 * S, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 250 * S, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(-W, 0); c.lineTo(W, 0); c.moveTo(0, -H); c.lineTo(0, H); c.stroke();
      c.fillStyle = 'rgba(230,222,206,0.22)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 300 * S, -Math.PI / 2, -Math.PI / 2 + ph * Math.PI * 2); c.fill();
      if (t < 4.0) T(c, String(n), 0, 70 * S, { size: 220 * S, w: 300, col: '#e6dece' });
      c.restore();
    }
  }
  const archival = !window.__COMMERCIAL__ && Object.keys(ARCH).length > 0;
  if (archival) {
    for (const p of ARCH_PLATES) {
      if (t < p.t0 - .05 || t >= p.t1) continue;
      const k = eOC(seg(t, p.t0, p.t1 + .6)), a = p === ARCH_PLATES[0] ? seg(t, p.t0 - .05, p.t0 + .3) : 1;
      archFrame(c, t, ARCH[p.id], k, p.A, p.B, a);
      // the cut: one hot projector frame
      if (t - p.t0 < 1 / 24 && p !== ARCH_PLATES[0]) { c.fillStyle = 'rgba(255,250,236,0.55)'; c.fillRect(0, 0, W, H); }
      const ta = seg(t, p.t0 + .12, p.t0 + .45) * (1 - seg(t, p.t1 - .18, p.t1));
      T(c, p.year, W / 2, H - 150 * S, { size: 70 * S, w: 300, ls: 16 * S, col: '#f1ebdd', a: ta });
      T(c, p.place, W / 2, H - 96 * S, { fam: MONO, size: 19 * S, w: 500, ls: 6 * S, col: '#c9c0ae', a: ta });
    }
    if (t >= 17.1 && t < 19.0) { // accelerating flicker: frames per face shrink from 5 to 2
      let tt = 17.1, i = 0, d = 5 / 24; while (tt + d <= t && i < 200) { tt += d; i++; d = Math.max(2 / 24, d * .86); }
      const id = ARCH_STUTTER[i % ARCH_STUTTER.length], A = [.5, .45, 1.08 + (i % 3) * .06];
      archFrame(c, t, ARCH[id], 0, A, A, 1);
      if (t - tt < 1 / 24) { c.fillStyle = 'rgba(255,250,236,0.35)'; c.fillRect(0, 0, W, H); }
      T(c, 'BEFORE ANYONE BELIEVED', W / 2, H - 120 * S, { fam: MONO, size: 19 * S, w: 500, ls: 8 * S, col: '#c9c0ae', a: seg(t, 17.3, 17.7) * .9 });
    }
    rightsTag(c, seg(t, 4.0, 4.4) * (1 - seg(t, 19.0, 19.6)));
  }
  // the four plates (commercial-safe version)
  for (const p of archival ? [] : ACT1_PLATES) {
    if (t < p.t0 - .2 || t > p.t1 + .2) continue;
    const lt = t - p.t0, a = seg(t, p.t0 - .2, p.t0 + .35) * (1 - seg(t, p.t1 - .3, p.t1 + .2)), k = seg(t, p.t0, p.t1);
    const weave = [noise1(t * 9) * 2.2 * S, noise1(t * 7 + 5) * 3 * S];
    c.save(); c.globalAlpha = a;
    // 4:3 archival frame, pillarboxed, with paper tone
    const fw = H * 1.25, fx = (W - fw) / 2;
    c.fillStyle = '#16140f'; c.fillRect(fx + weave[0], weave[1], fw, H);
    c.translate(W / 2 + weave[0], H / 2 - 40 * S + weave[1]); const z = 1 + k * .06; c.scale(z, z);
    p.draw(c, eOC(k)); c.restore();
    c.save(); c.globalAlpha = a;
    T(c, p.year, W / 2, H - 170 * S, { size: 64 * S, w: 300, ls: 14 * S, col: '#e6dece' });
    T(c, p.place, W / 2, H - 116 * S, { fam: MONO, size: 19 * S, w: 500, ls: 6 * S, col: '#bdb5a6' });
    c.restore();
  }
  // projector stops: the image slows, dims, and the lamp goes out
  if (t > 19.0) { const k = seg(t, 19.0, 19.9); c.fillStyle = `rgba(0,0,0,${eIC(k)})`; c.fillRect(0, 0, W, H); }
  dust(c, t, 46, .55);
  vignette(c, .75);
}
