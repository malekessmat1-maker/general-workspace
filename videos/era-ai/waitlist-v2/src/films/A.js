// Film A "2:07 AM": first person. We ARE the creator at 2 AM; the camera is our eyes (desk, monitor, phone).
// Messages stack up; Era crushes each one on the monitor and the DONE-BY clock jumps back every time, 9:40 AM -> 2:09 AM.
'use strict';
const MSGS = [['Client · Rafa', 'need this cut by 9 🙏'], ['Client · Rafa', 'where\'s the thumbnail??'], ['Dani (brand)', 'make it in Spanish too'],
  ['Dani (brand)', 'no budget for a voice actor btw'], ['Mo · social', '10 clips for TikTok by tmrw']];
const ARRIVE = [0.35, 1.55, 2.25, 2.8, 3.3]; const EXTRA = [[3.85, 'Client · Rafa', '??? you up'], [4.4, 'Mo · social', 'also need a thumbnail 😬']];                                // cold open: the phone keeps buzzing
let S;                                                                       // scene times, from the spoken lines
window.filmBoot = async () => {
  S = { a0: Lon('a0'), a1: Lon('a1'), a2: Lon('a2'), a2b: Lon('a2b'), a3: Lon('a3'), es: Lon('a3es'), fr: Lon('a3fr'), a4: Lon('a4'), a5: Lon('a5'), a6: Lon('a6'), a7: Lon('a7'), a8: Lon('a8'), end: C.D };
  // which message each job answers, and when it is done (the clock jumps back then)
  S.jobs = [[0, S.a1 - .2, Lend('a1') + .05], [1, S.a2 - .5, Lend('a2b') + .05], [2, S.a3 - .5, Lend('a3fr') + .05], [3, S.a4 - .5, Lend('a4') + .05], [4, S.a5 - .5, Lend('a5') + .05]];
  S.clock = [[-1, '9:40'], [Lend('a1') + .05, '7:05'], [Lend('a2b') + .05, '5:20'], [Lend('a3fr') + .05, '4:12'], [Lend('a4') + .05, '3:18'], [Lend('a5') + .05, '2:31'], [Lend('a6') + .05, '2:09']];
};
const SCR = [190, 46, 1540, 866];                                           // the monitor's screen
function drift(t) { const tired = 1 - cl((t - S.a1) / (S.a6 - S.a1)); return [7 * Math.sin(t * .63) * (.4 + tired), 5 * Math.sin(t * .51 + 1) * (.4 + tired)]; }
// ---------- the room ----------
function room(t) {
  g.fillStyle = '#050405'; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, H * .45, 100, W / 2, H * .45, W * .7); glow.addColorStop(0, 'rgba(60,70,110,.25)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const dk = g.createLinearGradient(0, 900, 0, H); dk.addColorStop(0, '#17120f'); dk.addColorStop(1, '#0b0807'); g.fillStyle = dk; g.fillRect(0, 905, W, H - 905);   // desk
  g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, 905, W, 2);
}
async function monitor(t, draw) {
  const [x, y, w, h] = SCR; g.save(); g.fillStyle = '#0d0d10'; rr(x - 22, y - 22, w + 44, h + 58, 22); g.fill(); g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#141418'; g.fillRect(W / 2 - 120, y + h + 36, 240, 30);                      // stand
  clipR(x, y, w, h, 6); await draw(); g.restore();
  // screen glare
  g.save(); clipR(x, y, w, h, 6); const lg = g.createLinearGradient(x, y, x + w * .6, y + h); lg.addColorStop(0, 'rgba(255,255,255,.05)'); lg.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(x, y, w, h); g.restore();
}
function phone(t, x, y, rot, k, lit) {                                       // our phone, lying on the desk
  const pw = 300, ph = 600; g.save(); g.translate(x, y); g.rotate(rot); g.scale(k, k);
  const bz = (ARRIVE.some(a => t > a && t < a + .3) || S.jobs.some(j => t > j[1] && t < j[1] + .3)) ? Math.sin(t * 120) * 4 : 0; g.translate(bz, 0);
  g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 40; rr(-pw / 2, -ph / 2, pw, ph, 44); g.fillStyle = '#0a0a0c'; g.fill(); g.shadowBlur = 0; g.strokeStyle = '#2a2a2e'; g.lineWidth = 4; g.stroke();
  rr(-pw / 2 + 12, -ph / 2 + 12, pw - 24, ph - 24, 34); g.fillStyle = `rgba(${18 + 30 * lit},${18 + 20 * lit},${30 + 30 * lit},1)`; g.fill();
  if (lit > 0) { g.save(); g.globalAlpha = lit; text(clockNow(t), 0, -ph / 2 + 110, 64, { w: 300, al: 'center', col: '#fff', fam: 'Inter' });
    let yy = -ph / 2 + 160; for (let i = 0; i < MSGS.length; i++) { const a = arrived(t, i); if (a < 0) continue; const done = doneAt(i) < t; g.save(); g.globalAlpha *= sm(a / .15);
      rr(-pw / 2 + 24, yy, pw - 48, 70, 14); g.fillStyle = done ? 'rgba(255,90,31,.25)' : 'rgba(255,255,255,.12)'; g.fill(); text(MSGS[i][0], -pw / 2 + 40, yy + 26, 15, { w: 700, col: 'rgba(255,255,255,.7)' }); text(MSGS[i][1], -pw / 2 + 40, yy + 52, 17, { w: 600, col: '#fff' });
      if (done) check(pw / 2 - 48, yy + 36, 14, 1, OR, 4); g.restore(); yy += 80; } g.restore(); }
  g.restore();
}
function arrived(t, i) { if (t < S.a1) return t - ARRIVE[i]; return t - ARRIVE[i]; }
function doneAt(i) { return S.jobs[i][2]; }
function clockNow(t) { return t < S.a7 ? '2:07' : t < S.a7 + .45 ? '2:08' : '2:09'; }
// ---------- the deadline clock: "DONE BY" rolls back on every win ----------
function doneBy(t, x, y, k = 1) {
  let i = 0; for (let j = 0; j < S.clock.length; j++) if (t >= S.clock[j][0]) i = j; const v = S.clock[i][1], prev = S.clock[Math.max(0, i - 1)][1], u = t - S.clock[i][0];
  g.save(); g.translate(x, y); const p = pulse(t, S.clock[i][0], .5); g.scale(k * (1 + .18 * p), k * (1 + .18 * p));
  panel(-190, -70, 380, 150, 24, { fill: 'rgba(12,10,9,.9)', stroke: p > 0 ? `rgba(255,90,31,${.4 + .6 * p})` : 'rgba(243,240,232,.16)', glow: p });
  text('DONE BY', -160, -28, 20, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', tr: .16 }); text(i ? 'ERA' : 'THE OLD WAY', 160, -28, 20, { w: 700, fam: 'Mono', al: 'right', col: i ? OR : 'rgba(243,240,232,.6)', tr: .12 });
  clipR(-180, -12, 360, 82); const r = i && u < .35 ? eio(u / .35) : 1;                     // the digits roll down like a flip clock
  text(`${prev} AM`, -160, 50 + r * 80, 62, { w: 800, fam: 'Mono', col: CR, a: 1 - r }); text(`${v} AM`, -160, 50 - (1 - r) * 80, 62, { w: 800, fam: 'Mono', col: i === S.clock.length - 1 ? OR : CR });
  g.restore();
  if (i && u < .7) { const s = ['−2h35', '−1h45', '−1h08', '−54m', '−47m', '−22m'][i - 1]; text(s, x + 210, y - 40 - 40 * eo(u / .7), 34, { w: 800, fam: 'Mono', col: OR, a: 1 - cl((u - .4) / .3) }); }
}
// ---------- notification banners on the monitor ----------
function banners(t) {
  const x1 = SCR[0] + SCR[2] - 30; let y = SCR[1] + 96;
  for (const [i, ts, td] of S.jobs) {
    if (t < S.a1 || t < ts || t > td + .6) continue; const u = t - ts, out = eio((t - td - .25) / .35), done = t > td;
    const bw = 520, bh = 96, x = x1 - bw + out * 620 + (1 - eo(u / .3)) * 560;
    g.save(); panel(x, y, bw, bh, 18, { fill: done ? 'rgba(40,20,12,.96)' : 'rgba(34,32,36,.96)', stroke: done ? 'rgba(255,90,31,.8)' : 'rgba(255,255,255,.14)' });
    g.fillStyle = '#3ddc84'; rr(x + 20, y + 22, 52, 52, 14); g.fill(); text('✉', x + 46, y + 60, 30, { al: 'center', col: '#fff' });
    text(MSGS[i][0], x + 90, y + 40, 20, { w: 700, col: 'rgba(243,240,232,.65)' }); text(MSGS[i][1], x + 90, y + 72, 26, { w: 600, col: CR });
    if (done) { g.fillStyle = OR; g.beginPath(); g.arc(x + bw - 44, y + bh / 2, 24, 0, 7); g.fill(); check(x + bw - 44, y + bh / 2 + 1, 18, cl((t - td) / .2), '#fff', 5); }
    g.restore(); y += 112;
  }
}
// ---------- the app on the screen ----------
const TOOLS_ = ['Edit', 'Image', 'Video', 'Dub', 'Voice', 'Clips', 'Brand'];
function app(t, active) {
  const [x, y, w, h] = SCR; g.fillStyle = '#0b0a09'; g.fillRect(x, y, w, h);
  g.fillStyle = '#16140f'; g.fillRect(x, y, w, 40); text('', x, y, 1); wordmark(x + 22, y + 30, 24, 1);
  text('Fri 2:0' + (clockNow(t) === '2:07' ? '7' : clockNow(t).slice(-1)) + ' AM', x + w - 20, y + 28, 18, { w: 600, al: 'right', col: 'rgba(243,240,232,.8)', fam: 'Inter' });
  g.fillStyle = '#100f0d'; g.fillRect(x, y + 40, 150, h - 40);
  TOOLS_.forEach((tl, i) => { const on = tl === active, yy = y + 90 + i * 74; if (on) { g.fillStyle = 'rgba(255,90,31,.16)'; rr(x + 12, yy - 30, 126, 56, 12); g.fill(); g.fillStyle = OR; g.fillRect(x + 12, yy - 30, 4, 56); }
    text(tl, x + 34, yy + 6, 22, { w: on ? 800 : 500, col: on ? OR : 'rgba(243,240,232,.5)' }); });
}
const MAIN = () => [SCR[0] + 190, SCR[1] + 80, SCR[2] - 230, SCR[3] - 120];
// ---------- scenes ----------
async function coldOpen(t) {                                                // 0 -> a1: the phone lights up, the hands, the clock
  const im = await seq('desk', t * 30 + 20); cover(im, 0, 0, W, H, { zoom: 1.12 + .08 * t + .13 * ARRIVE.concat([3.75, 4.35]).reduce((a, x) => a + pulse(t, x, .28), 0), fx: .5 + .04 * Math.sin(t * 1.3) });
  g.fillStyle = 'rgba(10,10,30,.12)'; g.fillRect(0, 0, W, H);
  phone(t, 1730, 1010, -.25, 1.0, sm(t / .3));                                 // our phone on the desk, lighting up with every message
  vignette(.5);
  // notifications stacking, top right (the phone's lock screen, magnified)
  let y = 70; for (let i = 0; i < MSGS.length; i++) { const u = t - ARRIVE[i]; if (u < 0) continue; const x = W - 640 + (1 - eo(u / .25)) * 300, k = u < .12 ? lerp(1.08, 1, u / .12) : 1;
    g.save(); g.globalAlpha = sm(u / .12); g.translate(x + 280, y + 48); g.scale(k, k); g.translate(-(x + 280), -(y + 48)); panel(x, y, 580, 96, 22, { fill: 'rgba(40,38,44,.9)', stroke: 'rgba(255,255,255,.12)' });
    g.fillStyle = '#3ddc84'; rr(x + 20, y + 22, 52, 52, 14); g.fill(); text('✉', x + 46, y + 60, 30, { al: 'center', col: '#fff' });
    text(MSGS[i][0] + '  ·  now', x + 90, y + 40, 20, { w: 700, col: 'rgba(243,240,232,.6)' }); text(MSGS[i][1], x + 90, y + 72, 28, { w: 600, col: CR }); g.restore(); y += 108; }
  for (const [ta, who, msg] of EXTRA) { const u = t - ta; if (u < 0) continue; const k = back(u / .25, 2), x = 800, yy = 640 + (ta > 4 ? 120 : 0);   // the messages keep coming, bigger, in your face
    g.save(); g.translate(x + 230, yy + 50); g.scale(k, k); g.translate(-(x + 230), -(yy + 50)); panel(x, yy, 460, 100, 22, { fill: 'rgba(48,46,52,.95)', stroke: 'rgba(255,255,255,.2)' }); g.fillStyle = '#3ddc84'; rr(x + 20, yy + 24, 52, 52, 14); g.fill();
    text(who + '  ·  now', x + 90, yy + 42, 20, { w: 700, col: 'rgba(243,240,232,.6)' }); text(msg, x + 90, yy + 76, 30, { w: 700, col: CR }); g.restore(); }
  // the time, slammed on "Two-oh-seven"
  const ts = C.CAPS.find(c => c.id === 'a0').words[0].show; if (t > ts) { const u = t - ts; slam('2:07', 470, 470, 260, u, { fam: 'Mono', w: 800, col: CR }); slam('AM', 470, 640, 90, u - .1, { fam: 'Mono', w: 700, col: OR }); }
}
async function work(t) {                                                    // a1 -> a7: the monitor, job after job
  const M = MAIN(), [mx, my, mw, mh] = M, act = t < S.a2 ? 'Edit' : t < S.a2b ? 'Image' : t < S.a3 ? 'Video' : t < S.a4 ? 'Dub' : t < S.a5 ? 'Voice' : t < S.a6 ? 'Clips' : 'Brand';
  app(t, act); const inner = [mx + 40, my + 30, mw - 80, mh - 70];
  if (t < S.a2) { const r = [mx + 60, my + 40, mw - 120, (mw - 120) * 9 / 16]; text('rafa_interview_RAW.mp4', r[0], r[1] - 12, 20, { w: 600, fam: 'Mono', col: 'rgba(243,240,232,.6)' }); await demoEdit(t, S.a1 + .15, r, { wipeAt: 1.75 }); }
  else if (t < S.a2b) demoImage(t, S.a2, [mx + 60, my + 10, mw - 120, mh - 30], ['h2', 'h0', 'h1', 'h3'].map(n => IMG[n]), 'thumbnail: giant glowing jellyfish over a rainy city', { pick: Lend('a2') - S.a2 + .05, typeDur: .75 });
  else if (t < S.a3) { await demoVideo(t, S.a2b, [mx, my - 40, mw + 40, mh + 80], 'hero16', IMG.h2, { dur: S.a3 - S.a2b }); pill('THUMBNAIL ✓  ·  NOW A 4 s SHOT', mx + mw / 2, my + 30, 22, { bg: 'rgba(14,12,10,.85)', fg: CR, k: back((t - S.a2b - .3) / .25) }); }
  else if (t < S.a4) await demoDub(t, [mx + 50, my + 10, mw - 100, mh - 30], [['ENGLISH', S.a3, 'Okay, this is the hardest part.'], ['ESPAÑOL', S.es, C.L.a3es.text], ['FRANÇAIS', S.fr, C.L.a3fr.text]], { title: 'DUBBING · MY VOICE · EVERY LANGUAGE', video: 'graded', f0: 0 });
  else if (t < S.a5) { const split = Lon('a4') + (C.CAPS.find(c => c.id === 'a4').words.find(w => /voice\./i.test(w.w))?.show ?? S.a4 + 2.2) - S.a4 - .15;
    if (t < split) demoVoiceover(t, S.a4 + .3, [mx + 60, my + 60, mw - 120, mh - 120], 'Hey, it\'s me. New video\'s up. Link below.', { voice: 'ME (CLONED)' });
    else demoClone(t, split, [mx + 120, my + 30, mw - 240, mh - 70], { ref: 'my_voice.wav · 0:10', who: 'ME' }); }
  else if (t < S.a6) await demoClips(t, S.a5 + .1, [mx + 40, my + 10, mw - 80, mh - 20], { scan: .9, fly: 1.25, n: 5 });
  else { const ws = C.CAPS.find(c => c.id === 'a6').words, k = t < ws[1].show ? 'captions' : t < ws[2].show ? 'brand' : 'format', t0 = k === 'captions' ? S.a6 : k === 'brand' ? ws[1].show : ws[2].show;
    await demoRest(t, k, t0, [mx + 160, my + 20, mw - 320, (mw - 320) * 9 / 16], { step: C.BEAT * .5 }); }
}
async function finale(t) {                                                  // a7: lean back; everything's done; 2:09
  const u = t - S.a7, back_ = eio(u / .5), k = lerp(1, .8, back_);
  g.save(); g.translate(W / 2, H * .45); g.scale(k, k); g.translate(-W / 2, -H * .45); room(t); await monitor(t, () => { app(t, 'Brand'); const [mx, my, mw, mh] = MAIN();
    text('ALL DONE', mx + mw / 2, my + mh * .4, 140, { w: 800, fam: 'Brico', al: 'center', col: CR }); [['CUT', 0], ['THUMBNAIL', 1], ['ES + FR', 2], ['VOICEOVER', 3], ['10 CLIPS', 4]].forEach(([s, i]) => pill('✓ ' + s, mx + mw / 2 + (i - 2) * 230, my + mh * .58, 24, { k: back((u - .2 - i * .08) / .25) })); }); g.restore();
  phone(t, 1640, 900 + 120 * (1 - back_), -.18, .95, 1);
  doneBy(t, 330, 940, .9);
  const ws = C.CAPS.find(c => c.id === 'a7').words, two = ws.find(w => /minutes/i.test(w.w)); if (two && t > two.show - .25) { const v = t - two.show + .25; g.fillStyle = `rgba(5,4,4,${.9 * sm(v / .2)})`; g.fillRect(0, 0, W, H); g.save(); const z = 1 + .06 * v; g.translate(W / 2, 520); g.scale(z, z); g.translate(-W / 2, -520); slam('TWO', W / 2, 400, 230, v, { col: CR }); slam('MINUTES.', W / 2, 640, 230, v - .1, { col: OR }); g.restore(); text('2:09 AM', W / 2, 860, 44, { w: 700, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.7)', a: sm((v - .3) / .3) }); }
}
async function cta(t) {                                                     // a8: into the screen: the waitlist
  const u = t - S.a8, inU = eio(u / .45), k = lerp(.8, 1.25, inU);
  if (inU < 1) { g.save(); g.translate(W / 2, H * .45); g.scale(k, k); g.translate(-W / 2, -H * .45); room(t); await monitor(t, () => { stage(t, 1); }); g.restore(); g.save(); g.globalAlpha = inU; stage(t, 1); g.restore(); }
  else stage(t, 1);
  wordmark(W / 2 - 104, 170, 108, sm((u - .2) / .3));
  ctaCard(t, S.a8 + .55, { cy: 590, join: Lend('a8') + .25 });
  toolTicker(t, S.a8 + .8, 952); footer(t, S.a8 + .6);
  text('2:09 AM', 64, 70, 30, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.6)', a: sm(u / .4) });
}
const IMG = {}; let EVENTS = [];
function buildEvents() {                                                    // camera punches: every line, every word of the dub/clone/rapid-fire beats, every win
  const ev = Object.values(C.L).map(l => l.on); for (const c of C.CAPS) if (['a3es', 'a3fr', 'a4', 'a6', 'a2b', 'a5'].includes(c.id)) c.words.forEach(w => ev.push(w.show));
  S.clock.slice(1).forEach(c => ev.push(c[0])); ev.push(S.a1 + .15 + 1.75, S.a5 + 1.35, S.a2 + 1.0, S.a2b + 1.1, S.a2b + 2.2, S.a4 + 1.0, S.a4 + 1.6, S.a3 + 1.1); EVENTS = ev.filter(x => x > S.a1 + .3 && x < S.a7); }
async function render(t) {
  if (!IMG.h0) { for (const n of ['h0', 'h1', 'h2', 'h3']) IMG[n] = await still(n); buildEvents(); }
  if (t < S.a1) await coldOpen(t);
  else if (t < S.a7) { const [dx, dy] = drift(t), push = 1.1 + .02 * Math.sin((t - S.a1) * .9) + .05 * pulse(t, S.a1, .5) + .075 * EVENTS.reduce((a, x) => a + pulse(t, x, .3), 0), cx = 1010, cy = 470; g.save(); g.translate(cx + dx, cy + dy); g.scale(push, push); g.translate(-cx, -cy);
    room(t); await monitor(t, () => work(t)); g.restore();
  }
  else if (t < S.a8) await finale(t); else await cta(t);
  if (t >= S.a1 && t < S.a7) { banners(t); phone(t, 1745, 1015, -.2, .62, sm((t - S.a1) / .3) * .9); doneBy(t, 300, 975, .78); }
  // tired -> alive grade: cold blue and heavy vignette at 2 AM, warmer as the jobs fall
  const alive = cl((t - S.a1) / (S.a6 - S.a1)); g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = t < S.a1 ? 'rgb(205,210,245)' : `rgba(${170 + 85 * alive},${180 + 60 * alive},${235 - 20 * alive},${1})`; g.fillRect(0, 0, W, H); g.restore(); vignette(.55 - .3 * alive);
  captions(t, { y: t < S.a1 ? 980 : 1030, size: t < S.a1 ? 62 : 46, maxw: W * .62, box: t >= S.a1 && t < S.a8 ? 'rgba(9,8,7,.0)' : false});
}
window.render = render;
