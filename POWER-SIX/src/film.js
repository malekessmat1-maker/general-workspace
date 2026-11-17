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
    // v2: a cold open (no voice) runs 0..CO; the camera arrives at each stage 0.4 s before its phrase and flies 0.95 s between stages
    const CO = C.CO, VE = C.VE, FLY = .95, STP = [3, 7, 9, 10, 14, 16];
    const A = STP.map((n) => ps(n) - .4);                                                     // camera arrives at stage i
    const L = [A[1] - FLY, A[2] - FLY, A[3] - FLY, A[4] - FLY, A[5] - FLY, ps(19) - .7];       // camera leaves stage i (flies into it)
    const INTRO_IN = CO + 3.3, INTRO_THRU = CO + 4.0, TOP = ps(21) - .2, FILL0 = pe(21) + .02, FD = Math.max(.6, G0 - FILL0 + .1), GLASS_IN = G0 + .1, END3D = G0 + 1.15;
    const WEB0 = VE - .1, WEB1 = VE + 3.95;                                                    // website tease, then the closing card
    const STRUG = ['No idea what to film next.', 'Editing eats your whole week.', 'Your clips lose people in the first second.', "Your channel looks like everyone else's.", 'Posting with no plan.', 'No time to post it all.'];
    const FIX = ['IDEAS & SCRIPTS', 'LONG-FORM EDITING', 'SHORT-FORM', 'MOTION & 3D', 'STRATEGY', 'DISTRIBUTION'];
    const SOUT = A.map((a, i) => Math.min(a + 2.6, L[i] - .15));                               // struggle card gone by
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
    let R3 = null, scene, cam, webScene, webCam, webPlane, dust1, bk3, stP = [], stageG = [], introG, ribbon, glow, head, texs = [], knot, layers = [], phones = [], atlasTex, upd = [];
    const glc = mk(W, H);
    function sTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; }
    function posd(m) { m.position.set(0, HC, 0); return m; }
    function plane(w, h, tex, opts = {}) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !!opts.transparent, depthWrite: !opts.transparent, toneMapped: false, fog: opts.fog !== false, alphaTest: opts.alphaTest || 0 }));
      return m;
    }
    // stage canvases
    const cv = { intro: mk(CW, CH), s1: mk(CW, CH), s2: mk(CW, CH), s3: mk(1440, 810), s5: mk(CW, CH), atlas: mk(1080, 1280),
      l0: mk(V ? 810 : 1440, V ? 1440 : 810), l1: mk(V ? 1280 : 540, V ? 720 : 960), alert: mk(640, 170), kin: mk(1400, 420), sub: mk(600, 160),
      s1f: mk(CW, CH), s2tl: mk(V ? 800 : 1400, 200), s2bk: mk(V ? 540 : 960, V ? 960 : 540), s3bk: mk(270, 480), s5r: mk(V ? 780 : 1400, V ? 300 : 360),
      st0: mk(600, 420), st1: mk(V ? 1000 : 1600, V ? 340 : 300), st2: mk(V ? 1000 : 1600, V ? 340 : 300), st3: mk(V ? 1000 : 1600, V ? 340 : 300), st4: mk(V ? 1000 : 1600, V ? 340 : 300), st5: mk(V ? 1000 : 1600, V ? 340 : 300),
      web: mk(V ? 720 : 1600, V ? 1320 : 962) };
    const TX = {};
    function build() {
      R3 = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
      R3.setPixelRatio(1); R3.setSize(W, H, false); R3.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0b0d); scene.fog = new THREE.FogExp2(0x0b0b0d, 0.018);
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
      // stage 1: the screen, the typed text floating 0.55 in front of it, dust in the lamp light, a sticky note on the monitor
      { const g1 = stageG[0].inner; g1.add(posd(plane(PW, PH, TX.s1))); const f = plane(PW, PH, TX.s1f, { transparent: true }); f.position.set(0, HC, .55); f.scale.setScalar((DD - .55) / DD); g1.add(f);
        const dp = []; for (let i = 0; i < 220; i++) dp.push((hash(i, 21) - .5) * PW * .9, HC + (hash(i, 22) - .5) * PH * .9, .25 + hash(i, 23) * 2.6);
        const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dust1 = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffd9a0, size: .022, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending })); dust1.userData.base = dp.slice(); g1.add(dust1);
        const sw = PW * (V ? .5 : .24), n = plane(sw, sw * 420 / 600, TX.st0, { transparent: true }); n.position.set(V ? -PW * .12 : -PW * .15, HC + PH * (V ? .2 : .21), .75); n.rotation.z = .05; n.renderOrder = 5; g1.add(n); stP[0] = n; }
      // stage 2: a wall of raw frames far behind, the edit viewer, the timeline tilted toward the camera in front
      { const g2 = stageG[1].inner; const bk = plane(PW * 2.2, PH * 2.2, TX.s2bk); bk.position.set(0, HC + PH * .1, -3.6); g2.add(bk);
        const m = plane(PW, PH, TX.s2, { transparent: true }); m.position.set(0, HC, 0); g2.add(m);
        const tw = PW * (V ? .92 : .72), tl = plane(tw, tw * 200 / (V ? 800 : 1400), TX.s2tl, { transparent: true }); tl.position.set(0, HC - PH * (V ? .33 : .36), .9); tl.rotation.x = -.42; g2.add(tl); }
      { const w = V ? PW : PW, h = V ? PW * 9 / 16 : PH; const m = plane(w, h, TX.s3, { transparent: true }); m.position.set(0, HC, 0); stageG[2].inner.add(m); stageG[2].panel = m;
        bk3 = plane(PH * 1.5 * 9 / 16 * 1.9, PH * 1.5, TX.s3bk, { transparent: true }); bk3.position.set(0, HC, -3.2); bk3.material.opacity = 0; stageG[2].inner.add(bk3); }
      // stage 4: separated layers
      { const g4 = stageG[3].inner;
        const L0 = plane(PW, PH, TX.l0); const l1w = V ? PW * .86 : PH * .74 * 9 / 16, l1h = V ? PW * .86 * 9 / 16 : PH * .74; const L1 = plane(l1w, l1h, TX.l1);
        const AL = plane(PW * (V ? .78 : .34), PW * (V ? .78 : .34) * 170 / 640, TX.alert, { transparent: true });
        const KN = plane(PW * (V ? .95 : .62), PW * (V ? .95 : .62) * 420 / 1400, TX.kin, { transparent: true });
        const SB = plane(PW * (V ? .62 : .27), PW * (V ? .62 : .27) * 160 / 600, TX.sub, { transparent: true });
        const pos = V ? [[0, 0], [0, -PH * .2], [0, PH * .05], [0, PH * .28], [0, -PH * .38]] : [[0, 0], [PW * .28, 0], [PW * .28, PH * .3], [-PW * .17, PH * .12], [-PW * .22, -PH * .2]];
        [L0, L1, AL, KN, SB].forEach((m, i) => { m.position.set(pos[i][0], HC + pos[i][1], 0.01 * i); m.renderOrder = i; g4.add(m); layers.push(m); });
        knot = new THREE.Mesh(new THREE.TorusKnotGeometry(PH * (V ? .05 : .07), PH * (V ? .017 : .023), 160, 24, 2, 3), new THREE.MeshStandardMaterial({ color: 0xE31737, metalness: .55, roughness: .28, emissive: 0x2a0008 }));
        knot.position.set(V ? PW * .2 : PW * .07, HC + (V ? -PH * .07 : -PH * .02), 0); g4.add(knot); layers.push(knot);
        const l1 = new THREE.PointLight(0xfff0e0, 60, 0, 1.6); l1.position.set(-3, HC + 3, 4); g4.add(l1); const l2 = new THREE.PointLight(0x6080ff, 30, 0, 1.6); l2.position.set(4, HC - 2, 3); g4.add(l2); g4.add(new THREE.AmbientLight(0xffffff, .5)); }
      { const g5 = stageG[4].inner; g5.add(posd(plane(PW, PH, TX.s5))); const rw = PW * (V ? .86 : .7), r = plane(rw, rw * (V ? 300 / 780 : 360 / 1400), TX.s5r, { transparent: true }); r.position.set(0, HC - PH * (V ? .12 : .13), 1.0); g5.add(r); }
      // struggle cards: in the world, 0.9 in front of the stage, upper third
      for (let i = 1; i < 6; i++) { const w = PW * (V ? .76 : .5), m = plane(w, w * (V ? 340 / 1000 : 300 / 1600), TX['st' + i], { transparent: true }); m.position.set(0, HC + PH * (V ? .2 : .22), .9); m.renderOrder = 9; stageG[i].inner.add(m); stP[i] = m; }
      // the website tease: one plane in its own small scene, rendered over the glass backdrop
      webScene = new THREE.Scene(); webCam = new THREE.PerspectiveCamera(35, W / H, .1, 100); webCam.position.set(0, 0, 10);
      { const ww = V ? 1.95 : 7.0; webPlane = plane(ww, ww * (V ? 1320 / 720 : 962 / 1600), TX.web, { transparent: true, fog: false }); webScene.add(webPlane); }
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
    function dIntro(t) { const c = cv.intro.getContext('2d'), tt = Math.max(0, t - CO); const src = Math.min(11.9, 0.4 + tt * 2.75);
      const zz = Math.pow(ss(2.1, INTRO_THRU - CO + .05, tt), 1.6), z = 1 + (V ? .45 : 1.1) * zz; c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH);
      c.filter = `brightness(${1 - .3 * zz}) saturate(${1 - .2 * zz})`; cover(c, fr('screens', src), 0, 0, CW, CH, z, .5, .52); c.filter = 'none'; }
    const WZ = [.41, .22];
    function dS1(t) { const c = cv.s1.getContext('2d'), f = cv.s1f.getContext('2d'), lt = t - (A[0] - .5);
      const wz = eio(lt / 1.55); c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH); f.clearRect(0, 0, CW, CH);
      if (lt < 1.7) cover(c, fr('writer', 1.0 + Math.max(0, lt)), 0, 0, CW, CH, lerp(1, V ? 2.0 : 3.6, wz), lerp(.5, WZ[0], wz), lerp(.5, WZ[1] + .02, wz));
      const ui = ss(1.05, 1.55, lt); if (ui <= 0) return;
      c.globalAlpha = ui; c.fillStyle = '#0d0e11'; c.fillRect(0, 0, CW, CH);
      const lx = CW * (.4 + .08 * Math.sin(t * .8)), ly = CH * (.36 + .05 * Math.cos(t * .6));
      const vg = c.createRadialGradient(lx, ly, 10, CW * .5, CH * .5, CW * .85); vg.addColorStop(0, 'rgba(255,214,140,0.13)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = vg; c.fillRect(0, 0, CW, CH);
      c.fillStyle = 'rgba(255,255,255,.022)'; for (let y = (t * 36) % 6; y < CH; y += 6) c.fillRect(0, y, CW, 1);
      c.globalAlpha = 1; f.globalAlpha = ui;
      const M = V ? 70 : 230, sz = V ? 40 : 46, lab = V ? 20 : 20, top = V ? 400 : 175, gap = V ? 150 : 120;
      txt(f, 'untitled', CW - M, top - (V ? 90 : 60), V ? 20 : 18, 600, 'rgba(255,255,255,.35)', 'right', 2);
      f.fillStyle = 'rgba(255,255,255,.08)'; f.fillRect(M, top - (V ? 76 : 46), CW - 2 * M, 1);
      const type = (s0, t0, cps, y, size = sz, col = '#fff') => { const n = clamp(Math.floor((t - t0) * cps), 0, s0.length); if (n > 0) txt(f, s0.slice(0, n), M, y, size, 600, col); f.font = `600 ${size}px ${F}`; return { n, x: M + f.measureText(s0.slice(0, n)).width }; };
      const i0 = ps(4), h0 = ps(5), s0 = ps(6);
      let cur = { x: M, y: top + 40 };
      if (t >= i0) { txt(f, 'IDEA', M, top - 18, lab, 800, YEL, 'left', 3); const r = type('A video nobody scrolls past.', i0, 42, top + 40); cur = { x: r.x, y: top + 40 }; }
      const hy = top + gap + 40;
      if (t >= h0) { txt(f, 'HOOK', M, hy - 58, lab, 800, YEL, 'left', 3);
        const a = 'This is a video about editing.'; const r = type(a, h0, 70, hy, sz, t > h0 + .5 ? 'rgba(255,255,255,.45)' : '#fff'); cur = { x: r.x, y: hy };
        const st = ss(h0 + .5, h0 + .62, t); if (st > 0) { f.font = `600 ${sz}px ${F}`; const w = f.measureText(a).width; f.strokeStyle = RED; f.lineWidth = V ? 5 : 6; f.beginPath(); f.moveTo(M - 6, hy - sz * .33); f.lineTo(M - 6 + (w + 12) * st, hy - sz * .33); f.stroke(); }
        if (t >= h0 + .66) { const r2 = type('Six stages. Watch all six.', h0 + .66, 75, hy + sz * 1.35, sz, '#fff'); cur = { x: r2.x, y: hy + sz * 1.35 }; } }
      const sy = top + 2 * gap + (V ? 120 : 70);
      if (t >= s0) { txt(f, 'SCRIPT', M, sy - 48, lab, 800, YEL, 'left', 3);
        const lines = ['01  Open on nothing. A cursor.', '02  The footage. Cut for the long watch.', '03  Cut again, for the scroll.', '04  Type. Motion. 3D.', '05  A plan. What to post, and when.', '06  Out there.'];
        const lh = V ? 40 : 36;
        lines.forEach((l, i) => { const a = ss(s0 + i * .07, s0 + i * .07 + .15, t); if (a <= 0) return; f.globalAlpha = ui * a; txt(f, l, M + (1 - a) * 30, sy + i * lh, 25, 500, 'rgba(255,255,255,.82)'); f.globalAlpha = ui; cur = { x: M + 30 + 12 * l.length, y: sy + i * lh }; }); }
      const blink = Math.floor(t * 2.2) % 2 === 0 || (t > i0 - .05 && t < s0 + .6), gl = .55 + .45 * Math.sin(t * 7);
      f.save(); f.shadowColor = 'rgba(255,212,0,.9)'; f.shadowBlur = 30 * gl; f.fillStyle = blink ? YEL : 'rgba(255,212,0,.25)'; f.fillRect(cur.x + 6, cur.y - sz * .78, V ? 4 : 5, sz * .95); f.restore();
      f.globalAlpha = 1; }
    function sweep(c, rawK, edK, t, x, y, w, h, s, label) {
      c.save(); c.shadowColor = 'rgba(0,0,0,.85)'; c.shadowBlur = 40; c.fillStyle = '#000'; c.fillRect(x, y, w, h); c.restore();
      cover(c, fr(edK, t), x, y, w, h);
      const sx = x + w * s; c.save(); c.beginPath(); c.rect(sx, y, x + w - sx, h); c.clip(); cover(c, fr(rawK, t), x, y, w, h); c.restore();
      if (s > 0.002 && s < .998) { const g = c.createLinearGradient(sx - 40, 0, sx + 40, 0); g.addColorStop(0, 'rgba(255,212,0,0)'); g.addColorStop(.5, 'rgba(255,230,120,.55)'); g.addColorStop(1, 'rgba(255,212,0,0)'); c.fillStyle = g; c.fillRect(sx - 40, y, 80, h); c.fillStyle = '#fff'; c.fillRect(sx - 1.5, y, 3, h); }
      const tg = (s0, xx, al) => { c.font = `800 ${V ? 18 : 18}px ${F}`; const tw = c.measureText(s0).width + 22; c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, xx, y + 16, tw, 32, 6); c.fill(); txt(c, s0, xx + 11, y + 38, V ? 18 : 18, 800, al ? YEL : 'rgba(255,255,255,.8)', 'left', 2); };
      if (s < .98) tg('RAW', x + w - (V ? 84 : 90), false); if (s > .02) tg('EDIT', x + 16, true);
      c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.strokeRect(x, y, w, h);
    }
    function dS2(t) { const c = cv.s2.getContext('2d'), lt = t - (A[1] - .4), cut = ps(8);
      c.clearRect(0, 0, CW, CH);
      { const b = cv.s2bk.getContext('2d'), bw = b.canvas.width, bh = b.canvas.height, nx = V ? 3 : 5, ny = V ? 7 : 4, tw = bw / nx, th = bh / ny; b.fillStyle = '#060607'; b.fillRect(0, 0, bw, bh);
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = ['imanR', 'robR', 'imanR', 'robR', 'lukeR'][(i + j * 2) % 5]; b.globalAlpha = .28 + .12 * hash(i, j, 3); cover(b, fr(k, (lt * .5 + i * .7 + j * 1.3) % 3.5), i * tw + 3, j * th + 3, tw - 6, th - 6); }
        b.globalAlpha = 1; const g = b.createRadialGradient(bw / 2, bh / 2, 10, bw / 2, bh / 2, Math.max(bw, bh) * .65); g.addColorStop(0, 'rgba(6,6,7,.2)'); g.addColorStop(1, 'rgba(6,6,7,.95)'); b.fillStyle = g; b.fillRect(0, 0, bw, bh); }
      { const tc = cv.s2tl.getContext('2d'), tw = tc.canvas.width; tc.clearRect(0, 0, tw, 200); tc.fillStyle = 'rgba(14,14,18,.92)'; rr(tc, 4, 4, tw - 8, 192, 18); tc.fill(); tc.strokeStyle = 'rgba(255,255,255,.12)'; tc.lineWidth = 2; tc.stroke(); tl(tc, 70, 52, tw - 110, 120, t, cut); }
      const sA = eio((t - (ps(7) + .25)) / 1.0), sB = eio((t - (cut + .3)) / .95);
      if (!V) { const x = 250, y = 40, w = 1000, h = 562;
        if (t < cut) sweep(c, 'imanR', 'imanE', lt, x, y, w, h, sA); else sweep(c, 'robR', 'robE', lt - 1.0, x, y, w, h, sB); }
      else { const x = 30, w = 750, h = 422;
        sweep(c, 'imanR', 'imanE', lt, x, 250, w, h, sA); sweep(c, 'robR', 'robE', lt - .2, x, 700, w, h, sB);
      } }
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
      c.restore(); c.globalAlpha = 1;
      { const b = cv.s3bk.getContext('2d'); b.clearRect(0, 0, 270, 480); b.filter = 'blur(12px) saturate(1.3)'; cover(b, fr('lukeE', lt + .6), 0, 0, 270, 480); b.filter = 'none';
        b.globalCompositeOperation = 'destination-in'; const g = b.createRadialGradient(135, 240, 20, 135, 240, 250); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = g; b.fillRect(0, 0, 270, 480); b.globalCompositeOperation = 'source-over'; } }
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
      else { for (let k = 0; k < 8; k++) { const col = k % 4, row = Math.floor(k / 4); r.push([40 + col * 186, 250 + row * 280, 172, 252, k, row]); } } return r; }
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
      // hook race (its own layer, 1.0 in front of the calendar)
      { const c = cv.s5r.getContext('2d'); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.fillStyle = 'rgba(14,14,18,.93)'; rr(c, 4, 4, c.canvas.width - 8, c.canvas.height - 8, 22); c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.stroke();
      const hk = [['A', 'Six stages. Watch all six.'], ['B', 'You have seen this before.'], ['C', 'Stop. Look closer.']], y0 = V ? 96 : 120, lh = V ? 66 : 88, bx = V ? 40 : 640, bw = V ? 730 : 560;
      txt(c, 'HOOK TEST', V ? 40 : 62, y0 - (V ? 50 : 52), V ? 22 : 20, 800, 'rgba(255,255,255,.5)', 'left', 4);
      const r0 = ps(14) + .25, win = ps(15) + .35;
      hk.forEach(([k, s], i) => { const y = y0 + i * lh, sp = [1, .78, .66][i] + .05 * Math.sin(t * 7 + i * 2); const u = i === 0 ? eio((t - r0) / (win - r0)) : clamp(eio((t - r0) / (win - r0)) * sp * (1 - .1 * ss(win, win + .3, t))); const won = i === 0 && t >= win;
        const dim = t >= win && i ? .4 : 1; c.globalAlpha = dim;
        txt(c, k, V ? 40 : 62, y + (V ? 8 : 10), V ? 30 : 34, 900, won ? YEL : '#fff');
        if (!V) txt(c, s, 112, y + 8, 28, 600, '#fff'); else txt(c, s, 90, y + 6, 24, 600, '#fff');
        const yy = V ? y + 20 : y - 10, by = V ? 12 : 16, xx = V ? 90 : bx, ww = V ? bw - 50 : bw;
        c.fillStyle = 'rgba(255,255,255,.08)'; rr(c, xx, yy, ww, by, by / 2); c.fill(); c.fillStyle = won ? YEL : i === 0 ? '#fff' : 'rgba(255,255,255,.6)'; rr(c, xx, yy, Math.max(by, ww * u), by, by / 2); c.fill();
        if (won) { const k2 = eo((t - win) / .2), sc = 1 + 1.2 * (1 - k2); c.save(); c.translate(V ? 640 : 1300, y - 2); c.rotate(-.08); c.scale(sc, sc); c.globalAlpha = k2; c.strokeStyle = YEL; c.lineWidth = 4; rr(c, -82, -24, 164, 46, 8); c.stroke(); txt(c, 'LOCKED', 0, 10, 26, 900, YEL, 'center', 3); c.restore(); }
        c.globalAlpha = 1; }); } }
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
    function marker(c, x0, x1, y, k, w) { if (k <= 0) return; c.save(); c.strokeStyle = RED; c.lineCap = 'round'; c.lineWidth = w; c.beginPath(); const n = 18;
      for (let i = 0; i <= n * k; i++) { const u = i / n, x = lerp(x0, x1, u), yy = y + Math.sin(u * 9.0) * w * .18 - u * w * .5; i ? c.lineTo(x, yy) : c.moveTo(x, yy); } c.stroke(); c.restore(); }
    function wrapT(c, s0, maxW) { const ws = s0.split(' '), out = ['']; for (const w of ws) { const tr = out[out.length - 1] ? out[out.length - 1] + ' ' + w : w; if (c.measureText(tr).width > maxW && out[out.length - 1]) out.push(w); else out[out.length - 1] = tr; } return out; }
    function dSt(i, t) { const c = cv['st' + i].getContext('2d'), cw = c.canvas.width, ch = c.canvas.height; c.clearRect(0, 0, cw, ch);
      const a0 = A[i], ap = ss(a0 - .6, a0 - .3, t), sk = ss(a0 + .6, a0 + .8, t), rp = ss(a0 + .82, a0 + 1.1, t), out = 1 - ss(SOUT[i] - .35, SOUT[i], t), al = ap * out; if (al <= 0) return;
      c.globalAlpha = al;
      if (i === 0) {            // a sticky note on the monitor
        c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 26; c.shadowOffsetY = 10; c.fillStyle = '#FFE36E'; c.fillRect(30, 26, cw - 60, ch - 60); c.restore();
        const g = c.createLinearGradient(0, 26, 0, ch - 34); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(160,110,0,.18)'); c.fillStyle = g; c.fillRect(30, 26, cw - 60, ch - 60);
        c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(30, 26, cw - 60, 26);
        c.font = `800 52px ${F}`; const ls = wrapT(c, STRUG[0], cw - 140); c.globalAlpha = al * (1 - .55 * rp);
        ls.forEach((l, k) => { txt(c, l, 70, 128 + k * 64, 52, 800, '#1a1712'); c.font = `800 52px ${F}`; marker(c, 60, 80 + c.measureText(l).width, 112 + k * 64, clamp(sk * ls.length - k), 9); });
        c.globalAlpha = al * rp; txt(c, FIX[0], cw / 2, ch - 62, 40, 900, RED, 'center', 2); c.globalAlpha = 1; return; }
      const g = c.createLinearGradient(0, 0, cw, 0); g.addColorStop(0, 'rgba(14,14,18,.88)'); g.addColorStop(1, 'rgba(22,20,26,.88)'); c.fillStyle = g; rr(c, 6, 6, cw - 12, ch - 12, 26); c.fill();
      c.strokeStyle = `rgba(255,255,255,${.14 + .2 * rp})`; c.lineWidth = 2; c.stroke(); c.fillStyle = rp > .5 ? YEL : RED; rr(c, 6, 6, 12, ch - 12, 6); c.fill();
      const M = V ? 56 : 64, big = V ? 52 : 60;
      c.globalAlpha = al * (1 - rp); txt(c, 'THE STRUGGLE', M, V ? 70 : 64, V ? 22 : 22, 800, 'rgba(255,255,255,.5)', 'left', 5);
      c.globalAlpha = al * rp; txt(c, 'THE FIX', M, V ? 70 : 64, V ? 22 : 22, 800, YEL, 'left', 5);
      c.font = `700 ${big}px ${F}`; const ls = wrapT(c, STRUG[i], cw - 2 * M), y0 = V ? (ls.length > 1 ? 150 : 190) : 158, lh = big * 1.15;
      c.globalAlpha = al * (1 - .8 * rp); ls.forEach((l, k) => { const y = y0 + k * lh - rp * 30; txt(c, l, M, y, big, 700, '#fff'); c.font = `700 ${big}px ${F}`; marker(c, M - 8, M + 8 + c.measureText(l).width, y - big * .32, clamp(sk * ls.length - k), V ? 9 : 10); });
      if (rp > 0) { c.globalAlpha = al * rp; txt(c, FIX[i], M, (V ? 270 : 238) + (1 - eo(rp)) * 30, V ? 64 : 70, 900, '#fff', 'left', 3); }
      c.globalAlpha = 1; }
    const NOTI = [['REMINDER', 'Edit due tomorrow.', "Nothing's cut yet.", '#E31737'], ['EXPORT', 'Export failed.', 'Try again?', '#8a8a95'], ['UPLOAD', 'Your video is live.', "Nobody's watching.", '#2f6bff'],
      ['YOUR CHANNEL', 'Posted 4 days ago.', '', '#FFD400'], ['MESSAGES', 'Editor: seen.', '', '#29c46b']];
    const NT = [0.55, 1.35, 2.0, 2.5, 2.9, 3.18, 3.4, 3.58, 3.72, 3.84, 3.94, 4.03, 4.11, 4.18, 4.24], STOP = 4.36;
    function dCold(t) {            // the cold open: their phone at night, the stack of notifications piling up
      const c = ctx; c.save(); c.fillStyle = '#050506'; c.fillRect(0, 0, W, H);
      if (t >= STOP) { const a = ss(4.62, 4.95, t) * (1 - ss(CO - .55, CO - .2, t)); if (a > 0) { c.globalAlpha = a; c.shadowColor = 'rgba(255,255,255,.25)'; c.shadowBlur = 30; const zz = 1 + .045 * (t - 4.6); c.translate(W / 2, H / 2); c.scale(zz, zz); c.translate(-W / 2, -H / 2); txt(c, 'Sound familiar?', W / 2, H / 2 + 20, V ? 84 : 76, 700, '#fff', 'center', 1); } c.restore(); return; }
      const n = NT.filter((x) => t >= x).length, z = 1 + .05 * t / STOP, fl = n ? Math.exp(-(t - NT[n - 1]) * 6) : 0;
      // the room: laptop glow on one side, dust in the air, the phone's light on the desk
      const lg = c.createRadialGradient(W * (V ? .1 : .16), H * .45, 10, W * (V ? .1 : .16), H * .45, W * (V ? .7 : .45)); lg.addColorStop(0, `rgba(70,95,160,${.32 + .04 * Math.sin(t * 13)})`); lg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = .55; c.fillStyle = 'rgba(120,150,220,.16)'; c.translate(W * (V ? -.05 : .02), H * (V ? .3 : .22)); c.rotate(-.05); rr(c, 0, 0, W * (V ? .32 : .24), H * (V ? .14 : .32), 10); c.fill(); c.restore();
      const cx = W / 2, PWp = V ? 800 : 660, PHp = PWp * 2.05, py = V ? 280 : 40;
      c.translate(cx, H / 2); c.scale(z, z); c.rotate(-.025 + .01 * t / STOP); c.translate(-cx, -H / 2);
      const pg = c.createRadialGradient(cx, py + PHp * .3, 50, cx, py + PHp * .3, PWp * 1.6); pg.addColorStop(0, `rgba(170,190,255,${.10 + .12 * fl + .01 * n})`); pg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = pg; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) { const x = hash(i, 5) * W, y = (hash(i, 6) * H - t * 12 * (1 + hash(i, 7))) % H; c.fillStyle = `rgba(200,210,255,${.12 + .2 * hash(i, 8)})`; c.fillRect(x, (y + H) % H, 2, 2); }
      c.fillStyle = '#0d0d10'; rr(c, cx - PWp / 2 - 14, py - 14, PWp + 28, PHp + 28, 78); c.fill(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 2; c.stroke();
      c.save(); rr(c, cx - PWp / 2, py, PWp, PHp, 66); c.clip(); const sg = c.createLinearGradient(0, py, 0, py + PHp); sg.addColorStop(0, '#1a1c2a'); sg.addColorStop(1, '#07070b'); c.fillStyle = sg; c.fillRect(cx - PWp / 2, py, PWp, PHp);
      c.globalAlpha = .55 + .35 * Math.min(1, n / 5); txt(c, '1:47', cx, py + PWp * .36, PWp * .27, 300, '#fff', 'center'); txt(c, 'Tuesday', cx, py + PWp * .16, PWp * .045, 600, 'rgba(255,255,255,.7)', 'center', 2); c.globalAlpha = 1;
      const cw2 = PWp * .9, chh = PWp * (V ? .24 : .25), x0 = cx - cw2 / 2, y0 = py + PWp * .46, fs = PWp * (V ? .05 : .052);
      for (let k = n - 1; k >= 0; k--) { const age = n - 1 - k, d = NOTI[k % 5], slide = eo((t - NT[k]) / .22), extra = k >= 5;
        const y = y0 + (age < 5 ? age * (chh + 14) : 5 * (chh + 14) + (age - 5) * 8) - (1 - slide) * 60, sc = age < 5 ? 1 : Math.max(.8, 1 - (age - 4) * .04);
        if (y > py + PHp - 40) continue; c.save(); c.globalAlpha = slide * (age < 5 ? 1 : .6); c.translate(cx, y + chh / 2); c.scale(sc, sc); c.translate(-cx, -(y + chh / 2));
        c.fillStyle = extra ? 'rgba(46,46,54,.92)' : 'rgba(52,52,60,.94)'; rr(c, x0, y, cw2, chh, 30); c.fill(); c.strokeStyle = 'rgba(255,255,255,.07)'; c.stroke();
        c.fillStyle = d[3]; rr(c, x0 + 24, y + 24, chh * .38, chh * .38, 10); c.fill();
        txt(c, d[0], x0 + 36 + chh * .38, y + 24 + fs * .7, fs * .72, 700, 'rgba(255,255,255,.6)', 'left', 2); txt(c, age === 0 ? 'now' : age + 'm ago', x0 + cw2 - 26, y + 24 + fs * .7, fs * .68, 500, 'rgba(255,255,255,.45)', 'right');
        txt(c, d[1], x0 + 26, y + chh * .62, fs, 800, '#fff'); if (d[2]) txt(c, d[2], x0 + 26, y + chh * .62 + fs * 1.2, fs, 500, 'rgba(255,255,255,.85)');
        c.restore(); }
      c.restore(); c.restore(); }
    function dWeb(t) {             // a real screen capture of powerstudios.online inside a browser (16:9) or a phone (9:16)
      const c = cv.web.getContext('2d'), cw = c.canvas.width, ch = c.canvas.height, key = V ? 'webv' : 'webh', fi = clamp(Math.round((t - (WEB0 + .25)) * 30), 0, CL[key].n - 1), cur = CL.webcur[V ? 'v' : 'h'][fi];
      c.clearRect(0, 0, cw, ch); const im = img(key, fi);
      let sx, sy, sc, ox, oy;
      if (!V) { c.fillStyle = '#17171b'; rr(c, 0, 0, cw, ch, 22); c.fill(); c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 2; c.stroke();
        ['#ff5f57', '#febc2e', '#28c840'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.arc(32 + k * 26, 31, 8, 0, 7); c.fill(); });
        c.fillStyle = '#26262c'; rr(c, cw / 2 - 260, 13, 520, 36, 18); c.fill(); txt(c, 'powerstudios.online', cw / 2 + 10, 38, 19, 600, 'rgba(255,255,255,.85)', 'center', .5);
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; rr(c, cw / 2 - 236, 26, 12, 10, 2); c.stroke(); c.beginPath(); c.arc(cw / 2 - 230, 26, 4.5, Math.PI, 0); c.stroke();
        c.save(); rr(c, 1, 62, cw - 2, ch - 63, 20); c.clip(); if (im) c.drawImage(im, 0, 62, cw, cw * 9 / 16); c.restore(); sc = cw / 1920; ox = 0; oy = 62; }
      else { c.fillStyle = '#0c0c0f'; rr(c, 0, 0, cw, ch, 84); c.fill(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 3; c.stroke();
        const bx = 18, by = 18, bw = cw - 36, bh = ch - 36; c.save(); rr(c, bx, by, bw, bh, 68); c.clip(); c.fillStyle = '#f6f6f6'; c.fillRect(bx, by, bw, bh);
        const s2 = Math.max(bw / 1080, bh / 1920); if (im) c.drawImage(im, bx + (bw - 1080 * s2) / 2, by + (bh - 1920 * s2) / 2, 1080 * s2, 1920 * s2); c.restore();
        sc = s2 * 2.5; ox = bx + (bw - 1080 * s2) / 2; oy = by + (bh - 1920 * s2) / 2; c.fillStyle = '#000'; rr(c, cw / 2 - 70, 30, 140, 34, 17); c.fill(); }
      if (cur) { const x = ox + cur[0] * sc, y = oy + cur[1] * sc, clk = [20, 36].map((f0) => fi - f0).filter((d) => d >= 0 && d < 9);
        clk.forEach((d) => { c.strokeStyle = `rgba(227,23,55,${1 - d / 9})`; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 12 + d * 5, 0, 7); c.stroke(); });
        if (V) { c.fillStyle = cur[2] ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.45)'; c.beginPath(); c.arc(x, y, cur[2] ? 26 : 22, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.stroke(); }
        else { const s3 = cur[2] ? .9 : 1; c.save(); c.translate(x, y); c.scale(s3 * 1.25, s3 * 1.25); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 24); c.lineTo(6.5, 18); c.lineTo(11, 28); c.lineTo(15, 26.5); c.lineTo(10.5, 16.5); c.lineTo(18, 16.5); c.closePath(); c.fill(); c.stroke(); c.restore(); } } }
    const SD = [{ c: 'intro', f: dIntro, a: -1, b: INTRO_THRU + .1 }, { c: 's1', f: dS1, a: A[0] - .9, b: L[0] + .5, tx: ['s1', 's1f'] }, { c: 's2', f: dS2, a: A[1] - .7, b: L[1] + .5, tx: ['s2', 's2tl', 's2bk'] }, { c: 's3', f: dS3, a: A[2] - .7, b: L[2] + .5, tx: ['s3', 's3bk'] },
      { c: 'l', f: dL, a: A[3] - .7, b: L[3] + .5 }, { c: 's5', f: dS5, a: A[4] - .7, b: L[4] + .5, tx: ['s5', 's5r'] }, { c: 'atlas', f: dS6, a: A[5] - .7, b: L[5] + .6 }];
    SD.push({ c: 'web', f: dWeb, a: WEB0 - .2, b: WEB1 + .1 });
    for (let i = 0; i < 6; i++) SD.push({ c: 'st' + i, f: (t) => dSt(i, t), a: A[i] - .9, b: SOUT[i] + .05 });
    const last = {};
    function drawStages(t) { for (const s of SD) { const te = clamp(t, Math.max(0, s.a), s.b); if (last[s.c] === te) continue; s.f(te); if (!missing.length) { last[s.c] = te; (s.tx || (s.c === 'l' ? ['l0', 'l1', 'alert', 'kin', 'sub'] : [s.c])).forEach((k) => TX[k] && (TX[k].needsUpdate = true)); } } }
    // ---------- camera ----------
    function dwell(i, k, yaw = 0, lat = null) { const g = i < 0 ? introG : stageG[i], a = g.a, up = new THREE.Vector3(0, HC, 0), base = a.p.clone().add(up);
      let off = a.f.clone().multiplyScalar(-DD * k); if (yaw) off.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const pos = base.clone().add(off), look = base.clone(); if (lat) { const r = new THREE.Vector3(-a.f.z, 0, a.f.x).multiplyScalar(-lat[0]); pos.add(r).y += lat[1]; look.add(r).y += lat[1]; }
      return { pos, look }; }
    function bez3(p0, p1, p2, p3, u) { const v = 1 - u; return p0.clone().multiplyScalar(v * v * v).add(p1.clone().multiplyScalar(3 * v * v * u)).add(p2.clone().multiplyScalar(3 * v * u * u)).add(p3.clone().multiplyScalar(u * u * u)); }
    const K0 = [1.02, 1.04, 1, 1.12, 1.0, 1.0], K1 = [.9, .94, .97, 1.0, 1.1, 1.42];
    function s5lat(k) { const cl = calCells()[THU], lx = ((cl[0] + cl[2] / 2) / CW - .5) * PW, ly = (.5 - (cl[1] + cl[3] / 2) / CH) * PH, w = 1 - ss(.42, 1, k); return [lx * w, ly * w]; }
    function pose(i, t) { const u = clamp((t - A[i]) / (L[i] - A[i])), k = lerp(K0[i], K1[i], i === 5 ? eio(clamp((t - ps(18) + .3) / 1.4)) : u);
      if (i === 3) return dwell(3, k, V ? lerp(-.16, .14, eio(u)) : lerp(-.34, .3, eio(u)));
      if (i === 5) return dwell(5, k);
      const dr = (u - .5) * (V ? .5 : .9); return dwell(i, k, 0, [dr, -dr * .15]); }
    const UP = new THREE.Vector3(0, 1, 0);
    let qTop; { const c0 = new THREE.PerspectiveCamera(); c0.position.set(0, 10, 0); c0.up.set(0, 0, -1); c0.lookAt(0, 0, 0); qTop = c0.quaternion.clone(); }
    const PCX = 54 - 50, PCZ = 51 - 50;
    function topPose(t) { // overhead: frame the P big, then rise until the mark sits exactly in the glass box
      const hP = V ? 124 / 2 / TANH : 74.4 / 2 / TANH, box = V ? [540, 590, 500] : [960, 335, 430], upp = 100 / box[2], hF = (H * upp) / 2 / TANH;
      const u = eio((t - FILL0 + .1) / (GLASS_IN + .35 - FILL0 + .1)), z0 = 1.03 - .03 * clamp((t - TOP) / (FILL0 - TOP));
      const p0 = new THREE.Vector3(PCX, hP * z0, PCZ + (V ? 4 : 0)), p1 = new THREE.Vector3(-(box[0] - W / 2) * upp, hF, -(box[1] - H / 2) * upp);
      return p0.lerp(p1, u); }
    function camAt(t) {
      cam.up.set(0, 1, 0);
      if (t < INTRO_IN) { const d = dwell(-1, lerp(1, .78, clamp((t - CO) / (INTRO_IN - CO)))); cam.position.copy(d.pos); cam.lookAt(d.look); return; }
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
      { const Fd = eio((t - (ps(9) + .3)) / .8), m = stageG[2].panel; m.rotation.z = Fd * Math.PI / 2; const s = lerp(1, V ? 16 / 9 * .74 : 9 / 16, Fd); m.scale.set(s, s, 1); m.position.y = HC + (V ? PH * .05 * Fd : 0); bk3.material.opacity = .55 * Fd; }
      stP.forEach((m, i) => { m.visible = t > A[i] - .62 && t < SOUT[i] + .02; });
      if (dust1) { const b = dust1.userData.base, pa = dust1.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setXYZ(i, b[i * 3] + .12 * Math.sin(t * .7 + i), b[i * 3 + 1] + ((t * .08 * (1 + hash(i, 4)) + b[i * 3 + 1]) % .6) - .3, b[i * 3 + 2]); pa.needsUpdate = true; }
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
      ctx.globalAlpha = a * ss(A[k] + .85, A[k] + 1.15, t); txt(ctx, NAMES[k], x, y + 36, V ? 24 : 22, 800, YEL, 'left', 4); ctx.globalAlpha = a; ctx.shadowBlur = 0;
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i < k ? '#fff' : i === k ? YEL : 'rgba(255,255,255,.22)'; ctx.fillRect(x + i * 34, y + 54, i === k ? 28 * tk : 28, 4); if (i === k) { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x + i * 34 + 28 * tk, y + 54, 28 * (1 - tk), 4); } }
      ctx.restore(); }
    function wrapLines(ws, size, maxW) { ctx.font = `800 ${size}px ${F}`; const lines = [[]]; let w = 0; const sp = ctx.measureText(' ').width; for (const x of ws) { const ww = ctx.measureText(x.w).width; if (lines[lines.length - 1].length && w + sp + ww > maxW) { lines.push([]); w = 0; } lines[lines.length - 1].push(x); w += (w ? sp : 0) + ww; } return lines; }
    function caption(t) {
      for (let n = 1; n <= 24; n++) { const p = P[n - 1]; if (n >= 11 && n <= 13) continue; const nx = n < 24 ? P[n].s : D; const end = n >= 22 ? (n === 24 ? VE + .3 : nx - .02) : Math.min(nx - .02, p.e + .9);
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
      const o = proj(-50, -50), X = proj(50, -50), Y = proj(-50, 50), k = eio((t - FILL0) / (FD * .85)), fade = 1 - ss(GLASS_IN + .55, GLASS_IN + 1.0, t);
      ctx.save(); ctx.fillStyle = `rgba(11,11,13,${.78 * ss(FILL0, FILL0 + FD, t)})`; ctx.fillRect(0, 0, W, H);
      ctx.setTransform((X[0] - o[0]) / 100, (X[1] - o[1]) / 100, (Y[0] - o[0]) / 100, (Y[1] - o[1]) / 100, o[0], o[1]);
      const pl = new Path2D(PLETTER); ctx.globalAlpha = fade; ctx.save(); ctx.clip(pl); const yy = 80 - 60 * k; const g = ctx.createLinearGradient(0, yy - 6, 0, yy + 4); g.addColorStop(0, 'rgba(255,240,220,0)'); g.addColorStop(1, 'rgba(255,240,220,.95)');
      ctx.fillStyle = 'rgba(255,240,222,.94)'; ctx.fillRect(0, yy + 4, 100, 100); ctx.fillStyle = g; ctx.fillRect(0, yy - 6, 100, 10); ctx.restore();
      ctx.shadowColor = 'rgba(227,23,55,.9)'; ctx.shadowBlur = 40; ctx.strokeStyle = 'rgba(255,245,230,.95)'; ctx.lineWidth = .9; ctx.stroke(pl);
      const sl = ss(FILL0 + FD * .5, GLASS_IN + .2, t); if (sl > 0) { ctx.globalAlpha = sl * fade * .9; ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(28,26,32,1)'; ctx.fill(new Path2D(PMARK), 'evenodd'); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = .5; ctx.stroke(new Path2D(PMARK)); }
      const dk = back(clamp((t - (FILL0 + FD * .75)) / .35)); if (dk > 0) { ctx.globalAlpha = fade; ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(82, 82, 9 * dk, 0, 7); ctx.fill(); }
      ctx.restore(); }
    // ---------- render ----------
    function webText(t) {
      const L1 = [['Same moment.', WEB0 + .45, '#fff'], ['Three levels.', WEB0 + .8, YEL]], L2 = [['Drag it', WEB0 + 3.35, '#fff'], ['yourself.', WEB0 + 3.55, YEL]];
      const o1 = 1 - ss(WEB0 + 3.05, WEB0 + 3.3, t), o2 = 1 - ss(WEB1 + .05, WEB1 + .3, t), sz = V ? 80 : 72;
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 20;
      [[L1, o1], [L2, o2]].forEach(([Ls, o]) => Ls.forEach(([s0, t0, col], k) => { const a = ss(t0, t0 + .25, t) * o; if (a <= 0) return; ctx.globalAlpha = a; const y = (V ? 340 : 470) + k * sz * 1.18 + (1 - eo((t - t0) / .3)) * 24;
        txt(ctx, s0, V ? W / 2 : 96, y, sz, 800, col, V ? 'center' : 'left'); }));
      ctx.restore(); }
    function closing(t) { if (t < WEB1) return; const it = (k) => { const t0 = WEB1 + .15 + k * .2, a = ss(t0, t0 + .35, t); return [a, (1 - eo((t - t0) / .4)) * 24]; };
      ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16;
      let [a, d] = it(0); ctx.globalAlpha = a; if (V) { txt(ctx, 'First edit in 24 hours.', W / 2, 965 + d, 48, 700, '#fff', 'center'); txt(ctx, 'Unlimited revisions.', W / 2, 1027 + d, 48, 700, '#fff', 'center'); }
      else txt(ctx, 'First edit in 24 hours. Unlimited revisions.', W / 2, 650 + d, 40, 700, '#fff', 'center');
      [a, d] = it(1); ctx.globalAlpha = a; txt(ctx, 'powerstudios.online', W / 2, (V ? 1165 : 778) + d, V ? 84 : 92, 800, '#fff', 'center', 0);
      [a, d] = it(2); ctx.globalAlpha = a; { const bw = V ? 300 : 250, bh = V ? 76 : 62, cy = (V ? 1262 : 862) + d; ctx.shadowBlur = 30; ctx.shadowColor = 'rgba(227,23,55,.55)'; ctx.fillStyle = RED; rr(ctx, W / 2 - bw / 2, cy - bh / 2, bw, bh, bh / 2); ctx.fill(); ctx.shadowBlur = 0;
        txt(ctx, 'Try us out', W / 2, cy + (V ? 12 : 10), V ? 32 : 27, 800, '#fff', 'center', 1); }
      [a, d] = it(3); ctx.globalAlpha = a; txt(ctx, 'contact@powerstudios.online', W / 2, (V ? 1352 : 948) + d, V ? 34 : 26, 600, 'rgba(255,255,255,.66)', 'center', 1);
      ctx.restore(); }
    function nSub(t) { for (let i = 0; i < 5; i++) if (t > L[i] - .02 && t < A[i + 1] + .02) return 5; if (t > INTRO_IN && t < A[0]) return 4; if (t > L[5] && t < L[5] + 1.6) return 3; return 1; }
    async function render(t) {
      for (let pass = 0; pass < 3; pass++) { missing = []; drawStages(t); if (!missing.length) break; const us = [...new Set(missing)]; for (let i = 0; i < us.length; i += 24) await Promise.all(us.slice(i, i + 24).map((u) => load(u))); for (const k in last) delete last[k]; }
      if (cache.size > 2600) { const ks = [...cache.keys()]; for (let i = 0; i < 800; i++) cache.delete(ks[i]); }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
      if (t < CO) dCold(t);
      else if (t < END3D) { if (!R3) build(); drawStages(t); const n = nSub(t);
        // real motion blur on the flights: the shutter is sampled n times across 0.6 of a frame and averaged
        for (let k = 0; k < n; k++) { const tt = n > 1 ? t + (k / (n - 1) - .5) * (.6 / 30) : t; sceneAt(tt); camAt(tt); R3.render(scene, cam); ctx.globalAlpha = 1 / (k + 1); ctx.drawImage(glc, 0, 0); }
        ctx.globalAlpha = 1; if (n > 1) { sceneAt(t); camAt(t); } }
      if (t >= CO) reveal(t);
      if (part && t >= GLASS_IN) { initGlass(); if (GL) { GL.draw(t - G0); const dim = 1 - .8 * ss(WEB0, WEB0 + .45, t) * (1 - ss(WEB1 - .1, WEB1 + .45, t)); ctx.globalAlpha = ss(GLASS_IN, GLASS_IN + .5, t) * dim;
        const z = 1 + .025 * ss(G0 + 1, D, t), bx = V ? [540, 590] : [960, 335]; ctx.drawImage(glassC, bx[0] - bx[0] * z, bx[1] - bx[1] * z, W * z, H * z); ctx.globalAlpha = 1; } }
      if (part && t > WEB0 - .05 && t < WEB1 + .1) { if (!R3) build(); drawStages(t); const wt = t - WEB0, inK = eo(wt / .6), oK = Math.pow(clamp((t - (WEB0 + 3.3)) / .65), 2);
        if (V) { webPlane.position.set(0, -.62 - 1.4 * (1 - inK), lerp(-7, 0, inK) - 12 * oK); webPlane.rotation.set(.05, -.1 + .04 * Math.sin(wt * .8), 0); }
        else { webPlane.position.set(lerp(3.8, 1.98, inK), lerp(-.5, .05, inK), lerp(-9, 0, inK) - 13 * oK); webPlane.rotation.set(.04, lerp(-.75, -.2, inK) + .025 * wt, 0); }
        webPlane.material.opacity = inK * (1 - oK); R3.setClearColor(0x000000, 0); R3.render(webScene, webCam); ctx.drawImage(glc, 0, 0); }
      ctx.drawImage(vig, 0, 0); counter(t); caption(t); webText(t); closing(t);
      const f = Math.round(t * 30); ctx.globalAlpha = .055; ctx.globalCompositeOperation = 'overlay'; const ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
      for (let y = -oy; y < H; y += 256) for (let x = -ox; x < W; x += 256) ctx.drawImage(noise, x, y); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      const fi = Math.max(1 - ss(0, .45, t), t >= CO ? 1 - ss(CO, CO + .4, t) : 0); if (fi > 0) { ctx.fillStyle = `rgba(0,0,0,${fi})`; ctx.fillRect(0, 0, W, H); }
    }
    return { render, LOG, times };
  };
})();
