// Film B "Hi. I'm Era.": the AI narrates as a character. An orange orb that reacts to its own voice, looks at what it makes,
// and performs each power straight at the camera. It never leaves the frame: big when it talks to you, small when it shows off.
'use strict';
let S; const IMG = {}; let ORBIMG = null;
window.filmBoot = async () => {
  S = {}; for (const k of Object.keys(C.L)) S[k] = Lon(k);
  for (const n of ['h0', 'h1', 'h2', 'h3']) IMG[n] = await still(n);
};
const wordAt = (id, re, d = 0) => { const w = C.CAPS.find(c => c.id === id).words.find(w => re.test(w.w)); return w ? w.show : Lon(id) + d; };
// ---------- the orb ----------
function orb(t, x, y, r, { look = [0, 0], wink = 0, gulp = 0, a = 1 } = {}) {
  if (a <= 0) return; const e = voe(t), br = 1 + .025 * Math.sin(t * 2.2) + .08 * e, R = r * br * (1 + .25 * gulp);
  g.save(); g.globalAlpha *= a;
  const gl = g.createRadialGradient(x, y, R * .5, x, y, R * 3.2); gl.addColorStop(0, `rgba(255,90,31,${.28 + .3 * e})`); gl.addColorStop(1, 'rgba(255,90,31,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, R * 3.2, 0, 7); g.fill();
  // the voice ring: 72 bars around the orb, each one a moment of the voice
  const n = 72; for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2 + t * .25, d = Math.abs(((i / n + .25) % 1) - .5) * 2, v = voe(t - d * .18) * (.6 + .4 * Math.sin(i * 1.7 + t * 3)) + .06 * (1 + Math.sin(i * .9 + t * 2));
    const r0 = R * 1.14, r1 = r0 + R * (.08 + .55 * v); g.strokeStyle = i % 3 ? 'rgba(255,122,69,.85)' : 'rgba(243,240,232,.7)'; g.lineWidth = Math.max(2, R * .035); g.lineCap = 'round'; g.beginPath(); g.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); g.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); g.stroke(); }
  g.save(); g.translate(x, y); g.scale(1 + .12 * gulp, 1 - .1 * gulp);
  if (ORBIMG) { const s = 2 * R / .87; g.drawImage(ORBIMG, -s / 2, -s / 2, s, s); }       // the 3D core (Blender loop, src/blender/orb.py)
  else { const core = g.createRadialGradient(-R * .3, -R * .35, R * .05, 0, 0, R); core.addColorStop(0, '#ffd2b8'); core.addColorStop(.35, '#ff7a45'); core.addColorStop(.8, OR); core.addColorStop(1, DEEP);
    g.fillStyle = core; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); }
  // the eye: a bright slit that looks at what Era is making, blinks, winks
  const blink = Math.max(wink, (t % 3.7) < .12 ? 1 - Math.abs((t % 3.7) - .06) / .06 : 0), ex = look[0] * R * .35, ey = look[1] * R * .3 - R * .08;
  g.fillStyle = 'rgba(255,248,240,.95)'; g.beginPath(); g.ellipse(ex, ey, R * .3, Math.max(R * .02, R * .1 * (1 - blink)), 0, 0, 7); g.fill();
  g.restore(); g.restore();
}
// orb placement per scene: [x, y, r, look]
function orbPose(t) {
  const P = [[0, [W / 2, 470, 190, [0, 0]]], [S.b1 - .1, [W / 2, 300, 120, [0, 1]]], [S.b2 - .05, [190, 170, 72, [1, .6]]], [S.b2b, [150, 140, 58, [1, .8]]],
    [S.b3 - .1, [1500, 470, 150, [-1, 0]]], [S.b3 + 1.35, [170, 160, 66, [1, .6]]], [S.b4 - .1, [W / 2, 150, 78, [0, 1]]], [S.b5 - .1, [400, 520, 165, [1, 0]]],
    [S.b6 - .1, [1760, 150, 66, [-1, .6]]], [S.b7 - .1, [200, 170, 70, [1, .5]]], [wordAt('b7', /welcome/i, 4) - .12, [W / 2, 520, 200, [0, 0]]], [S.b8 - .1, [W / 2, 150, 78, [0, 1]]]];
  let i = 0; for (let j = 0; j < P.length; j++) if (t >= P[j][0]) i = j; const [t1, p1] = P[i], p0 = i ? P[i - 1][1] : p1, u = eio((t - t1) / .42);
  return [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u), lerp(p0[2], p1[2], u), [lerp(p0[3][0], p1[3][0], u), lerp(p0[3][1], p1[3][1], u)]];
}
function dark(t) { g.fillStyle = '#070605'; g.fillRect(0, 0, W, H); const [x, y] = orbPose(t), gl = g.createRadialGradient(x, y, 0, x, y, W * .8); gl.addColorStop(0, 'rgba(60,28,14,.55)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.save(); g.strokeStyle = 'rgba(243,240,232,.03)'; g.lineWidth = 1; for (let i = 1; i < 9; i++) { g.beginPath(); g.arc(x, y, i * 150 + (t * 40) % 150, 0, 7); g.stroke(); } g.restore(); }
// ---------- scenes ----------
let EV = null;
async function render(t) {
  if (!EV) { EV = []; for (const c of C.CAPS) if (c.id !== 'b8') c.words.forEach((w, i) => { if (i === 0 || i % 2 === 0) EV.push(w.show); }); EV.push(S.b5 + .5, S.b5 + 1.8, S.b5 + 2.6, S.b6 + 1.6, S.b6 + 2.3, S.b6 + 3.1, S.b2b + 1.2, S.b2b + 2.2, S.b3 + 1.35, S.b3 + 2.2, S.b3 + 3.0); }
  const pk = 1 + .03 * EV.reduce((a, x) => a + pulse(t, x, .28), 0); g.save(); g.translate(W / 2, H / 2); g.scale(pk, pk); g.translate(-W / 2, -H / 2);
  try { ORBIMG = await load(`frames/orbB/${String(Math.floor(t * 30) % 60).padStart(4, '0')}.png`); } catch (e) { ORBIMG = null; }
  dark(t); let [ox, oy, or_, look] = orbPose(t), wink = 0, gulp = 0, orbOnTop = true;
  if (t < S.b1) {                                                                         // Hi. I'm Era.
    const born = eo5(t / .6); or_ *= born; 
    if (t < .5) { g.fillStyle = OR; g.beginPath(); g.arc(W / 2, 470, 8 + 30 * eo(t / .5), 0, 7); g.fill(); }
  } else if (t < S.b2) {                                                                  // Give me one sentence.
    const u = t - S.b1, ext = eo((u - .15) / .45); g.save(); g.strokeStyle = 'rgba(255,90,31,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(W / 2, 300 + 130); g.lineTo(W / 2, lerp(430, 600, ext)); g.stroke(); g.restore();
    promptBar(t, W / 2, 660, lerp(120, 1300, ext), 'a giant glowing jellyfish over a rainy city', cl((u - .55) / 1.1) * 43, { chip: 'PROMPT', h: 110, fs: 38, glow: .3, a: sm(u / .2) });
    text('ONE SENTENCE', W / 2, 790, 26, { w: 700, fam: 'Mono', al: 'center', col: OR, tr: .2, a: sm((u - .4) / .3) });
  } else if (t < S.b2b) {                                                                 // Watch.
    const z = demoImage(t, S.b2 - .45, [300, 90, 1420, 860], ['h2', 'h0', 'h1', 'h3'].map(n => IMG[n]), 'a giant glowing jellyfish over a rainy city', { typeDur: .3, pick: Lend('b2') - S.b2 + 1.0 });
    if (t - S.b2 < .25) { g.fillStyle = `rgba(255,200,170,${.4 * (1 - (t - S.b2) / .25)})`; g.fillRect(0, 0, W, H); }
  } else if (t < S.b3) {                                                                  // And, action.
    await demoVideo(t, S.b2b, [0, 0, W, H], 'hero16', IMG.h2, { dur: S.b3 - S.b2b, label: 'IMAGE → VIDEO · ERA' }); vignette(.4);
    const ac = wordAt('b2b', /action/i, .6); if (t > ac) { const u = t - ac; g.save(); g.translate(W / 2, 220); g.rotate(-.06); slam('ACTION.', 0, 0, 150, u, { col: CR }); g.restore(); }
  } else if (t < S.b4) {                                                                  // raw footage? hand it over -> the edit
    const u = t - S.b3, R0 = [260, 160, 1400, 788];
    if (u < 1.35) { const fly = eio((u - .8) / .5), cx = lerp(560, ox, fly), cy = lerp(500, oy, fly), k = lerp(1, .05, fly), im = await seq('raw', 30 + u * 25), cw = 760, ch = 428;
      g.save(); g.translate(cx, cy); g.rotate(lerp(-.05, .8, fly)); g.scale(k * back(u / .3, 1.2), k * back(u / .3, 1.2)); panel(-cw / 2, -ch / 2, cw, ch, 20); cover(im, -cw / 2, -ch / 2, cw, ch, { r: 20 }); g.fillStyle = 'rgba(70,70,70,.25)'; rr(-cw / 2, -ch / 2, cw, ch, 20); g.fill();
      pill('RAW · 14 MIN · UNEDITED', 0, -ch / 2 - 34, 22, { bg: 'rgba(14,12,10,.85)', fg: CR, icon: 'dot' }); g.restore(); gulp = pulse(t, S.b3 + 1.3, .35) * 1.2; }
    else { await demoEdit(t, S.b3 + 1.35, R0, { wipeAt: .2 }); }
  } else if (t < S.b5) {                                                                  // French? Done. (+ the dub lines)
    await demoDub(t, [160, 250, 1600, 720], [['ENGLISH', S.b4, 'Want it in French? Done.'], ['FRANÇAIS', S.b4fr, C.L.b4fr.text], ['ESPAÑOL', S.b4es, C.L.b4es.text]], { title: 'ERA · ONE VOICE · EVERY LANGUAGE', video: 'graded', f0: 0 });
  } else if (t < S.b6) {                                                                  // Need a voice? Give me ten seconds of yours.
    demoClone(t, S.b5 + .5, [760, 160, 1020, 700], { ref: 'your_voice.wav · 0:10', who: 'YOU' });
  } else if (t < S.b7) {                                                                  // One long video? I found your ten best moments.
    await demoClips(t, S.b6 + .1, [140, 160, 1640, 820], { scan: 1.1, fly: 1.6 });
    const xu = t - (S.b6 + 2.3); if (xu > 0) pill('+5 MORE  ·  10 BEST MOMENTS', W / 2, 120, 28, { k: back(xu / .25), fam: 'Inter', w: 800, tr: .03 });
  } else if (t < S.b8) {                                                                  // Captions. Motion. Your brand. Every format. You're welcome.
    const ws = C.CAPS.find(c => c.id === 'b7').words, st = [S.b7, ws.find(w => /motion/i.test(w.w)).show, ws.find(w => /brand/i.test(w.w)).show, ws.find(w => /every/i.test(w.w)).show], wel = wordAt('b7', /welcome/i, 4) - .12;
    let k = 0; for (let i = 0; i < 4; i++) if (t >= st[i] - .05) k = i;
    if (t < wel) { await demoRest(t, ['captions', 'motion', 'brand', 'format'][k], st[k] - .05, [420, 170, 1180, 664], { step: C.BEAT * .5 }); slam(['CAPTIONS', 'MOTION', 'YOUR BRAND', 'EVERY FORMAT'][k], W / 2, 100, 74, t - st[k] + .05); }
    else { const u = t - wel; wink = u > .3 && u < .75 ? Math.sin((u - .3) / .45 * Math.PI) : 0; text('✦', ox + 260, oy - 200, 60, { al: 'center', col: OR, a: wink }); }
  } else {                                                                                // CTA
    ctaCard(t, S.b8 + .35, { cy: 600, join: Lend('b8') + .25 }); footer(t, S.b8 + .4); toolTicker(t, S.b8 + .8, 950);
    const ns = wordAt('b8', /not/i, 0); text("I'M NOT PUBLIC YET.", W / 2, 290, 30, { w: 700, fam: 'Mono', al: 'center', col: 'rgba(243,240,232,.75)', tr: .14, a: sm((t - ns) / .2) * (1 - sm((t - S.b8 - 1.4) / .3)) });
  }
  orb(t, ox, oy, or_, { look, wink, gulp });
  g.restore();
  // captions: under the orb while it is the centre of attention, at the bottom when it shows off
  const big = or_ > 140; captions(t, big ? { y: Math.min(1000, oy + or_ * 1.75 + 40), x0: cl(ox, 360, W - 520), size: 56, maxw: ox < 700 ? 620 : 900, fam: 'Brico', w: 800 } : { y: 1025, size: 48, maxw: W * .66, fam: 'Brico', w: 800 });
  if (t > S.b1 - .2 && t < S.b8) wordmark(1700, 1040, 34, .7 * sm((t - S.b1) / .3));
}
window.render = render; window.GRAIN = .04;
