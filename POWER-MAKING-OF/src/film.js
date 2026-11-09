/* POWER — "THIS VIDEO DOESN'T EXIST YET": the whole film as one pure function frame(t).
   A single paused GSAP timeline is the clock (HyperFrames seeks it); nothing depends on previous frames. */
(function () {
  const F = window.CFG, C = F.C, W = F.W, H = F.H, V = F.V, D = F.D, PW = F.PW, PH = F.PH, K = F.K;
  const $ = id => document.getElementById(id);
  const cl = (x, a, b) => Math.min(b == null ? 1 : b, Math.max(a == null ? 0 : a, x)), lerp = (a, b, u) => a + (b - a) * u;
  const ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const E = { lin: u => u, io: u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, o3: u => 1 - Math.pow(1 - u, 3), o5: u => 1 - Math.pow(1 - u, 5), i2: u => u * u, i3: u => u * u * u,
    ob: u => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2), io2: u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2 };
  const seg = (t, a, b, e) => (e || E.lin)(cl((t - a) / (b - a)));
  const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); };
  const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.03 + 9, y * 2.03 + 4) * 0.25 + vn(x * 4.1 + 3, y * 4.1 + 17) * 0.15 + vn(x * 8.3, y * 8.3 + 5) * 0.10;
  const rad = d => d * Math.PI / 180;

  // ---------------------------------------------------------------- geometry
  const B = F.BOARD, S = F.STRIP;
  function onSheet(sh, lx, ly, cx, cy, rot) {            // sheet-local point -> desk
    const x = lx - sh.w / 2, y = ly - sh.h / 2, c = Math.cos(rad(rot)), s = Math.sin(rad(rot));
    return [cx + x * c - y * s, cy + x * s + y * c];
  }
  const boardPt = (lx, ly) => onSheet(B, lx, ly, B.cx, B.cy, B.rot), stripPt = (lx, ly) => onSheet(S, lx, ly, S.cx, S.cy, S.rot);
  const heroC = stripPt(F.TSLOT[0][0] + PW * (V ? 0.56 : 0.5), F.TSLOT[0][1] + PH * 0.5), heroZ = (V ? H / PH : W / PW) * 1.012;

  // ---------------------------------------------------------------- sketches + panels
  const SK = window.SKETCHES.map(f => f());
  const WT = [1.3, 0.74, 0.66, 0.64, 0.72, 0.62], WS = WT.reduce((a, b) => a + b, 0), PA = []; { let a = 0; WT.forEach(w => { PA.push([C.draw0 + a / WS * (C.draw1 - C.draw0), C.draw0 + (a + w) / WS * (C.draw1 - C.draw0)]); a += w; }); }
  const tooth = $('tooth'), panels = [];
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  const tmpBy = {};
  for (let i = 0; i < 6; i++) {
    const cv = $('cc' + i), mw = i === 0 ? 480 : 320, mh = i === 0 ? 270 : 180, key = cv.width + 'x' + cv.height;
    if (!tmpBy[key]) tmpBy[key] = [mk(cv.width, cv.height), mk(cv.width, cv.height)];
    panels.push({ i, cv, ctx: cv.getContext('2d'), line: mk(cv.width, cv.height), k: cv.width / 560, lkey: '', ckey: '', mw, mh, arr: new Float32Array(mw * mh), mWet: mk(mw, mh), mFoot: mk(mw, mh), mEdge: mk(mw, mh), tmp: tmpBy[key], card: $('cd' + i), sh: $('cs' + i), minA: 9, maxA: 0 });
  }
  // watercolour arrival field (seconds after the brush touches), continuous across the whole strip
  const touchL = [F.TSLOT[5][0] + PW * 0.60, F.TSLOT[5][1] + PH * 0.56], LAG = 0.5, ASPAN = C.sound - 1.05 - C.brush;
  const dmax = Math.hypot(touchL[0] - F.TSLOT[0][0], touchL[1] - F.TSLOT[0][1]);
  panels.forEach(p => {
    const sx = F.TSLOT[p.i][0], sy = F.TSLOT[p.i][1];
    for (let y = 0; y < p.mh; y++) for (let x = 0; x < p.mw; x++) {
      const lx = sx + (x + .5) / p.mw * PW, ly = sy + (y + .5) / p.mh * PH, d = Math.hypot(lx - touchL[0], ly - touchL[1]) / dmax;
      let a = ASPAN * Math.pow(d, 1.12) + (fbm(lx / 210, ly / 210) - 0.5) * 0.8 * Math.min(1, d * 4) + (vn(lx / 46 + 40, ly / 30) - 0.5) * 0.2 + (vn(lx / 9 - ly / 21, ly / 26 + 7) - 0.5) * 0.075;
      a = Math.max(0, a); p.arr[y * p.mw + x] = a; if (a < p.minA) p.minA = a; if (a > p.maxA) p.maxA = a;
    }
    let m = 0; for (let j = 0; j < p.arr.length; j++) m += p.arr[j]; p.avgA = m / p.arr.length;
    ['mWet', 'mFoot', 'mEdge'].forEach(n => { p[n].x = p[n].getContext('2d'); p[n].d = p[n].x.createImageData(p.mw, p.mh); });
  });
  const PIG = ['72,60,52', '120,104,92', '70,52,140', '150,60,60', '60,84,96', '120,84,40'];      // pigment that pools at each wet edge
  function redrawLines(p, prog, v, st) {
    const key = prog.toFixed(4) + '|' + v + '|' + st; if (key === p.lkey) return false; p.lkey = key;
    const x = p.line.getContext('2d'); x.clearRect(0, 0, p.line.width, p.line.height);
    if (prog <= 0) return true;
    PX.render(x, SK[p.i], p.k, prog, v, st >= 0 ? SK[p.i].anim(st) : null);
    PX.tooth(x, tooth, p.line.width, p.line.height, p.k * 0.62);
    if (p.i === 0 && st >= 0) {      // hero: an outline-only pass, used as chalk once the footage is underneath
      if (!p.lineO) p.lineO = mk(p.line.width, p.line.height); const o = p.lineO.getContext('2d'); o.clearRect(0, 0, p.line.width, p.line.height);
      PX.render(o, SK[0], p.k, prog, v, SK[0].anim(st), null, q => q.kind === 'ln' || q.kind === 'hv'); PX.tooth(o, tooth, p.line.width, p.line.height, p.k * 0.62);
    }
    return true;
  }
  function masks(p, tau) {
    const n = p.mw * p.mh, a = p.arr, w = p.mWet.d.data, f = p.mFoot.d.data, e = p.mEdge.d.data;
    let scr = null; if (p.i === 2) { const q = F.PHONE; scr = [q[0] / 560 * p.mw, q[1] / 315 * p.mh, (q[0] + q[2]) / 560 * p.mw, (q[1] + q[3]) / 315 * p.mh]; }
    for (let j = 0; j < n; j++) {
      const d = tau - a[j]; let wt = d <= 0 ? 0 : d >= 0.3 ? 1 : (d / 0.3) * (d / 0.3) * (3 - 2 * d / 0.3);
      let d2 = (d - LAG) / 0.34, ft = d2 <= 0 ? 0 : d2 >= 1 ? 1 : d2 * d2 * (3 - 2 * d2);
      if (scr) { const x = j % p.mw, y = (j - x) / p.mw; if (x < scr[0] || x > scr[2] || y < scr[1] || y > scr[3]) ft = 0; }
      let ed = d <= 0 ? 0 : d < 0.1 ? d / 0.1 : Math.max(0, 1 - (d - 0.1) / 0.42);
      w[j * 4 + 3] = wt * 255; f[j * 4 + 3] = ft * 255; e[j * 4 + 3] = ed * 255;
    }
    p.mWet.x.putImageData(p.mWet.d, 0, 0); p.mFoot.x.putImageData(p.mFoot.d, 0, 0); p.mEdge.x.putImageData(p.mEdge.d, 0, 0);
  }
  const paperimg = $('paperimg'), paper2img = $('paper2img');
  function compose(p, t, lineA, tau, changed) {
    const washing = tau > p.minA - 0.02, washDone = tau > p.maxA + LAG + 0.4;
    const ck = (washing ? (washDone ? 'done' : tau.toFixed(3)) : 'dry') + '|' + lineA.toFixed(3) + '|' + (t >= C.cut ? 1 : 0);
    if (!changed && ck === p.ckey) return; p.ckey = ck;
    const x = p.ctx, w = p.cv.width, h = p.cv.height, [ta, tb] = p.tmp;
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    const ox = (p.i * 233) % 700, oy = (p.i * 131) % 500; x.drawImage(paperimg, 100 + ox, 80 + oy, 720, 405, 0, 0, w, h);
    if (washing) {
      masks(p, tau);
      const ax = ta.getContext('2d'); ax.globalCompositeOperation = 'source-over'; ax.clearRect(0, 0, w, h); ax.drawImage($('wc' + p.i), 0, 0, w, h);
      ax.globalCompositeOperation = 'destination-in'; ax.drawImage(p.mWet, 0, 0, w, h); x.drawImage(ta, 0, 0);
      ax.globalCompositeOperation = 'source-over'; ax.clearRect(0, 0, w, h); ax.fillStyle = 'rgb(' + PIG[p.i] + ')'; ax.fillRect(0, 0, w, h);
      ax.globalCompositeOperation = 'destination-in'; ax.drawImage(p.mEdge, 0, 0, w, h);
      x.globalCompositeOperation = 'multiply'; x.globalAlpha = 0.3; x.drawImage(ta, 0, 0); x.globalAlpha = 1;
      x.globalCompositeOperation = 'destination-out'; x.drawImage(p.mFoot, 0, 0, w, h); x.globalCompositeOperation = 'source-over';
    }
    if (lineA > 0.004) {
      x.globalAlpha = lineA; x.drawImage(p.line, 0, 0);
      if (washing) {       // where the footage has arrived the graphite reads as chalk for a moment
        const bx = tb.getContext('2d'); bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, w, h); bx.drawImage(p.lineO || p.line, 0, 0);
        bx.globalCompositeOperation = 'source-in'; bx.fillStyle = 'rgb(250,244,232)'; bx.fillRect(0, 0, w, h);
        bx.globalCompositeOperation = 'destination-in'; bx.drawImage(p.mFoot, 0, 0, w, h);
        x.globalAlpha = Math.min(1, lineA * 0.82); x.drawImage(tb, 0, 0);
      }
      x.globalAlpha = 1;
    }
  }
  // pen head of a sketch at progress p (sketch units), without drawing
  function head(Sk, p) {
    const st = Sk.strokes, o = [0, 0]; let prev = null;
    for (let i = 0; i < st.length; i++) {
      const s = st[i]; if (s.re) continue;
      if (p < s.t0) { PX.pt(s, 0, 0, null, o); if (!prev) return { x: o[0], y: o[1], down: 0 }; const a = prev, u = cl((p - a.t) / Math.max(1e-6, s.t0 - a.t)); return { x: lerp(a.x, o[0], u), y: lerp(a.y, o[1], u), down: 0 }; }
      if (p <= s.t1) { const n = s.pts.length - 1; PX.pt(s, Math.round((p - s.t0) / (s.t1 - s.t0) * n), 0, null, o); return { x: o[0], y: o[1], down: 1 }; }
      PX.pt(s, s.pts.length - 1, 0, null, o); prev = { x: o[0], y: o[1], t: s.t1 };
    }
    return { x: prev.x, y: prev.y, down: 0 };
  }
  // one-off strokes: the underline on the script, the logo outline, the line under the domain
  const UL = PX.Sketch(9); UL.hv(['c', [[20, 25], [150, 22], [290, 24], [418, 20]]], { w: 1.3, tin: 0.03, tout: 0.1, a: 0.95 }); UL.done();
  const U0 = C.t[1] + 0.95, U1 = U0 + 0.62;
  const MK = PX.Sketch(808); {
    const k = 1, X = x => 10 + x * k, Y = y => 10 + y * k, o = { w: 0.6, tin: 0.02, tout: 0.03, clean: 1 };
    const pts = []; const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 8; i++) { const a = rad(a0 + (a1 - a0) * i / 8); pts.push([X(cx + Math.cos(a) * 30), Y(cy + Math.sin(a) * 30)]); } };
    pts.push([X(30), Y(0)]); arc(70, 30, -90, 0); arc(70, 70, 0, 90); arc(30, 70, 90, 180); arc(30, 30, 180, 270); pts.push([X(34), Y(0.4)]);
    MK.hv(['p', pts], o);                                                   // the rounded square in one stroke
    const bz = (p0, p1, p2, p3) => { const r = []; for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; r.push([X(u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]), Y(u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1])]); } return r; };
    MK.hv(['p', [[X(34), Y(22)], [X(30), Y(80)], [X(40), Y(80)], [X(47), Y(60)], [X(58), Y(60)]].concat(bz([58, 60], [70, 60], [78, 52], [78, 41])).concat(bz([78, 41], [78, 30], [70, 22], [58, 22])).concat([[X(33.6), Y(22)]])], o);
    MK.hv(['e', X(82), Y(82), 9, 9], o); MK.done();
  }
  const DU = PX.Sketch(31); DU.hv(['c', [[12, 20], [200, 16], [400, 21], [588, 15]]], { w: 1.2, tin: 0.03, tout: 0.12 }); DU.done();
  const inkMap = (() => { const n = 132, a = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x - n * 0.36, y - n * 0.62) / (n * 0.86); a[y * n + x] = d * 0.42 + (fbm(x / 26, y / 26) - 0.5) * 0.3 + (fbm(x / 5, y / 7) - 0.5) * 0.07; } const c = mk(n, n); c.x = c.getContext('2d'); c.d = c.x.createImageData(n, n); c.a = a; return c; })();
  const P_MARK = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');

  // ---------------------------------------------------------------- camera
  const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
  function camera(t) {
    let p, area;
    if (t < C.cut) {
      area = 0; p = F.CAM.a0.slice(); p[2] *= 1 + 0.05 * seg(t, 0, C.t[1], E.lin);
      p = mix(p, F.CAM.a1, seg(t, C.t[1] - 0.3, C.t[1] + 1.25, E.io));
      const a2 = F.CAM.a2.slice(); a2[3] = B.rot - 0.5;
      p = mix(p, a2, seg(t, C.swap - 0.25, C.swap + 1.5, E.io));
      const fin = seg(t, C.draw0 - 0.35, C.draw0 + 0.55, E.io) * (1 - seg(t, C.draw1 - 0.85, C.draw1 + 0.1, E.io)), fc = focus(t);
      p[0] = lerp(p[0], lerp(B.cx, fc[0], 0.78), fin); p[1] = lerp(p[1], lerp(B.cy, fc[1], 0.78), fin); p[2] *= 1 + (V ? 0.72 : 0.50) * fin;
      p[2] *= 1 + 0.02 * seg(t, C.draw0, C.draw1) + 0.075 * seg(t, C.lift - 0.1, C.cut, E.i2);
      p[0] += Math.sin(t * 0.43 + 1) * 7 / p[2]; p[1] += Math.cos(t * 0.37) * 5 / p[2]; p[3] += Math.sin(t * 0.29) * 0.22;
    } else {
      area = 1; p = F.CAM.b.slice(); const z0 = p[2] * (1 + 0.16 * (1 - seg(t, C.cut, C.cut + 1.3, E.o5))) * (1 + 0.035 * seg(t, C.cut + 1, C.push));
      const u = seg(t, C.push, C.sound, E.io), z = z0 * Math.pow(heroZ / z0, u), wgt = (1 - z0 / z) / (1 - z0 / heroZ);
      p[0] = lerp(p[0], heroC[0], wgt); p[1] = lerp(p[1], heroC[1], wgt); p[2] = z; p[3] = lerp(p[3], S.rot, seg(t, C.push, C.sound - 0.3, E.io));
      const dr = 1 - u; p[0] += Math.sin(t * 0.41) * 6 * dr; p[1] += Math.cos(t * 0.33 + 2) * 4 * dr; p[3] += Math.sin(t * 0.27) * 0.2 * dr;
      if (t > C.sound) p[2] *= 1 + 0.02 * (t - C.sound) + beatPulse(t) * 0.9;
    }
    return { x: p[0], y: p[1], z: p[2], r: p[3], area };
  }
  function focus(t) {       // centre of the panel being drawn, gliding from one to the next
    let x = 0, y = 0, wsum = 0; for (let i = 0; i < 6; i++) { const w = ss(PA[i][0] - 0.22, PA[i][0] + 0.22, t) * (i < 5 ? 1 - ss(PA[i][1] - 0.22, PA[i][1] + 0.22, t) : 1) + (i === 0 && t < PA[0][0] ? 1 : 0), c = boardPt(F.SLOT[i][0] + PW / 2, F.SLOT[i][1] + PH / 2); x += c[0] * w; y += c[1] * w; wsum += w; }
    return [x / wsum, y / wsum];
  }
  const beatPulse = t => { if (t < C.sound || t > C.shot) return 0; const ph = ((t - C.sound) % F.BEAT) / F.BEAT; return 0.016 * Math.exp(-7 * ph); };
  function setWorld(el, cam, k) { el.style.transform = 'translate(' + W / 2 + 'px,' + H / 2 + 'px) rotate(' + (-cam.r).toFixed(4) + 'deg) scale(' + (cam.z * (1 + k)).toFixed(5) + ') translate(' + (-cam.x).toFixed(3) + 'px,' + (-cam.y).toFixed(3) + 'px)'; }

  // ---------------------------------------------------------------- typing (script page)
  const SENT = 'This video doesn’t exist yet.';
  const typeEv = []; { let s = 'FADE IN:'; for (let i = 0; i < s.length; i++) typeEv.push([0.42 + i * 0.05, 0]); s = 'INT. A BLANK PAGE - DAY'; for (let i = 0; i < s.length; i++) typeEv.push([0.92 + i * 0.026, 1]);
    const words = SENT.split(' '); let ci = 0; words.forEach((w, j) => { const t0 = C.type[j][1] - 0.06, t1 = j + 1 < words.length ? C.type[j + 1][1] - 0.06 : t0 + 0.4, n = w.length + (j ? 1 : 0), dt = Math.min(0.05, (t1 - t0) / n); for (let q = 0; q < n; q++) typeEv.push([t0 + q * dt, 2]); ci += n; }); }
  const TXT = ['FADE IN:', 'INT. A BLANK PAGE - DAY', SENT]; let tyKey = '';
  function typing(t) {
    const n = [0, 0, 0]; let last = 0, lt = -9; typeEv.forEach(e => { if (t >= e[0]) { n[e[1]]++; last = e[1]; lt = e[0]; } });
    const on = (t - lt < 0.35) || (((t + 0.1) * 1.75) % 1) < 0.56, show = t < C.swap + 0.9;
    const key = n.join(',') + (on ? 1 : 0) + (show ? 1 : 0); if (key === tyKey) return; tyKey = key;
    for (let i = 0; i < 3; i++) $('ty' + i).innerHTML = TXT[i].slice(0, n[i]) + (i === last && show ? '<span id="cur" style="opacity:' + (on ? 1 : 0) + '"></span>' : '');
  }

  // ---------------------------------------------------------------- pencil + brush (desk space)
  function penDesk(t) {       // -> {x,y,h,ang} tip position on the desk, h = lift (0 on paper)
    const off = V ? [760, -260] : [1500, -120], rest = [-360 + 420 + 150, -712 + 248 - 40];
    const u0 = [-550 + 170 + 20, -712 + 226 + 25], hd = (q) => { const g = head(UL, q); return [-550 + 170 + g.x, -712 + 226 + g.y]; };
    if (t < U0) { const u = seg(t, U0 - 0.8, U0, E.o3); return { x: lerp(off[0], u0[0], u), y: lerp(off[1], u0[1], u), h: 1 - seg(t, U0 - 0.25, U0, E.i2), ang: 30 + 8 * (1 - u) }; }
    if (t <= U1) { const g = hd(seg(t, U0, U1, E.io2)); return { x: g[0], y: g[1], h: 0, ang: 30 + 5 * seg(t, U0, U1) }; }
    const first = panelHeadWorld(0, 0);
    if (t < C.draw0) { const e = hd(1), u = seg(t, U1, U1 + 0.7, E.o3), w = seg(t, C.swap + 0.1, C.draw0, E.io), a = [lerp(e[0], rest[0], u), lerp(e[1], rest[1], u)];
      return { x: lerp(a[0], first[0], w), y: lerp(a[1], first[1], w), h: Math.min(1, seg(t, U1, U1 + 0.25) * 1) * (1 - seg(t, C.draw0 - 0.2, C.draw0, E.i2)), ang: 35 + 4 * Math.sin(t * 2) }; }
    if (t <= C.draw1) {       // follow the drawing head, smoothed over ~0.1 s like a hand filmed in time-lapse
      let x = 0, y = 0, dn = 0, n = 0; for (let q = 0; q < 6; q++) { const g = drawHead(t - q * 0.018); x += g[0]; y += g[1]; dn += g[2]; n++; }
      return { x: x / n, y: y / n, h: (1 - dn / n) * 0.55, ang: 35 + Math.sin(t * 9) * 3 + ((x / n) - B.cx) * 0.006 };
    }
    const e = drawHead(C.draw1), u = seg(t, C.draw1, C.draw1 + 0.75, E.i2), out = V ? [900, 1500] : [1900, 1250];
    return { x: lerp(e[0], out[0], u), y: lerp(e[1], out[1], u), h: seg(t, C.draw1, C.draw1 + 0.2), ang: 35 + 14 * u };
  }
  function panelHeadWorld(i, p) { const g = head(SK[i], p), q = boardPt(F.SLOT[i][0] + g.x * K, F.SLOT[i][1] + g.y * K); return [q[0], q[1], g.down]; }
  function drawHead(t) { t = cl(t, C.draw0, C.draw1); let i = 0; while (i < 5 && t > PA[i][1]) i++; return panelHeadWorld(i, cl((t - PA[i][0]) / (PA[i][1] - PA[i][0]))); }
  function place(img, sh, x, y, h, ang, s, hh) {     // tip at (x,y); the shadow slides away from the tip as the tool lifts
    img.style.transform = 'translate(' + (x - h * 6).toFixed(2) + 'px,' + (y - hh * s - h * 16).toFixed(2) + 'px) rotate(' + ang.toFixed(3) + 'deg) scale(' + s + ')';
    sh.style.transform = 'translate(' + (x + 3 + h * 30).toFixed(2) + 'px,' + (y - hh * s + 4 + h * 40).toFixed(2) + 'px) rotate(' + (ang + 7 + h * 4).toFixed(3) + 'deg) scale(' + s + ')';
    sh.style.opacity = (1 - 0.4 * h).toFixed(3);
  }
  const touchW = stripPt(touchL[0], touchL[1]);
  function brushDesk(t) {
    const tb = C.brush, off = V ? [touchW[0] + 700, touchW[1] + 1300] : [touchW[0] + 1300, touchW[1] + 900];
    if (t < tb) { const u = seg(t, tb - 0.75, tb, E.o3); return { x: lerp(off[0], touchW[0], u), y: lerp(off[1], touchW[1], u), h: 1 - seg(t, tb - 0.22, tb, E.i2), ang: 36 }; }
    if (t < tb + 0.55) { const u = seg(t, tb, tb + 0.55, E.io2); return { x: touchW[0] - 70 * u + Math.sin(u * 9) * 5, y: touchW[1] - 26 * u + Math.sin(u * 6) * 12 * u, h: 0, ang: 36 - 6 * u }; }
    const u = seg(t, tb + 0.55, tb + 1.4, E.i2); return { x: lerp(touchW[0] - 70, off[0], u), y: lerp(touchW[1] - 26, off[1], u), h: seg(t, tb + 0.55, tb + 0.8), ang: 30 + 10 * u };
  }

  // ---------------------------------------------------------------- end card layout
  const wm = $('wm'), logo = $('logo'), mkc = $('mk'), bar = $('bar'), dom = $('dom'), DOMAIN = 'powerstudios.online';
  const M = V ? 180 : 268, FS = V ? 128 : 198, GAP = V ? 34 : 52; let LG = null;
  function layoutEnd() {
    wm.style.fontSize = FS + 'px'; mkc.style.width = mkc.style.height = M * 1.1 + 'px'; mkc.style.left = mkc.style.top = -M * 0.05 + 'px';
    const ww = wm.offsetWidth || FS * 3.3, gw = M + GAP + ww;
    wm.style.left = (M + GAP) + 'px'; wm.style.top = (M / 2 - FS * 0.53) + 'px';
    bar.style.left = '0px'; bar.style.width = gw + 'px'; bar.style.top = (M + (V ? 50 : 66)) + 'px';
    LG = { gw, cx: V ? W / 2 - 35 : W / 2, y0: H * (V ? 0.37 : 0.34), y1: H * (V ? 0.25 : 0.15), s1: V ? 0.66 : 0.6 };
    $('live').style.top = H * (V ? 0.425 : 0.435) + 'px'; dom.style.top = H * (V ? 0.46 : 0.49) + 'px'; $('mail').style.top = H * (V ? 0.555 : 0.715) + 'px';
    const du = $('domul'), dw = V ? 760 : 1080; du.style.width = dw + 'px'; du.style.height = dw / 15 + 'px'; du.style.left = (LG.cx - dw / 2) + 'px'; du.style.top = (H * (V ? 0.46 : 0.49) + (V ? 98 : 140)) + 'px';
  }
  let mkKey = '', duKey = '';
  function drawMark(t) {
    const pr = seg(t, C.logo, C.logo + 1.08, E.io2), ink = seg(t, C.ink, C.ink + 0.62, E.lin), dot = seg(t, C.ink + 0.34, C.ink + 0.74, E.ob);
    const key = pr.toFixed(4) + '|' + ink.toFixed(3) + '|' + dot.toFixed(3); if (key === mkKey) return; mkKey = key;
    const x = mkc.getContext('2d'), k = 5.5; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 660, 660);
    if (pr > 0 && ink < 1) { x.globalAlpha = 1 - ss(0.3, 1, ink); PX.render(x, MK, k, pr, 0, null); PX.tooth(x, tooth, 660, 660, 2.4); x.globalAlpha = 1; }
    if (ink > 0) {
      const n = 132, a = inkMap.a, d = inkMap.d.data, T = ink * 1.0; for (let j = 0; j < n * n; j++) { const q = (T - a[j]) / 0.09; d[j * 4 + 3] = q <= 0 ? 0 : q >= 1 ? 255 : q * 255; } inkMap.x.putImageData(inkMap.d, 0, 0);
      const tc = tmpInk, tx = tc.getContext('2d'); tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, 660, 660);
      tx.setTransform(k, 0, 0, k, 10 * k, 10 * k); tx.fillStyle = '#141416'; tx.fill(P_MARK, 'evenodd'); tx.setTransform(1, 0, 0, 1, 0, 0);
      tx.globalCompositeOperation = 'destination-in'; tx.drawImage(inkMap, 0, 0, 660, 660); x.drawImage(tc, 0, 0);
    }
    if (dot > 0) { x.fillStyle = '#E31737'; x.beginPath(); x.arc((10 + 82) * k, (10 + 82) * k, 9 * k * dot, 0, 7); x.fill(); }
  }
  const tmpInk = mk(660, 660);

  // ---------------------------------------------------------------- waveform
  const wv = $('wave'), wx = wv.getContext('2d'), ENV = F.WAVE.env || [], EHZ = F.WAVE.hz || 60;
  const envAt = t => { if (!ENV.length) return 0.35 + 0.3 * Math.abs(Math.sin(t * 9.1)) * Math.abs(Math.sin(t * 2.3 + 1)); const i = t * EHZ, a = Math.floor(i); return lerp(ENV[cl(a, 0, ENV.length - 1)] || 0, ENV[cl(a + 1, 0, ENV.length - 1)] || 0, i - a); };
  function drawWave(t) {
    wx.clearRect(0, 0, W, H); if (t < C.sound - 0.02 || t > C.shot + 0.7) return;
    const N = V ? 58 : 110, x0 = W * (V ? 0.07 : 0.07), x1 = W * (V ? 0.86 : 0.93), cy = H * (V ? 0.70 : 0.75), step = (x1 - x0) / (N - 1), bw = V ? 6 : 6, mh = V ? 190 : 160;
    const grow = t - C.sound, fall = t - C.shot;
    for (let i = 0; i < N; i++) {
      const rel = (i - N * 0.5) / N, tt = t + rel * 2.6, c = Math.abs(rel) * 2;
      let a = cl((grow - c * 0.28) / 0.22); a = a * a * (3 - 2 * a);
      let hgt = (7 + Math.pow(envAt(tt), 0.8) * mh * (0.75 + 0.25 * hash2(i, Math.floor(tt * 18)))) * a, y = cy, al = (rel <= 0 ? 0.95 : 0.42) * a;
      if (fall > 0) { const d = Math.max(0, fall - (1 - c) * 0.12); y += d * d * 1500; al *= cl(1 - d / 0.45); hgt *= cl(1 - d * 1.2); }
      if (al <= 0.003) continue; wx.fillStyle = 'rgba(250,244,232,' + al.toFixed(3) + ')'; const x = x0 + i * step; wx.beginPath(); wx.roundRect(x - bw / 2, y - hgt / 2, bw, hgt, bw / 2); wx.fill();
    }
    const pa = cl(grow / 0.3) * cl(1 - fall / 0.2); if (pa > 0) { wx.fillStyle = 'rgba(250,244,232,' + (0.9 * pa).toFixed(3) + ')'; wx.fillRect(x0 + (N * 0.5) * step - 1, cy - mh * 0.72, 2, mh * 1.44); }
  }

  // ---------------------------------------------------------------- the frame
  const wA = $('wA'), wB = $('wB'), wC = $('wC'), wP = $('wP'), wL = $('wL'), wF = $('wF'), pw = $('paperworld'), board = $('board'), strip = $('strip');
  const pen = $('pen'), psh = $('psh'), brs = $('brs'), bsh = $('bsh'), pen2 = $('pen2'), psh2 = $('psh2'), hud = $('hud'), grain = $('grain'), flash = $('flash');
  const feel = $('feel'), wing = $('wing'), mont = $('mont'), end = $('end'), ulc = $('ul'), ulx = ulc.getContext('2d'); let ulKey = '', hudKey = '', grKey = -1;
  $('script').style.transform = 'rotate(0deg)';
  strip.style.left = (S.cx - S.w / 2) + 'px'; strip.style.top = (S.cy - S.h / 2) + 'px'; strip.style.transform = 'rotate(' + S.rot + 'deg)';
  const PEN_S = 0.56, lspans = Array.from(wm.children), RJ = [-3.2, 2.1, -1.4, 2.6, -2.2, 3.1];
  const PCT = [[0, 0], [C.t[1], 6], [C.draw0, 9], [C.draw1, 30], [C.cut, 33], [C.brush, 52], [C.sound, 72], [C.shot, 86], [C.feel, 100]];
  const pct = t => { for (let i = 1; i < PCT.length; i++) if (t <= PCT[i][0]) return lerp(PCT[i - 1][1], PCT[i][1], (t - PCT[i - 1][0]) / (PCT[i][0] - PCT[i - 1][0])); return 100; };

  function frame(t) {
    const cam = camera(t), inPaper = t < C.sound + F.BEAT;
    pw.style.display = inPaper ? 'block' : 'none';
    if (inPaper) {
      wA.style.display = cam.area === 0 ? 'block' : 'none'; wB.style.display = cam.area === 1 ? 'block' : 'none';
      [wA, wB, wC, wP, wL].forEach(e => setWorld(e, cam, 0)); setWorld(wF, cam, 0.22);
      typing(t);
      // underline on the script
      const up = seg(t, U0, U1, E.io2), uk = up.toFixed(4); if (uk !== ulKey) { ulKey = uk; ulx.clearRect(0, 0, 1380, 132); if (up > 0) { PX.render(ulx, UL, 3, up, 0, null); PX.tooth(ulx, tooth, 1380, 132, 1.6); } }
      // storyboard sheet slides over the script
      const bu = seg(t, C.swap, C.swap + 1.0, E.o5), bo = V ? [260, 2500] : [2200, 1000], bcx = B.cx + bo[0] * (1 - bu), bcy = B.cy + bo[1] * (1 - bu), brot = B.rot + 11 * (1 - bu);
      board.style.left = (bcx - B.w / 2) + 'px'; board.style.top = (bcy - B.h / 2) + 'px'; board.style.transform = 'rotate(' + brot.toFixed(3) + 'deg)';
      // panels
      const st = t >= C.move ? Math.floor((t - C.move) * 8) : -1, v = st >= 0 ? st % 3 : 0, tau = t - C.brush;
      for (let i = 0; i < 6; i++) {
        const p = panels[i], prog = t >= PA[i][1] ? 1 : cl((t - PA[i][0]) / (PA[i][1] - PA[i][0]));
        let la = 1 - ss(0.75, 1.5, tau - p.avgA); if (i === 0) la = 1 - ss(C.sound - 0.05, C.sound + 0.6, t);
        const ch = la > 0.004 ? redrawLines(p, prog, v, st) : false;
        compose(p, t, la, tau, ch);
        let cx, cy, rot, h, sc = 1, so = 0;
        if (t < C.cut) {
          const c = F.SLOT[i], lu = seg(t, C.lift + i * 0.045, C.lift + 0.5 + i * 0.045, E.o3); h = lu;
          const q = onSheet(B, c[0] + PW / 2, c[1] + PH / 2, bcx, bcy, brot); cx = q[0]; cy = q[1] - h * 20; rot = brot + h * RJ[i]; so = h;
        } else {
          const c = F.TSLOT[i], od = [0, 1, 2, 3, 4, 5][i] * 0.065, d = seg(t, C.cut + od, C.cut + od + 0.40, E.i2), land = t - (C.cut + od + 0.40); h = 1 - d;
          const q = stripPt(c[0] + PW / 2, c[1] + PH / 2); cx = q[0]; cy = q[1] - h * 26; rot = S.rot + h * RJ[i] * 1.2; so = 0.22 + 0.78 * h;
          if (land > 0) sc = 1 - 0.022 * Math.exp(-land * 16) * Math.cos(land * 34);
        }
        sc *= 1 + 0.115 * h;
        p.card.style.transform = 'translate(' + (cx - PW / 2).toFixed(2) + 'px,' + (cy - PH / 2).toFixed(2) + 'px) rotate(' + rot.toFixed(3) + 'deg) scale(' + sc.toFixed(5) + ')';
        p.card.style.zIndex = i === 0 ? 2 : 1;
        p.sh.style.transform = 'translate(' + (3 + h * 34).toFixed(1) + 'px,' + (4 + h * 50).toFixed(1) + 'px) scale(' + (1 + h * 0.03).toFixed(3) + ')'; p.sh.style.opacity = (so * (0.62 - 0.3 * h)).toFixed(3);
      }
      $('ph').style.left = lerp(F.TSLOT[0][0] - 4, S.w - 40, seg(t, C.move, C.sound)) + 'px';
      // pencil + brush
      const pd = penDesk(t); pen.style.display = psh.style.display = (t > U0 - 0.85 && t < C.draw1 + 0.8) ? 'block' : 'none'; place(pen, psh, pd.x, pd.y, pd.h, pd.ang, PEN_S, 60);
      const bd = brushDesk(t); brs.style.display = bsh.style.display = (t > C.brush - 0.8 && t < C.brush + 1.45) ? 'block' : 'none'; place(brs, bsh, bd.x, bd.y, bd.h, bd.ang, 0.62, 55);
    }
    // montage pulse + waveform
    mont.style.display = (t >= C.sound + F.BEAT - 0.001 && t < C.shot + 0.02) ? 'block' : 'none';
    mont.style.transform = 'scale(' + (1.012 + beatPulse(t) * 1.4 + 0.012 * seg(t, C.sound, C.shot)).toFixed(5) + ')';
    drawWave(t);
    // the held shot
    const inFeel = t >= C.shot - 0.001 && t < C.white + 0.02; feel.style.display = inFeel ? 'block' : 'none';
    if (inFeel) {
      const u = (t - C.shot) / (C.white - C.shot), lift = t - C.feel, sw = lift > 0 ? Math.exp(-lift * 1.3) : 0;
      wing.style.transform = 'scale(' + (1.05 + 0.15 * (u * 0.7 + 0.3 * u * u) + 0.012 * ss(0, 1.2, lift)).toFixed(5) + ') translate(' + (-u * 0.7).toFixed(3) + '%,' + (u * 0.5).toFixed(3) + '%)';
      $('glow').style.opacity = (0.28 + 0.22 * u + 0.5 * sw + 0.3 * ss(0, 1, lift)).toFixed(3);
      $('leak').style.opacity = (0.75 * Math.exp(-(t - C.shot) * 2.2) + 0.12 + 0.42 * sw + 0.1 * Math.sin(t * 0.9)).toFixed(3); $('leak').style.transform = 'translateX(' + (-6 + u * 9).toFixed(2) + '%) scale(1.25)';
      $('bokeh').style.opacity = (0.05 + 0.4 * ss(-0.4, 1.4, lift)).toFixed(3); $('bokeh').style.transform = 'translate(' + (4 - u * 7).toFixed(2) + '%,' + (-1 + u * 2).toFixed(2) + '%) scale(1.35)';
      $('streak').style.opacity = (0.5 * ss(-0.3, 0.5, lift) * (0.75 + 0.25 * Math.sin(t * 1.7))).toFixed(3); $('streak').style.transform = 'translate(' + (8 - u * 10).toFixed(2) + '%,' + (V ? -3 : -3) + '%) scale(1.5,1)';
    }
    flash.style.opacity = Math.max(0.9 * ss(C.shot - 0.2, C.shot, t) * (1 - ss(C.shot, C.shot + 0.55, t)), ss(C.white - 0.55, C.white - 0.02, t) * (1 - ss(C.white, C.white + 0.45, t))).toFixed(3);
    // end card
    const inEnd = t >= C.white - 0.001; end.style.display = inEnd ? 'block' : 'none';
    if (inEnd && LG) {
      const job = $('job'), ji = seg(t, C.white + 0.12, C.white + 0.5, E.o3), jo = V ? seg(t, C.logo - 0.1, C.logo + 0.25, E.i2) : seg(t, C.logo + 0.2, C.logo + 0.6, E.i2);
      job.style.opacity = (ji * (1 - jo)).toFixed(3); job.style.transform = 'translateY(' + ((1 - ji) * 16 - jo * 10).toFixed(2) + 'px)';
      const mv = seg(t, C.live - 0.1, C.live + 0.7, E.io), s = lerp(1, LG.s1, mv), ly = lerp(LG.y0, LG.y1, mv);
      logo.style.transform = 'translate(' + (LG.cx - LG.gw * s / 2).toFixed(2) + 'px,' + ly.toFixed(2) + 'px) scale(' + s.toFixed(4) + ')'; logo.style.display = t >= C.logo - 0.05 ? 'block' : 'none';
      drawMark(t);
      lspans.forEach((sp, j) => { const u = seg(t, C.ink + 0.06 + j * 0.055, C.ink + 0.5 + j * 0.055, E.o5); sp.style.opacity = u.toFixed(3); sp.style.transform = 'translateY(' + ((1 - u) * 0.22).toFixed(4) + 'em)'; });
      const bi = seg(t, C.bar0 - 0.3, C.bar0, E.o3) * (1 - seg(t, C.live - 0.15, C.live + 0.2)), bf = seg(t, C.bar0, C.bar1, E.io2);
      bar.style.opacity = bi.toFixed(3); $('bfi').style.width = (bf * 100).toFixed(3) + '%'; $('bkn').style.left = (bf * 100).toFixed(3) + '%';
      $('bkn').style.transform = 'scale(' + (1 + 0.5 * Math.exp(-Math.max(0, t - C.bar1) * 9) * (t >= C.bar1 ? 1 : 0)).toFixed(3) + ')';
      // the pencil that draws the mark (screen space)
      const g = head(MK, seg(t, C.logo, C.logo + 1.08, E.io2)), k2 = M * 1.1 / 120, mx = LG.cx - LG.gw / 2 - M * 0.05, my = LG.y0 - M * 0.05, px = mx + g.x * k2, py = my + g.y * k2;
      const pin = seg(t, C.logo - 0.45, C.logo, E.o3), pout = seg(t, C.logo + 1.1, C.logo + 1.75, E.i2), ox = W * (V ? 0.9 : 0.6), oy = H * 0.75;
      const qx = lerp(lerp(px + ox, px, pin), px + ox, pout), qy = lerp(lerp(py + oy, py, pin), py + oy, pout), hh = Math.max(1 - seg(t, C.logo - 0.15, C.logo), seg(t, C.logo + 1.08, C.logo + 1.3));
      pen2.style.display = psh2.style.display = (t > C.logo - 0.5 && t < C.logo + 1.8) ? 'block' : 'none'; place(pen2, psh2, qx, qy, hh, 36 + 4 * Math.sin(t * 7), V ? 0.62 : 0.78, 60);
      const lv = seg(t, C.live, C.live + 0.45, E.o3); $('live').style.opacity = lv.toFixed(3); $('live').style.transform = 'translateY(' + ((1 - lv) * 14).toFixed(2) + 'px)';
      $('live').firstChild.style.opacity = t < C.live ? 0 : (0.45 + 0.55 * (Math.cos((t - C.live) * 5.2) * 0.5 + 0.5)).toFixed(3);
      const nc = Math.floor(cl((t - C.domain) / 0.78) * DOMAIN.length + 1e-6), dk = 'd' + nc; if (dom._k !== dk) { dom._k = dk; const s2 = DOMAIN.slice(0, nc); dom.innerHTML = s2.replace('.', '<u>.</u>') + '<span style="opacity:0">' + DOMAIN.slice(nc) + '</span>'; }
      const dp = seg(t, C.domain + 0.95, C.domain + 1.5, E.io2), du = $('domul'), dkk = dp.toFixed(4); if (dkk !== duKey) { duKey = dkk; const x = du.getContext('2d'); x.clearRect(0, 0, 1800, 120); if (dp > 0) { PX.render(x, DU, 3, dp, 0, null); PX.tooth(x, tooth, 1800, 120, 1.6); } }
      const ml = seg(t, C.mail, C.mail + 0.5, E.o3); $('mail').style.opacity = ml.toFixed(3); $('mail').style.transform = 'translateY(' + ((1 - ml) * 12).toFixed(2) + 'px)';
      $('endlight').style.transform = 'scale(' + (1.02 + 0.03 * seg(t, C.white, D)).toFixed(4) + ')';
    }
    // render readout
    const hv = t > 0.25 && t < C.white - 0.4, pc = Math.round(pct(t)), onFilm = t >= C.sound - 0.25, hk = hv + '|' + pc + '|' + onFilm;
    if (hk !== hudKey) { hudKey = hk; hud.style.display = hv ? 'block' : 'none'; hud.style.color = onFilm ? 'rgba(250,244,232,.96)' : 'rgba(42,42,44,.82)'; hud.style.textShadow = onFilm ? '0 1px 6px rgba(0,0,0,.5)' : 'none'; hud.innerHTML = (pc >= 100 ? '<i></i>' : '') + 'RENDER ' + String(pc).padStart(3, ' ') + '%'; }
    hud.style.opacity = (seg(t, 0.25, 0.7) * (1 - seg(t, C.white - 0.9, C.white - 0.45))).toFixed(3);
    const gi = Math.floor(t * 30 + 0.5) % 4; if (gi !== grKey) { grKey = gi; grain.style.backgroundImage = 'url(assets/media/grain' + gi + '.jpg)'; grain.style.backgroundPosition = (gi * 137) + 'px ' + (gi * 71) + 'px'; }
    grain.style.opacity = inFeel ? 0.62 : (t >= C.sound ? 0.45 : 0.38);
  }
  window.__frame = frame;

  function start() {
    layoutEnd();
    const proxy = { t: 0 }, tl = gsap.timeline({ paused: true });
    tl.to(proxy, { t: D, duration: D, ease: 'none', onUpdate: () => frame(proxy.t) }, 0);
    frame(0);
    window.__timelines = window.__timelines || {}; window.__timelines['main'] = tl;
  }
  const imgs = Array.from(document.images).concat([0, 1, 2, 3].map(i => { const im = new Image(); im.src = 'assets/media/grain' + i + '.jpg'; return im; }));
  Promise.all(imgs.map(im => im.complete && im.naturalWidth ? 0 : new Promise(r => { im.addEventListener('load', r); im.addEventListener('error', r); })).concat([document.fonts.load('400 20px "Courier Prime"'), document.fonts.load('560 100px "Fraunces"'), document.fonts.load('italic 400 30px "Fraunces"'), document.fonts.ready])).then(start, start);
})();
