// Film D "Pick anything.": the film dares the viewer and performs a live magic trick. Spotlight, a prediction card, a fan of cards
// that flip into images, a cloth that edits footage, clips fanned like a deck. Payoff: "It's not magic. It's Era."
'use strict';
let S; const IMG = {};
window.filmBoot = async () => { S = {}; for (const k of Object.keys(C.L)) S[k] = Lon(k); for (const n of ['h0', 'h1', 'h2', 'h3']) IMG[n] = await still(n); };
const W_ = (id, re, d = 0) => { const w = C.CAPS.find(c => c.id === id).words.find(w => re.test(w.w)); return w ? w.show : Lon(id) + d; };
const IDEAS = ['a dragon made of paper', 'my cat on the moon', 'a neon samurai', 'a jellyfish over a city', 'tiny chef, giant pancake', 'a whale in the clouds', 'desert at night', 'robot learning to dance', 'castle on a wave', 'a fox in the snow', 'rain on a city'];
function spot(t, x = W / 2, a = 1) {                                          // the stage: dark velvet, one spotlight
  g.fillStyle = '#060405'; g.fillRect(0, 0, W, H);
  g.save(); g.globalAlpha = a; const cone = g.createLinearGradient(0, 0, 0, H); cone.addColorStop(0, 'rgba(255,214,180,.20)'); cone.addColorStop(1, 'rgba(255,140,80,.05)');
  g.fillStyle = cone; g.beginPath(); g.moveTo(x - 90, -10); g.lineTo(x + 90, -10); g.lineTo(x + 620, H); g.lineTo(x - 620, H); g.closePath(); g.fill();
  const fl = g.createRadialGradient(x, H * .93, 10, x, H * .93, 700); fl.addColorStop(0, 'rgba(255,170,120,.22)'); fl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = fl; g.fillRect(0, H * .6, W, H * .4); g.restore();
  for (let i = 0; i < 40; i++) { const px = (hash(i) * W + t * 12 * (hash(i + 9) - .5) * 4) % W, py = (hash(i + 3) * H - t * 18 * hash(i + 5)) % H; g.fillStyle = `rgba(255,220,190,${.12 * hash(i + 1)})`; g.beginPath(); g.arc(px, (py + H) % H, 1.5 + 2 * hash(i + 2), 0, 7); g.fill(); }   // dust in the light
}
function card(x, y, w, h, rot, flip, face, { back_ = 'ERA', glow = 0 } = {}) {   // flip 0 = back, 1 = face
  const sx = Math.cos(flip * Math.PI); g.save(); g.translate(x, y); g.rotate(rot); g.scale(Math.abs(sx) + .001, 1);
  if (glow) { g.shadowColor = OR; g.shadowBlur = 60 * glow; } else { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 12; }
  rr(-w / 2, -h / 2, w, h, 18); g.fillStyle = sx > 0 ? '#1a1311' : '#f3f0e8'; g.fill(); g.shadowColor = 'transparent';
  if (sx > 0) { g.strokeStyle = OR; g.lineWidth = 4; rr(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 12); g.stroke(); for (let i = -6; i < 7; i++) { g.strokeStyle = 'rgba(255,90,31,.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-w / 2 + 12, i * 40); g.lineTo(w / 2 - 12, i * 40 + 60); g.stroke(); } wordmark(-38, 16, 42, 1); }
  else face(-w / 2, -h / 2, w, h);
  g.restore();
}
let EV = null;
async function render(t) {
  if (!EV) { EV = []; for (const c of C.CAPS) if (c.id !== 'd9') c.words.forEach((w, i) => { if (i === 0 || c.words.length < 7 || i % 2 === 0) EV.push(w.show); }); EV.push(S.d6 + 1.4, S.d6 + 2.2, S.d4 + 1.2, S.d4 + 2.0, S.d2b + 1.3, S.d2b + 2.3, S.d5fr + .8, S.d6 + .8, S.d6 + 3.0); }
  const pk = 1 + .03 * EV.reduce((a, x) => a + pulse(t, x, .28), 0); g.save(); g.translate(W / 2, H / 2); g.scale(pk, pk); g.translate(-W / 2, -H / 2);
  let sx = W / 2; spot(t, sx);
  if (t < S.d1) {                                                                // Pick anything. Say it out loud.
    IDEAS.forEach((s, i) => { const a = sm((t - .2 - i * .14) / .3) * .5, x = 160 + hash(i * 3.3) * (W - 320), y = 150 + hash(i * 7.1) * 650 + Math.sin(t + i) * 10; text(s, x, y, 30 + 14 * hash(i), { fam: 'Serif', al: 'center', col: CR, a }); });
    const p = W_('d0', /pick/i, 0), say = W_('d0', /say/i, 1.2);
    if (t > p) slam('Pick anything.', W / 2, 420, 150, t - p, { fam: 'Brico', col: CR });
    if (t > say) { const u = t - say; pill('●  LISTENING…', W / 2, 600, 30, { bg: 'rgba(255,90,31,.15)', fg: OR, k: back(u / .25) }); bars(W / 2 - 400, 720, 800, 160, t, { n: 50, fake: .8, col: OR, a: sm(u / .2) }); }
  } else if (t < S.d2) {                                                         // Don't tell me. I already know. (the prediction card)
    const u = t - S.d1, fl = eio((u - 1.15) / .4), k = back(u / .35, 1.2);
    text('MY PREDICTION', W / 2, 150, 30, { w: 700, fam: 'Mono', al: 'center', col: OR, tr: .3, a: sm(u / .3) });
    g.save(); g.translate(W / 2, 520); g.scale(k, k); g.translate(-W / 2, -520);
    card(W / 2, 520, 900, 560, -.03 + .03 * fl, fl, (x, y, w, h) => { text('you were thinking of…', x + 60, y + 110, 42, { fam: 'Serif', col: '#3a3731' }); const s = 'a giant glowing jellyfish over a city in the rain', n = Math.floor(cl((u - 1.5) / .9) * s.length);
      g.save(); g.font = 'italic 400 74px Serif'; g.fillStyle = '#12110F'; const words = s.slice(0, n).split(' '); let line = '', yy = y + 230; for (const wd of words) { if (g.measureText(line + wd).width > w - 120) { g.fillText(line, x + 60, yy); line = ''; yy += 86; } line += wd + ' '; } g.fillText(line, x + 60, yy); g.restore(); }, { glow: pulse(t, S.d1 + 1.4, .6) });
    g.restore();
  } else if (t < S.d2b) {                                                        // A jellyfish. Over a city. In the rain. (four cards flip)
    const u = t - S.d2, ws = C.CAPS.find(c => c.id === 'd2').words, fl = [ws[0].show, (ws.find(w => /over/i.test(w.w)) || ws[2]).show, (ws.find(w => /rain/i.test(w.w)) || ws[ws.length - 1]).show, (ws.find(w => /rain/i.test(w.w)) || ws[ws.length - 1]).show + .25];
    const imgs = ['h1', 'h0', 'h3', 'h2'], zz = 1 + .025 * u; g.save(); g.translate(W / 2, 520); g.scale(zz, zz); g.rotate(.015 * Math.sin(u * 2)); g.translate(-W / 2, -520);
    for (let i = 0; i < 4; i++) { const fu = eio((t - fl[i]) / .35), x = W / 2 + (i - 1.5) * 385, y = 520 + Math.abs(i - 1.5) * 30, rot = (i - 1.5) * .07, dealt = eo((u - i * .08) / .35);
      card(lerp(W / 2, x, dealt), y, 350, 504, rot * dealt, fu, (cx, cy, w, h) => { cover(IMG[imgs[i]], cx + 10, cy + 10, w - 20, h - 20, { r: 12, zoom: 1.1 }); }, { glow: i === 3 ? pulse(t, fl[3], .8) : 0 }); }
    g.restore();
  } else if (t < S.d3) {                                                         // Now watch it move.
    const u = t - S.d2b, gr = eio(u / .45), x = lerp(W / 2 + 1.5 * 385 - 175, 0, gr), y = lerp(520 - 252, 0, gr), w = lerp(350, W, gr), h = lerp(504, H, gr);
    if (gr < 1) { spot(t); cover(IMG.h2, x, y, w, h, { r: 18 * (1 - gr) }); } else { await demoVideo(t, S.d2b + .45, [0, 0, W, H], 'hero16', IMG.h2, { dur: S.d3 - S.d2b - .45, label: 'IT MOVES' }); vignette(.5); }
  } else if (t < S.d4) {                                                         // Raw footage? Snap. Edited. (the cloth)
    const sn = W_('d3', /snap/i, 1.0), R = [360, 150, 1200, 675]; await demoEdit(t, sn - .25, R, { wipeAt: .25 });
    if (t > sn - .25 && t < sn + .45) { const u = (t - sn + .25) / .7, cx = lerp(R[0] + R[2] + 300, R[0] - 300, eio(u)); g.save(); g.beginPath(); g.moveTo(cx - 260, R[1] - 120); g.quadraticCurveTo(cx + 60 * Math.sin(u * 9), R[1] + R[3] / 2, cx - 180, R[1] + R[3] + 120); g.lineTo(cx + 260, R[1] + R[3] + 120); g.quadraticCurveTo(cx + 380, R[1] + R[3] / 2, cx + 300, R[1] - 120); g.closePath();
      const cg = g.createLinearGradient(cx - 260, 0, cx + 300, 0); cg.addColorStop(0, DEEP); cg.addColorStop(.5, OR); cg.addColorStop(1, DEEP); g.fillStyle = cg; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 40; g.fill(); g.restore(); }
    if (t > sn) slam('SNAP.', W / 2, 80, 90, t - sn, { col: OR });
  } else if (t < S.d5) {                                                         // It needs a voice. Yours, if you like.
    const y = W_('d4', /yours/i, 1.3) - .1; if (t < y) demoVoiceover(t, S.d4, [310, 200, 1300, 520], 'Welcome to the show. Watch closely…', { voice: 'ERA · HOST' }); else demoClone(t, y, [310, 150, 1300, 640], { ref: 'your_voice.wav · 0:10', who: 'YOU' });
  } else if (t < S.d6) {                                                         // In any language.
    await demoDub(t, [160, 190, 1600, 720], [['ENGLISH', S.d5, 'In any language.'], ['ESPAÑOL', S.d5es, C.L.d5es.text], ['FRANÇAIS', S.d5fr, C.L.d5fr.text]], { title: 'SAME VOICE · ANY LANGUAGE', video: 'hero16', f0: 0 });
  } else if (t < S.d7) {                                                         // One long podcast. Ten clips. Nothing up my sleeve.
    await demoClips(t, S.d6 + .1, [140, 140, 1640, 840], { scan: 1.0, fly: 1.4 }); const sl = W_('d6', /sleeve/i, 3); if (t > sl - .3) pill('NOTHING UP MY SLEEVE ✦', W / 2, 90, 28, { k: back((t - sl + .3) / .25), fam: 'Inter', w: 800, tr: .03 });
  } else if (t < S.d8) {                                                         // Still think it's a trick?
    const u = t - S.d7, k = Math.floor(u / (C.BEAT * .5)), kinds = ['captions', 'brand', 'format', 'motion'], kd = kinds[k % 4];
    await demoRest(t, kd, S.d7 + k * C.BEAT * .5, [420, 170, 1080, 608], { step: 99 });
    slam('?', 1640, 520, 380, u, { col: OR, from: 2.2 });
  } else if (t < S.d9) {                                                         // It's not magic. It's Era.
    const u = t - S.d8, nm = W_('d8', /magic/i, .6), er = C.CAPS.find(c => c.id === 'd8').words.slice(-1)[0].show;
    spot(t, W / 2, 1.4); if (t > nm - .1) slam("It's not magic.", W / 2, 400, 120, t - nm + .1, { fam: 'Brico', col: CR });
    if (t > er - .05) { const v = t - er + .05; g.save(); g.translate(W / 2 - 230, 690); const k = back(v / .3, 2); g.scale(k, k); wordmark(0, 0, 220, 1); g.restore(); }
  } else {
    stage(t, 1); ctaCard(t, S.d9 + .3, { cy: 590, join: Lend('d9') + .25 }); footer(t, S.d9 + .4); toolTicker(t, S.d9 + .8, 950); wordmark(W / 2 - 80, 150, 84, sm((t - S.d9) / .3));
  }
  g.restore();
  captions(t, { y: 1015, size: 52, maxw: W * .7, fam: 'Brico', w: 800, skip: t < S.d1 ? [] : [] });
}
window.render = render; window.GRAIN = .05;
