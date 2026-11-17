// POWER-SIX: "Six stages. One studio. One letter."
// One unbroken camera through a Three.js world. Six stages stand along a single glowing path; the camera flies INTO each
// stage (through the monitor, the page, the frame, the tile) and out the other side. At the end it rises: the path it flew
// is the outline of the P, which fills and becomes the liquid-glass mark (glass.js).
// window.FILM(canvas, cues, clips, fmt, part) -> { render(t) (async; pure function of t), LOG (caption first-draw marks), times }
(function () {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const ss = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const eio = (u) => { u = clamp(u); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  const eo = (u) => 1 - Math.pow(1 - clamp(u), 3);
  const back = (u) => { u = clamp(u); const c = 1.7; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); };
  function hash(a, b = 0, c = 0) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  const RED = '#E31737', YEL = '#FFD400', INK = '#0B0B0D', F = 'Montserrat';
  const NAMES = ['IDEAS & SCRIPTS', 'LONG-FORM', 'SHORT-FORM', 'MOTION & 3D', 'STRATEGY', 'DISTRIBUTION'];
  const PMARK = 'M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';
  const PLETTER = 'M34 22l-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z';
  const KEY = new Set(['six', 'stages', 'nothing', 'idea', 'hook', 'script', 'footage', 'long', 'watch', 'scroll', 'moves', 'plan', 'post', 'when', 'posted', 'seen', 'one', 'studio', 'letter', 'power', 'attention']);
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  window.FILM = function (out, C, CL, fmt, part) {
    const THREE = window.THREE, V = fmt === 'v', W = V ? 1080 : 1920, H = V ? 1920 : 1080, ctx = out.getContext('2d');
    const P = C.P, ps = (n) => P[n - 1].s, pe = (n) => P[n - 1].e, D = C.D, G0 = C.G0;
    // ---------- timeline (all derived from the spoken words) ----------
    const A = [ps(3) - .75, ps(7) - .1, ps(9) - .05, ps(10) - .05, ps(14) - .05, ps(16) - .05];   // camera arrives at stage i
    const L = [ps(7) - .55, ps(9) - .55, ps(10) - .6, ps(14) - .6, ps(16) - .6, ps(19) - .7];      // camera leaves stage i (flies into it)
    const INTRO_IN = 3.3, INTRO_THRU = 4.0, TOP = ps(21) - .2, FILL0 = pe(21) + .02, GLASS_IN = G0 + .1, END3D = G0 + 1.15;
    const times = { A, L, TOP, FILL0, G0, LOGO: C.LOGO };
    // ---------- frames ----------
    const cache = new Map(); let missing = [];
    function img(key, i) { const c = CL[key]; i = clamp(Math.floor(i), 0, c.n - 1); const u = `frames/${key}/${String(i).padStart(3, '0')}.jpg`; const im = cache.get(u); if (!im) { missing.push(u); return null; } return im; }
    const fr = (key, t) => img(key, t * 30);
    function load(u, n = 0) {
      return new Promise((res, rej) => { const im = new Image(); let done = false;
        const again = () => { if (done) return; done = true; n < 30 ? setTimeout(() => load(u, n + 1).then(res, rej), 60 + 50 * n) : rej(new Error('missing ' + u)); };
        const to = setTimeout(again, 4000); im.onload = () => { if (done) return; done = true; clearTimeout(to); cache.set(u, im); res(); }; im.onerror = () => { clearTimeout(to); again(); }; im.src = u; });
    }
    function cover(c, im, x, y, w, h, z = 1, fx = .5, fy = .5) {
      if (!im) { c.fillStyle = '#111'; c.fillRect(x, y, w, h); return; }
      const s = Math.max(w / im.width, h / im.height) * z, sw = w / s, sh = h / s;
      c.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, x, y, w, h);
    }
    // ---------- the path: outline of the P letter (svg units, y down) -> world (x-50, 0, y-50) ----------
    const pts = [[30, 80]];
    const line = (a, b, n) => { for (let i = 1; i <= n; i++) pts.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); };
    const bez = (p0, p1, p2, p3, n) => { for (let i = 1; i <= n; i++) { const u = i / n, v = 1 - u; pts.push([v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]); } };
    line([30, 80], [34, 22], 120); line([34, 22], [58, 22], 48); bez([58, 22], [70, 22], [78, 30], [78, 41], 60); bez([78, 41], [78, 52], [70, 60], [58, 60], 60); line([58, 60], [47, 60], 22); line([47, 60], [40, 80], 44); line([40, 80], [30, 80], 20);
    const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const LEN = S[S.length - 1];
    function raw(s) {
      if (s <= 0) { const dx = pts[1][0] - pts[0][0], dz = pts[1][1] - pts[0][1], l = Math.hypot(dx, dz); return [pts[0][0] + dx / l * s, pts[0][1] + dz / l * s]; }
      if (s >= LEN) return pts[pts.length - 1].slice();
      let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] <= s) lo = m; else hi = m; }
      const u = (s - S[lo]) / (S[hi] - S[lo]); return [lerp(pts[lo][0], pts[hi][0], u), lerp(pts[lo][1], pts[hi][1], u)];
    }
    function at(s) { const p = raw(s), a = raw(s - 2), b = raw(s + 2), fx = b[0] - a[0], fz = b[1] - a[1], l = Math.hypot(fx, fz) || 1;
      return { p: new THREE.Vector3(p[0] - 50, 0, p[1] - 50), f: new THREE.Vector3(fx / l, 0, fz / l) }; }
    const SS = [12, 42, 70, 112, 135, 164], SINTRO = -4;
    // ---------- camera / panel geometry ----------
    const FOV = V ? 60 : 50, TANH = Math.tan(FOV * Math.PI / 360), DD = V ? 8 : 6;
    const visH = (d) => 2 * d * TANH, visW = (d) => visH(d) * W / H, PH = visH(DD), PW = visW(DD), HC = PH / 2 + .25;
    const CW = V ? 810 : 1440, CH = V ? 1440 : 810;
    // ---------- three.js ----------
    let R3 = null, scene, cam, stageG = [], introG, ribbon, glow, head, texs = [], knot, layers = [], phones = [], atlasTex, upd = [];
    const glc = mk(W, H);
    function sTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }
    function posd(m) { m.position.set(0, HC, 0); return m; }
    function plane(w, h, tex, opts = {}) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !!opts.transparent, depthWrite: !opts.transparent, toneMapped: false, fog: opts.fog !== false, alphaTest: opts.alphaTest || 0 }));
      return m;
    }
    // stage canvases
    const cv = { intro: mk(CW, CH), s1: mk(CW, CH), s2: mk(CW, CH), s3: mk(1440, 810), s5: mk(CW, CH), atlas: mk(1080, 1280),
      l0: mk(V ? 810 : 1440, V ? 1440 : 810), l1: mk(V ? 1280 : 540, V ? 720 : 960), alert: mk(640, 170), kin: mk(1400, 420), sub: mk(600, 160) };
    const TX = {};
    function build() {
      R3 = new THREE.WebGLRenderer({ canvas: glc, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      R3.setPixelRatio(1); R3.setSize(W, H, false); R3.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0b0d); scene.fog = new THREE.FogExp2(0x0b0b0d, 0.03);
      cam = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 2000);
      for (const k in cv) TX[k] = sTex(cv[k]);
      // floor: dark, a faint grid so speed and depth read
      const g = mk(512, 512), gx = g.getContext('2d'); gx.fillStyle = '#0d0d10'; gx.fillRect(0, 0, 512, 512); gx.strokeStyle = 'rgba(255,255,255,0.07)'; gx.lineWidth = 2;
      for (let i = 0; i <= 512; i += 128) { gx.beginPath(); gx.moveTo(i, 0); gx.lineTo(i, 512); gx.stroke(); gx.beginPath(); gx.moveTo(0, i); gx.lineTo(512, i); gx.stroke(); }
      const gt = new THREE.CanvasTexture(g); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(120, 120); gt.anisotropy = 8; gt.colorSpace = THREE.SRGBColorSpace;
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(960, 960), new THREE.MeshBasicMaterial({ map: gt, toneMapped: false })); floor.rotation.x = -Math.PI / 2; floor.position.set(4, -0.01, 0); scene.add(floor);
      // the path ribbon (core + glow), revealed with drawRange
      function rib(w, y, color, op) {
        const pos = [], idx = []; for (let i = 0; i < pts.length; i++) { const a = at(S[i]); const nx = -a.f.z, nz = a.f.x; pos.push(a.p.x + nx * w / 2, y, a.p.z + nz * w / 2, a.p.x - nx * w / 2, y, a.p.z - nz * w / 2); if (i) { const k = 2 * (i - 1); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false })); scene.add(m); return m;
      }
      glow = rib(3.2, 0.015, 0xE31737, .32); ribbon = rib(0.55, 0.03, 0xfff1dc, 1.0);
      const hc = mk(128, 128), hx = hc.getContext('2d'), hg = hx.createRadialGradient(64, 64, 0, 64, 64, 64); hg.addColorStop(0, 'rgba(255,250,235,1)'); hg.addColorStop(.25, 'rgba(255,190,150,.55)'); hg.addColorStop(1, 'rgba(227,23,55,0)'); hx.fillStyle = hg; hx.fillRect(0, 0, 128, 128);
      head = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); head.scale.set(5, 5, 1); scene.add(head);
      // drifting dust for depth
      const dp = []; for (let i = 0; i < 900; i++) dp.push(-40 + hash(i, 1) * 90, 0.3 + hash(i, 2) * 14, -45 + hash(i, 3) * 95);
      const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
      scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xbfb6a8, size: 0.06, transparent: true, opacity: .55, depthWrite: false })));
      // stage groups: outer = placed on the path facing back along it, inner = lies down at the reveal
      function place(s) { const a = at(s), o = new THREE.Group(), inner = new THREE.Group(); o.position.copy(a.p); o.lookAt(a.p.clone().sub(a.f)); o.add(inner); scene.add(o); return { o, inner, a }; }
      introG = place(SINTRO); introG.inner.add(posd(plane(PW, PH, TX.intro)));
      for (let i = 0; i < 6; i++) stageG.push(place(SS[i]));
      stageG[0].inner.add(posd(plane(PW, PH, TX.s1)));
      stageG[1].inner.add(posd(plane(PW, PH, TX.s2)));
      { const w = V ? PW : PW, h = V ? PW * 9 / 16 : PH; const m = plane(w, h, TX.s3, { transparent: true }); m.position.set(0, HC, 0); stageG[2].inner.add(m); stageG[2].panel = m; }
      // stage 4: separated layers
      { const g4 = stageG[3].inner;
        const L0 = plane(PW, PH, TX.l0); const l1w = V ? PW * .86 : PH * .74 * 9 / 16, l1h = V ? PW * .86 * 9 / 16 : PH * .74; const L1 = plane(l1w, l1h, TX.l1);
        const AL = plane(PW * (V ? .78 : .34), PW * (V ? .78 : .34) * 170 / 640, TX.alert, { transparent: true });
        const KN = plane(PW * (V ? .95 : .62), PW * (V ? .95 : .62) * 420 / 1400, TX.kin, { transparent: true });
        const SB = plane(PW * (V ? .62 : .27), PW * (V ? .62 : .27) * 160 / 600, TX.sub, { transparent: true });
        const pos = V ? [[0, 0], [0, -PH * .2], [0, PH * .05], [0, PH * .28], [0, -PH * .38]] : [[0, 0], [PW * .28, 0], [PW * .28, PH * .3], [-PW * .17, PH * .12], [-PW * .22, -PH * .2]];
        [L0, L1, AL, KN, SB].forEach((m, i) => { m.position.set(pos[i][0], HC + pos[i][1], 0.01 * i); m.renderOrder = i; g4.add(m); layers.push(m); });
        knot = new THREE.Mesh(new THREE.TorusKnotGeometry(PH * (V ? .05 : .07), PH * (V ? .017 : .023), 160, 24, 2, 3), new THREE.MeshStandardMaterial({ color: 0xE31737, metalness: .55, roughness: .28, emissive: 0x2a0008 }));
        knot.position.set(V ? 0 : PW * .07, HC + (V ? PH * .14 : -PH * .02), 0); g4.add(knot); layers.push(knot);
        const l1 = new THREE.PointLight(0xfff0e0, 60, 0, 1.6); l1.position.set(-3, HC + 3, 4); g4.add(l1); const l2 = new THREE.PointLight(0x6080ff, 30, 0, 1.6); l2.position.set(4, HC - 2, 3); g4.add(l2); g4.add(new THREE.AmbientLight(0xffffff, .5)); }
      stageG[4].inner.add(posd(plane(PW, PH, TX.s5)));
      // stage 6: phones that share one atlas (3 x 2 cells of 360 x 640)
      { const g6 = stageG[5].inner, ph = PH * (V ? .62 : .74), pw = ph * 9 / 16;
        const N = 1 + 6 + 18;
        for (let j = 0; j < N; j++) {
          const cell = j === 0 ? 0 : 1 + (j % 5), cx = cell % 3, cy = Math.floor(cell / 3);
          const geo = new THREE.PlaneGeometry(pw, ph), uv = geo.attributes.uv;
          for (let k = 0; k < uv.count; k++) uv.setXY(k, (cx + uv.getX(k)) / 3, 1 - (cy + 1 - uv.getY(k)) / 2);
          const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: TX.atlas, transparent: true, alphaTest: .4, toneMapped: false }));
          let x = 0, y = 0, z = 0;
          if (j >= 1 && j < 7) { const k = j - 1, sd = k % 2 ? 1 : -1, r = Math.floor(k / 2) + 1; x = sd * r * pw * 1.18; y = (r === 2 ? .08 : -.06) * ph * sd; z = -0.8 * r; }
          if (j >= 7) { const k = j - 7, col = k % 6, row = Math.floor(k / 6); x = (col - 2.5) * pw * 1.35 + (row % 2) * pw * .5; y = (row - 1) * ph * 1.12; z = -4.5 - row * 1.5 - hash(k, 9) * 2; }
          m.position.set(x, HC + y, z); m.userData = { j, x, y, z }; g6.add(m); phones.push(m);
        }
      }
    }
    // ---------- stage drawing (each stage canvas is drawn at te = clamp(t) so any frame order gives the same picture) ----------
    function txt(c, s, x, y, size, weight = 700, color = '#fff', align = 'left', ls = 0) { c.font = `${weight} ${size}px ${F}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; if (c.letterSpacing !== undefined) c.letterSpacing = ls + 'px'; c.fillText(s, x, y); if (c.letterSpacing !== undefined) c.letterSpacing = '0px'; }
    function dIntro(t) { const c = cv.intro.getContext('2d'); const src = Math.min(11.9, 0.4 + t * 2.75);
      const z = 1 + (V ? .8 : 1.7) * Math.pow(ss(2.1, INTRO_THRU + .05, t), 1.6); c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH);
      cover(c, fr('screens', src), 0, 0, CW, CH, z, .5, .52); }
    const WZ = [.41, .22];
    function dS1(t) { const c = cv.s1.getContext('2d'), lt = t - (A[0] - .5);
      const wz = eio(lt / 1.55); c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH);
      if (lt < 1.7) { cover(c, fr('writer', 1.0 + Math.max(0, lt)), 0, 0, CW, CH, lerp(V ? 1.0 : 1.0, V ? 2.0 : 3.6, wz), lerp(.5, WZ[0], wz), lerp(.5, WZ[1] + .02, wz) * (V ? 1 : 1)); }
      const ui = ss(1.05, 1.55, lt); if (ui <= 0) return;
      c.globalAlpha = ui; c.fillStyle = '#0d0e11'; c.fillRect(0, 0, CW, CH);
      const vg = c.createRadialGradient(CW * .45, CH * .4, 10, CW * .5, CH * .5, CW * .8); vg.addColorStop(0, 'rgba(255,214,140,0.07)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = vg; c.fillRect(0, 0, CW, CH);
      const M = V ? 70 : 230, sz = V ? 40 : 46, lab = V ? 20 : 20, top = V ? 400 : 175, gap = V ? 150 : 120;
      txt(c, 'untitled', CW - M, top - (V ? 90 : 60), V ? 20 : 18, 600, 'rgba(255,255,255,.35)', 'right', 2);
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(M, top - (V ? 76 : 46), CW - 2 * M, 1);
      let cx = M, cy = top + 20; const type = (s, t0, cps, y, size = sz, col = '#fff') => { const n = clamp(Math.floor((t - t0) * cps), 0, s.length); if (n > 0) txt(c, s.slice(0, n), M, y, size, 600, col); c.font = `600 ${size}px ${F}`; return { n, x: M + c.measureText(s.slice(0, n)).width, done: n === s.length }; };
      const i0 = ps(4), h0 = ps(5), s0 = ps(6);
      let cur = { x: M, y: top + 20 };
      if (t >= i0) { txt(c, 'IDEA', M, top - 18, lab, 800, YEL, 'left', 3); const r = type('A video nobody scrolls past.', i0, 42, top + 40); cur = { x: r.x, y: top + 40 }; }
      const hy = top + gap + 40;
      if (t >= h0) { txt(c, 'HOOK', M, hy - 58, lab, 800, YEL, 'left', 3);
        const a = 'This is a video about editing.'; const r = type(a, h0, 70, hy, sz, t > h0 + .5 ? 'rgba(255,255,255,.45)' : '#fff'); cur = { x: r.x, y: hy };
        const st = ss(h0 + .5, h0 + .62, t); if (st > 0) { c.font = `600 ${sz}px ${F}`; const w = c.measureText(a).width; c.strokeStyle = RED; c.lineWidth = V ? 5 : 6; c.beginPath(); c.moveTo(M - 6, hy - sz * .33); c.lineTo(M - 6 + (w + 12) * st, hy - sz * .33); c.stroke(); }
        if (t >= h0 + .66) { const r2 = type('Six stages. Watch all six.', h0 + .66, 75, hy + sz * 1.35, sz, '#fff'); cur = { x: r2.x, y: hy + sz * 1.35 }; } }
      const sy = top + 2 * gap + (V ? 120 : 70);
      if (t >= s0) { txt(c, 'SCRIPT', M, sy - 48, lab, 800, YEL, 'left', 3);
        const lines = ['01  Open on nothing. A cursor.', '02  The footage. Cut for the long watch.', '03  Cut again, for the scroll.', '04  Type. Motion. 3D.', '05  A plan. What to post, and when.', '06  Out there.'];
        const ls = V ? 25 : 25, lh = V ? 40 : 36;
        lines.forEach((s, i) => { const a = ss(s0 + i * .07, s0 + i * .07 + .15, t); if (a <= 0) return; c.globalAlpha = ui * a; txt(c, s, M + (1 - a) * 30, sy + i * lh, ls, 500, 'rgba(255,255,255,.82)'); c.globalAlpha = ui; cur = { x: M + 30 + 12 * s.length, y: sy + i * lh }; }); }
      if (Math.floor(t * 2.2) % 2 === 0 || (t > i0 - .05 && t < s0 + .6)) { c.fillStyle = YEL; c.fillRect(cur.x + 6, cur.y - sz * .78, V ? 4 : 5, sz * .95); }
      c.globalAlpha = 1; }
    function sweep(c, rawK, edK, t, x, y, w, h, s, label) {
      cover(c, fr(edK, t), x, y, w, h);
      const sx = x + w * s; c.save(); c.beginPath(); c.rect(sx, y, x + w - sx, h); c.clip(); cover(c, fr(rawK, t), x, y, w, h); c.restore();
      if (s > 0.002 && s < .998) { const g = c.createLinearGradient(sx - 40, 0, sx + 40, 0); g.addColorStop(0, 'rgba(255,212,0,0)'); g.addColorStop(.5, 'rgba(255,230,120,.55)'); g.addColorStop(1, 'rgba(255,212,0,0)'); c.fillStyle = g; c.fillRect(sx - 40, y, 80, h); c.fillStyle = '#fff'; c.fillRect(sx - 1.5, y, 3, h); }
      const tg = (s0, xx, al) => { c.font = `800 ${V ? 18 : 18}px ${F}`; const tw = c.measureText(s0).width + 22; c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, xx, y + 16, tw, 32, 6); c.fill(); txt(c, s0, xx + 11, y + 38, V ? 18 : 18, 800, al ? YEL : 'rgba(255,255,255,.8)', 'left', 2); };
      if (s < .98) tg('RAW', x + w - (V ? 84 : 90), false); if (s > .02) tg('EDIT', x + 16, true);
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    }
    function dS2(t) { const c = cv.s2.getContext('2d'), lt = t - (A[1] - .4), cut = ps(8);
      c.fillStyle = '#0b0c0f'; c.fillRect(0, 0, CW, CH);
      const sA = eio((t - (ps(7) + .25)) / 1.0), sB = eio((t - (cut + .3)) / .95);
      if (!V) { const x = 250, y = 40, w = 1000, h = 562;
        if (t < cut) sweep(c, 'imanR', 'imanE', lt, x, y, w, h, sA); else sweep(c, 'robR', 'robE', lt - 1.0, x, y, w, h, sB);
        tl(c, 250, 640, 1000, 96, t, cut); }
      else { const x = 30, w = 750, h = 422;
        sweep(c, 'imanR', 'imanE', lt, x, 250, w, h, sA); sweep(c, 'robR', 'robE', lt - .2, x, 700, w, h, sB);
        tl(c, 30, 1150, 750, 90, t, cut); } }
    function tl(c, x, y, w, h, t, cut) { // timeline: three tracks, clip blocks, a razor cut on "Cut", the playhead
      const rows = 3, rh = (h - 12) / rows; const p0 = A[1] - .4, ph = x + w * clamp((t - p0) / 3.6 * .9 + .05);
      for (let r = 0; r < rows; r++) { const yy = y + r * (rh + 4); txt(c, ['V2', 'V1', 'A1'][r], x - 6, yy + rh * .7, 14, 700, 'rgba(255,255,255,.4)', 'right');
        let xx = x; for (let k = 0; k < 7; k++) { const cw = w * (.08 + hash(r, k, 4) * .14); if (xx + cw > x + w) break; if (r === 0 && k % 2) { xx += cw; continue; }
          c.fillStyle = r === 2 ? 'rgba(80,200,140,.35)' : r === 0 ? 'rgba(227,23,55,.45)' : 'rgba(110,140,255,.38)'; rr(c, xx + 2, yy, cw - 4, rh, 4); c.fill(); xx += cw; } }
      const cx = x + w * clamp((cut - p0) / 3.6 * .9 + .05); if (t >= cut) { c.fillStyle = YEL; c.fillRect(cx - 1.5, y - 8, 3, h + 8); }
      c.fillStyle = '#fff'; c.fillRect(ph - 1, y - 14, 2, h + 16); c.beginPath(); c.moveTo(ph - 8, y - 16); c.lineTo(ph + 8, y - 16); c.lineTo(ph, y - 6); c.fill();
    }
    function dS3(t) { const c = cv.s3.getContext('2d'), lt = t - (A[2] - .4), Fd = eio((t - (ps(9) + .3)) / .8);
      c.clearRect(0, 0, 1440, 810); const x = ss(.35, .65, Fd);
      c.save(); rr(c, 0, 0, 1440, 810, lerp(8, 60, Fd)); c.clip();
      if (x < 1) { c.globalAlpha = 1; const im = fr('lukeR', lt); if (im) c.drawImage(im, 0, 260, 720, 405, 0, 0, 1440, 810); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, 0, 1440, 810); txt(c, 'RAW', 1380, 60, 22, 800, 'rgba(255,255,255,.8)', 'right', 3); }
      if (x > 0) { c.globalAlpha = x; c.save(); c.setTransform(0, 1, -1, 0, 1440, 0); cover(c, fr('lukeE', lt + .6), 0, 0, 810, 1440); c.restore(); }
      c.restore(); c.globalAlpha = 1; }
    function dL(t) { // stage 4 layers
      const lt = t - (A[3] - .4);
      { const c = cv.l0.getContext('2d'); if (!V) cover(c, fr('lvlC', lt + .3), 0, 0, 1440, 810); else cover(c, fr('stream', lt), 0, 0, 810, 1440); }
      { const c = cv.l1.getContext('2d'); if (!V) cover(c, fr('stream', lt), 0, 0, 540, 960); else cover(c, fr('lvlC', lt + .3), 0, 0, 1280, 720);
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 4; c.strokeRect(2, 2, c.canvas.width - 4, c.canvas.height - 4);
        c.fillStyle = RED; rr(c, 18, 18, 86, 34, 6); c.fill(); txt(c, 'LIVE', 61, 43, 20, 800, '#fff', 'center', 2); }
      { const c = cv.alert.getContext('2d'); c.clearRect(0, 0, 640, 170); const k = eo((t - (ps(12) + .1)) / .45); if (k > 0) { c.save(); c.translate(-640 * (1 - k), 0);
        c.fillStyle = 'rgba(14,14,18,.92)'; rr(c, 6, 10, 628, 150, 22); c.fill(); c.fillStyle = RED; rr(c, 6, 10, 14, 150, 7); c.fill();
        c.fillStyle = YEL; c.beginPath(); c.arc(100, 85, 44, 0, 7); c.fill(); c.fillStyle = INK; c.beginPath(); c.moveTo(88, 62); c.lineTo(88, 108); c.lineTo(122, 85); c.fill();
        txt(c, 'NEW FOLLOWER', 168, 78, 40, 800, '#fff', 'left', 1); txt(c, 'welcome to the stream', 168, 120, 26, 500, 'rgba(255,255,255,.65)'); c.restore(); } }
      { const c = cv.kin.getContext('2d'); c.clearRect(0, 0, 1400, 420); const ws = [[ps(11), 'TYPE'], [ps(12), 'MOTION'], [ps(13), '3D']];
        let cur = -1; ws.forEach((w, i) => { if (t >= P[[10, 11, 12][i]].words[0].show - 1e-6) cur = i; });
        if (cur >= 0) { const [t0, s0] = ws[cur], k = clamp((t - P[[10, 11, 12][cur]].words[0].show) / .28); c.font = `900 230px ${F}`; let x = 700 - c.measureText(s0).width / 2;
          for (let i = 0; i < s0.length; i++) { const kk = back(clamp(k * 1.6 - i * .12)); const ch = s0[i], cw = c.measureText(ch).width; c.save(); c.globalAlpha = .35 + .65 * clamp(kk); c.translate(x + cw / 2, 300 + (1 - kk) * 120); c.fillStyle = '#fff'; c.font = `900 230px ${F}`; c.textAlign = 'center'; c.fillText(ch, 0, 0); c.restore(); x += cw; }
          c.fillStyle = YEL; c.fillRect(700 - 160 * eo(k), 340, 320 * eo(k), 14); mark('k' + (11 + cur), P[10 + cur].words[0], t); } }
      { const c = cv.sub.getContext('2d'); c.clearRect(0, 0, 600, 160); const t0 = ps(12) + .35, on = ss(A[3] + .3, A[3] + .6, t), pr = ss(t0 - .08, t0, t) * (1 - ss(t0, t0 + .12, t)), done = t >= t0;
        if (on > 0) { c.globalAlpha = on; c.save(); c.translate(300, 80); c.scale(1 - .08 * pr, 1 - .08 * pr); c.fillStyle = done ? '#2a2a30' : RED; rr(c, -270, -58, 540, 116, 58); c.fill();
          txt(c, done ? 'SUBSCRIBED' : 'SUBSCRIBE', done ? 30 : 0, 16, 44, 800, '#fff', 'center', 2);
          if (done) { const wb = Math.sin((t - t0) * 30) * Math.exp(-(t - t0) * 5) * .5; c.save(); c.translate(-190, 0); c.rotate(wb); c.fillStyle = YEL; c.beginPath(); c.arc(0, -6, 20, Math.PI, 0); c.lineTo(22, 16); c.lineTo(-22, 16); c.closePath(); c.fill(); c.beginPath(); c.arc(0, 22, 6, 0, 7); c.fill(); c.restore(); }
          c.restore(); const cx = lerp(220, 120, ss(t0 - .5, t0 - .1, t)), cy = lerp(160, 100, ss(t0 - .5, t0 - .1, t)); if (t > t0 - .5 && t < t0 + .6) { c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx, cy + 46); c.lineTo(cx + 13, cy + 34); c.lineTo(cx + 32, cy + 34); c.closePath(); c.fill(); c.stroke(); }
          c.globalAlpha = 1; } } }
    const TILES = ['imanE', 'robE', 'lvlC', 'lukeE', 'btb', 'lvlM', 'lvlM', 'imanE', 'robE', 'btb'];
    function calCells() { // [x, y, w, h, day] in canvas px
      const r = []; if (!V) { const cw = 188, x0 = 62; for (let row = 0; row < 2; row++) for (let d = 0; d < 7; d++) r.push([x0 + d * cw + 6, 104 + row * 128, cw - 12, 112, d, row]); }
      else { for (let k = 0; k < 8; k++) { const col = k % 4, row = Math.floor(k / 4); r.push([40 + col * 186, 290 + row * 320, 172, 262, k, row]); } } return r; }
    const THU = V ? 3 : 3;
    function dS5(t) { const c = cv.s5.getContext('2d'), lt = t - (A[4] - .4); c.fillStyle = '#0c0d10'; c.fillRect(0, 0, CW, CH);
      const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S', '']; const cells = calCells();
      txt(c, 'THIS WEEK', CW - (V ? 40 : 62), V ? 220 : 52, V ? 22 : 20, 800, 'rgba(255,255,255,.5)', 'right', 4);
      cells.forEach(([x, y, w, h, d, row], k) => {
        if (!V && row === 0) txt(c, days[d], x + w / 2, 90, 22, 800, d === THU ? YEL : 'rgba(255,255,255,.6)', 'center', 2);
        if (V) txt(c, days[d], x + 4, y - 14, 24, 800, d === THU ? YEL : 'rgba(255,255,255,.6)', 'left', 2);
        const filled = V ? k < 7 && k !== 6 && k !== 1 : (row === 0 ? d !== 2 && d !== 6 : d % 2 === 1 && d !== 5);
        c.fillStyle = 'rgba(255,255,255,.04)'; rr(c, x, y, w, h, 10); c.fill();
        if (filled) { c.save(); rr(c, x, y, w, h, 10); c.clip(); cover(c, fr(TILES[k % TILES.length], lt * .8 + k * .3), x, y, w, h); c.restore(); }
        else { c.setLineDash([8, 8]); c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 2; rr(c, x + 1, y + 1, w - 2, h - 2, 10); c.stroke(); c.setLineDash([]); }
        if (d === THU && row === 0) { const lk = ss(ps(15) + .9, ps(15) + 1.05, t); c.strokeStyle = `rgba(255,212,0,${.35 + .65 * lk})`; c.lineWidth = 5; rr(c, x - 3, y - 3, w + 6, h + 6, 12); c.stroke();
          if (lk > 0) { const sc = 1 + .6 * (1 - eo(lk)); c.save(); c.translate(x + w / 2, y + h - 22); c.scale(sc, sc); c.fillStyle = YEL; rr(c, -62, -18, 124, 36, 18); c.fill(); txt(c, 'THU 18:00', 0, 8, 19, 800, INK, 'center', 1); c.restore(); } }
      });
      // hook race
      const hk = [['A', 'Six stages. Watch all six.'], ['B', 'You have seen this before.'], ['C', 'Stop. Look closer.']], y0 = V ? 960 : 420, lh = V ? 54 : 102, bx = V ? 40 : 640, bw = V ? 730 : 560;
      txt(c, 'HOOK TEST', V ? 40 : 62, y0 - (V ? 40 : 30), V ? 22 : 20, 800, 'rgba(255,255,255,.5)', 'left', 4);
      const r0 = ps(14) + .25, win = ps(15) + .35;
      hk.forEach(([k, s], i) => { const y = y0 + i * lh, sp = [1, .78, .66][i] + .05 * Math.sin(t * 7 + i * 2); const u = i === 0 ? eio((t - r0) / (win - r0)) : clamp(eio((t - r0) / (win - r0)) * sp * (1 - .1 * ss(win, win + .3, t))); const won = i === 0 && t >= win;
        const dim = t >= win && i ? .4 : 1; c.globalAlpha = dim;
        txt(c, k, V ? 40 : 62, y + (V ? 8 : 10), V ? 30 : 34, 900, won ? YEL : '#fff');
        if (!V) txt(c, s, 112, y + 8, 28, 600, '#fff'); else txt(c, s, 90, y + 6, 24, 600, '#fff');
        const yy = V ? y + 20 : y - 10, by = V ? 12 : 16, xx = V ? 90 : bx, ww = V ? bw - 50 : bw;
        c.fillStyle = 'rgba(255,255,255,.08)'; rr(c, xx, yy, ww, by, by / 2); c.fill(); c.fillStyle = won ? YEL : i === 0 ? '#fff' : 'rgba(255,255,255,.6)'; rr(c, xx, yy, Math.max(by, ww * u), by, by / 2); c.fill();
        if (won) { const k2 = eo((t - win) / .2), sc = 1 + 1.2 * (1 - k2); c.save(); c.translate(V ? 640 : 1300, y - 2); c.rotate(-.08); c.scale(sc, sc); c.globalAlpha = k2; c.strokeStyle = YEL; c.lineWidth = 4; rr(c, -82, -24, 164, 46, 8); c.stroke(); txt(c, 'LOCKED', 0, 10, 26, 900, YEL, 'center', 3); c.restore(); }
        c.globalAlpha = 1; }); }
    const CHIP = ['POSTED', 'SCHEDULED', 'QUEUED', 'POSTED', 'SCHEDULED', 'POSTED'], CK = ['lukeE', 'imanE', 'robE', 'lvlC', 'stream', 'btb'];
    function dS6(t) { const c = cv.atlas.getContext('2d'), lt = t - (A[5] - .4); c.clearRect(0, 0, 1080, 1280);
      for (let k = 0; k < 6; k++) { const x = (k % 3) * 360, y = Math.floor(k / 3) * 640; c.save(); rr(c, x + 6, y + 6, 348, 628, 38); c.clip(); c.fillStyle = '#000'; c.fillRect(x, y, 360, 640);
        cover(c, fr(CK[k], lt + k * .4), x + 6, y + 6, 348, 628, 1, k === 1 || k === 2 || k === 3 || k === 5 ? .5 : .5);
        const g = c.createLinearGradient(0, y + 420, 0, y + 640); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = g; c.fillRect(x, y + 420, 360, 220);
        for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(x + 320, y + 400 + i * 62, 15, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x + 24, y + 606, 300, 4); c.fillStyle = '#fff'; c.fillRect(x + 24, y + 606, 300 * ((lt * .25 + k * .17) % 1), 4);
        const t0 = k === 0 ? ps(17) : ps(18) + .05 * k, kk = eo((t - t0) / .18);
        if (kk > 0) { const sc = 1 + .8 * (1 - kk), lab = CHIP[k], col = lab === 'POSTED' ? YEL : lab === 'SCHEDULED' ? '#fff' : 'rgba(255,255,255,.75)'; c.save(); c.translate(x + 180, y + 74); c.scale(sc, sc); c.globalAlpha = kk;
          c.font = `900 26px ${F}`; const w = c.measureText(lab).width + 46; c.fillStyle = lab === 'POSTED' ? YEL : 'rgba(10,10,12,.85)'; rr(c, -w / 2, -24, w, 48, 24); c.fill(); if (lab !== 'POSTED') { c.strokeStyle = col; c.lineWidth = 2; rr(c, -w / 2, -24, w, 48, 24); c.stroke(); }
          txt(c, lab, 0, 10, 26, 900, lab === 'POSTED' ? INK : col, 'center', 2); c.restore(); }
        c.restore(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 3; rr(c, x + 7, y + 7, 346, 626, 37); c.stroke(); } }
    const SD = [{ c: 'intro', f: dIntro, a: -1, b: INTRO_THRU + .1 }, { c: 's1', f: dS1, a: A[0] - .9, b: L[0] + .5 }, { c: 's2', f: dS2, a: A[1] - .7, b: L[1] + .5 }, { c: 's3', f: dS3, a: A[2] - .7, b: L[2] + .5 },
      { c: 'l', f: dL, a: A[3] - .7, b: L[3] + .5 }, { c: 's5', f: dS5, a: A[4] - .7, b: L[4] + .5 }, { c: 'atlas', f: dS6, a: A[5] - .7, b: L[5] + .6 }];
    const last = {};
    function drawStages(t) { for (const s of SD) { const te = clamp(t, Math.max(0, s.a), s.b); if (last[s.c] === te) continue; s.f(te); if (!missing.length) { last[s.c] = te; (s.c === 'l' ? ['l0', 'l1', 'alert', 'kin', 'sub'] : [s.c]).forEach((k) => TX[k] && (TX[k].needsUpdate = true)); } } }
    // ---------- camera ----------
    function dwell(i, k, yaw = 0, lat = null) { const g = i < 0 ? introG : stageG[i], a = g.a, up = new THREE.Vector3(0, HC, 0), base = a.p.clone().add(up);
      let off = a.f.clone().multiplyScalar(-DD * k); if (yaw) off.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const pos = base.clone().add(off), look = base.clone(); if (lat) { const r = new THREE.Vector3(-a.f.z, 0, a.f.x).multiplyScalar(-lat[0]); pos.add(r).y += lat[1]; look.add(r).y += lat[1]; }
      return { pos, look }; }
    function bez3(p0, p1, p2, p3, u) { const v = 1 - u; return p0.clone().multiplyScalar(v * v * v).add(p1.clone().multiplyScalar(3 * v * v * u)).add(p2.clone().multiplyScalar(3 * v * u * u)).add(p3.clone().multiplyScalar(u * u * u)); }
    const K0 = [1, 1, 1, 1.12, .55, 1.0], K1 = [.93, .93, .97, 1.0, 1.0, 1.42];
    function s5lat(k) { const cl = calCells()[THU], lx = ((cl[0] + cl[2] / 2) / CW - .5) * PW, ly = (.5 - (cl[1] + cl[3] / 2) / CH) * PH, w = 1 - ss(.42, 1, k); return [lx * w, ly * w]; }
    function pose(i, t) { const u = clamp((t - A[i]) / (L[i] - A[i])), k = lerp(K0[i], K1[i], i === 4 ? eio(clamp((t - A[i]) / 1.25)) : i === 5 ? eio(clamp((t - ps(18) + .3) / 1.4)) : u);
      if (i === 3) return dwell(3, k, V ? lerp(-.16, .14, eio(u)) : lerp(-.34, .3, eio(u)));
      if (i === 4) return dwell(4, k, 0, s5lat(k));
      return dwell(i, k); }
    const UP = new THREE.Vector3(0, 1, 0);
    let qTop; { const c0 = new THREE.PerspectiveCamera(); c0.position.set(0, 10, 0); c0.up.set(0, 0, -1); c0.lookAt(0, 0, 0); qTop = c0.quaternion.clone(); }
    const PCX = 54 - 50, PCZ = 51 - 50;
    function topPose(t) { // overhead: frame the P big, then rise until the mark sits exactly in the glass box
      const hP = V ? 99.2 / 2 / TANH : 74.4 / 2 / TANH, box = V ? [540, 590, 500] : [960, 335, 430], upp = 100 / box[2], hF = (H * upp) / 2 / TANH;
      const u = eio((t - FILL0 + .1) / (GLASS_IN + .35 - FILL0 + .1)), z0 = 1.03 - .03 * clamp((t - TOP) / (FILL0 - TOP));
      const p0 = new THREE.Vector3(PCX, hP * z0, PCZ + (V ? 4 : 0)), p1 = new THREE.Vector3(-(box[0] - W / 2) * upp, hF, -(box[1] - H / 2) * upp);
      return p0.lerp(p1, u); }
    function camAt(t) {
      cam.up.set(0, 1, 0);
      if (t < INTRO_IN) { const d = dwell(-1, lerp(1, .78, t / INTRO_IN)); cam.position.copy(d.pos); cam.lookAt(d.look); return; }
      if (t < INTRO_THRU) { const d = dwell(-1, lerp(.78, -.25, ei2((t - INTRO_IN) / (INTRO_THRU - INTRO_IN)))); cam.position.copy(d.pos); cam.lookAt(d.look); return; }
      if (t < A[0]) { const u = eio((t - INTRO_THRU) / (A[0] - INTRO_THRU)), a0 = dwell(-1, -.25), b = dwell(0, 1), f0 = introG.a.f, f1 = stageG[0].a.f;
        const p = bez3(a0.pos, a0.pos.clone().add(f0.clone().multiplyScalar(5)).add(new THREE.Vector3(0, 7, 0)), b.pos.clone().sub(f1.clone().multiplyScalar(7)).add(new THREE.Vector3(0, 3, 0)), b.pos, u);
        const lk = a0.look.clone().add(f0.clone().multiplyScalar(30)).lerp(b.look, ss(.25, 1, u)); lk.y -= 4 * Math.sin(Math.PI * u); cam.position.copy(p); cam.lookAt(lk); return; }
      for (let i = 0; i < 6; i++) {
        if (t < L[i]) { const d = pose(i, t); cam.position.copy(d.pos); cam.lookAt(d.look); return; }
        if (i < 5 && t < A[i + 1]) { const u = (t - L[i]) / (A[i + 1] - L[i]), e = eio(u), a = pose(i, L[i]), b = pose(i + 1, A[i + 1]), fa = stageG[i].a.f, fb = stageG[i + 1].a.f;
          const p1 = stageG[i].a.p.clone().add(new THREE.Vector3(0, HC, 0)).add(fa.clone().multiplyScalar(DD * .9));
          const p2 = b.pos.clone().sub(fb.clone().multiplyScalar(DD * 1.2)).add(new THREE.Vector3(0, .6, 0));
          const p = bez3(a.pos, p1, p2, b.pos, e), p_ = bez3(a.pos, p1, p2, b.pos, Math.min(1, e + .02)), dir = p_.sub(p).normalize();
          const lk = a.look.clone().lerp(b.look, ss(.2, .9, e)).lerp(p.clone().add(dir.multiplyScalar(12)), Math.pow(Math.sin(Math.PI * e), .6) * .75);
          cam.position.copy(p); cam.lookAt(lk); return; }
      }
      // the rise
      const u = clamp((t - L[5]) / (TOP - L[5])), e = eio(u), a = pose(5, L[5]), tp = topPose(t), f6 = stageG[5].a.f;
      if (u < 1) { const ctr = new THREE.Vector3(PCX, 0, PCZ);
        const p = bez3(a.pos, a.pos.clone().sub(f6.clone().multiplyScalar(14)).add(new THREE.Vector3(0, 16, 0)), tp.clone().add(new THREE.Vector3(-10, -6, 38)), tp, e);
        cam.position.copy(p); cam.lookAt(a.look.clone().lerp(ctr, ss(0, .55, e))); const qa = cam.quaternion.clone(); if (e > .985) cam.quaternion.copy(qTop); else cam.quaternion.copy(qa.slerp(qTop, ss(.5, 1, e))); return; }
      cam.position.copy(tp); cam.quaternion.copy(qTop);
    }
    function ei2(u) { u = clamp(u); return u * u * (1.6 - .6 * u); }
    function trailS(t) { const kf = [[INTRO_THRU, -6], [A[0], SS[0] - DD]]; for (let i = 0; i < 6; i++) { kf.push([L[i], SS[i] - DD * .8]); if (i < 5) kf.push([A[i + 1], SS[i + 1] - DD]); } kf.push([L[5] + .4, SS[5] - 2], [ps(21) + .05, LEN - 22], [pe(21) - .1, LEN]);
      if (t <= kf[0][0]) return -10; for (let i = 1; i < kf.length; i++) if (t < kf[i][0]) { const u = (t - kf[i - 1][0]) / (kf[i][0] - kf[i - 1][0]); return lerp(kf[i - 1][1], kf[i][1], i >= kf.length - 2 ? eio(u) : u); } return LEN; }
    function sceneAt(t) {
      // stage 3 fold, stage 4 separation, stage 6 multiplication, the lay-down
      { const Fd = eio((t - (ps(9) + .3)) / .8), m = stageG[2].panel; m.rotation.z = Fd * Math.PI / 2; const s = lerp(1, V ? 16 / 9 * .84 : 9 / 16, Fd); m.scale.set(s, s, 1); }
      { const sep = eo((t - (A[3] + .2)) / 1.15) - .12 * Math.sin(clamp((t - A[3] - .2) / 1.15) * Math.PI), zs = [-3.2, -1.4, -.2, .7, 1.3]; layers.slice(0, 5).forEach((m, i) => { m.position.z = .01 * i + zs[i] * sep; });
        const kk = back(clamp((t - P[12].words[0].show) / .45)); knot.scale.setScalar(Math.max(.001, kk)); knot.position.z = 2.2 * sep; knot.rotation.set(t * 1.3, t * 1.9, 0); knot.visible = kk > .001;
        layers[2].visible = t > ps(12); layers[4].visible = t > A[3] + .25; }
      phones.forEach((m) => { const { j, z } = m.userData, t0 = j === 0 ? A[5] - 1 : ps(18) - .1 + (j < 7 ? (j - 1) * .045 : .3 + (j - 7) * .03), k = back(clamp((t - t0) / .35)); m.scale.setScalar(Math.max(.001, k)); m.visible = k > .001; m.position.z = z - (j ? 0 : 0); });
      const lay = eio((t - (L[5] + .5)) / 2.6);
      [introG, ...stageG].forEach((g, i) => { const isIntro = i === 0; if (isIntro) { g.o.visible = t < INTRO_THRU + .5; return; }
        g.inner.rotation.x = -Math.PI / 2 * lay; const sc = lerp(1, (V ? 5.2 : 4.6) / Math.max(PW, PH), lay); g.inner.scale.setScalar(sc); g.inner.position.y = .06 * lay;
      });
      knot.visible = knot.visible && lay < .9;
      const s = trailS(t), n = clamp(Math.floor(clamp(s, 0, LEN) / LEN * (pts.length - 1)), 0, pts.length - 1);
      ribbon.geometry.setDrawRange(0, n * 6); glow.geometry.setDrawRange(0, n * 6); const hp = at(clamp(s, 0, LEN)); head.position.set(hp.p.x, .4, hp.p.z); head.visible = s > 0 && s < LEN - .2;
      const pulse = ss(pe(21) - .2, pe(21) + .2, t) * (1 - ss(FILL0 + .3, FILL0 + .9, t)); glow.material.opacity = .3 + .5 * pulse + .25 * lay; ribbon.material.opacity = 1;
      scene.fog.density = lerp(V ? .026 : .03, .0012, ss(L[5], L[5] + 2.2, t));
    }
    // ---------- overlay ----------
    const noise = mk(256, 256); { const n = noise.getContext('2d'), d = n.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = Math.floor(hash(i, 3) * 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } n.putImageData(d, 0, 0); }
    const vig = mk(W, H); { const v = vig.getContext('2d'), g = v.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .6); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); v.fillStyle = g; v.fillRect(0, 0, W, H); }
    const LOG = {};
    function mark(id, w, t) { if (!(id in LOG)) LOG[id] = { first: t, onset: w.on, w: w.w }; }
    function stageIdx(t) { let k = -1; for (let i = 0; i < 6; i++) if (t >= A[i] - .15) k = i; return k; }
    function counter(t) { const k = stageIdx(t); if (k < 0) return; const a = ss(A[0] - .4, A[0], t) * (1 - ss(TOP - .6, TOP, t)); if (a <= 0) return;
      const x = V ? 64 : 72, y = V ? 268 : 92, tk = eo((t - (A[k] - .15)) / .35); ctx.save(); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 14;
      ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 52, 120, 64); ctx.clip();
      if (k > 0 && tk < 1) { ctx.globalAlpha = a * (1 - tk); txt(ctx, '0' + k, x, y - 50 * tk, 52, 900, '#fff'); }
      ctx.globalAlpha = a * tk; txt(ctx, '0' + (k + 1), x, y + 50 * (1 - tk), 52, 900, '#fff'); ctx.restore(); ctx.globalAlpha = a;
      txt(ctx, '/ 06', x + 76, y, 20, 700, 'rgba(255,255,255,.55)', 'left', 1);
      ctx.globalAlpha = a * (.4 + .6 * tk); txt(ctx, NAMES[k], x, y + 36, V ? 24 : 22, 800, YEL, 'left', 4); ctx.globalAlpha = a; ctx.shadowBlur = 0;
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i < k ? '#fff' : i === k ? YEL : 'rgba(255,255,255,.22)'; ctx.fillRect(x + i * 34, y + 54, i === k ? 28 * tk : 28, 4); if (i === k) { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + i * 34 + 28 * tk, y + 54, 28 * (1 - tk), 4); } }
      ctx.restore(); }
    function wrapLines(ws, size, maxW) { ctx.font = `800 ${size}px ${F}`; const lines = [[]]; let w = 0; const sp = ctx.measureText(' ').width; for (const x of ws) { const ww = ctx.measureText(x.w).width; if (lines[lines.length - 1].length && w + sp + ww > maxW) { lines.push([]); w = 0; } lines[lines.length - 1].push(x); w += (w ? sp : 0) + ww; } return lines; }
    function caption(t) {
      for (let n = 1; n <= 24; n++) { const p = P[n - 1]; if (n >= 11 && n <= 13) continue; const nx = n < 24 ? P[n].s : D; const end = n >= 22 ? (n === 24 ? D + 1 : nx - .02) : Math.min(nx - .02, p.e + .9);
        if (t < p.words[0].show - 1e-6 || t >= end) continue;
        const endL = n >= 22, size = endL ? (n === 24 ? (V ? 56 : 48) : (V ? 84 : 72)) : (V ? 72 : 60), maxW = V ? 920 : 1560;
        let ws = p.words.map((w) => ({ ...w, w: w.w }));
        if (n === 24) ws = [{ ...ws[0], w: 'powerstudios' }, { ...ws[1], w: '.' }, { ...ws[2], w: 'online' }];
        const lines = n === 24 ? [ws] : wrapLines(ws, size, maxW), lh = size * 1.14;
        let y0; if (!endL) y0 = V ? 1480 - (lines.length - 1) * lh : H - 96 - (lines.length - 1) * lh; else { const bx = V ? [540, 590, 500] : [960, 335, 430]; y0 = n === 24 ? (V ? 1250 : 742) : bx[1] + bx[2] / 2 + (V ? 170 : 128) - (V ? 0 : 0); if (V && n === 23) y0 = bx[1] + bx[2] / 2 + 150; }
        const fade = n === 23 ? 1 - .35 * ss(P[23].s, P[23].s + .3, t) : 1;
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3; ctx.font = `800 ${size}px ${F}`; ctx.textBaseline = 'alphabetic';
        lines.forEach((ln, li) => { const sp = n === 24 ? 0 : ctx.measureText(' ').width; const tw = ln.reduce((s, x, i) => s + ctx.measureText(x.w).width + (i ? sp : 0), 0); let x = W / 2 - tw / 2; const y = y0 + li * lh;
          ln.forEach((w) => { const ww = ctx.measureText(w.w).width; if (t >= w.show - 1e-6) { const k = clamp((t - w.show) / .12); ctx.globalAlpha = (.4 + .6 * k) * fade; const key = KEY.has(w.w.toLowerCase().replace(/[^a-z0-9]/g, ''));
            ctx.fillStyle = n === 24 ? '#fff' : key ? YEL : '#fff'; ctx.textAlign = 'left'; ctx.fillText(w.w, x, y + 10 * (1 - eo(k))); mark(`p${n}w${p.words.indexOf(p.words.find((q) => q.on === w.on))}`, w, t); } x += ww + sp; }); });
        if (n === 24) { const k = ss(ws[2].show + .15, ws[2].show + .45, t); if (k > 0) { ctx.globalAlpha = k; txt(ctx, 'contact@powerstudios.online', W / 2, y0 + (V ? 66 : 56), V ? 36 : 30, 600, 'rgba(255,255,255,.72)', 'center', 1); } }
        ctx.restore(); }
    }
    // reveal: stage labels along the path, the P fill aligned to the camera, the glass mark
    let GL = null, glassC = null;
    function initGlass() { if (GL || !part) return; glassC = mk(W, H);
      const bd = mk(960, 540), x = bd.getContext('2d'); x.fillStyle = '#0c0b0e'; x.fillRect(0, 0, 960, 540);
      for (const [cx, cy, r, col] of [[290, 210, 360, 'rgba(227,23,55,.30)'], [700, 360, 340, 'rgba(70,78,130,.32)'], [520, 90, 260, 'rgba(255,190,120,.10)']]) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 960, 540); }
      const box = V ? [540, 590, 500] : [960, 335, 430];
      GL = window.POWERGlass(glassC, { imgA: bd, imgB: bd, box, form0: 0.0, form1: 0.9, set1: 1.5, sw0: 1.3, sw1: 2.4, bgFade0: 0.0, bgFade1: 0.4 }); }
    function proj(x, z) { const v = new THREE.Vector3(x, 0, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }
    function reveal(t) {
      const la = ss(L[5] + 1.6, L[5] + 2.4, t) * (1 - ss(FILL0 - .1, FILL0 + .3, t));
      if (la > 0 && R3) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 10;
        stageG.forEach((g, i) => { const a = g.a, nx = -a.f.z, nz = a.f.x, side = [1, 1, 1, -1, -1, -1][i]; const [x, y] = proj(a.p.x + nx * 5.2 * side * (i < 3 ? -1 : -1) , a.p.z + nz * 5.2 * side * -1);
          ctx.globalAlpha = la * ss(L[5] + 1.6 + i * .12, L[5] + 2.0 + i * .12, t); txt(ctx, '0' + (i + 1), x, y + 8, V ? 30 : 28, 900, YEL, 'center', 1); txt(ctx, NAMES[i], x, y + (V ? 36 : 34), V ? 15 : 14, 800, 'rgba(255,255,255,.85)', 'center', 2); });
        ctx.restore(); }
      if (t < FILL0 || !R3 || t > END3D + .3) return;
      const o = proj(-50, -50), X = proj(50, -50), Y = proj(-50, 50), k = eio((t - FILL0) / .9), fade = 1 - ss(GLASS_IN + .55, GLASS_IN + 1.0, t);
      ctx.save(); ctx.fillStyle = `rgba(11,11,13,${.78 * ss(FILL0, FILL0 + .9, t)})`; ctx.fillRect(0, 0, W, H);
      ctx.setTransform((X[0] - o[0]) / 100, (X[1] - o[1]) / 100, (Y[0] - o[0]) / 100, (Y[1] - o[1]) / 100, o[0], o[1]);
      const pl = new Path2D(PLETTER); ctx.globalAlpha = fade; ctx.save(); ctx.clip(pl); const yy = 80 - 60 * k; const g = ctx.createLinearGradient(0, yy - 6, 0, yy + 4); g.addColorStop(0, 'rgba(255,240,220,0)'); g.addColorStop(1, 'rgba(255,240,220,.95)');
      ctx.fillStyle = 'rgba(255,240,222,.94)'; ctx.fillRect(0, yy + 4, 100, 100); ctx.fillStyle = g; ctx.fillRect(0, yy - 6, 100, 10); ctx.restore();
      ctx.shadowColor = 'rgba(227,23,55,.9)'; ctx.shadowBlur = 40; ctx.strokeStyle = 'rgba(255,245,230,.95)'; ctx.lineWidth = .9; ctx.stroke(pl);
      const sl = ss(FILL0 + .55, GLASS_IN + .2, t); if (sl > 0) { ctx.globalAlpha = sl * fade * .9; ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(28,26,32,1)'; ctx.fill(new Path2D(PMARK), 'evenodd'); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = .5; ctx.stroke(new Path2D(PMARK)); }
      const dk = back(clamp((t - (FILL0 + .85)) / .35)); if (dk > 0) { ctx.globalAlpha = fade; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(82, 82, 9 * dk, 0, 7); ctx.fill(); }
      ctx.restore(); }
    // ---------- render ----------
    async function render(t) {
      for (let pass = 0; pass < 3; pass++) { missing = []; drawStages(t); if (!missing.length) break; const us = [...new Set(missing)]; for (let i = 0; i < us.length; i += 24) await Promise.all(us.slice(i, i + 24).map((u) => load(u))); for (const k in last) delete last[k]; }
      if (cache.size > 2600) { const ks = [...cache.keys()]; for (let i = 0; i < 800; i++) cache.delete(ks[i]); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
      if (t < END3D) { if (!R3) build(); drawStages(t); sceneAt(t); camAt(t); R3.render(scene, cam); ctx.drawImage(glc, 0, 0); }
      else if (!R3 && part) { /* the close: the camera no longer matters, but the projection used by reveal() does */ }
      reveal(t);
      if (part && t >= GLASS_IN) { initGlass(); if (GL) { GL.draw(t - G0); ctx.globalAlpha = ss(GLASS_IN, GLASS_IN + .5, t); const z = 1 + .025 * ss(G0 + 1, D, t), bx = V ? [540, 590] : [960, 335]; ctx.drawImage(glassC, bx[0] - bx[0] * z, bx[1] - bx[1] * z, W * z, H * z); ctx.globalAlpha = 1; } }
      ctx.drawImage(vig, 0, 0); counter(t); caption(t);
      const f = Math.round(t * 30); ctx.globalAlpha = .055; ctx.globalCompositeOperation = 'overlay'; const ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
      for (let y = -oy; y < H; y += 256) for (let x = -ox; x < W; x += 256) ctx.drawImage(noise, x, y); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      // light in/out of black at the very start and end
      const fi = 1 - ss(0, .45, t); if (fi > 0) { ctx.fillStyle = `rgba(0,0,0,${fi})`; ctx.fillRect(0, 0, W, H); }
    }
    return { render, LOG, times };
  };
})();
