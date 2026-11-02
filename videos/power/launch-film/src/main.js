// Timeline + master render. Act boundaries follow the natural narration (production/scripts/vo_timing.json).
const DUR = 160;
const ACTS = [[0, act1], [20, act2], [42, act3], [68, act4], [89, act5], [102, act6], [129.5, act7], [139.35, act8]];
window.TIMELINE = ACTS.map(([t0, f], i) => ({ act: i + 1, start: t0, end: ACTS[i + 1] ? ACTS[i + 1][0] : DUR, scene: f.name }));
function pickAct(t) { let f = act1; for (const [t0, fn] of ACTS) if (t >= t0) f = fn; return f; }
function scene(c, t) {
  if (window.__FORCE__ != null) return window.__FORCE_FN__(c, t);
  if (t >= 66.2 && t < 67.95) return ballTransition(c, t, act3, act4);
  pickAct(t)(c, t);
}
function seqNeeds(t) {
  const n = [];
  if (t >= 67.5 && t < 78.2 && SLOTS.vid02.found) n.push(['treadmill', t - 68.0 + .3]);
  if (t >= 139.2 && t < 146.3) n.push(['intro', .2 + (t - 139.35) * .98]);
  if (t >= 145.9 && t < 150) n.push(['hero', .3 + (t - 146.0)]);
  if (t >= 149.5 && t < 152.6) n.push(['process', 1.2 + (t - 149.6) * 1.1]);
  return n;
}
// grade keyframes: [t, sat, warm, grain, contrast, lift, vignette, bloom]
const GRADE = [[0, 0, .3, .13, 1.18, .03, .8, .2], [19.9, 0, .3, .13, 1.18, .03, .8, .2], [20.3, .72, .55, .09, 1.04, .05, .7, .3], [39.6, .72, .55, .09, 1.04, .05, .7, .3],
  [41.6, .95, .18, .06, 1.08, .035, .6, .35], [67.6, .95, .18, .06, 1.08, .035, .6, .35], [68.2, .82, .06, .06, 1.1, .03, .65, .3], [88.8, .82, .06, .06, 1.1, .03, .65, .3],
  [89.4, .95, .25, .05, 1.05, .035, .65, .35], [101.8, .95, .25, .05, 1.05, .035, .65, .35], [102.4, .55, 0, .05, 1.12, .02, .7, .25], [129.4, .55, 0, .05, 1.12, .02, .7, .25],
  [129.6, 1, 0, .03, 1.05, 0, .5, .3], [139.3, 1, 0, .03, 1.05, 0, .5, .3], [139.5, 1, 0, .025, 1.02, .01, .45, .45], [DUR, 1, 0, .025, 1.02, .01, .45, .45]];
function grade(t) {
  let i = 0; while (i < GRADE.length - 2 && t > GRADE[i + 1][0]) i++;
  const a = GRADE[i], b = GRADE[i + 1], k = seg(t, a[0], b[0]), v = j => lerp(a[j], b[j], k);
  const flick = t > .8 && t < 19.6 ? .04 + .09 * hs(Math.floor(t * 24)) : 0;
  return { sat: v(1), warm: v(2), grain: v(3), contrast: v(4), lift: v(5), vig: v(6), bloom: v(7), flick, ca: .004, fade: Math.max(1 - seg(t, 0, .6), seg(t, DUR - .9, DUR)) };
}
function watermark(c, t) {
  if (window.__PREVIEW__ === false) return;
  T(c, 'PREVIEW  ·  TEMP GUIDE VOICE (NOT THE FOUNDER)  ·  PLACEHOLDERS MARKED', 28 * S, H - 24 * S, { fam: MONO, size: 13 * S, w: 500, ls: 2 * S, align: 'left', col: '#ffffff', a: .38 });
}
const ACC = mk(), AX = ACC.getContext('2d');
function frame(t) { X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.filter = 'none'; X.globalCompositeOperation = 'source-over'; bg(X); X.save(); scene(X, t); X.restore(); }
function render(t) {
  const SUB = window.__SUB__ || 1;
  if (SUB === 1) frame(t); else { for (let i = 0; i < SUB; i++) { frame(t + (i / (SUB - 1) - .5) / 60); AX.globalAlpha = 1 / (i + 1); AX.drawImage(comp, 0, 0); } X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.drawImage(ACC, 0, 0); }
  watermark(X, t); post(t, grade(t));
}
window.render = render; window.DUR = DUR;
window.ready = (async () => { await Promise.all(['300 40px Geist', '400 40px Geist', '500 40px Geist', '700 40px Geist', '400 20px "Geist Mono"', '500 20px "Geist Mono"'].map(f => document.fonts.load(f))); await loadSlots(); return Object.fromEntries(Object.values(SLOTS).map(s => [s.id, !!s.found])); })();
if (!window.__RENDER__) { const a = new Audio('exports/preview/POWER-LAUNCH-PREVIEW-audio.wav'); let t0 = null; out.onclick = () => { t0 = performance.now(); a.currentTime = 0; a.play().catch(() => {}); };
  const loop = async () => { const t = t0 == null ? 0 : ((performance.now() - t0) / 1000) % DUR; await window.prepFrame(t); render(t); requestAnimationFrame(loop); }; window.ready.then(loop); }
