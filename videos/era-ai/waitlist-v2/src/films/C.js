// Film C "The Race": split screen. Left lane THE OLD WAY (six apps, a team, coffee, a render bar crawling, the calendar flipping),
// right lane ERA (one prompt, done in seconds). Seven rounds, a scoreboard, a commentator. Final score 7-0.
'use strict';
let S; const IMG = {};
const ROUNDS = [['c1', 'THE IMAGE'], ['c2', 'THE VIDEO'], ['c3', 'THE EDIT'], ['c4', 'THE VOICEOVER'], ['c5', 'DUBBING'], ['c6', 'CLIPPING'], ['c7', 'EVERYTHING ELSE']];
const SETBACK = { c1: 'Photographer: "can we push to next week?"', c2: 'RENDER FAILED · out of memory · restarting', c3: 'APP 4 crashed · unsaved changes lost', c4: 'Voice actor: "booked until the 14th"', c5: 'Agency: "quote attached" · €€€', c6: '…still at 00:07:12', c7: 'Meeting moved to Monday' };
const OLD = {   // the old way, per round: footage + what it is stuck on
  c1: ['sticky', 'MOODBOARD · BOOKING A PHOTOGRAPHER', 'quote pending', .04], c2: ['overtime', 'RENDERING 4K · DO NOT CLOSE', 'render', .07],
  c3: ['team', '6 APPS · 2 EDITORS · 1 TIMELINE', 'apps', .12], c4: ['rubeyes', 'BOOKING A VOICE ACTOR · STUDIO TUE 10:00', 'waiting', .02],
  c5: ['frust', 'TRANSLATION AGENCY · 3–5 BUSINESS DAYS', 'waiting', .03], c6: ['paper', 'SCRUBBING 1:04:12 BY HAND', 'scrub', .12], c7: ['podcast', 'STILL IN THE MEETING', 'calendar', .01] };
window.filmBoot = async () => { S = {}; for (const k of Object.keys(C.L)) S[k] = Lon(k); for (const n of ['h0', 'h1', 'h2', 'h3']) IMG[n] = await still(n);
  S.score = ['c1', 'c2', 'c3', 'c4', 'c5fr', 'c6'].map(k => Lend(k) + .1); const sv = C.CAPS.find(c => c.id === 'c7').words.find(w => /seven/i.test(w.w)); S.score.push(sv ? sv.show : Lend('c7') - .3); };
const LX = 0, RX = 964, LW = 956, TOP = 150, LH = 780;                       // lanes
const rnd = t => { let r = -1; for (let i = 0; i < ROUNDS.length; i++) if (t >= S[ROUNDS[i][0]] - .15) r = i; return r; };
const score = t => S.score.filter(s => t >= s).length;
function laneFrame(x, label, col, t) { g.save(); g.fillStyle = col; g.fillRect(x, TOP - 54, LW, 54); text(label, x + 28, TOP - 16, 28, { w: 800, fam: 'Brico', col: '#fff', tr: .02 }); g.restore(); }
async function oldLane(t, r) {
  const key = ROUNDS[Math.max(0, r)][0], [clip, what, kind, prog] = OLD[key], u = Math.max(0, t - S[key]), im = await loopseq(clip, 12 + u * 30 * .9);
  cover(im, LX, TOP, LW, LH, { zoom: 1.08 + .02 * u + .05 * pulse(t, S[key] - .15, .35) });
  g.save(); g.globalCompositeOperation = 'saturation'; g.fillStyle = 'rgba(128,128,128,.75)'; g.fillRect(LX, TOP, LW, LH); g.restore();   // drained of colour
  g.fillStyle = 'rgba(20,28,40,.35)'; g.fillRect(LX, TOP, LW, LH);
  // what it is stuck on
  panel(LX + 40, TOP + LH - 190, LW - 80, 150, 18, { fill: 'rgba(16,16,18,.88)' }); text(what, LX + 70, TOP + LH - 138, 24, { w: 700, fam: 'Mono', col: CR, tr: .06 });
  const p = prog + .01 * u, bx = LX + 70, bw = LW - 140; g.fillStyle = 'rgba(255,255,255,.12)'; rr(bx, TOP + LH - 105, bw, 18, 9); g.fill(); g.fillStyle = '#9aa3ad'; rr(bx, TOP + LH - 105, bw * p, 18, 9); g.fill();
  text(`${(p * 100).toFixed(1)}%`, bx + bw, TOP + LH - 58, 24, { w: 700, fam: 'Mono', al: 'right', col: 'rgba(243,240,232,.7)' });
  if (kind === 'apps') for (let i = 0; i < 6; i++) { const uu = u - i * .22; if (uu < 0) continue; const x = LX + 60 + i * 60, y = TOP + 60 + i * 52; panel(x, y, 430, 250, 10, { fill: 'rgba(48,50,56,.95)', stroke: 'rgba(255,255,255,.2)' });
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, 430, 30); ['#ff5f57', '#febc2e', '#28c840'].forEach((c, j) => { g.fillStyle = c; g.beginPath(); g.arc(x + 18 + j * 20, y + 15, 6, 0, 7); g.fill(); });
    text(['APP 1 · LAYERS', 'APP 2 · TIMELINE', 'APP 3 · AUDIO', 'APP 4 · SUBTITLES', 'APP 5 · COLOUR', 'APP 6 · EXPORT'][i], x + 90, y + 21, 16, { w: 700, fam: 'Mono', col: 'rgba(255,255,255,.75)' });
    for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 20, y + 52 + k * 44, 390 * (.4 + .6 * hash(i * 7 + k)), 26); } }
  if (kind === 'render') { const sp = (t * 6) % 6.28; g.save(); g.translate(LX + LW / 2, TOP + 300); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 70, sp, sp + 4.4); g.stroke(); g.restore(); text('Rendering… est. 6 h 40 min', LX + LW / 2, TOP + 430, 30, { w: 700, al: 'center', col: CR, shadow: 20 }); }
  if (kind === 'waiting') { pill('⌛  WAITING FOR A REPLY', LX + LW / 2, TOP + 140, 26, { bg: 'rgba(16,16,18,.85)', fg: CR, k: 1 + .04 * Math.sin(t * 6) }); }
  if (kind === 'scrub') { const ph = (u * .03) % 1; g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(LX + 60, TOP + 80, LW - 120, 60); g.fillStyle = '#fff'; g.fillRect(LX + 60 + (LW - 120) * ph, TOP + 70, 4, 80); text('00:0' + Math.floor(u) + ':1' + Math.floor(u * 7) % 10 + ' / 1:04:12', LX + LW / 2, TOP + 180, 26, { w: 700, fam: 'Mono', al: 'center', col: CR, shadow: 16 }); }
  if (kind === 'calendar' || kind === 'quote pending') { const day = Math.floor(u * 3); text(['MON', 'TUE', 'WED', 'THU', 'FRI', 'MON', 'TUE'][day % 7], LX + LW / 2, TOP + 300, 160, { w: 800, fam: 'Brico', al: 'center', col: CR, shadow: 30 }); text('meeting about the meeting', LX + LW / 2, TOP + 360, 26, { w: 600, al: 'center', col: 'rgba(243,240,232,.7)', shadow: 12, a: kind === 'calendar' ? 1 : 0 }); }
  { const su = u - 1.5; if (su > 0 && su < 2.2) { const k = back(su / .22, 2.2); g.save(); g.translate(LX + LW / 2, TOP + 330); g.rotate(-.03); g.scale(k, k); panel(-400, -70, 800, 140, 18, { fill: 'rgba(120,24,24,.95)', stroke: 'rgba(255,160,160,.6)' });
    text('⚠', -350, 22, 54, { al: 'center', col: '#fff' }); text(SETBACK[key], -300, 16, fit(SETBACK[key], 34, 660, 700, 'Inter'), { w: 700, col: '#fff' }); g.restore(); } }
  // coffee counter
  const cups = 1 + Math.floor((t - S.c0) / 2.2); text('☕ × ' + cups, LX + LW - 40, TOP + 50, 30, { w: 700, al: 'right', col: CR, shadow: 16 });
}
async function eraLane(t, r) {
  g.fillStyle = '#0c0a09'; g.fillRect(RX, TOP, LW, LH); const gl = g.createRadialGradient(RX + LW * .7, TOP, 0, RX + LW * .7, TOP, LH); gl.addColorStop(0, 'rgba(255,90,31,.22)'); gl.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gl; g.fillRect(RX, TOP, LW, LH);
  const key = ROUNDS[Math.max(0, r)][0], t0 = S[key] + .35, R = [RX + 40, TOP + 40, LW - 80, LH - 80], R169 = [RX + 30, TOP + 150, LW - 60, (LW - 60) * 9 / 16];
  if (r <= 0) { if (t < S.c1 - .15) { promptBar(t, RX + LW / 2, TOP + LH / 2, LW - 120, 'one prompt', 10, { h: 90, fs: 32, glow: .4 }); return; }
    demoImage(t, t0, R, ['h2', 'h0', 'h1', 'h3'].map(n => IMG[n]), 'giant glowing jellyfish, rainy city', { typeDur: .5, pick: 1.45 }); }
  else if (r === 1) await demoVideo(t, t0 - .2, R169, 'hero16', IMG.h2, { dur: 2.4, r: 16 });
  else if (r === 2) await demoEdit(t, t0, R169, { wipeAt: .6 });
  else if (r === 3) { const sp = t0 + 1.5; if (t < sp) demoVoiceover(t, t0, [RX + 40, TOP + 150, LW - 80, 400], 'Welcome back to the channel.', { voice: 'ERA · NARRATOR', live: false }); else demoClone(t, sp, [RX + 40, TOP + 100, LW - 80, 560], { ref: 'host_voice.wav · 0:10', who: 'THE HOST' }); }
  else if (r === 4) await demoDub(t, [RX + 30, TOP + 70, LW - 60, 560], [['ENGLISH', S.c5, 'And they\'re off!'], ['ESPAÑOL', S.c5es, C.L.c5es.text], ['FRANÇAIS', S.c5fr, C.L.c5fr.text]], { title: 'ONE VOICE · EVERY LANGUAGE', video: 'podcast' });
  else if (r === 5) await demoClips(t, t0, [RX + 30, TOP + 30, LW - 60, LH - 80], { scan: .8, fly: 1.1, n: 3 });
  else { const ws = C.CAPS.find(c => c.id === 'c7').words, st = [S.c7, ws[1].show, ws[2].show]; let k = 0; for (let i = 0; i < 3; i++) if (t >= st[i] - .05) k = i;
    await demoRest(t, ['captions', 'brand', 'format'][k], st[k] - .05, [RX + 80, TOP + 120, LW - 160, (LW - 160) * 9 / 16], { step: C.BEAT * .5 }); }
  // finish stamp when Era scores the round
  const si = S.score[r]; if (si && t > si && t < si + 1.0) { const u = t - si; g.save(); g.translate(RX + LW / 2, TOP + LH / 2); g.rotate(-.08); g.scale(back(u / .2, 2), back(u / .2, 2)); g.globalAlpha = 1 - cl((u - .75) / .25);
    rr(-230, -70, 460, 140, 20); g.fillStyle = OR; g.fill(); text('DONE ✓', 0, 30, 80, { w: 800, fam: 'Brico', al: 'center', col: '#fff' }); g.restore();
    g.save(); g.globalAlpha = .9 * (1 - cl((u - .75) / .25)); g.translate(LX + LW / 2, TOP + 120); g.rotate(.05); rr(-260, -46, 520, 92, 14); g.fillStyle = 'rgba(16,16,18,.92)'; g.fill(); text('STILL WORKING…', 0, 18, 46, { w: 800, fam: 'Brico', al: 'center', col: '#c9ced6' }); g.restore(); }
}
function clocks(t) {
  const el = Math.max(0, t - S.c0), r = rnd(t), oldMin = el < 1 ? el * 60 : 60 * Math.pow(el, 2.35), d = Math.floor(oldMin / 1440), hh = Math.floor(oldMin / 60) % 24, mm = Math.floor(oldMin) % 60;
  text(`⏱ ${d ? `DAY ${d + 1} · ` : ''}${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, LX + LW - 28, TOP - 16, 28, { w: 700, fam: 'Mono', al: 'right', col: '#fff' });
  const rs = r >= 0 ? Math.max(0, t - S[ROUNDS[r][0]]) : el, done = S.score[r] && t > S.score[r]; text(`⏱ 00:00:${String(Math.floor(done ? S.score[r] - S[ROUNDS[r][0]] : rs)).padStart(2, '0')}.${Math.floor(((done ? S.score[r] - S[ROUNDS[r][0]] : rs) % 1) * 10)}`, RX + LW - 28, TOP - 16, 28, { w: 700, fam: 'Mono', al: 'right', col: '#fff' });
}
function scoreboard(t) {
  const n = score(t), r = rnd(t), last = n ? S.score[n - 1] : -9, p = pulse(t, last, .5);
  g.fillStyle = '#060505'; g.fillRect(0, 0, W, TOP - 54);
  panel(W / 2 - 250, 8, 500, 80, 16, { fill: '#141210', stroke: 'rgba(243,240,232,.2)', shadow: 0 });
  text('OLD WAY', W / 2 - 230, 62, 24, { w: 700, fam: 'Mono', col: '#b9bfc8', tr: .08 }); text('ERA', W / 2 + 230, 62, 26, { w: 800, fam: 'Mono', al: 'right', col: OR, tr: .08 });
  text('0', W / 2 - 50, 72, 64, { w: 800, fam: 'Mono', al: 'center', col: CR }); text(':', W / 2, 68, 50, { w: 800, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.5)' });
  g.save(); g.translate(W / 2 + 50, 50); g.scale(1 + .45 * p, 1 + .45 * p); text(String(n), 0, 22, 64, { w: 800, fam: 'Mono', al: 'center', col: p > 0 ? '#fff' : OR }); g.restore();
  if (p > 0) { g.save(); g.globalAlpha = p; g.shadowColor = OR; g.shadowBlur = 50; g.strokeStyle = OR; g.lineWidth = 4; rr(W / 2 - 250, 8, 500, 80, 16); g.stroke(); g.restore(); }
  if (r >= 0) text(`ROUND ${r + 1} OF 7 · ${ROUNDS[r][1]}`, 40, 60, 26, { w: 700, fam: 'Mono', col: 'rgba(243,240,232,.75)', tr: .1 });
  wordmark(W - 150, 62, 38, .8);
}
let EV = null;
async function render(t) {
  g.fillStyle = '#060505'; g.fillRect(0, 0, W, H);
  if (!EV) { EV = [S.c0, S.c5es, S.c5fr, ...S.score, ...ROUNDS.map(r => S[r[0]] - .15), ...ROUNDS.map(r => S[r[0]] + 1.5)]; }
  const pk = 1 + .05 * EV.reduce((a, x) => a + pulse(t, x, .3), 0); g.save(); g.translate(W / 2, H / 2); g.scale(pk, pk); g.translate(-W / 2, -H / 2);
  if (t < S.c8) {
    const r = rnd(t), open = 1, gun = pulse(t, S.c0, .4);                        // lanes ready; the gun punches in
    g.save(); g.translate(-(1 - open) * LW, 0); await oldLane(t, r); laneFrame(LX, 'THE OLD WAY', '#3a3f47', t); g.restore();
    g.save(); g.translate((1 - open) * LW, 0); await eraLane(t, r); laneFrame(RX, 'ERA', OR, t); g.restore();
    if (t > S.c0) clocks(t);
    g.fillStyle = OR; g.fillRect(W / 2 - 4, TOP - 54, 8, LH + 54); g.save(); g.translate(W / 2, TOP + LH / 2); g.rotate(Math.PI / 4); g.fillStyle = OR; g.fillRect(-34, -34, 68, 68); g.restore(); text('VS', W / 2, TOP + LH / 2 + 12, 32, { w: 800, fam: 'Brico', al: 'center', col: '#fff' });
    scoreboard(t);
    if (t < S.c0 + .35) { const c0 = S.c0 - 1.2, k = t < c0 ? 3 : Math.max(0, 3 - Math.floor((t - c0) / .4)), st = t < c0 ? 0 : c0 + (3 - k) * .4; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, W, H); slam(k ? String(k) : 'GO!', W / 2, H / 2 - 40, 260, Math.max(.001, t - st), { col: k ? CR : OR }); }
    const r0 = rnd(t); if (r0 >= 0) { const u = t - (S[ROUNDS[r0][0]] - .15); if (u < .75) { g.save(); g.globalAlpha = 1 - cl((u - .55) / .2); g.fillStyle = 'rgba(6,5,5,.7)'; g.fillRect(0, 380, W, 300); g.restore();
      slam(`ROUND ${r0 + 1}`, W / 2, 470, 90, u, { col: OR, a: 1 - cl((u - .55) / .2) }); slam(ROUNDS[r0][1], W / 2, 590, 110, u - .06, { a: 1 - cl((u - .55) / .2) }); } }
    const fin = S.score[6]; if (t > fin) { const u = t - fin;                       // FINAL: the 3D trophy (Blender loop, src/blender/trophy.py)
      g.fillStyle = '#0b0706'; g.fillRect(0, 0, W, H); const gl = g.createRadialGradient(W / 2, 420, 50, W / 2, 420, 900); gl.addColorStop(0, 'rgba(255,90,31,.55)'); gl.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
      let tro = null; try { tro = await load(`frames/trophyC/${String(Math.floor(u * 30) % 60).padStart(4, '0')}.png`); } catch (e) {}
      if (tro) { const k = back(u / .35, 1.6) * (1 + .03 * u), sz = 640 * k; g.drawImage(tro, W / 2 - sz / 2, 450 - sz * .61, sz, sz); }
      g.save(); const z = 1 + .05 * u; g.translate(W / 2, 800); g.scale(z, z); g.translate(-W / 2, -800); slam('7 – 0', W / 2, 760, 190, u - .1, { col: OR, fam: 'Mono' }); slam('FINAL SCORE · ERA WINS', W / 2, 880, 46, u - .25, { col: CR, fam: 'Mono' }); g.restore();
      for (let i = 0; i < 70; i++) { const a = hash(i) * 6.28, v = 300 + 900 * hash(i + 7), x = W / 2 + Math.cos(a) * v * u, y = 420 + Math.sin(a) * v * u + 500 * u * u; g.fillStyle = i % 3 ? OR : CR; g.save(); g.translate(x, y); g.rotate(u * 8 + i); g.fillRect(-9, -4, 18, 8); g.restore(); }
      g.fillStyle = `rgba(255,90,31,${1 - sm(u / .3)})`; g.fillRect(0, 0, W, H); }
  } else {
    stage(t, 1); const u = t - S.c8; slam('7 – 0', W / 2, 110, 90, u + 1, { col: OR, fam: 'Mono' });
    ctaCard(t, S.c8 + .35, { cy: 590, join: Lend('c8') + .25 }); footer(t, S.c8 + .4); toolTicker(t, S.c8 + .8, 950);
  }
  g.restore();
  captions(t, { y: 1010, size: 50, maxw: W * .74, fam: 'Inter', w: 900, upper: true, box: t < S.c8 ? 'rgba(6,5,5,.85)' : false });
}
window.render = render; window.GRAIN = .035;
