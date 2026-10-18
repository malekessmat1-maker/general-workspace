// era.js: "The Tangle", a 30-second film for Era AI (see STORYBOARD.md).
//   A 0–7     Clawd fights a grey tangle of film strip, slumps, sees an orange glow, scoops the tangle up. Whip pan.
//   B 7–15.5  The Era chip. Clawd throws the tangle into its slot; the chip gulps and works; push into the core.
//   C 15.5–24.5 The finished film plays on a screen; Clawd is delighted. Brush wipe.
//   D 24.5–30 "era" lands over a neat film strip; Clawd waves. Iris out.
(() => {
  const C = {
    char: '#12110F', char2: '#1C1A17', char3: '#24211D', grey1: '#3A3731', grey2: '#5E5A52', grey3: '#8C867A',
    cream: '#F3F0E8', orange: '#FF5A1F', orangeDk: '#B8340A', orangeLt: '#FF9B63', red: '#E0412F', blue: '#4F7BFF', black: '#0A0A0A'
  };
  const OUTL = C.black;

  // ---------- set pieces ----------
  // The flat wall, its faint brand grid and the floor are cached once per floor height as one image (software GL makes
  // dozens of brush strokes per frame too slow). The grid lines are hand-wobbled; the floor edge is still painted live.
  const BGC = {};
  function roomBg(G) {
    if (BGC[G]) return BGC[G];
    const s = .5, g = createGraphics((W + 3600) * s, (H + 1200) * s); g.pixelDensity(1);
    const c = g.drawingContext, rnd = lcg(G), X = x => (x + 1800) * s, Y = y => (y + 600) * s;
    c.fillStyle = '#171513'; c.fillRect(0, 0, g.width, g.height);
    c.strokeStyle = 'rgba(70,64,56,.35)'; c.lineWidth = 1;
    for (let i = -15; i < 31; i++) { c.beginPath(); c.moveTo(X(i * 120), Y(-600)); c.quadraticCurveTo(X(i * 120 + (rnd() - .5) * 8), Y(G / 2), X(i * 120 + (rnd() - .5) * 4), Y(G - 30)); c.stroke(); }
    for (let y = -600 + 60; y < G - 40; y += 120) { c.beginPath(); c.moveTo(X(-1800), Y(y)); c.quadraticCurveTo(X(W / 2), Y(y + (rnd() - .5) * 8), X(W + 1800), Y(y + (rnd() - .5) * 4)); c.stroke(); }
    c.fillStyle = '#211E1A'; c.fillRect(0, Y(G - 30), g.width, g.height);
    return (BGC[G] = g);
  }
  function room(t, G, glowRight = 0) {
    image(roomBg(G), -1800, -600, W + 3600, H + 1200);
    boilSeed('floor');
    inkLine([[-1700, G - 30], [W / 2, G - 34], [W + 1700, G - 28]], 1, C.grey1, 'ink', .3);
    if (glowRight > 0) glow(W + 120, G - 300, 700 + 120 * glowRight, C.orange, glowRight);
  }

  // A film strip along a path: one ribbon, frames along its centre, sprocket marks on its edges.
  function filmPath(P, w, o = {}) {
    const base = o.base || C.grey2, frame = o.frame || C.grey3, cols = o.cols;
    paint(ribbon(P, w, w), { wash: base, ink: OUTL, sw: o.sw ?? .8 });
    const Cv = through(P, 4);
    let acc = 0, idx = 0, step = o.step || w * 1.25;
    for (let i = 1; i < Cv.length - 1; i++) {
      const a = Cv[i - 1], b = Cv[i + 1], d = Math.hypot(Cv[i][0] - Cv[i - 1][0], Cv[i][1] - Cv[i - 1][1]);
      acc += d; if (acc < step) continue; acc = 0;
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      push(); translate(Cv[i][0], Cv[i][1]); rotate(ang);
      paint(rectPts(-w * .36, -w * .26, w * .72, w * .52, w * .03), { wash: cols ? cols[idx % cols.length] : frame, ink: null });
      if (o.sprockets) for (const s of [-1, 1]) paint(rectPts(-w * .08, s * w * .4 - w * .05, w * .16, w * .1), { wash: C.cream, washOp: 200, ink: null });
      pop(); idx++;
    }
  }

  // The tangle: a knot of grey film-strip loops. pull = [x, y, k] drags one loop toward a point.
  function tangle(cx, cy, s, t, pull = null) {
    for (let i = 0; i < 7; i++) {
      boilSeed('tangle' + i);
      const a0 = hash(i * 3.1) * TAU, sweep = 2.4 + 1.4 * hash(i * 5.7), R = s * (.32 + .3 * hash(i * 7.3));
      const ox = (hash(i * 9.1) - .5) * s * .55, oy = (hash(i * 4.4) - .5) * s * .35, P = [];
      for (let k = 0; k <= 9; k++) {
        const kk = k / 9, a = a0 + sweep * kk, r = R * (1 + .14 * Math.sin(kk * 7 + i + t * 1.5));
        let x = cx + ox + Math.cos(a) * r * 1.3, y = cy + oy + Math.sin(a) * r * .8;
        if (pull && i === 2) { const w = kk * kk * pull[2]; x = lerp(x, pull[0], w); y = lerp(y, pull[1], w); }
        P.push([x, y]);
      }
      filmPath(P, s * .14, { sw: clamp(s / 200, .45, .9) });
    }
  }

  // The neat film strip: straight, with orange / red / blue frames (the brand's three motion types).
  function neatStrip(x0, y0, len, h, t, wave = 10) {
    if (len < 20) return;
    const P = []; for (let k = 0; k <= 10; k++) { const x = x0 + len * k / 10; P.push([x, y0 + wave * Math.sin(x * .006 + t * 2)]); }
    filmPath(P, h, { base: C.char3, cols: [C.orange, C.red, C.blue, C.orange, C.cream], step: h * 1.15, sprockets: true, sw: .9 });
  }

  // a dot of light travelling along a wire
  function pathAt(Cv, k) {
    let L = 0; const seg = []; for (let i = 1; i < Cv.length; i++) { const d = Math.hypot(Cv[i][0] - Cv[i - 1][0], Cv[i][1] - Cv[i - 1][1]); seg.push(d); L += d; }
    let want = clamp(k) * L;
    for (let i = 0; i < seg.length; i++) { if (want <= seg[i]) { const f = want / (seg[i] || 1); return [lerp(Cv[i][0], Cv[i + 1][0], f), lerp(Cv[i][1], Cv[i + 1][1], f)]; } want -= seg[i]; }
    return Cv[Cv.length - 1];
  }
  function wire(P, key, t, dots = 0, speed = .3, sz = 1) {
    boilSeed('wire' + key);
    const Cv = through(P, 6);
    inkLine(P, 1.3, C.grey1, 'ink', .5);
    for (let i = 0; i < dots; i++) {
      const k = frac(t * speed + i / dots + hash(key.length + i)), [x, y] = pathAt(Cv, k);
      glow(x, y, 34 * sz, C.orange, .9);
      paint(ellPts(x, y, 6 * sz, 6 * sz, 10), { wash: C.orangeLt, ink: null });
    }
  }

  // The Era chip: a giant rounded chip standing on its pins, a slot on top, a glowing orange core.
  // o: sq (squash), core (0..1 brightness), straight (0..1: the squiggle in the core straightens), flare
  const CHIP = { cx: 1440, top: 330, w: 520, h: 500 };
  function chip(t, G, o = {}) {
    const { cx, top, w, h } = CHIP, bot = top + h, sq = o.sq || 0, core = o.core ?? .6;
    push(); translate(cx, G); scale(1 + sq * .5, 1 - sq); translate(-cx, -G);
    boilSeed('chip pins');
    for (let i = 0; i < 5; i++) { const x = cx - w * .36 + i * w * .18; paint(rectPts(x - 14, bot - 6, 28, G - bot + 6, 1.5), { wash: C.grey2, ink: OUTL, sw: .8 }); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = top + h * (.3 + i * .2); paint(rectPts(s < 0 ? cx - w / 2 - 34 : cx + w / 2 - 4, y - 12, 38, 24, 1.5), { wash: C.grey2, ink: OUTL, sw: .8 }); }
    boilSeed('chip body');
    paint(rrPts(cx - w / 2, top, w, h, 60, 2), { wash: C.char3, ink: OUTL, sw: 1.3 });
    paint(rrPts(cx - w / 2 + 18, top + 18, w - 36, h - 36, 46, 2), { wash: '#2C2925', ink: null });
    // slot
    paint(ellPts(cx, top + 4, 130, 26, 24, 1.5), { wash: C.black, ink: C.grey2, sw: .9 });
    glow(cx, top + 8, 120, C.orange, .35 + .6 * core);
    // core
    const k = core + .15 * pulse(t, 4) * (o.working || 0), cw = w * .56, ch = h * .5, cy = top + h * .52;
    glow(cx, cy, 260 + 160 * k + 300 * (o.flare || 0), C.orange, .5 + .5 * clamp(k));
    boilSeed('chip core');
    paint(rrPts(cx - cw / 2, cy - ch / 2, cw, ch, 34, 2), { wash: mixCol(C.orangeDk, C.orange, clamp(k)), ink: OUTL, sw: 1 });
    paint(rrPts(cx - cw / 2 + 22, cy - ch / 2 + 22, cw - 44, ch - 44, 22, 2), { wash: mixCol(C.orange, C.orangeLt, clamp(k - .3)), ink: null });
    glow(cx, cy, 140 + 80 * k, '#FFB37A', .5 * clamp(k));
    // the squiggle inside the core: a tangle straightening into a clean line
    boilSeed('chip squiggle');
    const st = o.straight ?? 0, Q = [];
    for (let i = 0; i <= 16; i++) { const f = i / 16, x = cx - cw * .36 + cw * .72 * f; Q.push([x, cy + (1 - st) * (40 * Math.sin(f * 19 + t * 3) + 22 * Math.sin(f * 41 - t * 2)) * Math.sin(f * Math.PI)]); }
    if ((o.flare || 0) < .4) inkLine(Q, 2.2, C.cream, 'ink', .6);
    // corner notch, like a chip's pin-1 mark
    paint(ellPts(cx - w / 2 + 52, top + 52, 11, 11, 12), { wash: C.orange, ink: null });
    pop();
  }

  // whip-pan streaks (screen space): k 0..1 strength, dir +1 = moving right
  function streaks(k, key) {
    if (k <= .02) return;
    for (let i = 0; i < 18; i++) {
      boilSeed(key + i);
      const y = hash(i * 3.3) * H, len = (300 + 700 * hash(i * 1.9)) * k, x = hash(i * 7.7 + Math.floor(T * 24)) * W;
      inkLine([[x - len / 2, y], [x + len / 2, y + jit(3)]], .8 + 1.2 * k * hash(i), i % 4 === 0 ? C.orangeDk : i % 2 ? C.grey2 : C.grey1, 'inkfine', 0);
    }
  }

  const headTop = (G, u, cl) => G + (cl.dy || 0) * u - 8 * u * (1 - (cl.sq || 0));

  // ---------- A: the tangle ----------
  function shotA(t, lt, dur) {
    const G = 870, u = 26, x0 = 760, TX = 1065, TY = 805, TS = 170;
    const tTug1 = 1.5, tTug2 = 2.45, tSad = 3.3, tGlow = 4.25, tLook = 4.55, tIdea = 5.25, tLift = 5.6, tHold = 6.0, tTurn = 6.15, tGo = 6.35;
    const whip = easeIn(seg(lt, 6.55, dur));
    camBegin(lerp(910, 910 + 1500, whip), 640 - 20 * seg(lt, 0, 6), lerp(1.12, 1.2, ease(seg(lt, 0, 6))));
    const glowK = seg(lt, tGlow, tGlow + .4) * (.75 + .25 * Math.sin((lt - tGlow) * 5));
    room(t, G, glowK);
    // floor lamp at the left
    boilSeed('lamp');
    inkLine([[330, G - 20], [332, 470], [380, 380]], 2.2, C.grey2, 'ink', .4);
    paint(ellPts(330, G - 22, 60, 12, 16), { wash: C.grey1, ink: OUTL, sw: .8 });
    glow(410, 420, 330, '#FFD8A8', .55);
    paint([[350, 340], [460, 340], [500, 420], [320, 420]], { wash: C.grey2, ink: OUTL, sw: 1 });

    // Clawd
    const mood = emotions(lt, [[0, 'bored', { lookX: .6, lookY: .5 }], [1.25, 'confused'], [2.35, 'angry', { emote: 'scribble' }], [tSad, 'sad'],
      [tLook, 'surprised', { lookX: 1 }], [tIdea, 'idea'], [tHold + .05, 'determined']], { take: .8 });
    let pose = {}, x = x0, tug = 0;
    const tugK = t0 => { const a = lt - t0; if (a < 0 || a > .9) return { arm: -.2, pull: 0, lean: 0 };
      const reach = ease(seg(a, 0, .18)), pull = ease(seg(a, .2, .45)) * (1 - ease(seg(a, .55, .75)));
      return { arm: lerp(-.2, 0, reach) * (1 - ease(seg(a, .7, .9))) + (a > .7 ? -.2 * ease(seg(a, .7, .9)) : 0), pull, lean: -.16 * pull + .05 * spring(lt, t0 + .6, 7, 20) }; };
    if (lt < 1.2) pose = {};
    else if (lt < tLook - .1) {
      const g1 = tugK(tTug1), g2 = tugK(tTug2), g = lt < tTug2 ? g1 : g2;
      tug = g.pull;
      pose = { ...turn(lt, 1.2, 1.35, 0, .125), aR: lt < tSad ? g.arm : mood.aR, rot: (mood.rot || 0) * .3 + g.lean };
    } else if (lt < tLift) pose = turn(lt, tLook - .1, tLook + .05, .125, 0);
    else if (lt < tTurn) { const up = backOut(seg(lt, tLift, tHold)); pose = { aL: lerp(mood.aL ?? .2, 1.45, up), aR: lerp(mood.aR ?? .2, 1.45, up), sq: .15 * (1 - ease(seg(lt, tLift, tLift + .15))) * (lt < tLift + .15 ? 1 : 0) }; }
    else {
      const go = easeIn(seg(lt, tGo, dur)), d = go * 700;
      x = x0 + d;
      pose = lt < tGo ? { ...turn(lt, tTurn, tGo, 0, .25), aL: 1.45, aR: 1.45 } : { view: 'side', walk: d / (3 * u), aL: 1.5, dy: -Math.abs(Math.sin(d / (3 * u) * Math.PI)) * .6, smear: .6 * seg(lt, 6.6, dur), smearDir: -1 };
    }
    const cl = { ...mood, ...pose, sq: (mood.sq || 0) + (pose.sq || 0), dy: (mood.dy || 0) + (pose.dy || 0) };
    if (lt >= tLift) { cl.aL = pose.aL; cl.aR = pose.aR; }

    // the tangle: on the floor, tugged, then lifted overhead and carried
    const hand = (() => { const r = cl.rot || 0, ax = 7.1 * u, ay = -4.5 * u; return [x + ax * Math.cos(r) - ay * Math.sin(r), G + (cl.dy || 0) * u + ax * Math.sin(r) + ay * Math.cos(r)]; })();
    const drawTangle = () => {
      if (lt < tLift) {
        const pulling = lt > 1.4 && lt < tSad;
        const sx = TX - 18 * tug, ss = TS * (1 + .03 * Math.sin(lt * 2));
        tangle(sx, TY, ss, t, pulling ? [hand[0], hand[1], .25 + .75 * clamp(tug * 1.3 + .3)] : null);
      } else {
        const top = headTop(G, u, cl), over = [x, top - 80], k = easeOut(seg(lt, tLift, tHold));
        const p = arcPt([TX, TY], over, 120, k);
        tangle(p[0], p[1], lerp(TS, 125, k), t);
      }
    };
    if (lt >= tLift && lt < tHold) { clawd(x, G, u, cl); drawTangle(); }
    else if (lt >= tHold) { clawd(x, G, u, cl); drawTangle(); }
    else { clawd(x, G, u, cl); drawTangle(); }
    const eye = toScreen(x0, G - 4 * u);
    camEnd();
    boilSeed('fx');
    streaks(seg(lt, 6.6, dur), 'sa');
    if (lt < 1.1) iris(...eye, lerp(0, 1500, easeIn(lt / 1.1)), C.black);
  }

  // ---------- B: the Era chip ----------
  function shotB(t, lt, dur) {
    const G = 880, u = 27;
    const tStop = 1.6, tLookUp = 1.75, tDet = 2.35, tWind = 2.7, tThrow = 3.3, tSlot = 4.15, tGulp = 4.2, tWork = 5.2, tFlare = 7.4;
    const arrive = easeOut(seg(lt, 0, .5));
    const push_ = easeIn(seg(lt, tFlare + .3, dur)), zoom = lerp(kf(lt, [[0, 1.12], [tThrow, 1.15], [tGulp, 1.12], [tFlare, 1.16]]), 9, push_);
    const coreC = [CHIP.cx, CHIP.top + CHIP.h * .52];
    const sh = lt > tGulp ? shakeXY(t, 8 * Math.exp(-(lt - tGulp) * 6)) : [0, 0];
    camBegin(lerp(lerp(1050 - 1300, 1050, arrive) + 12 * Math.sin(lt * .7), coreC[0], ease(push_)) + sh[0], lerp(600, coreC[1], ease(push_)) + sh[1], zoom);
    room(t, G, 0);
    const working = seg(lt, tGulp, tWork), fast = lt > tGulp;
    // wires: inputs from the left (behind Clawd), outputs to the right
    const { cx, top, w, h } = CHIP;
    for (let i = 0; i < 3; i++) {
      const y = top + h * (.3 + i * .2), x = cx - w / 2 - 30;
      wire([[x, y], [x - 70 - i * 25, y + 10], [x - 140 - i * 40, G - 50 + i * 12], [x - 600, G - 44 + i * 14], [-600, G - 40 + i * 16]], 'in' + i, lt, fast ? 0 : 2, -.18);
      const xr = cx + w / 2 + 30;
      wire([[xr, y], [xr + 80, y - 20 + i * 15], [xr + 200, y - 120 + i * 90], [W + 600, y - 200 + i * 140]], 'out' + i, lt, fast ? 4 : 1, fast ? .5 + .1 * i : .12, fast ? 1.2 : .8);
    }
    const sq = lt > tGulp ? .14 * Math.exp(-(lt - tGulp) * 5) * Math.cos((lt - tGulp) * 16) + (lt < tGulp + .1 ? .1 : 0) : 0;
    const chipO = { sq, core: .45 + .4 * working + .3 * seg(lt, tFlare, dur), working: fast ? 1 : 0, straight: ease(seg(lt, tWork + .2, tFlare - .2)), flare: ease(seg(lt, tFlare, dur)) };

    // Clawd
    const walk = stroll(lt, -.2, tStop, 40, 720, u);
    let x = walk.x;
    const mood = emotions(lt, [[0, 'determined'], [tLookUp, 'nervous', { lookX: .9, lookY: -.9 }], [tDet, 'determined', { lookX: .8, lookY: -.6 }],
      [tGulp + .05, 'surprised', { lookX: .9, lookY: -.5 }], [tWork, 'hopeful', { lookX: .9, lookY: -.4 }], [tFlare - .2, 'starstruck']]);
    let pose;
    const back = lt > tGulp ? -1.6 * easeOut(seg(lt, tGulp + .05, tGulp + .4)) : 0;
    if (lt < tStop) pose = { view: 'side', walk: walk.walk * 1.4, dy: walk.dy, aL: 1.5 };
    else if (lt < tWind) pose = { ...turn(lt, tStop, tStop + .15, .25, .125), aL: 1.45, aR: 1.45 };
    else if (lt < tThrow) { const wd = ease(seg(lt, tWind, tThrow - .08)); pose = { view: 'q', aL: 1.45 + .2 * wd, aR: 1.45 + .2 * wd, sq: .2 * wd, rot: -.12 * wd }; }
    else { const a = lt - tThrow, arms = 1.5 - 1.1 * ease(seg(a, .4, 1.0)); pose = { view: 'q', aL: arms, aR: arms, sq: -.2 * Math.exp(-a * 7) * Math.cos(a * 16), rot: .14 * Math.exp(-a * 4), dx: back }; }
    const cl = { ...mood, ...pose, sq: (mood.sq || 0) + (pose.sq || 0), dy: (mood.dy || 0) * (lt < tStop ? .3 : 1) + (pose.dy || 0) };
    if (lt < tThrow + .9) { cl.aL = pose.aL; if (pose.aR != null) cl.aR = pose.aR; }
    if (lt > tWork) cl.rot = (cl.rot || 0) + .08 * ease(seg(lt, tWork, tWork + .5));

    // the tangle: carried overhead, thrown on an arc into the slot
    const over = [x + (cl.dx || 0) * u, headTop(G, u, cl) - 78], slot = [cx, top - 10];
    let tg = null;
    if (lt < tThrow) tg = { p: [over[0], over[1] + 10 * ease(seg(lt, tWind, tThrow))], s: 120 };
    else if (lt < tSlot + .15) {
      const k = seg(lt, tThrow, tSlot), p = k < 1 ? arcPt([x, over[1]], slot, 170, easeOut(k * .9 + .1 * k * k)) : [slot[0], slot[1] + 80 * seg(lt, tSlot, tSlot + .15)];
      tg = { p, s: lerp(120, 95, k), behind: k >= .97 };
    }
    if (tg && tg.behind) tangle(tg.p[0], tg.p[1], tg.s, t);
    chip(t, G, chipO);
    clawd(x, G, u, cl);
    if (tg && !tg.behind) tangle(tg.p[0], tg.p[1], tg.s, t);
    if (lt > tGulp && lt < tGulp + .8) glow(cx, top, 700, '#FFB37A', 1.2 * Math.exp(-(lt - tGulp) * 5));
    camEnd();
    boilSeed('fx');
    streaks(1 - seg(lt, 0, .45), 'sb');
    if (lt > dur - .3) flash(easeIn(seg(lt, dur - .3, dur - .04)), '#FFB98A');
  }

  // ---------- C: the film ----------
  const SCR = { x: 700, y: 120, w: 1120, h: 630 };
  function screenContent(t, lt) {
    const { x, y, w, h } = SCR, ix = x + 26, iy = y + 26, iw = w - 52, ih = h - 52;
    boilSeed('scr bg');
    if (lt < 3.6) {
      paint(rectPts(ix, iy, iw, ih), { wash: C.char2, ink: null });
      // the timeline track
      const ty = iy + ih * .62;
      boilSeed('scr track');
      paint(rectPts(ix + 40, ty - 6, iw - 80, 12), { wash: C.grey1, ink: null });
      const cols = [C.orange, C.red, C.blue], cw = 300, gap = 14, x0 = ix + (iw - 3 * cw - 2 * gap) / 2;
      for (let i = 0; i < 3; i++) {
        const t0 = 1.0 + i * .6, k = backOut(seg(lt, t0, t0 + .45));
        if (k <= 0) continue;
        const cxp = lerp(ix + iw + 200, x0 + i * (cw + gap), k), cy = ty - 95 + 30 * (1 - k) * Math.sin(i + 1);
        boilSeed('clip' + i);
        if (cxp > ix + iw - 10) continue;
        const ww = Math.min(cw, ix + iw - 10 - cxp);
        paint(rrPts(cxp, cy, ww, 190, 18, 1), { wash: cols[i], ink: OUTL, sw: .9 });
        if (ww > 120) {   // a tiny picture in each clip: sun and hill
          paint(ellPts(cxp + ww * .3, cy + 70, 22, 22, 14), { wash: C.cream, ink: null });
          paint([[cxp + 20, cy + 170], [cxp + ww * .45, cy + 100], [cxp + ww - 20, cy + 170]], { wash: mixCol(cols[i], C.black, .45), ink: null });
          for (let s = 0; s < 6; s++) for (const yy of [cy + 10, cy + 172]) paint(rectPts(cxp + 22 + s * (ww - 44) / 5.3, yy, 12, 8), { wash: C.cream, washOp: 210, ink: null });
        }
      }
      // playhead
      if (lt > 2.7) {
        const px = lerp(x0 - 20, x0 + 3 * cw + 2 * gap + 20, ease(seg(lt, 2.7, 3.4)));
        boilSeed('playhead');
        inkLine([[px, iy + 40], [px, ty + 60]], 2, C.orange, 'ink', 0);
        paint(ellPts(px, iy + 40, 14, 14, 12), { wash: C.orange, ink: null });
        glow(px, iy + 40, 60, C.orange, .8);
      }
    }
    if (lt > 3.3) {
      // the finished film: an orange sunrise over charcoal hills, a little Clawd hopping, a caption bar, brand corners
      const fk = seg(lt, 3.3, 3.75), right = ix + iw * ease(fk);
      if (right - ix > 10) {
        const L = ix, R = right;
        boilSeed('film sky');
        paint(rectPts(L, iy, R - L, ih), { wash: C.orange, ink: null });
        paint(rectPts(L, iy + ih * .35, R - L, ih * .65), { wash: '#FF7A3D', ink: null });
        if (fk >= 1) {
          const sunY = lerp(iy + ih * .85, iy + ih * .38, easeOut(seg(lt, 3.6, 5.2))), sx = ix + iw * .62;
          glow(sx, sunY, 220, '#FFE0B0', .9);
          boilSeed('film sun');
          paint(ellPts(sx, sunY, 70, 70, 26, 1), { wash: '#FFE6C2', ink: null });
          const hillPts = (base, amp, ph) => { const P = []; for (let k = 0; k <= 14; k++) { const xx = ix + iw * k / 14; P.push([xx, iy + ih * base - amp * Math.sin(k * .7 + ph)]); } P.push([ix + iw, iy + ih], [ix, iy + ih]); return P; };
          boilSeed('film hill1'); paint(hillPts(.66, 40, 1), { wash: C.grey1, ink: null });
          boilSeed('film hill2'); paint(hillPts(.8, 28, 3), { wash: C.char3, ink: null });
          // mini Clawd hopping across
          const mx = lerp(ix + 120, ix + iw * .45, ease(seg(lt, 3.9, 6.5))), hop = Math.abs(Math.sin((lt - 3.9) * Math.PI * 2.4));
          clawd(mx, iy + ih * .8 - 20, 9, { ...feel('happy', t), view: lt < 6.5 ? 'q' : 'front', dy: -3 * hop * (lt < 6.5 ? 1 : 0), walk: lt < 6.5 ? (lt - 3.9) * 2 : null, boilKey: 'mini', noShadow: true, swMul: .8 });
          // caption bar
          const ck = backOut(seg(lt, 4.9, 5.25));
          if (ck > 0) {
            boilSeed('caption');
            const bw = 420 * ck, bx = ix + iw / 2 - bw / 2, by = iy + ih - 92;
            paint(rrPts(bx, by, bw, 56, 26, 1), { wash: C.cream, ink: OUTL, sw: .8 });
            if (ck > .8) [[.1, .3], [.36, .62], [.68, .9]].forEach(([a, b], i) => inkLine([[bx + bw * a, by + 28], [bx + bw * b, by + 28 + jit(1)]], 3, i === 1 ? C.orange : C.char2, 'ink', 0));
          }
          // brand corners
          const bk = ease(seg(lt, 5.6, 6.0));
          if (bk > 0) {
            boilSeed('corners');
            const m = 30, l = 70 * bk;
            for (const [cxp, cyp, sx2, sy2] of [[ix + m, iy + m, 1, 1], [ix + iw - m, iy + m, -1, 1], [ix + m, iy + ih - m, 1, -1], [ix + iw - m, iy + ih - m, -1, -1]])
              inkLine([[cxp + sx2 * l, cyp], [cxp, cyp], [cxp, cyp + sy2 * l]], 3, C.cream, 'ink', 0);
          }
        }
      }
    }
  }
  function shotC(t, lt, dur) {
    const G = 900, u = 30;
    camBegin(960 + 14 * Math.sin(lt * .5), 540, lerp(1.06, 1, easeOut(seg(lt, 0, 1.2))) + .012 * lt);
    room(t, G, 0);
    // the wire from the chip (off-screen left) into the screen, still carrying light
    wire([[-400, G - 40], [400, G - 44], [640, G - 50], [760, SCR.y + SCR.h + 60]], 'cw', lt, 3, .35, 1);
    // the screen and its stand
    boilSeed('screen');
    const { x, y, w, h } = SCR;
    for (const sx of [x + 200, x + w - 200]) paint(rectPts(sx - 10, y + h - 10, 20, G - (y + h) - 10, 1), { wash: C.grey1, ink: OUTL, sw: .8 });
    glow(x + w / 2, y + h / 2, 700, lt > 3.4 ? C.orange : '#FFD8A8', lt > 3.4 ? .55 : .25);
    paint(rrPts(x, y, w, h, 20, 2), { wash: C.grey1, ink: OUTL, sw: 1.2 });
    screenContent(t, lt);
    // Clawd watches, in 3/4 view facing the screen
    const mood = emotions(lt, [[0, 'surprised', { lookX: .9, lookY: -.3 }], [.9, 'hopeful', { lookX: .9, lookY: -.3 }],
      [6.1, 'starstruck', { lookX: .8 }], [7.1, 'love'], [7.85, 'excited']]);
    const follow = lt > 1 && lt < 3.4 ? lerp(.5, 1, seg(lt, 1, 3.4)) : .9;
    const hop = jump(lt, 7.95, 8.5, 3.2);
    const cl = { ...mood, view: 'q', lookX: mood.lookX != null ? Math.max(mood.lookX, follow * .9) : .9, sq: (mood.sq || 0) + hop.sq, dy: (mood.dy || 0) + hop.dy };
    clawd(400, G, u, cl);
    const sc = toScreen(SCR.x + SCR.w / 2, SCR.y + SCR.h / 2);
    camEnd();
    boilSeed('fx');
    if (lt < .8) iris(...sc, lerp(0, 1500, easeIn(seg(lt, 0, .8))), '#FFB98A');
    if (lt > dur - .3) brushWipe((lt - (dur - .3)) / .6, [C.char3, C.orange]);
  }

  // ---------- D: the payoff ----------
  function shotD(t, lt, dur) {
    const G = 880, u = 31, cx = 1140;
    camBegin(960, 540 - 6 * lt, 1 + .01 * lt);
    room(t, G, 0);
    glow(cx, 470, 620 + 40 * Math.sin(lt * 2), C.orange, .55 + .25 * seg(lt, .9, 1.6));
    // the neat strip sweeps in as an underline
    boilSeed('d strip');
    const sk = easeOut(seg(lt, .8, 1.8));
    neatStrip(cx - 460, 640, 960 * sk, 64, t, 8);
    // the word
    const wk = seg(lt, 1.1, 1.5);
    if (wk > 0) {
      letter('era', cx - 40, 470, 300, C.cream, { pop: wk, font: '800 300px "Bricolage Grotesque", "Permanent Marker", sans-serif', ink: true });
      const dk = backOut(seg(lt, 1.5, 1.8));
      if (dk > 0) { glow(cx + 200, 375, 90, C.orange, .9); paint(ellPts(cx + 200, 377, 22 * dk, 22 * dk, 16, 1), { wash: C.orange, ink: OUTL, sw: .7 }); }
    }
    // Clawd beside it: proud, then a wave
    const mood = emotions(lt, [[0, 'happy'], [1.9, 'proud'], [3.6, 'happy', { emote: 'spark' }]]);
    const cl = { ...mood };
    if (lt > 3.75) cl.aR = lerp(cl.aR ?? .2, 1.2 + .45 * Math.sin((lt - 3.75) * 12), ease(seg(lt, 3.75, 3.95)));
    clawd(380, G, u, cl);
    const eye = toScreen(380, G - 4 * u);
    camEnd();
    boilSeed('fx');
    if (lt < .3) brushWipe(.5 + lt / .6, [C.char3, C.orange]);
    flushLetters();
    if (lt > 4.55) {
      const r = lt < 4.95 ? lerp(1500, 680, ease(seg(lt, 4.55, 4.95))) : lt < dur - .35 ? lerp(680, 650, seg(lt, 4.95, dur - .35)) : lerp(650, 0, easeIn(seg(lt, dur - .35, dur - .04)));
      iris(lerp(880, eye[0], seg(lt, dur - .35, dur - .1)), lerp(540, eye[1], seg(lt, dur - .35, dur - .1)), r, C.black);
    }
  }

  shots([[0, shotA], [7.0, shotB], [15.5, shotC], [24.5, shotD]]);
})();
