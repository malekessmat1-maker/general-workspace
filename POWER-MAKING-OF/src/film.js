/* POWER — "THIS VIDEO DOESN'T EXIST YET" v2: the whole film as one pure function frame(t).
   A single paused GSAP timeline is the clock (HyperFrames seeks it); nothing depends on previous frames.
   Desk (2D rostrum camera) -> hard cut -> 3D timeline strip whose clips fold up into paper dioramas (CSS 3D camera)
   -> ink sweep -> hero diorama fills the frame -> montage on the score's beats -> held shot -> end card, which
   turns out to be the storyboard's last panel on the desk. */
(function () {
  const F = window.CFG, C = F.C, W = F.W, H = F.H, V = F.V, D = F.D, PW = F.PW, PH = F.PH, K = F.K, P3 = F.P3, BT = F.BEAT;
  const $ = id => document.getElementById(id);
  const cl = (x, a, b) => Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x)), lerp = (a, b, u) => a + (b - a) * u;
  const ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const E = { lin: u => u, io: u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, o3: u => 1 - Math.pow(1 - u, 3), o5: u => 1 - Math.pow(1 - u, 5), i2: u => u * u, i3: u => u * u * u,
    ob: u => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2), io2: u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2 };
  const seg = (t, a, b, e) => (e || E.lin)(cl((t - a) / (b - a)));
  const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); };
  const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03 + 9, y * 2.03 + 4) * 0.25 + vn(x * 4.1 + 3, y * 4.1 + 17) * 0.15 + vn(x * 8.3, y * 8.3 + 5) * 0.10;
  const rad = d => d * Math.PI / 180, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);

  // ---------------------------------------------------------------- geometry
  const B = F.BOARD, S = F.STRIP, SX0 = S.cx - S.w / 2, SY0 = S.cy - S.h / 2;
  function onSheet(sh, lx, ly, cx, cy, rot) { const x = lx - sh.w / 2, y = ly - sh.h / 2, c = Math.cos(rad(rot)), s = Math.sin(rad(rot)); return [cx + x * c - y * s, cy + x * s + y * c]; }
  const boardPt = (lx, ly) => onSheet(B, lx, ly, B.cx, B.cy, B.rot);
  const wx = i => SX0 + F.TSLOT[0][0] + i * (F.TSLOT[1][0] - F.TSLOT[0][0]), wy = SY0 + F.TSLOT[0][1], wyi = i => SY0 + F.TSLOT[i][1], xc = i => wx(i) + PW / 2;
  const DK = [0.34, 0.64, 0.94];                                    // where each layer of a diorama stands (back, subject, foreground)

  // ---------------------------------------------------------------- sketches + panels
  const SK = window.SKETCHES.map(f => f()), rr = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const circ = (cx, cy, r, n) => { const o = []; for (let i = 0; i < n; i++) o.push([cx + Math.cos(i / n * 6.283) * r, cy + Math.sin(i / n * 6.283) * r]); return o; };
  const SP = [   // subject cut-outs (sketch units)
    [[262, 52], [270, 34], [300, 25], [330, 36], [343, 60], [341, 98], [332, 118], [342, 124], [378, 127], [402, 146], [409, 180], [405, 232], [344, 228], [300, 240], [262, 230], [236, 206], [242, 172], [262, 152], [296, 144], [300, 136], [278, 120], [266, 96]],
    [[164, 96], [234, 96], [244, 68], [316, 68], [326, 96], [396, 96], [396, 240], [164, 240]],
    rr(144, 22, 124, 272), [[298, 278], [302, 212], [326, 178], [350, 164], [340, 132], [342, 98], [360, 64], [392, 58], [408, 92], [411, 120], [401, 146], [404, 162], [430, 176], [452, 214], [454, 278]],
    [[0, 104], [140, 96], [300, 102], [560, 92], [560, 198], [300, 204], [0, 208]], [[92, 122], [110, 82], [148, 66], [220, 66], [258, 82], [275, 122], [275, 196], [258, 232], [220, 249], [148, 249], [110, 232], [92, 196]]];
  const FP = [   // foreground cut-outs
    [[0, 221], [170, 218], [206, 196], [262, 194], [272, 226], [300, 240], [344, 226], [404, 226], [399, 272], [470, 315], [0, 315]],
    [[236, 236], [324, 236], [372, 315], [188, 315]], rr(290, 60, 196, 192), circ(214, 126, 52, 18),
    [[0, 204], [300, 200], [560, 194], [560, 315], [0, 315]], rr(328, 132, 220, 76)];
  const polyCss = P => 'polygon(' + P.map(p => (p[0] / 560 * 100).toFixed(2) + '% ' + (p[1] / 315 * 100).toFixed(2) + '%').join(',') + ')';
  const WT = [1.25, 0.9, 0.85, 0.85, 0.95, 0.8], WS = WT.reduce((a, b) => a + b, 0), PA = []; { let a = 0; WT.forEach(w => { PA.push([C.draw0 + a / WS * (C.draw1 - C.draw0), C.draw0 + (a + w) / WS * (C.draw1 - C.draw0) + 0.12]); a += w; }); }
  const tooth = $('tooth'), paperimg = $('paperimg'), panels = [], tmpBy = {};
  // watercolour arrival (seconds after the brush touches the strip): flow-warped distance from the touch, dragged along the paper fibres
  const touchL = V ? [F.TSLOT[5][0] + PW * 0.5, F.TSLOT[5][1] + PH + 22] : [F.TSLOT[5][0] + PW * 0.62, F.TSLOT[5][1] + PH + 34], LAG = 0.42, ASPAN = C.push + 0.4 - LAG - C.brush;
  const dmax = Math.hypot(touchL[0] - F.TSLOT[0][0], touchL[1] - F.TSLOT[0][1]);
  function arrival(lx, ly) {
    const wxp = lx + (fbm(lx / 190, ly / 190) - 0.5) * 150, wyp = ly + (fbm(lx / 150 + 31, ly / 150 + 7) - 0.5) * 190;
    const d = Math.hypot(wxp - touchL[0], (wyp - touchL[1]) * 0.8) / dmax;
    return Math.max(0, ASPAN * Math.pow(d, 1.05) + (vn(lx / 90 + 3, ly / 16) - 0.5) * 0.08 + (vn(lx / 17, ly / 23 + 9) - 0.5) * 0.06 + (fbm(lx / 60, ly / 60) - 0.5) * 0.14 * Math.min(1, d * 5));
  }
  for (let i = 0; i < 6; i++) {
    const cv = $('cc' + i), mw = i === 0 ? 480 : 300, mh = i === 0 ? 270 : 169, key = cv.width + 'x' + cv.height;
    if (!tmpBy[key]) tmpBy[key] = [mk(cv.width, cv.height), mk(cv.width, cv.height)];
    const p = { i, cv, ctx: cv.getContext('2d'), ca: $('ca' + i), line: mk(cv.width, cv.height), k: cv.width / 560, lkey: '', ckey: '', akey: '', skey: '', mw, mh, arr: new Float32Array(mw * mh), tmp: tmpBy[key], card: $('cd' + i), minA: 9, maxA: 0,
      pb: $('pb' + i), ps: $('ps' + i), pf: $('pf' + i), g: [$('g0' + i), $('g1' + i), $('g2' + i)] };
    let m = 0; for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const a = arrival(F.TSLOT[i][0] + (x + .5) / mw * PW, F.TSLOT[i][1] + (y + .5) / mh * PH); p.arr[y * mw + x] = a; m += a; if (a < p.minA) p.minA = a; if (a > p.maxA) p.maxA = a; }
    p.avgA = m / (mw * mh);
    ['mWet', 'mFoot', 'mEdge'].forEach(n => { p[n] = mk(mw, mh); p[n].x = p[n].getContext('2d'); p[n].d = p[n].x.createImageData(mw, mh); });
    const path = P => { const q = new Path2D(); P.forEach((pt, j) => j ? q.lineTo(pt[0] * p.k, pt[1] * p.k) : q.moveTo(pt[0] * p.k, pt[1] * p.k)); q.closePath(); return q; };
    p.inside = new Path2D(); p.inside.addPath(path(SP[i])); p.inside.addPath(path(FP[i]));
    p.outside = new Path2D(); p.outside.rect(0, 0, cv.width, cv.height); p.outside.addPath(path(SP[i])); p.outside.addPath(path(FP[i]));
    p.ps.style.clipPath = polyCss(SP[i]); p.pf.style.clipPath = polyCss(FP[i]);
    panels.push(p);
  }
  const PIG = ['72,60,52', '96,84,76', '70,52,140', '150,60,60', '60,84,96', '120,84,40'], HUE = [[96, 104, 122], [150, 128, 110], [108, 84, 200], [214, 96, 104], [92, 132, 140], [196, 150, 70]];
  function redrawLines(p, prog, v, st) {
    const key = prog.toFixed(4) + '|' + v + '|' + st; if (key === p.lkey) return false; p.lkey = key;
    const x = p.line.getContext('2d'); x.clearRect(0, 0, p.line.width, p.line.height); if (prog <= 0) return true;
    PX.render(x, SK[p.i], p.k, prog, v, st >= 0 ? SK[p.i].anim(st) : null); PX.tooth(x, tooth, p.line.width, p.line.height, p.k * 0.62);
    if (p.i === 0 && st >= 0) { if (!p.lineO) p.lineO = mk(p.line.width, p.line.height); const o = p.lineO.getContext('2d'); o.clearRect(0, 0, p.line.width, p.line.height);
      PX.render(o, SK[0], p.k, prog, v, SK[0].anim(st), null, q => q.kind === 'ln' || q.kind === 'hv'); PX.tooth(o, tooth, p.line.width, p.line.height, p.k * 0.62); }
    return true;
  }
  const paperTo = (x, i, w, h) => x.drawImage(paperimg, 100 + (i * 233) % 700, 80 + (i * 131) % 500, 720, 405, 0, 0, w, h);
  function boardCard(p, changed) {      // the flat drawing on the storyboard sheet
    if (!changed && p.akey === p.lkey) return; p.akey = p.lkey; const x = p.ca.getContext('2d'), w = p.ca.width, h = p.ca.height; paperTo(x, p.i, w, h); x.drawImage(p.line, 0, 0, w, h);
  }
  function masks(p, tau) {
    const n = p.mw * p.mh, a = p.arr, w = p.mWet.d.data, f = p.mFoot.d.data, e = p.mEdge.d.data;
    let scr = null; if (p.i === 2) { const q = F.PHONE; scr = [q[0] / 560 * p.mw, q[1] / 315 * p.mh, (q[0] + q[2]) / 560 * p.mw, (q[1] + q[3]) / 315 * p.mh]; }
    for (let j = 0; j < n; j++) {
      const d = tau - a[j]; let wt = d <= 0 ? 0 : d >= 0.26 ? 1 : (d / 0.26) * (d / 0.26) * (3 - 2 * d / 0.26);
      let d2 = (d - LAG) / 0.3, ft = d2 <= 0 ? 0 : d2 >= 1 ? 1 : d2 * d2 * (3 - 2 * d2);
      if (scr) { const x = j % p.mw, y = (j - x) / p.mw; if (x < scr[0] || x > scr[2] || y < scr[1] || y > scr[3]) ft = 0; }
      const ed = d <= 0 ? 0 : d < 0.05 ? d / 0.05 : Math.max(0, 1 - (d - 0.05) / 0.30);        // pigment pools in a dark rim at the wet edge
      w[j * 4 + 3] = wt * 255; f[j * 4 + 3] = ft * 255; e[j * 4 + 3] = ed * 255;
    }
    p.mWet.x.putImageData(p.mWet.d, 0, 0); p.mFoot.x.putImageData(p.mFoot.d, 0, 0); p.mEdge.x.putImageData(p.mEdge.d, 0, 0);
  }
  function compose(p, lineA, tau, po, changed) {     // the back plane of a diorama: paper -> wash -> footage, lines on top
    const washing = tau > p.minA - 0.02, washDone = tau > p.maxA + LAG + 0.4;
    const ck = (washing ? (washDone ? 'done' : tau.toFixed(3)) : 'dry') + '|' + lineA.toFixed(3) + '|' + po.toFixed(3);
    if (!changed && ck === p.ckey) return; p.ckey = ck;
    const x = p.ctx, w = p.cv.width, h = p.cv.height, [ta, tb] = p.tmp;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; paperTo(x, p.i, w, h);
    if (washing) {
      masks(p, tau);
      const ax = ta.getContext('2d'); ax.globalCompositeOperation = 'source-over'; ax.globalAlpha = 1; ax.clearRect(0, 0, w, h); ax.drawImage($('wc' + p.i), 0, 0, w, h);
      ax.globalCompositeOperation = 'multiply'; ax.globalAlpha = 0.5; ax.fillStyle = ax.createPattern(tooth, 'repeat'); ax.fillRect(0, 0, w, h); ax.globalAlpha = 1;     // granulation: pigment settles in the tooth
      ax.globalCompositeOperation = 'destination-in'; ax.drawImage(p.mWet, 0, 0, w, h); x.drawImage(ta, 0, 0);
      ax.globalCompositeOperation = 'source-over'; ax.clearRect(0, 0, w, h); ax.fillStyle = 'rgb(' + PIG[p.i] + ')'; ax.fillRect(0, 0, w, h);
      ax.globalCompositeOperation = 'destination-in'; ax.drawImage(p.mEdge, 0, 0, w, h);
      x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.55; x.drawImage(ta, 0, 0); x.globalAlpha = 1;
      x.globalCompositeOperation = 'destination-out'; x.drawImage(p.mFoot, 0, 0, w, h); x.globalCompositeOperation = 'source-over';
    }
    if (lineA > 0.004) {
      x.save(); x.clip(p.outside, 'evenodd'); x.globalAlpha = lineA; x.drawImage(p.line, 0, 0); x.restore();      // the cut-outs carry their own lines
      if (po < 0.99) { x.save(); x.clip(p.inside); x.globalAlpha = lineA * (1 - po); x.drawImage(p.line, 0, 0); x.restore(); }
      if (washing) { const bx = tb.getContext('2d'); bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, w, h); bx.drawImage(p.lineO || p.line, 0, 0);
        bx.globalCompositeOperation = 'source-in'; bx.fillStyle = 'rgb(250,244,232)'; bx.fillRect(0, 0, w, h); bx.globalCompositeOperation = 'destination-in'; bx.drawImage(p.mFoot, 0, 0, w, h);
        x.globalAlpha = Math.min(1, lineA * 0.82) * (1 - po * 0.999); x.drawImage(tb, 0, 0); }
      x.globalAlpha = 1;
    }
  }
  function cutouts(p, wa, changed) {      // subject + foreground layers: the same drawing on their own sheets of paper, then a wash of the footage's colour
    const key = p.lkey + '|' + wa.toFixed(2); if (!changed && key === p.skey) return; p.skey = key;
    [[p.ps, SP[p.i]], [p.pf, FP[p.i]]].forEach(q => { const c = q[0], x = c.getContext('2d'), w = c.width, h = c.height, kk = w / 560;
      x.globalAlpha = 1; paperTo(x, p.i + 3, w, h); if (wa > 0) { x.globalAlpha = wa; x.drawImage($('wc' + p.i), 0, 0, w, h); x.globalAlpha = 1; }
      x.drawImage(p.line, 0, 0, w, h);
      x.beginPath(); q[1].forEach((pt, j) => j ? x.lineTo(pt[0] * kk, pt[1] * kk) : x.moveTo(pt[0] * kk, pt[1] * kk)); x.closePath();
      x.lineWidth = 7; x.strokeStyle = 'rgba(255,252,246,.95)'; x.stroke(); x.lineWidth = 1.2; x.strokeStyle = 'rgba(60,50,40,.55)'; x.stroke(); });
  }
  function head(Sk, p) {       // pen head of a sketch at progress p (sketch units), without drawing
    const st = Sk.strokes, o = [0, 0]; let prev = null;
    for (let i = 0; i < st.length; i++) { const s = st[i]; if (s.re) continue;
      if (p < s.t0) { PX.pt(s, 0, 0, null, o); if (!prev) return { x: o[0], y: o[1], down: 0 }; const u = cl((p - prev.t) / Math.max(1e-6, s.t0 - prev.t)); return { x: lerp(prev.x, o[0], u), y: lerp(prev.y, o[1], u), down: 0 }; }
      if (p <= s.t1) { PX.pt(s, Math.round((p - s.t0) / (s.t1 - s.t0) * (s.pts.length - 1)), 0, null, o); return { x: o[0], y: o[1], down: 1 }; }
      PX.pt(s, s.pts.length - 1, 0, null, o); prev = { x: o[0], y: o[1], t: s.t1 }; }
    return { x: prev.x, y: prev.y, down: 0 };
  }
  // one-off strokes
  const UL = PX.Sketch(9); UL.hv(['c', [[20, 25], [150, 22], [290, 24], [418, 20]]], { w: 1.3, tin: 0.03, tout: 0.1, a: 0.95 }); UL.done();
  const U0 = C.t[1] + 0.78, U1 = U0 + 0.5;
  const MK = PX.Sketch(808); { const X = x => 10 + x, Y = y => 10 + y, o = { w: 0.6, tin: 0.02, tout: 0.03, clean: 1 }, pts = [];
    const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 8; i++) { const a = rad(a0 + (a1 - a0) * i / 8); pts.push([X(cx + Math.cos(a) * 30), Y(cy + Math.sin(a) * 30)]); } };
    pts.push([X(30), Y(0)]); arc(70, 30, -90, 0); arc(70, 70, 0, 90); arc(30, 70, 90, 180); arc(30, 30, 180, 270); pts.push([X(34), Y(0.4)]); MK.hv(['p', pts], o);
    const bz = (p0, p1, p2, p3) => { const r = []; for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; r.push([X(u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]), Y(u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1])]); } return r; };
    MK.hv(['p', [[X(34), Y(22)], [X(30), Y(80)], [X(40), Y(80)], [X(47), Y(60)], [X(58), Y(60)]].concat(bz([58, 60], [70, 60], [78, 52], [78, 41])).concat(bz([78, 41], [78, 30], [70, 22], [58, 22])).concat([[X(33.6), Y(22)]])], o);
    MK.hv(['e', X(82), Y(82), 9, 9], o); MK.done(); }
  const DU = PX.Sketch(31); DU.hv(['c', [[12, 20], [200, 16], [400, 21], [588, 15]]], { w: 1.2, tin: 0.03, tout: 0.12 }); DU.done();
  const inkMap = (() => { const n = 132, a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - n * 0.36, y - n * 0.62) / (n * 0.86); a[y * n + x] = d * 0.42 + (fbm(x / 26, y / 26) - 0.5) * 0.3 + (fbm(x / 5, y / 7) - 0.5) * 0.07; } const c = mk(n, n); c.x = c.getContext('2d'); c.d = c.x.createImageData(n, n); c.a = a; return c; })();
  const P_MARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z'), tmpInk = mk(660, 660);
  // the score, drawn in pencil on the A1 track
  const ENV = F.WAVE.env || [], EHZ = F.WAVE.hz || 60, a1 = $('a1');
  const envAt = t => { if (!ENV.length) return 0.3 + 0.3 * Math.abs(Math.sin(t * 9.1)) * Math.abs(Math.sin(t * 2.3 + 1)); const i = t * EHZ, a = Math.floor(i); return lerp(ENV[cl(a, 0, ENV.length - 1)] || 0, ENV[cl(a + 1, 0, ENV.length - 1)] || 0, i - a); };
  const VOE = F.WAVE.vo || [], lane = (seed, env, gain) => { const sk = PX.Sketch(seed), L = V ? a1.height : a1.width, n = Math.floor(L / 8), mid = V ? 42 : 40;
    for (let j = 0; j < n; j++) { const e = env.length ? Math.pow(env[Math.min(env.length - 1, Math.floor(j / n * env.length))] || 0, 0.7) : 0.3, hgt = 2 + e * gain, q = 5 + j * 8;
      sk.ln(V ? ['l', mid - hgt, q, mid + hgt, q + 0.5] : ['l', q, mid - hgt, q + 0.5, mid + hgt], { w: 0.9, a: 0.95, clean: 1, over: 0.3 }); } return sk.done(); };
  const A1S = lane(55, VOE, 34), A2S = lane(56, ENV, 30), a2 = $('a2');
  let a1Key = '';

  // ---------------------------------------------------------------- cameras
  const s5 = F.SLOT[5], endC = boardPt(s5[0] + PW / 2, s5[1] + PH / 2), endTL = boardPt(s5[0], s5[1]), SE = PW / F.EW, ZC = 1 / SE;
  function focus(t) { let x = 0, y = 0, ws = 0; for (let i = 0; i < 6; i++) { const w = ss(PA[i][0] - 0.12, PA[i][0] + 0.12, t) * (i < 5 ? 1 - ss(PA[i + 1][0] - 0.12, PA[i + 1][0] + 0.12, t) : 1) + (i === 0 && t < PA[0][0] ? 1 : 0), c = boardPt(F.SLOT[i][0] + PW / 2, F.SLOT[i][1] + PH / 2); x += c[0] * w; y += c[1] * w; ws += w; } return [x / ws, y / ws]; }
  function camA(t) {
    let p;
    if (t < C.cut) {
      p = F.CAM.a0.slice(); p[2] *= 1 + 0.04 * seg(t, 0, C.t[1]);
      p = mix(p, F.CAM.a1, seg(t, C.t[1] - 0.25, C.t[1] + 0.95, E.io));
      const a2 = F.CAM.a2.slice(); a2[3] = B.rot - 0.5; p = mix(p, a2, seg(t, C.swap - 0.1, C.swap + 1.1, E.io));
      const fin = seg(t, C.draw0 - 0.2, C.draw0 + 0.35, E.io) * (1 - seg(t, C.draw1 - 0.45, C.draw1 + 0.1, E.io)), fc = focus(t);
      p[0] = lerp(p[0], lerp(B.cx, fc[0], 0.55), fin); p[1] = lerp(p[1], lerp(B.cy, fc[1], 0.55), fin); p[2] *= 1 + (V ? 0.55 : 0.30) * fin;
      p[2] *= 1 + 0.02 * seg(t, C.draw0, C.draw1) + 0.09 * seg(t, C.lift - 0.1, C.cut, E.i2);
      p[0] += Math.sin(t * 0.43 + 1) * 7 / p[2]; p[1] += Math.cos(t * 0.37) * 5 / p[2]; p[3] += Math.sin(t * 0.29) * 0.22;
    } else {       // the end card is the last storyboard panel: locked on it, then pulling back to the desk
      const u = seg(t, C.twist, C.twist + 1.25, E.io), wd = F.CAM.wide, z = ZC * Math.pow(wd[2] / ZC, u), w = (1 - ZC / z) / (1 - ZC / wd[2]);
      p = [lerp(endC[0], wd[0], w), lerp(endC[1], wd[1], w), z, lerp(B.rot, wd[3], u)]; p[2] *= 1 + 0.014 * seg(t, C.white, C.twist) * (1 - u);
      p[0] += Math.sin(t * 0.43 + 1) * 5 * u; p[1] += Math.cos(t * 0.37) * 4 * u; p[2] *= 1 - 0.02 * seg(t, C.twist + 1.25, D);
    }
    return { x: p[0], y: p[1], z: p[2], r: p[3] };
  }
  function setWorld(el, cam, k) { el.style.transform = 'translate(' + W / 2 + 'px,' + H / 2 + 'px) rotate(' + (-cam.r).toFixed(4) + 'deg) scale(' + (cam.z * (1 + k)).toFixed(5) + ') translate(' + (-cam.x).toFixed(3) + 'px,' + (-cam.y).toFixed(3) + 'px)'; }
  const beatPulse = t => { if (t < C.sound || t > C.shot) return 0; const ph = ((t - C.sound) % BT) / BT; return 0.02 * Math.exp(-7 * ph); };
  // 3D camera over the strip: [Ex, Ey, Ez, tilt, yaw]
  // each pose is an eye + a look-at target, so every in-between frame is still a composed shot
  const zTop = V ? 0.86 : 0.84, ktx = V ? xc(4) + 40 : xc(3.3), kty = S.cy + (V ? 40 : 10), Ld = V ? 640 : 690, Ez = V ? 250 : 232;
  const dH = V ? P3 * PH / H : P3 * PW / W / 1.012, hx = xc(0) + (V ? PW * 0.06 : 0), hy0 = wyi(0) + PH * DK[0];
  const zTopV = Math.min(W / (S.w * 1.03), H / (S.h * 1.01));
  function cam3(t) {
    if (V) return cam3v(t);
    const top = [ktx, kty, P3 / zTop / (1 + 0.14 * (1 - seg(t, C.cut, C.cut + 0.9, E.o5))), ktx, kty, 0];
    const u1 = seg(t, C.move + 0.1, C.brush + 0.1, E.io2), u2 = seg(t, C.brush + 0.2, C.push + 0.25, E.io2), u = u1 * 0.2 + u2 * 0.8, fx = lerp(lerp(xc(5) + 430, xc(4) + 150, u1), xc(1) + 110, u2);   // waits by the last clip for the brush, then travels with the ink
    const fly = [fx, wy + PH + Ld - 30 * u, Ez - 16 * u + Math.sin(t * 1.3) * 5, fx - 120, wy + PH * 0.62, 118];
    let p = mix(top, fly, seg(t, C.pop - 0.15, C.move + 0.5, E.io));
    const pm = C.push + (C.sound - C.push) * 0.5;       // line up on the hero from a distance, then dolly straight in
    p = mix(p, [hx, hy0 + dH * 3.4, PH / 2 + 14, hx, hy0, PH / 2], seg(t, C.push, pm + 0.1, E.io2));
    p = mix(p, [hx, hy0 + dH, PH / 2, hx, hy0, PH / 2], seg(t, pm - 0.1, C.sound, E.io));
    if (t > C.sound) p[1] -= dH * (0.02 * (t - C.sound) / BT + beatPulse(t));
    const dx = p[3] - p[0], dy = p[4] - p[1], hd = Math.hypot(dx, dy), th = Math.atan2(hd, p[2] - p[5]) * 180 / Math.PI, ps = hd > 1 && dy < -1 ? Math.atan(dx / dy) * 180 / Math.PI : 0;
    return [p[0], p[1], p[2], th, ps, p[3], p[4]];
  }
  function cam3v(t) {
    const top = [S.cx, S.cy, P3 / zTopV / (1 + 0.1 * (1 - seg(t, C.cut, C.cut + 0.9, E.o5))), S.cx, S.cy, 0];
    const u1 = seg(t, C.move + 0.1, C.brush + 0.1, E.io2), u2 = seg(t, C.brush + 0.2, C.push + 0.25, E.io2), fy = lerp(lerp(wyi(5) + PH + 760, wyi(5) + PH + 640, u1), wyi(3) + PH + 620, u2);
    const fly = [S.cx + 50 - 30 * u2, fy, 620 - 50 * u2 + Math.sin(t * 1.3) * 5, S.cx + 20, fy - 840, 90];
    let p = mix(top, fly, seg(t, C.pop - 0.15, C.move + 0.5, E.io));
    const pm = C.push + (C.sound - C.push) * 0.5;
    p = mix(p, [hx, hy0 + dH * 3.4, PH / 2 + 14, hx, hy0, PH / 2], seg(t, C.push, pm + 0.1, E.io2));
    p = mix(p, [hx, hy0 + dH, PH / 2, hx, hy0, PH / 2], seg(t, pm - 0.1, C.sound, E.io));
    if (t > C.sound) p[1] -= dH * (0.02 * (t - C.sound) / BT + beatPulse(t));
    const dx = p[3] - p[0], dy = p[4] - p[1], hd = Math.hypot(dx, dy), th = Math.atan2(hd, p[2] - p[5]) * 180 / Math.PI, ps = hd > 1 && dy < -1 ? Math.atan(dx / dy) * 180 / Math.PI : 0;
    return [p[0], p[1], p[2], th, ps, p[3], p[4]];
  }

  // ---------------------------------------------------------------- typing (script page)
  const SENT = 'This video doesn’t exist yet.', TXT = ['FADE IN:', 'INT. A BLANK PAGE - DAY', SENT, 'FADE OUT.'], typeEv = [];
  { for (let i = 0; i < TXT[0].length; i++) typeEv.push([0.22 + i * 0.035, 0]); for (let i = 0; i < TXT[1].length; i++) typeEv.push([0.52 + i * 0.013, 1]);
    const words = SENT.split(' '); words.forEach((w, j) => { const t0 = C.type[j][1] - 0.06, t1 = j + 1 < words.length ? C.type[j + 1][1] - 0.06 : t0 + 0.4, n = w.length + (j ? 1 : 0), dt = Math.min(0.05, (t1 - t0) / n); for (let q = 0; q < n; q++) typeEv.push([t0 + q * dt, 2]); });
    for (let i = 0; i < TXT[3].length; i++) typeEv.push([C.fadeout + i * 0.05, 3]); }
  let tyKey = '';
  function typing(t) {
    const n = [0, 0, 0, 0]; let last = 0, lt = -9; typeEv.forEach(e => { if (t >= e[0]) { n[e[1]]++; last = e[1]; lt = e[0]; } });
    const on = (t - lt < 0.35) || (((t + 0.1) * 1.75) % 1) < 0.56, show = t < C.swap + 0.9 || t >= C.twist;
    const key = n.join(',') + (on ? 1 : 0) + (show ? 1 : 0); if (key === tyKey) return; tyKey = key;
    for (let i = 0; i < 4; i++) $('ty' + i).innerHTML = TXT[i].slice(0, n[i]) + (i === last && show ? '<span id="cur" style="opacity:' + (on ? 1 : 0) + '"></span>' : '');
  }

  // ---------------------------------------------------------------- pencil (desk) + brush (strip)
  function panelHeadWorld(i, p) { const g = head(SK[i], p), q = boardPt(F.SLOT[i][0] + g.x * K, F.SLOT[i][1] + g.y * K); return [q[0], q[1], g.down]; }
  function drawHead(t) { t = cl(t, C.draw0, C.draw1); let i = 0; while (i < 5 && t > PA[i + 1][0]) i++; return panelHeadWorld(i, cl((t - PA[i][0]) / (PA[i][1] - PA[i][0]))); }
  const restPen = V ? [B.cx - 330, B.cy + B.h / 2 + 150, 4] : [B.cx + B.w / 2 + 70, B.cy - 60, 62];
  function penDesk(t) {
    if (t >= C.white) return { x: restPen[0], y: restPen[1], h: 0, ang: restPen[2] };
    const off = V ? [760, -260] : [1500, -120], u0 = [-550 + 170 + 20, -712 + 226 + 25], hd = q => { const g = head(UL, q); return [-550 + 170 + g.x, -712 + 226 + g.y]; };
    if (t < U0) { const u = seg(t, U0 - 0.65, U0, E.o3); return { x: lerp(off[0], u0[0], u), y: lerp(off[1], u0[1], u), h: 1 - seg(t, U0 - 0.2, U0, E.i2), ang: 30 + 8 * (1 - u) }; }
    if (t <= U1) { const g = hd(seg(t, U0, U1, E.io2)); return { x: g[0], y: g[1], h: 0, ang: 30 + 5 * seg(t, U0, U1) }; }
    const first = panelHeadWorld(0, 0);
    if (t < C.draw0) { const e = hd(1), w = seg(t, U1, C.draw0, E.io); return { x: lerp(e[0], first[0], w), y: lerp(e[1], first[1], w), h: Math.sin(Math.PI * w) * 0.9 + 0.1 * (1 - w), ang: 33 + 4 * Math.sin(t * 2) }; }
    if (t <= C.draw1) { let x = 0, y = 0, dn = 0; for (let q = 0; q < 5; q++) { const g = drawHead(t - q * 0.014); x += g[0]; y += g[1]; dn += g[2]; } return { x: x / 5, y: y / 5, h: (1 - dn / 5) * 0.5, ang: 35 + Math.sin(t * 13) * 3 + ((x / 5) - B.cx) * 0.006 }; }
    const e = drawHead(C.draw1), u = seg(t, C.draw1, C.draw1 + 0.55, E.i2), out = V ? [900, 1500] : [1900, 1250];
    return { x: lerp(e[0], out[0], u), y: lerp(e[1], out[1], u), h: seg(t, C.draw1, C.draw1 + 0.15), ang: 35 + 14 * u };
  }
  function place(img, sh, x, y, h, ang, s, hh, z) {
    const zz = z ? ' translateZ(' + z + 'px)' : '';
    img.style.transform = 'translate(' + (x - h * 6).toFixed(2) + 'px,' + (y - hh * s - h * 16).toFixed(2) + 'px)' + zz + ' rotate(' + ang.toFixed(3) + 'deg) scale(' + s + ')';
    sh.style.transform = 'translate(' + (x + 3 + h * 30).toFixed(2) + 'px,' + (y - hh * s + 4 + h * 40).toFixed(2) + 'px)' + (z ? ' translateZ(' + (z - 1) + 'px)' : '') + ' rotate(' + (ang + 7 + h * 4).toFixed(3) + 'deg) scale(' + s + ')';
    sh.style.opacity = (1 - 0.4 * h).toFixed(3);
  }
  const touchW = [SX0 + touchL[0], SY0 + touchL[1]];
  function brushStrip(t) {
    const tb = C.brush, off = [touchW[0] + 500, touchW[1] + 900];
    if (t < tb) { const u = seg(t, tb - 0.6, tb, E.o3); return { x: lerp(off[0], touchW[0], u), y: lerp(off[1], touchW[1], u), h: 1 - seg(t, tb - 0.2, tb, E.i2), ang: 62 }; }
    if (t < tb + 0.5) { const u = seg(t, tb, tb + 0.5, E.io2); return { x: touchW[0] - 150 * u, y: touchW[1] - 10 * Math.sin(u * 5), h: 0, ang: 62 - 8 * u }; }
    const u = seg(t, tb + 0.5, tb + 1.1, E.i2); return { x: lerp(touchW[0] - 150, off[0], u), y: lerp(touchW[1], off[1], u), h: seg(t, tb + 0.5, tb + 0.7), ang: 54 + 10 * u };
  }
  // ink stain travelling along the strip itself
  const stain = $('stain'), stx = stain.getContext('2d'), stD = stx.createImageData(stain.width, stain.height), stA = new Float32Array(stain.width * stain.height), stG = new Float32Array(stain.width * stain.height); let stKey = '';
  for (let y = 0; y < stain.height; y++) for (let x = 0; x < stain.width; x++) { const j = y * stain.width + x; stA[j] = arrival((x + .5) * 4, (y + .5) * 4); stG[j] = 0.7 + 0.6 * vn(x / 1.7, y / 1.7) * vn(x / 9 + 5, y / 9); }
  function drawStain(tau) {
    const key = tau < -0.05 ? 'dry' : tau > ASPAN + 1.2 ? 'done' : tau.toFixed(3); if (key === stKey) return; stKey = key;
    const d = stD.data, w = stain.width, n = w * stain.height, sl = F.TSLOT, pitch = V ? sl[1][1] - sl[0][1] : sl[1][0] - sl[0][0];
    for (let j = 0; j < n; j++) { const dd = tau - stA[j]; if (dd <= 0) { d[j * 4 + 3] = 0; continue; }
      const x = V ? ((j - j % w) / w) * 4 : (j % w) * 4, fi = cl((x - sl[0][V ? 1 : 0]) / pitch, 0, 4.999), i0 = Math.floor(fi), u = fi - i0, c0 = HUE[i0], c1 = HUE[i0 + 1];
      const wet = dd >= 0.3 ? 1 : dd / 0.3, rim = dd < 0.06 ? dd / 0.06 : Math.max(0, 1 - (dd - 0.06) / 0.35), dry = 1 - 0.35 * cl((dd - 0.5) / 1.5);
      d[j * 4] = lerp(c0[0], c1[0], u) * (1 - rim * 0.45); d[j * 4 + 1] = lerp(c0[1], c1[1], u) * (1 - rim * 0.45); d[j * 4 + 2] = lerp(c0[2], c1[2], u) * (1 - rim * 0.4);
      d[j * 4 + 3] = Math.min(255, (wet * 0.44 * stG[j] * dry + rim * 0.34) * 255); }
    stx.putImageData(stD, 0, 0);
  }
  // pencil shavings + graphite dust on the storyboard; they scatter when the panels lift
  const dustC = $('dust'), dux = dustC.getContext('2d'), DUST = []; let duKey = '';
  { const R = PX.rng(4242); for (let i = 0; i < 6; i++) for (let j = 0; j < 16; j++) { const sl = F.SLOT[i], sh = j < 5; DUST.push({ x: sl[0] + R() * PW, y: sl[1] + PH * (0.55 + R() * 0.6), t: PA[i][0] + R() * (PA[i][1] - PA[i][0]), sh, r: sh ? 5 + R() * 7 : 0.7 + R() * 1.5, a0: R() * 6.28, dx: (R() - 0.5) * 2, dy: -0.4 - R(), sp: 0.5 + R(), i }); } }
  function drawDust(t) {
    const sc = seg(t, C.lift, C.lift + 0.7, E.o3), key = t < C.draw0 ? 'none' : (t < C.draw1 + 0.3 ? t.toFixed(2) : '') + '|' + sc.toFixed(3); if (key === duKey) return; duKey = key;
    dux.clearRect(0, 0, dustC.width, dustC.height);
    DUST.forEach(q => { if (t < q.t) return; const dly = cl((sc * 1.3 - q.i * 0.04)), dist = dly * (90 + 190 * q.sp), x = q.x + q.dx * dist, y = q.y + q.dy * dist * 0.8, al = 1 - 0.75 * dly;
      if (q.sh) { dux.strokeStyle = 'rgba(196,150,104,' + (0.9 * al).toFixed(3) + ')'; dux.lineWidth = 2.2; dux.beginPath(); dux.arc(x, y, q.r, q.a0 + dly * 5 * q.sp, q.a0 + dly * 5 * q.sp + 3.6); dux.stroke(); dux.strokeStyle = 'rgba(60,60,64,' + (0.7 * al).toFixed(3) + ')'; dux.lineWidth = 0.8; dux.beginPath(); dux.arc(x, y, q.r + 1.2, q.a0 + dly * 5 * q.sp, q.a0 + dly * 5 * q.sp + 3.6); dux.stroke(); }
      else { dux.fillStyle = 'rgba(42,42,45,' + (0.5 * al).toFixed(3) + ')'; dux.beginPath(); dux.arc(x, y, q.r, 0, 7); dux.fill(); } });
  }

  // ---------------------------------------------------------------- end card (lives in the last storyboard panel)
  const wm = $('wm'), logo = $('logo'), mkc = $('mk'), bar = $('bar'), dom = $('dom'), DOMAIN = 'powerstudios.online', endw = $('endw');
  const M = V ? 180 : 268, FS = V ? 128 : 198, GAP = V ? 34 : 52; let LG = null, mkKey = '', duK = '';
  function layoutEnd() {
    wm.style.fontSize = FS + 'px'; mkc.style.width = mkc.style.height = M * 1.1 + 'px'; mkc.style.left = mkc.style.top = -M * 0.05 + 'px';
    const ww = wm.offsetWidth || FS * 3.3, gw = M + GAP + ww; wm.style.left = (M + GAP) + 'px'; wm.style.top = (M / 2 - FS * 0.53) + 'px';
    bar.style.left = '0px'; bar.style.width = gw + 'px'; bar.style.top = (M + (V ? 50 : 66)) + 'px';
    LG = { gw, cx: V ? W / 2 - 35 : W / 2, y0: H * (V ? 0.37 : 0.34), y1: H * (V ? 0.25 : 0.15), s1: V ? 0.66 : 0.6 };
    $('live').style.top = H * (V ? 0.425 : 0.435) + 'px'; dom.style.top = H * (V ? 0.46 : 0.49) + 'px'; $('mail').style.top = H * (V ? 0.555 : 0.715) + 'px';
    const du = $('domul'), dw = V ? 760 : 1080; du.style.width = dw + 'px'; du.style.height = dw / 15 + 'px'; du.style.left = (LG.cx - dw / 2) + 'px'; du.style.top = (H * (V ? 0.46 : 0.49) + (V ? 98 : 140)) + 'px';
    endw.style.transform = 'translate(' + endTL[0].toFixed(3) + 'px,' + endTL[1].toFixed(3) + 'px) rotate(' + B.rot + 'deg) scale(' + SE + ')';
  }
  const LD = 0.74;       // seconds the pencil takes to draw the mark
  function drawMark(t) {
    const pr = seg(t, C.logo, C.logo + LD, E.io2), ink = seg(t, C.ink, C.ink + 0.6), dot = seg(t, C.ink + 0.32, C.ink + 0.7, E.ob);
    const key = pr.toFixed(4) + '|' + ink.toFixed(3) + '|' + dot.toFixed(3); if (key === mkKey) return; mkKey = key;
    const x = mkc.getContext('2d'), k = 5.5; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 660, 660);
    if (pr > 0 && ink < 1) { x.globalAlpha = 1 - ss(0.3, 1, ink); PX.render(x, MK, k, pr, 0, null); PX.tooth(x, tooth, 660, 660, 2.4); x.globalAlpha = 1; }
    if (ink > 0) { const n = 132, a = inkMap.a, d = inkMap.d.data; for (let j = 0; j < n * n; j++) { const q = (ink - a[j]) / 0.09; d[j * 4 + 3] = q <= 0 ? 0 : q >= 1 ? 255 : q * 255; } inkMap.x.putImageData(inkMap.d, 0, 0);
      const tx = tmpInk.getContext('2d'); tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, 660, 660); tx.setTransform(k, 0, 0, k, 10 * k, 10 * k); tx.fillStyle = '#141416'; tx.fill(P_MARK, 'evenodd'); tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'destination-in'; tx.drawImage(inkMap, 0, 0, 660, 660); x.drawImage(tmpInk, 0, 0); }
    if (dot > 0) { x.fillStyle = '#E31737'; x.beginPath(); x.arc(92 * k, 92 * k, 9 * k * dot, 0, 7); x.fill(); }
  }
  // ---------------------------------------------------------------- waveform (footage half)
  const wv = $('wave'), wxc = wv.getContext('2d');
  function drawWave(t) {
    wxc.clearRect(0, 0, W, H); if (t < C.sound - 0.02 || t > C.shot + 0.7) return;
    const N = V ? 58 : 110, x0 = W * 0.07, x1 = W * (V ? 0.86 : 0.93), cy = H * (V ? 0.70 : 0.78), step = (x1 - x0) / (N - 1), bw = 6, mh = V ? 190 : 170, grow = t - C.sound, fall = t - C.shot;
    for (let i = 0; i < N; i++) { const rel = (i - N * 0.5) / N, tt = t + rel * 2.2, c = Math.abs(rel) * 2; let a = cl((grow - c * 0.2) / 0.18); a = a * a * (3 - 2 * a);
      let hgt = (7 + Math.pow(envAt(tt), 0.8) * mh * (0.75 + 0.25 * hash2(i, Math.floor(tt * 18)))) * a, y = cy, al = (rel <= 0 ? 0.95 : 0.42) * a;
      if (fall > 0) { const d = Math.max(0, fall - (1 - c) * 0.12); y += d * d * 1500; al *= cl(1 - d / 0.45); hgt *= cl(1 - d * 1.2); }
      if (al <= 0.003) continue; wxc.fillStyle = 'rgba(250,244,232,' + al.toFixed(3) + ')'; wxc.beginPath(); wxc.roundRect(x0 + i * step - bw / 2, y - hgt / 2, bw, hgt, bw / 2); wxc.fill(); }
    const pa = cl(grow / 0.3) * cl(1 - fall / 0.2); if (pa > 0) { wxc.fillStyle = 'rgba(250,244,232,' + (0.9 * pa).toFixed(3) + ')'; wxc.fillRect(x0 + (N * 0.5) * step - 1, cy - mh * 0.72, 2, mh * 1.44); }
  }

  // ---------------------------------------------------------------- the frame
  const wA = $('wA'), wC = $('wC'), wE = $('wE'), wP = $('wP'), wL = $('wL'), wF = $('wF'), pw = $('paperworld'), board = $('board'), s3 = $('s3'), w3 = $('w3'), w3g = $('w3g'), w3h = $('w3h'), hs = $('hs'), tcEl = $('tc'), rbar = $('rbar'), fgb = $('fgb'), todA = $('todA'), todB = $('todB'), motes = $('motes');
  const pen = $('pen'), psh = $('psh'), brs = $('brs'), bsh = $('bsh'), pen2 = $('pen2'), psh2 = $('psh2'), hud = $('hud'), grain = $('grain'), flash = $('flash'), snare = $('snare');
  const feel = $('feel'), feelin = $('feelin'), mont = $('mont'), ulc = $('ul'), ulx = ulc.getContext('2d'); let ulKey = '', hudKey = '', grKey = '';
  const PEN_S = 0.56, lspans = Array.from(wm.children), RJ = [-3.2, 2.1, -1.4, 2.6, -2.2, 3.1];
  const PCT = [[0, 0], [C.t[1], 6], [C.draw0, 9], [C.draw1, 30], [C.cut, 34], [C.brush, 52], [C.sound, 72], [C.shot, 88], [C.feel, 100]];
  const pct = t => { for (let i = 1; i < PCT.length; i++) if (t <= PCT[i][0]) return lerp(PCT[i - 1][1], PCT[i][1], (t - PCT[i - 1][0]) / (PCT[i][0] - PCT[i - 1][0])); return 100; };

  const NOTES = Array.from(document.querySelectorAll('.hw,.mk')).map(el => ({ el, at: +el.dataset.at, d: +el.dataset.d, svg: el.tagName.toLowerCase() === 'svg', k: '' }));
  function notes(t) { NOTES.forEach(n => { const u = cl((t - n.at) / n.d), k = u.toFixed(3); if (k === n.k) return; n.k = k; n.el.style.visibility = u > 0 ? 'visible' : 'hidden';
    if (n.svg) n.el.firstChild.setAttribute('stroke-dashoffset', (1 - u).toFixed(4)); else n.el.style.clipPath = 'inset(-25% ' + ((1 - u) * 100).toFixed(1) + '% -25% -6%)'; }); }
  const TOD = [[0, [226, 234, 250]], [C.swap, [246, 244, 240]], [C.cut, [255, 247, 232]], [C.sound, [255, 232, 198]], [C.white, [255, 244, 228]], [C.twist + 1.2, [255, 230, 196]], [D, [255, 226, 190]]];
  const tod = t => { for (let i = 1; i < TOD.length; i++) if (t <= TOD[i][0]) { const u = (t - TOD[i - 1][0]) / (TOD[i][0] - TOD[i - 1][0]); return 'rgb(' + TOD[i - 1][1].map((v, j) => Math.round(lerp(v, TOD[i][1][j], u))).join(',') + ')'; } return 'rgb(255,212,166)'; };
  const MO = Array.from(motes.children).map((el, i) => ({ el, x: hash2(i, 1), y: hash2(i, 2), s: 0.12 + hash2(i, 3) * 0.5, v: 0.4 + hash2(i, 4), ph: hash2(i, 5) * 6.28 })); let todK = '';
  function air(t, on) { motes.style.display = on ? 'block' : 'none'; if (!on) return; const c = tod(t); if (c !== todK) { todK = c; todA.style.background = todB.style.background = c; }
    MO.forEach(m => { const x = ((m.x + t * 0.006 * m.v) % 1) * (W + 100) - 50 - (W * 0.25 - m.y * H * 0.2), y = ((m.y + 0.35 * m.x - t * 0.004 * m.v + 1) % 1) * (H * 0.8), a = (0.16 + 0.24 * Math.sin(t * 0.7 * m.v + m.ph)) * (m.s > 0.4 ? 0.6 : 1) * cl(1.3 - (x / W + y / H));
      m.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + m.s.toFixed(3) + ')'; m.el.style.opacity = Math.max(0, a).toFixed(3); }); }
  function frame(t) {
    const inA = t < C.cut, inEnd = t >= C.white - 0.001, in3 = !inA && t < C.sound + BT - 0.0005, tau = t - C.brush;
    // ---------- the desk (2D): script, storyboard, and at the very end the pull-back
    pw.style.display = (inA || inEnd) ? 'block' : 'none';
    if (inA || inEnd) {
      const cam = camA(t), twisted = inEnd && t >= C.twist - 0.02, showDesk = inA || twisted;
      [wA, wC, wP, wL, wF].forEach(e => { e.style.display = showDesk ? 'block' : 'none'; }); wE.style.display = inEnd ? 'block' : 'none';
      [wA, wC, wE, wP, wL].forEach(e => setWorld(e, cam, 0)); setWorld(wF, cam, 0.22);
      typing(t); notes(t); wL.style.marginLeft = (t * 4).toFixed(1) + 'px';
      const up = seg(t, U0, U1, E.io2), uk = up.toFixed(4); if (uk !== ulKey) { ulKey = uk; ulx.clearRect(0, 0, 1380, 132); if (up > 0) { PX.render(ulx, UL, 3, up, 0, null); PX.tooth(ulx, tooth, 1380, 132, 1.6); } }
      const bu = seg(t, C.swap, C.swap + 0.8, E.o5), bo = V ? [260, 2500] : [2200, 1000], bcx = B.cx + bo[0] * (1 - bu), bcy = B.cy + bo[1] * (1 - bu), brot = B.rot + 11 * (1 - bu);
      board.style.left = (bcx - B.w / 2) + 'px'; board.style.top = (bcy - B.h / 2) + 'px'; board.style.transform = 'rotate(' + brot.toFixed(3) + 'deg)';
      drawDust(t);
      for (let i = 0; i < 6; i++) {
        const p = panels[i], prog = inEnd ? 1 : t >= PA[i][1] ? 1 : cl((t - PA[i][0]) / (PA[i][1] - PA[i][0])); boardCard(p, redrawLines(p, prog, 0, -1));
        const c = F.SLOT[i], h = inEnd ? 0 : seg(t, C.lift + i * 0.04, C.lift + 0.42 + i * 0.04, E.o3), q = onSheet(B, c[0] + PW / 2, c[1] + PH / 2, bcx, bcy, brot);
        p.card.style.display = (inEnd && i === 5) ? 'none' : 'block';
        p.card.style.transform = 'translate(' + (q[0] - PW / 2).toFixed(2) + 'px,' + (q[1] - h * 22 - PH / 2).toFixed(2) + 'px) rotate(' + (brot + h * RJ[i]).toFixed(3) + 'deg) scale(' + (1 + 0.13 * h).toFixed(5) + ')';
        const sh = $('cs' + i), st = $('ct' + i), tr = 'translate(' + (3 + h * 38).toFixed(1) + 'px,' + (4 + h * 56).toFixed(1) + 'px) scale(' + (1 + h * 0.04).toFixed(3) + ')';
        sh.style.transform = st.style.transform = tr; sh.style.opacity = (h * (1 - h) * 1.6 * 0.6).toFixed(3); st.style.opacity = (h * h * 0.5).toFixed(3);       // the shadow softens as the paper rises
      }
      const pd = penDesk(t); pen.style.display = psh.style.display = ((t > U0 - 0.7 && t < C.draw1 + 0.6) || twisted) ? 'block' : 'none'; place(pen, psh, pd.x, pd.y, pd.h, pd.ang, PEN_S, 60);
      wL.style.opacity = inEnd ? seg(t, C.twist, C.twist + 0.7).toFixed(3) : 1; $('vig').style.opacity = inEnd ? seg(t, C.twist, C.twist + 0.7).toFixed(3) : 1;
    }
    // ---------- the strip (3D): clips drop in, fold up into dioramas, ink sweeps, the hero fills the frame
    s3.style.display = in3 ? 'block' : 'none';
    if (in3) {
      const c3 = cam3(t), flatHero = t >= C.push + (C.sound - C.push) * 0.5 + 0.1; hs.style.perspective = flatHero ? 'none' : P3 + 'px'; w3g.style.transform = w3.style.transform = w3h.style.transform = 'translateZ(' + P3 + 'px) rotateX(' + c3[3].toFixed(4) + 'deg) rotateZ(' + c3[4].toFixed(4) + 'deg) translate3d(' + (-c3[0]).toFixed(3) + 'px,' + (-c3[1]).toFixed(3) + 'px,' + (-c3[2]).toFixed(3) + 'px)';
      const st = t >= C.pop + 0.2 ? Math.floor((t - C.pop - 0.2) * 12) : -1, v = st >= 0 ? st % 3 : 0;       // stop-motion on twos
      const ap = seg(t, C.cut + 0.2, C.cut + 1.0, E.io2), ak = ap.toFixed(3); if (ak !== a1Key) { a1Key = ak; [[a1, A1S, ap], [a2, A2S, seg(t, C.cut + 0.45, C.cut + 1.25, E.io2)]].forEach(q => { const x = q[0].getContext('2d'); x.clearRect(0, 0, q[0].width, q[0].height); if (q[2] > 0) { PX.render(x, q[1], 1, q[2], 0, null); PX.tooth(x, tooth, q[0].width, q[0].height, 1.2); } }); }
      drawStain(tau); notes(t);
      if (flatHero) { w3h.style.transform = 'none'; w3h.style.left = '0px'; w3h.style.top = '0px'; } else { w3h.style.left = W / 2 + 'px'; w3h.style.top = H / 2 + 'px'; }
      for (let i = 0; i < 6; i++) {
        const p = panels[i], od = (5 - i) * 0.05, drop = 1 - seg(t, C.cut + od, C.cut + od + 0.36, E.i2), land = t - (C.cut + od + 0.36);
        const tr0 = t - (C.pop + (5 - i) * 0.07), po = 1 - ss(p.avgA + 0.2, p.avgA + 0.7, tau), wa = ss(p.avgA - 0.3, p.avgA + 0.1, tau);
        let la = 1 - ss(0.6, 1.25, tau - p.avgA); if (i === 0) la = 1 - ss(C.sound - 0.08, C.sound + 0.45, t);
        const ch = la > 0.004 ? redrawLines(p, 1, v, st) : false; compose(p, la, tau, po, ch); if (po > 0.004) cutouts(p, wa, ch);
        p.ps.style.opacity = p.pf.style.opacity = po.toFixed(3);
        [p.pb, p.ps, p.pf].forEach((el, k) => {
          const tk = tr0 - k * 0.06, fd = V && i > 0 ? 1 - seg(t, C.push - 0.2 + (5 - i) * 0.03, C.push + 0.3 + (5 - i) * 0.03, E.io) : 1, r = (tk <= 0 ? 0 : E.ob(cl(tk / 0.5)) + (tk > 0.5 ? 0.06 * Math.exp(-(tk - 0.5) * 7) * Math.sin((tk - 0.5) * 24) : 0)) * fd, rc = cl(r), hy = wyi(i) + PH * (1 + (DK[k] - 1) * rc);
          const bounce = land > 0 && tk <= 0 ? 1 - 0.02 * Math.exp(-land * 16) * Math.cos(land * 34) : 1;
          if (i === 0 && flatHero) { const sc = P3 / (c3[1] - hy0); el.style.transformOrigin = '0 0'; el.style.transform = k === 0 ? 'translate(' + (W / 2 + (wx(0) - c3[0]) * sc).toFixed(3) + 'px,' + (H / 2 - c3[2] * sc * 0 - PH / 2 * sc).toFixed(3) + 'px) scale(' + sc.toFixed(5) + ')' : 'scale(0)'; p.g[k].style.opacity = 0; return; }
          if (i === 0) el.style.transformOrigin = '50% 100%';
          el.style.transform = 'translate3d(' + wx(i).toFixed(2) + 'px,' + (hy - PH - drop * 30).toFixed(2) + 'px,' + (1.2 + k * 0.8 + drop * 150).toFixed(2) + 'px) rotateX(' + (-90 * r).toFixed(3) + 'deg) rotateZ(' + (drop * RJ[i] * 1.2).toFixed(3) + 'deg) scale(' + bounce.toFixed(4) + ')';
          const dd = V ? Math.abs(hy - c3[6]) : Math.abs(xc(i) - c3[5]), bl = (i === 0 && t > C.push) || rc < 0.5 ? 0 : Math.round(cl((dd - (V ? 520 : 460)) / 800) * 9) / 2, bk = bl ? 'blur(' + bl + 'px)' : 'none'; if (el._b !== bk) { el._b = bk; el.style.filter = bk; }
          const g = p.g[k]; g.style.transform = 'translate3d(' + (wx(i) + 12 * rc + drop * 40).toFixed(1) + 'px,' + (hy - 30 + drop * 50).toFixed(1) + 'px,1.1px)'; g.style.opacity = ((k === 0 ? 1 : po) * Math.max(rc * 0.55, k === 0 ? drop * 0.6 : 0)).toFixed(3);
        });
      }
      if (V) $('ph').style.top = lerp(F.TSLOT[0][1] - 4, S.h - 40, seg(t, C.pop, C.sound)) + 'px'; else $('ph').style.left = lerp(F.TSLOT[0][0] - 4, S.w - 40, seg(t, C.pop, C.sound)) + 'px';
      // the editor wakes up as the ink passes: clip tabs and the titles lane take their colours, the render bar turns green, the timecode counts
      const fr = Math.floor(t * 30 + 1e-6), tcs = '00:00:' + String(Math.floor(fr / 30)).padStart(2, '0') + ':' + String(fr % 30).padStart(2, '0'); if (tcEl._k !== tcs) { tcEl._k = tcs; tcEl.textContent = tcs; }
      for (let i = 0; i < 6; i++) { const on = tau > panels[i].avgA + 0.15, el = $('tab' + i); if (el._on !== on) { el._on = on; el.className = on ? 'tab on' : 'tab'; } }
      const l2 = tau > ASPAN * 0.55, lv = $('lv2'); if (lv._on !== l2) { lv._on = l2; lv.classList.toggle('on', l2); }
      const rp = (cl(tau / (ASPAN + 0.3)) * 100).toFixed(1), rk = rp + ''; if (rbar._k !== rk) { rbar._k = rk; rbar.style.background = 'linear-gradient(' + (V ? '0deg' : '270deg') + ',#3d9a5d ' + rp + '%,#c0503f ' + rp + '%)'; }
      const fu = seg(t, C.move, C.push + 0.2), fo = seg(t, C.move - 0.2, C.move + 0.4) * (1 - seg(t, C.push, C.push + 0.4)); fgb.style.opacity = (0.92 * fo).toFixed(3);
      fgb.style.transform = V ? 'translate(' + (-330 + fu * 60).toFixed(1) + 'px,' + (H * 0.74 + fu * 420).toFixed(1) + 'px)' : 'translate(' + (W * 0.86 - fu * W * 1.35).toFixed(1) + 'px,' + (H * 0.6).toFixed(1) + 'px)';
      const bd = brushStrip(t); brs.style.display = bsh.style.display = (t > C.brush - 0.65 && t < C.brush + 1.15) ? 'block' : 'none'; place(brs, bsh, bd.x, bd.y, bd.h, bd.ang, 0.62, 55, 4);
    }
    air(t, inA || inEnd || in3);
    // ---------- montage on the beat: scale on kicks, light leaks on snares
    const inMont = t >= C.sound + BT - 0.001 && t < C.shot + 0.02; mont.style.display = inMont ? 'block' : 'none';
    mont.style.transform = 'scale(' + (1.014 + beatPulse(t) * 1.5 + 0.03 * (((t - C.sound) % BT) / BT)).toFixed(5) + ')';
    let sn = 0; if (t >= C.sound && t < C.shot + 0.5) [1, 3, 4.5].forEach(k => { const d = t - (C.sound + k * BT); if (d >= 0) sn = Math.max(sn, 0.7 * Math.exp(-d * 7)); });
    snare.style.opacity = sn.toFixed(3); snare.style.transform = 'scaleX(' + (Math.floor((t - C.sound) / BT) % 2 ? -1 : 1) + ')';
    drawWave(t);
    // ---------- the held shot (real moving footage, graded warm)
    const inFeel = t >= C.shot - 0.001 && t < C.white + 0.02; feel.style.display = inFeel ? 'block' : 'none';
    if (inFeel) {
      const u = (t - C.shot) / (C.white - C.shot), lift = t - C.feel, sw = lift > 0 ? Math.exp(-lift * 1.3) : 0;
      feelin.style.transform = 'scale(' + (1.03 + 0.13 * (u * 0.7 + 0.3 * u * u) + 0.012 * ss(0, 1.2, lift)).toFixed(5) + ') translate(' + (-u * 0.6).toFixed(3) + '%,' + (-u * 0.8).toFixed(3) + '%)';
      $('glow').style.opacity = (0.2 + 0.2 * u + 0.5 * sw + 0.3 * ss(0, 1, lift)).toFixed(3);
      $('leak').style.opacity = (0.75 * Math.exp(-(t - C.shot) * 2.2) + 0.14 + 0.42 * sw + 0.1 * Math.sin(t * 0.9)).toFixed(3); $('leak').style.transform = 'translateX(' + (-6 + u * 9).toFixed(2) + '%) scale(1.25)';
      $('bokeh').style.opacity = (0.12 + 0.4 * ss(-0.4, 1.4, lift)).toFixed(3); $('bokeh').style.transform = 'translate(' + (4 - u * 7).toFixed(2) + '%,' + (-1 + u * 2).toFixed(2) + '%) scale(1.35)';
      $('streak').style.opacity = (0.45 * ss(-0.3, 0.5, lift) * (0.75 + 0.25 * Math.sin(t * 1.7))).toFixed(3); $('streak').style.transform = 'translate(' + (8 - u * 10).toFixed(2) + '%,-9%) scale(1.5,1)';
    }
    let fl = Math.max(0.9 * ss(C.shot - 0.2, C.shot, t) * (1 - ss(C.shot, C.shot + 0.55, t)), ss(C.white - 0.5, C.white - 0.02, t) * (1 - ss(C.white, C.white + 0.4, t)));
    if (t >= C.sound && t < C.shot) fl = Math.max(fl, 0.1 * Math.exp(-(((t - C.sound) % BT)) * 14));
    flash.style.opacity = fl.toFixed(3);
    // ---------- end card
    if (inEnd && LG) {
      const job = $('job'), ji = seg(t, C.white + 0.08, C.white + 0.4, E.o3), jo = seg(t, C.logo - 0.32, C.logo - 0.06, E.i2);
      job.style.opacity = (ji * (1 - jo)).toFixed(3); job.style.transform = 'translateY(' + ((1 - ji) * 16 - jo * 10).toFixed(2) + 'px)';
      const mv = seg(t, C.live - 0.1, C.live + 0.6, E.io), s = lerp(1, LG.s1, mv), ly = lerp(LG.y0, LG.y1, mv);
      logo.style.transform = 'translate(' + (LG.cx - LG.gw * s / 2).toFixed(2) + 'px,' + ly.toFixed(2) + 'px) scale(' + s.toFixed(4) + ')'; logo.style.display = t >= C.logo - 0.05 ? 'block' : 'none';
      drawMark(t);
      lspans.forEach((sp, j) => { const u = seg(t, C.ink + 0.06 + j * 0.05, C.ink + 0.46 + j * 0.05, E.o5); sp.style.opacity = u.toFixed(3); sp.style.transform = 'translateY(' + ((1 - u) * 0.22).toFixed(4) + 'em)'; });
      const bi = seg(t, C.bar0 - 0.3, C.bar0, E.o3) * (1 - seg(t, C.live - 0.15, C.live + 0.2)), bf = seg(t, C.bar0, C.bar1, E.io2);
      bar.style.opacity = bi.toFixed(3); $('bfi').style.width = (bf * 100).toFixed(3) + '%'; $('bkn').style.left = (bf * 100).toFixed(3) + '%'; $('bkn').style.transform = 'scale(' + (1 + 0.5 * Math.exp(-Math.max(0, t - C.bar1) * 9) * (t >= C.bar1 ? 1 : 0)).toFixed(3) + ')';
      // the pencil that draws the mark comes in from the lower left, so it never passes over the sentence
      const g = head(MK, seg(t, C.logo, C.logo + LD, E.io2)), k2 = M * 1.1 / 120, px = LG.cx - LG.gw / 2 - M * 0.05 + g.x * k2, py = LG.y0 - M * 0.05 + g.y * k2;
      const pin = seg(t, C.logo - 0.3, C.logo, E.o3), pout = seg(t, C.logo + LD, C.logo + LD + 0.5, E.i2), ox = -W * (V ? 0.5 : 0.36), oy = H * 0.7;
      const qx = lerp(lerp(px + ox, px, pin), px + ox, pout), qy = lerp(lerp(py + oy, py, pin), py + oy, pout), hh = Math.max(1 - seg(t, C.logo - 0.12, C.logo), seg(t, C.logo + LD, C.logo + LD + 0.2));
      pen2.style.display = psh2.style.display = (t > C.logo - 0.32 && t < C.logo + LD + 0.52) ? 'block' : 'none'; place(pen2, psh2, qx, qy, hh, 128 + 4 * Math.sin(t * 9), V ? 0.62 : 0.78, 60);
      const lv = seg(t, C.live, C.live + 0.4, E.o3); $('live').style.opacity = lv.toFixed(3); $('live').style.transform = 'translateY(' + ((1 - lv) * 14).toFixed(2) + 'px)';
      $('live').firstChild.style.opacity = t < C.live ? 0 : (0.45 + 0.55 * (Math.cos((t - C.live) * 5.2) * 0.5 + 0.5)).toFixed(3);
      const nc = Math.floor(cl((t - C.domain) / 0.7) * DOMAIN.length + 1e-6), dk = 'd' + nc; if (dom._k !== dk) { dom._k = dk; dom.innerHTML = DOMAIN.slice(0, nc).replace('.', '<u>.</u>') + '<span style="opacity:0">' + DOMAIN.slice(nc) + '</span>'; }
      const dp = seg(t, C.domain + 0.85, C.domain + 1.3, E.io2), dkk = dp.toFixed(4); if (dkk !== duK) { duK = dkk; const x = $('domul').getContext('2d'); x.clearRect(0, 0, 1800, 120); if (dp > 0) { PX.render(x, DU, 3, dp, 0, null); PX.tooth(x, tooth, 1800, 120, 1.6); } }
      const ml = seg(t, C.mail, C.mail + 0.45, E.o3); $('mail').style.opacity = ml.toFixed(3); $('mail').style.transform = 'translateY(' + ((1 - ml) * 12).toFixed(2) + 'px)';
      $('loopw').style.opacity = seg(t, C.twist + 1.0, C.twist + 1.2).toFixed(3);
    }
    // ---------- render readout
    const exp = t >= C.twist + 0.55, hv = (t > 0.2 && t < C.white - 0.4) || exp, pc = Math.round(pct(t)), onFilm = t >= C.sound - 0.2 && !exp, hk = hv + '|' + pc + '|' + onFilm + '|' + exp;
    if (hk !== hudKey) { hudKey = hk; hud.style.display = hv ? 'block' : 'none'; hud.style.color = onFilm ? 'rgba(250,244,232,.96)' : 'rgba(42,42,44,.86)'; hud.style.textShadow = onFilm ? '0 1px 6px rgba(0,0,0,.5)' : 'none';
      hud.innerHTML = exp ? '<i></i>EXPORTED · powerstudios.online' : (pc >= 100 ? '<i></i>' : '') + 'RENDER ' + String(pc).padStart(3, ' ') + '%'; }
    hud.style.opacity = exp ? seg(t, C.twist + 0.55, C.twist + 0.85).toFixed(3) : (seg(t, 0.2, 0.6) * (1 - seg(t, C.white - 0.9, C.white - 0.45))).toFixed(3);
    // ---------- grain: still paper tooth in the paper half, moving film grain once the world is footage
    const film = t >= C.sound - 0.3 && t < C.white, gi = film ? Math.floor(t * 30 + 0.5) % 4 : 0, gk = gi + '|' + film;
    if (gk !== grKey) { grKey = gk; grain.style.backgroundImage = 'url(assets/media/grain' + gi + '.jpg)'; grain.style.backgroundPosition = (gi * 137) + 'px ' + (gi * 71) + 'px'; grain.style.backgroundSize = film ? '960px 540px' : '520px 292px'; }
    grain.style.opacity = film ? (inFeel ? 0.6 : 0.46) : 0.3;
  }
  window.__frame = frame;
  function start() {
    layoutEnd(); const proxy = { t: 0 }, tl = gsap.timeline({ paused: true });
    const ft = x => F.MBK ? F.MBA + x / F.MBK : x; tl.to(proxy, { t: F.DUR, duration: F.DUR, ease: 'none', onUpdate: () => frame(ft(proxy.t)) }, 0); frame(ft(0));
    window.__timelines = window.__timelines || {}; window.__timelines['main'] = tl;
  }
  const imgs = Array.from(document.images).concat([0, 1, 2, 3].map(i => { const im = new Image(); im.src = 'assets/media/grain' + i + '.jpg'; return im; }));
  Promise.all(imgs.map(im => im.complete && im.naturalWidth ? 0 : new Promise(r => { im.addEventListener('load', r); im.addEventListener('error', r); })).concat([document.fonts.load('400 20px "Courier Prime"'), document.fonts.load('560 100px "Fraunces"'), document.fonts.load('italic 400 30px "Fraunces"'), document.fonts.ready])).then(start, start);
})();
