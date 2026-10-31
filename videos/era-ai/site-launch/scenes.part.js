// ================= SCENES — "The studio is live" (eraaistudio.vercel.app launch) =================
window.PCOUNT_INIT = { hero: 210, home_tour: 420, captions: 138, looks: 135, motion: 129, stylelab: 150, developers: 150, pricing: 150, create: 165 };
Object.assign(PCOUNT, window.PCOUNT_INIT);
const SB = [0, 3, 8, 13, 20, 25.5, 29.5, 33.5, 36, 40];           // scene bounds (on the 120 BPM beat grid)
const URL_TXT = 'eraaistudio.vercel.app';
function PLATE_PLAN(t) {
  const i = sceneIndex(t), lt = t - SB[i];
  return [null, [['hero', lt + .4]], [['create', lt * .85 + .3]], [['create', 5.4]], null,
    null, [['developers', lt + .5]], [['pricing', lt * .9 + .6]], null][i];
}
function sceneIndex(t) { let i = 0; for (let k = 0; k < SB.length - 1; k++) if (t >= SB[k]) i = k; return i; }
function stage(c, t, k = .4) {
  ember(c, t, k, 1.15); c.fillStyle = 'rgba(13,13,11,0.55)'; c.fillRect(0, 0, W, H);
  c.save(); c.strokeStyle = 'rgba(243,240,232,0.05)'; c.lineWidth = 1; for (let i = -16; i <= 16; i++) { c.beginPath(); c.moveTo(W / 2 + i * 40, 770); c.lineTo(W / 2 + i * 280, H); c.stroke(); } for (let k2 = 0; k2 < 8; k2++) { const y = 770 + Math.pow(k2 / 8, 2) * 320; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.restore();
}
const kick = (c, s, x, y, a = 1, align = 'left', col = EMB) => T(c, s, x, y, { fam: MONO, w: 500, size: 22, ls: 6, align, col, a });
// 0 — the URL types out, "is live."
function sLive(c, t) {
  bg(c);
  const n = Math.round(URL_TXT.length * eOC(seg(t, .25, 1.35)));
  font(c, MONO, 64, 500); c.textAlign = 'left';
  const full = c.measureText(URL_TXT).width, x0 = W / 2 - full / 2;
  c.fillStyle = ALB; c.fillText(URL_TXT.slice(0, n), x0, 520);
  if (t < 1.6 && Math.floor(t * 3) % 2 === 0 || (t >= .25 && t < 1.35)) { c.fillStyle = EMB; c.fillRect(x0 + c.measureText(URL_TXT.slice(0, n)).width + 6, 470, 30, 60); }
  const k = seg(t, 1.45, 1.9);
  if (k > 0) {
    const g = c.createRadialGradient(W / 2, 600, 0, W / 2, 600, 900); g.addColorStop(0, `rgba(255,90,31,${.3 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    reveal(c, 'is live.', W / 2, 760, t, 1.45, { fam: SERIF, it: true, w: 400, size: 230, stagger: .05, col: EMB, glow: 40 });
  }
  T(c, 'NOW LIVE  ·  OCT 2026', W / 2, 960, { fam: MONO, w: 500, size: 20, ls: 8, a: seg(t, 2.0, 2.4) * .6 });
}
// 1 — the real hero arrives on a floating screen
function sHero(c, t) {
  const lt = t - SB[1]; stage(c, t, .5);
  const k = eOE(seg(lt, 0, 1.6));
  screen3d(c, getPlate('hero', lt + .4), { crop: [.26, .12, .74, .6], cx: W / 2, cy: 540 + (1 - k) * 60, w: lerp(800, 1280, k) + lt * 18, z: (1 - k) * 1400, ry: lerp(.6, -.05, k) + Math.sin(lt * .5) * .02, rx: lerp(.3, .05, k), rz: lerp(-.05, 0, k), glare: .1 + lt * .12 });
  kick(c, 'THE NEW ERA STUDIO', W / 2, 1010, seg(lt, .8, 1.2), 'center');
}
// 2 — describe it: typing a real prompt into the composer
function sCreate(c, t) {
  const lt = t - SB[2]; stage(c, t, .42);
  screen3d(c, getPlate('create', lt * .85 + .3), { cx: lerp(1200, 1160, seg(lt, 0, 5)), cy: 520, w: 1160 + lt * 12, ry: lerp(-.42, -.26, eOC(seg(lt, 0, 5))), rx: .05, rz: -.012, glare: .2 + lt * .1 });
  reveal(c, 'Describe it.', 120, 560, t, SB[2] + .25, { fam: SERIF, it: true, w: 400, size: 150, align: 'left', stagger: .03, out: SB[3] - .45 });
  kick(c, 'IN ANY LOOK YOU PICK', 128, 640, seg(lt, 1.2, 1.6) * (1 - seg(lt, 4.4, 4.8)));
}
// 3 — upload raw clips, get back the edit (the blueprint section scrolling)
function sBlueprint(c, t) {
  const lt = t - SB[3]; stage(c, t, .38);
  screen3d(c, getPlate('create', 5.4), { crop: [.24, .32, .76, .92], cx: lerp(640, 610, seg(lt, 0, 7)), cy: 520, w: 900 + lt * 10, ry: lerp(.42, .22, eOC(seg(lt, 0, 7))), rx: .05, rz: .012, glare: .7 - lt * .06 });
  reveal(c, 'Upload raw clips.', 1800, 470, t, SB[3] + .3, { fam: SERIF, it: true, w: 400, size: 110, align: 'right', stagger: .025 });
  reveal(c, 'Get back the edit.', 1800, 600, t, SB[3] + 2.6, { fam: SERIF, it: true, w: 400, size: 110, align: 'right', stagger: .025, col: EMB });
  T(c, 'CAPTIONS  ·  MOTION GRAPHICS  ·  COLOUR', 1800, 680, { fam: MONO, w: 500, size: 20, ls: 4, align: 'right', a: seg(lt, 3.4, 3.8) * .8 });
  T(c, 'BUILT AROUND YOUR BRAND', 1800, 716, { fam: MONO, w: 500, size: 20, ls: 4, align: 'right', col: EMB, a: seg(lt, 4.6, 5.0) * .9 });
}
// 4 — the numbers (own motion design; no site videos): 13 caption templates · 16 looks · 208 motion styles
function sTriptych(c, t) {
  const lt = t - SB[4];
  chrome(c, t, Math.sin(lt * .5) * .2, .05, .62 + lt * .02, 1, 2);
  c.fillStyle = 'rgba(13,13,11,0.5)'; c.fillRect(0, 0, W, H);
  const items = [[13, 'caption templates'], [16, 'looks'], [208, 'motion styles']];
  items.forEach(([num, lab], i) => {
    const tb = SB[4] + .15 + i * 1.55, k = eOE(seg(t, tb - .1, tb + .6)); if (k <= 0) return;
    const x = 360 + i * 600;
    c.save(); c.globalAlpha = k; c.translate(0, (1 - k) * 40);
    T(c, String(Math.round(num * eOC(seg(t, tb, tb + .9)))), x, 620, { fam: SERIF, it: true, w: 400, size: 230, col: i === 2 ? EMB : ALB, glow: 30, glowC: 'rgba(0,0,0,0.6)' });
    T(c, lab.toUpperCase(), x, 690, { fam: MONO, w: 500, size: 22, ls: 6, a: .85 }); c.restore();
  });
  T(c, 'ON EVERY PLAN', W / 2, 900, { fam: MONO, w: 500, size: 20, ls: 8, col: EMB, a: seg(lt, 4.4, 4.9) * .8 });
}
// 5 — the free style test (own motion design)
function sStyle(c, t) {
  const lt = t - SB[5];
  ember(c, t, .55, 1.0); c.fillStyle = 'rgba(13,13,11,0.45)'; c.fillRect(0, 0, W, H);
  reveal(c, 'Not sure where to start?', W / 2, 380, t, SB[5] + .1, { fam: SERIF, it: true, w: 400, size: 120, stagger: .02 });
  const chips = ['Captions', 'Animation', 'Colour', 'Motion', 'Look', 'Palette']; font(c, GROT, 30, 500);
  const ws = chips.map(x => c.measureText(x).width + 60); let x = W / 2 - (ws.reduce((a, b) => a + b, 0) + 16 * 5) / 2;
  chips.forEach((s2, i) => { const k = cl(spring(t - (SB[5] + .9 + i * .14), 14, 7), 0, 1.06); if (k > 0) { c.save(); c.globalAlpha = cl(k); c.translate(x + ws[i] / 2, 520); c.scale(k, k);
    c.fillStyle = 'rgba(243,240,232,0.06)'; c.strokeStyle = i === 5 ? EMB : 'rgba(243,240,232,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(-ws[i] / 2, -32, ws[i], 64, 32); c.fill(); c.stroke();
    T(c, `${i + 1}  ${s2}`, 0, 10, { fam: GROT, w: 500, size: 28, col: i === 5 ? EMB : ALB }); c.restore(); } x += ws[i] + 16; });
  c.save(); const k = cl(spring(t - (SB[5] + 2.1), 14, 7), 0, 1.06); c.globalAlpha = cl(k); c.translate(W / 2, 680); c.scale(k, k);
  c.fillStyle = EMB; c.shadowColor = EMB; c.shadowBlur = 30; c.beginPath(); c.roundRect(-250, -40, 500, 80, 40); c.fill(); c.shadowBlur = 0; T(c, 'Take the free style test  →', 0, 11, { fam: GROT, w: 700, size: 30, col: OBS }); c.restore();
  T(c, 'SIX QUICK CHOICES  ·  YOUR BRIEF', W / 2, 800, { fam: MONO, w: 500, size: 20, ls: 6, a: seg(lt, 2.6, 3.0) * .7 });
}
// 6 — developers: from any AI app, or your own code
function sDev(c, t) {
  const lt = t - SB[6]; stage(c, t, .4);
  screen3d(c, getPlate('developers', lt + .5), { cx: lerp(740, 710, seg(lt, 0, 4)), cy: 520, w: 1080, ry: .32, rx: .05, rz: .01, glare: .6 - lt * .1 });
  reveal(c, 'From any AI app,', 1800, 470, t, SB[6] + .1, { fam: SERIF, it: true, w: 400, size: 104, align: 'right', stagger: .025 });
  reveal(c, 'or your own code.', 1800, 590, t, SB[6] + .9, { fam: SERIF, it: true, w: 400, size: 104, align: 'right', stagger: .025, col: EMB });
  { font(c, MONO, 22, 500); const items = ['Claude', 'ChatGPT', 'Cursor', 'MCP', 'REST API'], ws = items.map(x => c.measureText(x).width + 40); let x = 1800 - ws.reduce((a, b) => a + b, 0) - 12 * 4;
    items.forEach((s2, i) => { const k = cl(spring(t - (SB[6] + 1.6 + i * .18), 14, 7), 0, 1.06); if (k > 0) { c.save(); c.globalAlpha = cl(k); c.translate(x, 660 + (1 - cl(k)) * 20);
      c.strokeStyle = i > 2 ? EMB : 'rgba(243,240,232,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(0, 0, ws[i], 48, 24); c.stroke(); T(c, s2, ws[i] / 2, 32, { fam: MONO, w: 500, size: 22, col: i > 2 ? EMB : ALB }); c.restore(); } x += ws[i] + 12; }); }
}
// 7 — simple monthly plans
function sPricing(c, t) {
  const lt = t - SB[7]; stage(c, t, .45);
  screen3d(c, getPlate('pricing', lt * .9 + .6), { cx: W / 2, cy: 470, w: lerp(1200, 1300, lt / 2.5), ry: Math.sin(lt * .6) * .06, rx: .1, z: 60 - lt * 40, glare: .2 + lt * .2 });
  reveal(c, 'Simple monthly plans.', W / 2, 930, t, SB[7] + .1, { fam: SERIF, it: true, w: 400, size: 96, stagger: .02 });
}
// 8 — logo
function sEnd(c, t) {
  const lt = t - SB[8]; bg(c);
  const g = c.createRadialGradient(W / 2, 520, 0, W / 2, 520, 900); g.addColorStop(0, 'rgba(255,90,31,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const k = eOE(seg(lt, .05, .8)), sc = lerp(1.15, 1, k);
  c.save(); c.translate(W / 2, 500); c.scale(sc, sc); font(c, GROT, 260, 700); c.letterSpacing = '-10px'; c.textAlign = 'right'; c.globalAlpha = k;
  const ti = c.createLinearGradient(0, -200, 0, 20); ti.addColorStop(0, '#FFFFFF'); ti.addColorStop(.38, '#CFCAC2'); ti.addColorStop(.5, '#6E6A64'); ti.addColorStop(.62, '#B8B2A9'); ti.addColorStop(.8, '#FFB58A'); ti.addColorStop(1, '#E9E4DC');
  c.fillStyle = ti; c.shadowColor = 'rgba(255,90,31,0.35)'; c.shadowBlur = 30; c.fillText('era', 40, 0); c.textAlign = 'left'; c.letterSpacing = '-6px'; c.fillStyle = EMB; c.shadowColor = EMB; c.shadowBlur = 40; c.fillText('AI', 70, 0); c.restore();
  reveal(c, 'Your idea in. A finished video out.', W / 2, 640, t, SB[8] + .6, { fam: SERIF, it: true, w: 400, size: 64, stagger: .012 });
  const b = cl(spring(t - (SB[8] + 1.2), 14, 7), 0, 1.06);
  c.save(); c.globalAlpha = cl(b); c.translate(W / 2, 760); c.scale(b, b); c.fillStyle = EMB; c.shadowColor = EMB; c.shadowBlur = 30; c.beginPath(); c.roundRect(-190, -40, 380, 80, 40); c.fill(); c.shadowBlur = 0; T(c, 'Start creating  →', 0, 11, { fam: GROT, w: 700, size: 32, col: OBS }); c.restore();
}
// ---------------- master ----------------
const SCENES = [sLive, sHero, sCreate, sBlueprint, sTriptych, sStyle, sDev, sPricing, sEnd];
function pick(tk) { return SCENES[sceneIndex(tk)]; }
const BOUNDS = window.__NOXF__ ? [] : SB.slice(1, -1);
const TA = mk(), TAX = TA.getContext('2d'), TB = mk(), TBX = TB.getContext('2d'), HALF = .24;
function drawScaled(c, src, s, a, blur) { c.save(); c.globalAlpha = a; if (blur > .3) c.filter = `blur(${blur.toFixed(1)}px)`; c.translate(W / 2, H / 2); c.scale(s, s); c.translate(-W / 2, -H / 2); c.drawImage(src, 0, 0); c.restore(); }
function scene(c, t) {
  for (const b of BOUNDS) if (t > b - HALF && t < b + HALF) { const u = eIOC(seg(t, b - HALF, b + HALF)); TAX.save(); pick(b - .001)(TAX, t); TAX.restore(); TBX.save(); pick(b + .001)(TBX, t); TBX.restore(); bg(c, OBS); drawScaled(c, TA, 1 + u * .03, 1, u * 12); drawScaled(c, TB, 1.03 - u * .03, u, (1 - u) * 12); return; }
  (window.__FORCE__ != null ? pick(window.__FORCE__) : pick(t))(c, t);
}
function postParams(t) { return { grain: .06, bloom: .9, ca: .006, vig: .7, flash: Math.max(0, 1 - Math.abs(t - 1.5) * 6) * .2, warm: .35 }; }
function shake(t) { return [0, 0]; }
function fadeIO(c, t) { const a = Math.max(1 - eIOC(seg(t, 0, .4)), eIOC(seg(t, DUR - 1.0, DUR))); if (a > 0) { c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, W, H); } }
const ACC = mk(), AX = ACC.getContext('2d');
function frame(t) {
  X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.filter = 'none'; bg(X, '#000');
  const drift = 1.01 + .008 * Math.sin(t * .3); X.save(); X.translate(W / 2 + Math.sin(t * .22) * 5, H / 2 + Math.cos(t * .18) * 3); X.scale(drift, drift); X.translate(-W / 2, -H / 2); scene(X, t); X.restore(); fadeIO(X, t);
}
function render(t) {
  const SUB = window.__SUB__ || 1;
  if (SUB === 1) frame(t); else { for (let i = 0; i < SUB; i++) { frame(t + (i / (SUB - 1) - .5) / 60); AX.globalAlpha = 1 / (i + 1); AX.drawImage(comp, 0, 0); } X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.drawImage(ACC, 0, 0); }
  postPass(t, postParams(t));
}
window.render = render;
window.ready = Promise.all([`700 100px Grot`, `500 100px Grot`, `400 100px ISerif`, `italic 400 100px ISerif`, `500 20px Mono`].map(f => document.fonts.load(f)));
</script></body></html>
