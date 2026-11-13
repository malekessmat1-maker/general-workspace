// POWER "It was never the footage" v3: the whole picture as one pure function of time.
// window.FILM(canvas, glassCanvas, C, CL, fmt, GL) -> { render(t) (async: loads the frames it needs, then draws; fast moves are
// temporally supersampled = real motion blur), LOG (first frame each timed word was drawn), times }
// C = production/cues.json (every on-screen word hangs off its spoken onset), CL = clip index from src/prep.py, fmt = 'h' (1920x1080) | 'v' (1080x1920).
window.FILM = function (canvas, glassCanvas, C, CL, fmt, GL) {
  const V = fmt === 'v', W = canvas.width, H = canvas.height;
  const out = canvas.getContext('2d'), scene = document.createElement('canvas'); scene.width = W; scene.height = H;
  const ctx = scene.getContext('2d');
  const YEL = '#FFD400', RED = '#E31737', INK = '#16161B';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
  const pr = (t, a, b) => clamp((t - a) / (b - a)), eo = (k) => 1 - Math.pow(1 - k, 3), eio = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, ei = (k) => k * k * k;
  const hash = (a, b = 0, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
  const P = (n) => C.P[n - 1], on = (n, j) => P(n).words[j].show, X = (k) => C.X[k];
  const F = (w, s) => `${w} ${s}px Montserrat`;
  // ---------- frame cache
  const cache = new Map(); let missing = [], cpx = 0;
  function img(key, i) {
    const u = `frames/${key}/${String(i).padStart(3, '0')}.jpg`, im = cache.get(u);
    if (im) { cache.delete(u); cache.set(u, im); return im; }
    missing.push(u); return null;
  }
  function load(u, n = 0) {                       // one frame from the local server; retried on error or stall (the tiny server drops requests under load)
    return new Promise((res, rej) => {
      const im = new Image(); let done = false;
      const again = () => { if (done) return; done = true; im.onload = im.onerror = null; im.src = ''; n < 40 ? setTimeout(() => load(u, n + 1).then(res, rej), 80 + 60 * n) : rej(new Error('missing ' + u)); };
      const to = setTimeout(again, 3500);
      im.onload = () => { if (done) return; done = true; clearTimeout(to); if (!cache.has(u)) cpx += im.width * im.height; cache.set(u, im); res(); };
      im.onerror = () => { clearTimeout(to); again(); }; im.src = u + (n ? '?r=' + n : '');
    });
  }
  const pf = (k, f) => img(CL.port[k].key, clamp(Math.floor(f), 0, CL.port[k].n - 1));
  function cover(c, im, x, y, w, h, z = 1, fx = .5, fy = .5) {
    if (!im) return; const s = Math.max(w / im.width, h / im.height) * z, sw = w / s, sh = h / s;
    c.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, x, y, w, h);
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  const G = CL.gen || {};
  const gframe = (k, srcT) => img(G[k].key, clamp(Math.floor(srcT * 30), 0, G[k].n - 1));
  function vig(a = .5) { const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H); }
  // generated human shots, graded into World B: darker, slightly desaturated
  function genShot(k, srcT, bright = 1, alpha = 1, z = 1.04, fxo = null, fyo = null) {
    const g = G[k], im = gframe(k, srcT); if (alpha <= 0) return;
    ctx.globalAlpha = alpha; ctx.filter = `saturate(.74) contrast(1.05) brightness(${(bright * (g.b || 1)).toFixed(3)})`;
    cover(ctx, im, 0, 0, W, H, z, fxo != null ? fxo : (V ? g.vx : g.hx), fyo != null ? fyo : (V ? g.vy : g.hy)); ctx.filter = 'none'; ctx.globalAlpha = 1; vig(.5 * alpha);
  }
  function flash(t0, dur = .16, a = .5, col = '255,255,255') { const k = 1 - pr(NOW, t0, t0 + dur); if (NOW >= t0 && k > 0) { ctx.fillStyle = `rgba(${col},${(a * k * k).toFixed(3)})`; ctx.fillRect(0, 0, W, H); } }
  // ---------- on-screen word log (caption-timing QC)
  const LOG = {}; let NOW = 0, FRAME_T = 0;
  function mark(id, show, onset) { if (!(id in LOG)) LOG[id] = { first: FRAME_T, show, onset }; }
  // ---------- captions: words appear on their own frame, never before.  words: [{t, show, on, key, id, br}]
  function layout(words, size, maxW, weight, track = 0) {
    ctx.font = F(weight, size); ctx.letterSpacing = track + 'px';
    const sp = ctx.measureText(' ').width + track, lines = [[]]; let x = 0;
    for (const w of words) {
      const m = ctx.measureText(w.t).width;
      if (w.br || (x > 0 && x + m > maxW)) { lines.push([]); x = 0; }
      lines[lines.length - 1].push({ ...w, x, m }); x += m + sp;
    }
    return lines.map((l) => ({ l, w: l.length ? l[l.length - 1].x + l[l.length - 1].m : 0 }));
  }
  function caption(words, cx, cy, size, maxW, o = {}) {
    const weight = o.weight || 700, lh = size * (o.lh || 1.2), L = layout(words, size, maxW, weight, o.track || 0), t = NOW; let y = cy - (L.length - 1) * lh / 2;
    if (o.panel && words.some((w) => t >= w.show)) {
      const pw = Math.max(...L.map((x) => x.w)) + size * 1.3, phh = L.length * lh + size * .75;
      ctx.fillStyle = o.panel; rr(cx - pw / 2, cy - phh / 2, pw, phh, size * .3); ctx.fill();
    }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = F(weight, size); ctx.letterSpacing = (o.track || 0) + 'px';
    for (const ln of L) {
      const x0 = cx - ln.w / 2;
      for (const w of ln.l) {
        if (t < w.show - 1e-6 || w.skip) continue;
        if (w.id) mark(w.id, w.show, w.on);
        const k = pr(t, w.show, w.show + .13), a = (.55 + .45 * pr(t, w.show, w.show + .07)) * (o.alpha == null ? 1 : o.alpha);
        ctx.globalAlpha = a; ctx.fillStyle = w.key ? YEL : (w.col || o.col || '#fff');
        if (o.shadow) { ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = size * .4; }
        const pop = o.slam ? 1 + .22 * (1 - eo(pr(t, w.show, w.show + .16))) : 1;
        if (pop !== 1) { ctx.save(); ctx.translate(x0 + w.x + w.m / 2, y); ctx.scale(pop, pop); ctx.fillText(w.t, -w.m / 2, size * .04); ctx.restore(); }
        else ctx.fillText(w.t, x0 + w.x, y + (1 - eo(k)) * size * .16 + size * .04);
        ctx.shadowBlur = 0;
      }
      y += lh;
    }
    ctx.globalAlpha = 1; ctx.letterSpacing = '0px'; return L;
  }
  function phx(k, keys = []) { return X(k).words.map((w, j) => ({ t: w.w, show: w.show, on: w.on, key: keys.includes(j), id: `${k}w${j}:${w.w}` })); }
  function ph(n, keys = [], txt = null) { return P(n).words.map((w, j) => ({ t: txt ? txt[j] : w.w, show: w.show, on: w.on, key: keys.includes(j), id: `p${n}w${j}:${w.w}` })); }
  const CAPY = V ? 1385 : 962, CAPS = V ? 64 : 60, CAPW = V ? 960 : 1660;
  const cap = (n, keys, o = {}) => caption(ph(n, keys), W / 2, o.y || CAPY, o.size || CAPS, CAPW, { weight: 600, shadow: true, ...o });
  // ---------- World B: near-black, a slow drifting glow, grain, vignette
  const noise = document.createElement('canvas'); noise.width = noise.height = 256;
  { const n = noise.getContext('2d'), d = n.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = Math.floor(hash(i, 3) * 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } n.putImageData(d, 0, 0); }
  function grain(c, a = .06) {
    const f = Math.round(FRAME_T * 30), ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a; c.globalCompositeOperation = 'overlay'; c.translate(-ox, -oy); c.fillStyle = c.createPattern(noise, 'repeat'); c.fillRect(0, 0, W + 256, H + 256); c.restore();
  }
  function bgB(t, glow = .17) {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    const gx = W * (.5 + .22 * Math.sin(t * .37)), gy = H * (.42 + .12 * Math.cos(t * .29)), g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * .62);
    g.addColorStop(0, `rgba(120,126,160,${glow})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function dust(t, n = 26, a = .16) {              // slow bokeh / dust in the light
    for (let i = 0; i < n; i++) {
      const z = .4 + hash(i, 11) * 1.2, x = ((hash(i, 12) + t * .012 * z + .03 * Math.sin(t * .5 + i)) % 1) * W, y = ((hash(i, 13) + 1 - (t * .018 * z) % 1) % 1) * H, r = (V ? 5 : 6) * z * z;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2); g.addColorStop(0, `rgba(210,215,255,${(a * (.4 + .6 * hash(i, 14)) * (.6 + .4 * Math.sin(t * 1.3 + i * 2))).toFixed(3)})`); g.addColorStop(1, 'rgba(210,215,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
    }
  }
  // =====================================================================================  WORLD A: the decoy, an expensive-looking fake ad
  const CUT = C.CUT, T0 = C.T0, GLITCH = CUT - 6 / 30;
  const DK = {}; CL.decoy.forEach((d) => { DK[d.key] = d; });
  const ADS = G['ad-bottle'] && G['ad-car'];
  const SEG = ADS ? [[0, 'g', 'ad-bottle', G['ad-bottle'].a], [.80, 'd', 'D_16_a_juice'], [.97, 'd', 'D_26_apple_watch_ad'], [1.14, 'g', 'ad-car', G['ad-car'].a], [1.96, 'd', 'D_13_a_red_car_close'],
    [2.12, 'd', 'D_20_porsche_ad'], [2.28, 'd', 'D_21_f_fireball'], [2.44, 'g', 'ad-bottle', G['ad-bottle'].a2]] : CL.decoy.map((d, i) => [i * .25, 'd', d.key]);
  const DW = [['INTRODUCING'], ['THE', 'FUTURE'], ['OF', 'EVERYTHING'], ['YOU', 'LOVE']];
  // ---- idea 1: the Skip button (generic, no platform branding), a cursor (16:9) or a thumb swipe (9:16)
  const SK = V ? { x: W - 40 - 390, y: 1400, w: 390, h: 98 } : { x: W - 70 - 380, y: H - 76 - 34 - 96, w: 380, h: 96 }, CLICK = CUT - 2 / 30;
  function skipBtn(o = {}) {
    const a = o.a == null ? 1 : o.a; if (a <= 0) return; const sc = o.down ? .93 : (o.sc || 1), cx = SK.x + SK.w / 2, cy = SK.y + SK.h / 2, h = SK.h, g = o.grey || 0;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.globalAlpha = a;
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24; ctx.fillStyle = o.down ? 'rgba(90,90,96,.92)' : (o.hot ? 'rgba(44,44,50,.92)' : 'rgba(14,14,17,.82)'); rr(-SK.w / 2, -h / 2, SK.w, h, 10); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = `rgba(255,255,255,${(o.hot ? .95 : .55) * (1 - .6 * g)})`; ctx.lineWidth = 2; ctx.stroke();
    const rx = -SK.w / 2 + h * .52, r = h * .23, wcol = `rgba(255,255,255,${1 - .65 * g})`;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(rx, 0, r, 0, 7); ctx.stroke();
    ctx.strokeStyle = wcol; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(rx, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(o.ring == null ? 1 : o.ring, .001, 1)); ctx.stroke();
    ctx.font = F(600, h * .4); ctx.letterSpacing = '0.5px'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = wcol; ctx.fillText('Skip ad', rx + r + h * .26, h * .03);
    const px = SK.w / 2 - h * .5, ps = h * .17; ctx.beginPath(); ctx.moveTo(px - ps, -ps); ctx.lineTo(px + ps * .6, 0); ctx.lineTo(px - ps, ps); ctx.closePath(); ctx.fill(); ctx.fillRect(px + ps * .8, -ps, ps * .35, ps * 2);
    ctx.restore(); ctx.letterSpacing = '0px';
  }
  function cursor(x, y, s = 1, down = false) {
    const p = [[0, 0], [0, 27], [7, 21], [12, 32], [17, 30], [12, 19], [21, 19]], k = s * (V ? 2.4 : 2.5) * (down ? .9 : 1);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2; ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.lineWidth = 1.6; ctx.strokeStyle = '#111'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
  }
  const CREST = [SK.x + SK.w * .62, SK.y + SK.h * .56];
  function touch(x, y, a, press) { ctx.save(); ctx.globalAlpha = a; const r = 54 * (press ? .88 : 1); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, 7); ctx.stroke(); ctx.restore(); }
  function chrome(cur, t) {                         // big chrome titles with a light sweep through the letters. cur: [{t, on}]
    const k = eo(pr(t, cur[0].on, cur[0].on + .5)), base = V ? 104 : 168, lines = V ? cur.map((w) => [w]) : [cur];
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; const cyy = H * (V ? .43 : .5); let y = cyy - (lines.length - 1) * base * .62;
    const sc = 1.08 - .08 * k + .03 * (t - cur[0].on);
    ctx.save(); ctx.translate(W / 2, cyy); ctx.scale(sc, sc); ctx.translate(-W / 2, -cyy);
    for (const ln0 of lines) {
      const ln = ln0.filter((w) => t >= w.on); if (!ln.length) { y += base * 1.24; continue; }
      const full = ln0.map((w) => w.t).join(' '); ctx.font = F(800, 100); ctx.letterSpacing = '10px'; const size = Math.min(base, (V ? 940 : 1640) / ctx.measureText(full).width * 100), tr = size * lerp(.2, .1, k);
      ctx.font = F(800, size); ctx.letterSpacing = tr + 'px';
      const ms = ln.map((w) => ctx.measureText(w.t).width), sp = size * .42, tw = ms.reduce((a, b) => a + b, 0) + sp * (ln.length - 1); let x = W / 2 - tw / 2 + tr / 2;
      ln.forEach((w, i) => {
        const cg = ctx.createLinearGradient(0, y - size * .5, 0, y + size * .5); cg.addColorStop(0, '#ffffff'); cg.addColorStop(.46, '#f3e3b6'); cg.addColorStop(.54, '#b98f3a'); cg.addColorStop(.62, '#fff6dc'); cg.addColorStop(1, '#ffffff');
        ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 6; ctx.fillStyle = cg; ctx.fillText(w.t, x, y); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
        const bx = x - 200 + (ms[i] + 400) * ((t - w.on) * 1.6 % 1.4), bg = ctx.createLinearGradient(bx - 90, 0, bx + 90, 0); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(.5, 'rgba(255,255,255,.95)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = bg; ctx.fillText(w.t, x, y); ctx.globalCompositeOperation = 'source-over';
        x += ms[i] + sp;
      });
      y += base * 1.24;
    }
    ctx.restore(); ctx.letterSpacing = '0px';
  }
  function decoy(t, re = false) {                   // re: the same bottle shot replayed for "the film rewrites itself" (no titles, no button)
    let s = SEG[0]; if (!re) for (const x of SEG) if (t >= x[0] - 1e-6) s = x; const lt = t - s[0];
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (s[1] === 'g') { const g = G[s[2]], im = gframe(s[2], s[3] + lt); ctx.filter = 'saturate(1.38) contrast(1.14) brightness(1.1)'; cover(ctx, im, 0, 0, W, H, 1.1 - .05 * eo(pr(lt, 0, .5)) + .03 * Math.min(lt, 1.2) + (re ? .012 * Math.max(0, lt - 1.2) : 0), V ? g.vx : g.hx, V ? g.vy : g.hy); }
    else { const c = DK[s[2]], im = img(c.key, Math.min(c.n - 1, Math.floor(lt * 24))); ctx.filter = 'saturate(1.6) contrast(1.12) brightness(1.06)'; cover(ctx, im, 0, 0, W, H, 1.18 - .12 * eo(lt / .17)); }
    ctx.filter = 'none';
    const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(255,150,40,.55)'); g.addColorStop(.5, 'rgba(255,255,255,.0)'); g.addColorStop(1, 'rgba(20,160,255,.55)');
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'screen';
    const sx = ((t * 1.1) % 1.25) * (W + 900) - 700, sw = ctx.createLinearGradient(sx, 0, sx + 300, 0); sw.addColorStop(0, 'rgba(255,255,255,0)'); sw.addColorStop(.5, 'rgba(255,255,255,.22)'); sw.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.transform(1, 0, -.4, 1, 0, 0); ctx.fillStyle = sw; ctx.fillRect(-W, 0, W * 3, H); ctx.restore();
    const fy = H * (V ? .43 : .5), fa = .35 + .25 * Math.sin(t * 9), fl = ctx.createLinearGradient(0, 0, W, 0); fl.addColorStop(0, 'rgba(90,150,255,0)'); fl.addColorStop(.5 + .2 * Math.sin(t * 2), `rgba(140,190,255,${fa})`); fl.addColorStop(1, 'rgba(90,150,255,0)');
    ctx.fillStyle = fl; ctx.fillRect(0, fy - 3, W, 6); ctx.globalAlpha = .35; ctx.fillRect(0, fy - 14, W, 28); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (!re) for (const x of SEG) flash(x[0], .1, x[0] ? .55 : 0);
    vig(.5); const lb = V ? 0 : 76;
    if (re) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, lb); ctx.fillRect(0, H - lb, W, lb); return; }
    const d = C.decoy; let wi = 0, cur = null;
    for (const grp of DW) { const ws = grp.map((x) => ({ t: x, on: d[wi] ? d[wi++].on : 99 })); if (t >= ws[0].on) cur = ws; }
    if (cur) chrome(cur, t);
    if (t >= 1.14) {
      const a = pr(t, 1.14, 1.4), ys = V ? 1300 : H - 150, sz = V ? 34 : 32; ctx.globalAlpha = a; ctx.font = F(600, sz); ctx.letterSpacing = lerp(30, 16, eo(a)) + 'px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      const tw = ctx.measureText('COMING SOON').width, cxs = V ? W / 2 : W / 2; ctx.fillText('COMING SOON', cxs + 8, ys); ctx.fillStyle = 'rgba(255,255,255,.7)'; const ll = (V ? 150 : 260) * eo(a);
      ctx.fillRect(cxs - tw / 2 - 30 - ll, ys - 1, ll, 2); ctx.fillRect(cxs + tw / 2 + 30, ys - 1, ll, 2); ctx.globalAlpha = 1; ctx.letterSpacing = '0px';
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, lb); ctx.fillRect(0, H - lb, W, lb);
    // the Skip button with its countdown ring; the viewer's own impulse acted out
    const hot = !V && t > 2.5, down = t >= CLICK;
    skipBtn({ a: pr(t, .2, .5), ring: 1 - t / CUT, hot, down: down && !V, sc: 1 + .05 * (1 - eo(pr(t, .2, .55))) });
    if (!V) {
      const k = eio(pr(t, 1.25, 2.55)), x = lerp(W * .56, CREST[0], k) + 40 * Math.sin(k * Math.PI) , y = lerp(H + 40, CREST[1], k) - 60 * Math.sin(k * Math.PI);
      cursor(x, y, 1, down);
      if (down) { const f = Math.round((t - CLICK) * 30); for (let i = 0; i < 12; i++) { const yy = Math.floor(hash(i, f, 5) * H), hh = 16 + Math.floor(hash(i, f, 6) * H * .08), dx = (hash(i, f, 7) - .5) * W * .1 * (1 + f); ctx.drawImage(scene, 0, yy, W, hh, dx, yy, W, hh); }
        ctx.fillStyle = `rgba(255,255,255,${.25 + .25 * f})`; rr(SK.x - 8, SK.y - 8, SK.w + 16, SK.h + 16, 14); ctx.fill(); }
    } else {                                                          // 9:16: a thumb lands and swipes the ad off the top of the frame
      const ta = pr(t, 2.3, 2.45), k = ei(pr(t, CUT - .24, CUT)), fx = W * .5, fy0 = H * .7, off = -H * 1.02 * k;
      if (k > 0) { wx.setTransform(1, 0, 0, 1, 0, 0); wx.globalAlpha = 1; wx.filter = 'none'; wx.clearRect(0, 0, W, H); wx.drawImage(scene, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.drawImage(wallC, 0, off); }
      if (ta > 0) { touch(fx, fy0 + off * .62, ta, t > 2.5); if (t > 2.5 && k <= 0) { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; const b = (t * 2.2) % 1; ctx.globalAlpha = 1 - b; ctx.beginPath(); ctx.moveTo(fx - 26, fy0 - 96 - b * 60); ctx.lineTo(fx, fy0 - 126 - b * 60); ctx.lineTo(fx + 26, fy0 - 96 - b * 60); ctx.stroke(); ctx.globalAlpha = 1; } }
    }
  }
  // =====================================================================================  the mirror: subway, then a deep wall of look-alikes
  const SUB = !!G.subway, WALL0 = P(2).s, W0 = SUB ? P(2).s + 1.42 : P(2).s, WALL1 = P(7).s - .12, SAME = [on(3, 0), on(4, 0), on(5, 0)];
  const wallC = document.createElement('canvas'); wallC.width = W; wallC.height = H; const wx = wallC.getContext('2d');
  const w2 = document.createElement('canvas'); w2.width = W; w2.height = H; const w2x = w2.getContext('2d');
  const LAY = [{ e: .55, tw: V ? 150 : 140, blur: 3, br: .5, den: 1, lab: 0 }, { e: 1, tw: V ? 262 : 236, blur: 0, br: 1, den: 1, lab: 1 }, { e: 1.55, tw: V ? 520 : 470, blur: 9, br: .9, den: .3, lab: 0 }];
  function wallCompose(t) {
    const zb = lerp(V ? 4.6 : 5.2, 1, eo(pr(t, W0, P(5).e))) * (1 - .06 * pr(t, P(5).e, WALL1));
    let base = W0, kick = 0; for (const s of SAME) if (t >= s) { base = s; kick = 1 - eo(pr(t, s, s + .22)); }
    const zoom = zb * (1 + .07 * kick), roll = lerp(-.09, 0, eo(pr(t, W0, P(5).e))) + .012 * Math.sin(t * .8), dxp = 60 * Math.sin(t * .45), N = CL.wall.length;
    w2x.setTransform(1, 0, 0, 1, 0, 0); w2x.filter = 'none'; w2x.globalAlpha = 1; w2x.fillStyle = '#000'; w2x.fillRect(0, 0, W, H);
    LAY.forEach((Lr, li) => {
      const zs = Math.pow(zoom, Lr.e), TW = Lr.tw, TH = TW * 9 / 16, TG = TW * .035; if (li === 2 && zs < 1.02) return;
      wx.setTransform(1, 0, 0, 1, 0, 0); wx.clearRect(0, 0, W, H);
      wx.translate(W / 2 + dxp * Lr.e, H / 2); wx.rotate(roll * Lr.e); wx.scale(zs, zs);
      const nx = Math.ceil(W / zs / (TW + TG) / 2) + 2, ny = Math.ceil(H / zs / (TH + TG) / 2) + 2, la = li === 2 ? pr(zs, 1.02, 1.5) : 1;
      for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
        if (Lr.den < 1 && (hash(i, j, 40 + li) > Lr.den || (Math.abs(i) < 1 && Math.abs(j) < 1))) continue;
        const per = .34 + hash(i, j, 2 + li) * .26, lt = t - base, seg = Math.floor(lt / per), c = CL.wall[Math.floor(hash(i + li * 31, j, seg + (base * 10 | 0)) * N) % N];
        const im = img(c.key, Math.min(c.n - 1, Math.floor((lt - seg * per) * 24))), x = i * (TW + TG) - TW / 2, y = j * (TH + TG) - TH / 2;
        if (!im) continue; wx.globalAlpha = la; wx.drawImage(im, x, y, TW, TH);
        if (Lr.lab) { const g = wx.createLinearGradient(0, y + TH * .55, 0, y + TH); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); wx.fillStyle = g; wx.fillRect(x, y + TH / 2, TW, TH / 2);
          wx.fillStyle = '#fff'; wx.font = F(800, TW * .072); wx.letterSpacing = (TW * .012) + 'px'; wx.textBaseline = 'alphabetic'; wx.textAlign = 'left'; wx.fillText('INTRODUCING', x + TW * .06, y + TH * .9); }
      }
      wx.globalAlpha = 1; wx.letterSpacing = '0px'; wx.setTransform(1, 0, 0, 1, 0, 0);
      if (li === 1) { w2x.fillStyle = 'rgba(0,0,0,.35)'; w2x.fillRect(0, 0, W, H); }
      w2x.filter = (Lr.blur ? `blur(${Lr.blur}px) ` : '') + `brightness(${Lr.br})`; w2x.drawImage(wallC, 0, 0); w2x.filter = 'none';
    });
    return kick;
  }
  const NF0 = P(6).s - .04, NF1 = P(6).s + .34, PHONE = V ? [.93, .47] : [.80, .50];
  // ---- idea 4a: "Same" stamped three times by a duplicate machine, each stamp slightly out of register
  const STROT = [-.055, .04, -.025], STOFF = [[-10, 6], [12, -5], [-6, -8]];
  function sames(t) {
    const size = V ? 104 : 124, lh = size * 1.3, PANw = V ? 900 : 1040, PANh = lh * 3 + size * .5; if (t < on(3, 0) - 1e-6) return;
    ctx.fillStyle = 'rgba(6,6,8,.9)'; rr(W / 2 - PANw / 2, H / 2 - PANh / 2, PANw, PANh, size * .28); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = F(900, size); const mS = ctx.measureText('Same').width, sp = size * .3;
    [3, 4, 5].forEach((n, i) => {
      const w0 = P(n).words[0], w1 = P(n).words[1]; if (t < w0.show - 1e-6) return; mark(`p${n}w0:${w0.w}`, w0.show, w0.on);
      ctx.font = F(900, size); const m1 = ctx.measureText(w1.w).width, tw = mS + sp + m1, x0 = W / 2 - tw / 2, y = H / 2 + (i - 1) * lh, k = eo(pr(t, w0.show, w0.show + .13)), sc = 1.55 - .55 * k, press = 1 - pr(t, w0.show + .1, w0.show + .3);
      ctx.save(); ctx.translate(x0 + mS / 2 + STOFF[i][0], y + STOFF[i][1]); ctx.rotate(STROT[i]); ctx.scale(sc, sc);
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(227,23,55,.8)'; ctx.fillText('Same', -mS / 2 + 7 + 5 * i, size * .04 - 4); ctx.fillStyle = 'rgba(25,200,255,.75)'; ctx.fillText('Same', -mS / 2 - 8 - 3 * i, size * .04 + 5);
      ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = YEL; ctx.fillText('Same', -mS / 2, size * .04);
      ctx.strokeStyle = YEL; ctx.lineWidth = 6; rr(-mS / 2 - size * .16, -size * .56, mS + size * .32, size * 1.12, size * .12); ctx.stroke(); ctx.globalAlpha = .5; ctx.lineWidth = 2; rr(-mS / 2 - size * .16 + 9, -size * .56 - 7, mS + size * .32, size * 1.12, size * .12); ctx.stroke(); ctx.globalAlpha = 1;
      if (press > 0) { ctx.fillStyle = `rgba(255,255,255,${.55 * press})`; rr(-mS / 2 - size * .16, -size * .56, mS + size * .32, size * 1.12, size * .12); ctx.fill(); }
      ctx.restore();
      if (t >= w1.show - 1e-6) { mark(`p${n}w1:${w1.w}`, w1.show, w1.on); const kk = pr(t, w1.show, w1.show + .12); ctx.font = F(800, size); ctx.globalAlpha = .55 + .45 * kk; ctx.fillStyle = '#fff'; ctx.fillText(w1.w, x0 + mS + sp + size * .2, y + size * .04 + (1 - eo(kk)) * size * .14); ctx.globalAlpha = 1; }
    });
  }
  // ---- idea 4b: "nothing." drains of colour and its letters sink away one by one
  function nothing(t, cy, size, alpha = 1) {
    const ws = ph(6, []); ws[3].skip = true; const maxW = V ? 940 : 1700, L = caption(ws, W / 2, cy, size, maxW, { weight: 800, shadow: true, alpha });
    const w = P(6).words[3]; if (t < w.show - 1e-6) return; mark(`p6w3:${w.w}`, w.show, w.on);
    let ln = null, li = 0; L.forEach((l, i) => l.l.forEach((q) => { if (q.skip) { ln = [l, q]; li = i; } })); const lh = size * 1.2, y = cy - (L.length - 1) * lh / 2 + li * lh, x0 = W / 2 - ln[0].w / 2 + ln[1].x, tau = t - w.show;
    ctx.font = F(800, size); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; let x = x0; const drain = pr(tau, .22, .7), col = `rgb(${Math.round(lerp(255, 132, drain))},${Math.round(lerp(212, 132, drain))},${Math.round(lerp(0, 138, drain))})`;
    [...'nothing.'].forEach((ch, j) => { const k = eio(pr(tau, .42 + j * .085, .42 + j * .085 + .5)); ctx.globalAlpha = alpha * (.55 + .45 * pr(tau, 0, .07)) * (1 - .86 * k); ctx.fillStyle = col; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = size * .4; ctx.fillText(ch, x, y + size * .04 + k * size * .62); x += ctx.measureText(ch).width; });
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
  function mirror(t) {
    if (SUB && t < W0 - 1e-6) {                                       // the carriage: everyone on a phone
      const lt = t - WALL0; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); genShot('subway', G.subway.a + lt, 1, 1, 1.05 + .05 * lt);
      caption(ph(2, [4, 5]), W / 2, V ? 1300 : 900, V ? 72 : 78, V ? 940 : 1700, { weight: 700, shadow: true }); grain(ctx, .07); return;
    }
    const NY = V ? 1290 : 880, NS = V ? 92 : 108;
    if (G['scroll-face'] && t >= NF1) {                               // "nothing": the person it was all for
      const o = pr(t, WALL1 - .3, WALL1), lt = t - P(6).s; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      genShot('scroll-face', G['scroll-face'].a + lt, 1, 1 - o, 1.03 + .03 * lt); nothing(t, NY, NS, 1 - o); grain(ctx, .07); return;
    }
    const kick = wallCompose(t), dr = pr(t, P(5).e + .02, P(6).s - .02), col = G['scroll-face'] ? eio(pr(t, NF0, NF1)) : 0, o = G['scroll-face'] ? 0 : pr(t, P(6).e + .15, WALL1);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (col > 0) genShot('scroll-face', G['scroll-face'].a + (t - P(6).s), 1, 1, 1.03);
    const fl = `saturate(${lerp(1.4, 0, dr).toFixed(3)}) brightness(${(lerp(1.05, .6, dr) * (1 - o) * (1 + .9 * col)).toFixed(3)})`;
    if (col > 0) {                                                    // the grey wall collapses into the glow of her phone
      const s = lerp(1, .02, col), cx = lerp(W / 2, W * PHONE[0], col), cy = lerp(H / 2, H * PHONE[1], col);
      ctx.globalAlpha = 1 - col * col; ctx.filter = fl; ctx.drawImage(w2, cx - W * s / 2, cy - H * s / 2, W * s, H * s); ctx.filter = 'none'; ctx.globalAlpha = 1;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * .5 * (1.1 - col)); g.addColorStop(0, `rgba(190,215,255,${.5 * Math.sin(col * Math.PI)})`); g.addColorStop(1, 'rgba(190,215,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else { ctx.filter = fl; ctx.drawImage(w2, 0, 0); ctx.filter = 'none'; }
    if (kick > 0) { ctx.fillStyle = `rgba(255,255,255,${.4 * kick * kick})`; ctx.fillRect(0, 0, W, H); }
    if (!SUB && t < P(3).s - .1) caption(ph(2, [4, 5]), W / 2, H / 2, V ? 70 : 76, V ? 900 : 1600, { panel: 'rgba(6,6,8,.88)', weight: 700 });
    else if (t < P(6).s - .06) sames(t);
    else nothing(t, NY, NS, 1 - o);
    if (t < W0 + .12) flash(W0, .12, SUB ? .6 : 0);
    grain(ctx, .05);
  }
  // =====================================================================================  WORLD B: the waste, in depth
  const TA = P(11).s, TF0 = TA - .44, TF1 = TA + .06;
  const CARD = V ? { x: 40, y: 400, w: 1000, h: 860 } : { x: 320, y: 150, w: 1280, h: 720 };
  const f3 = V ? W * 1.5 : W * .95, GC = V ? 5 : 8, GR = V ? 8 : 4, cw = 1.6, chh = .9, gp = .28, SURV = V ? 22 : 12;
  const cellW = (i) => { const c = i % GC, r = Math.floor(i / GC); return [(c - (GC - 1) / 2) * (cw + gp), (r - (GR - 1) / 2) * (chh + gp)]; };
  function pj(c, x, y, z = 0) { const X = x * c.cs - z * c.sn, Z = x * c.sn + z * c.cs + c.D; return [c.ox + f3 * (X - c.cx) / Z, c.oy + f3 * (y - c.cy) / Z, Z]; }
  function mkcam(th, D, cx, cy, ox, oy) { return { th, D, cx, cy, ox, oy, cs: Math.cos(th), sn: Math.sin(th) }; }
  function quad(p) { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.closePath(); }
  const GOY = V ? 800 : 500;
  function gridCam(t) {
    const k = pr(t, P(8).s - .3, TF0), th = lerp(.5, .26, eio(k)) * (V ? .6 : 1), g = mkcam(th, lerp(V ? 16.5 : 14.6, V ? 14.2 : 12.6, k), -3.4 * Math.sin(th) + .3 * Math.sin(t * .4), 0, W / 2, GOY);
    if (t <= TF0) return g;
    const f = eio(pr(t, TF0, TF1)), s = cellW(SURV), De = f3 * cw / CARD.w * (V ? 1.0 : 1.0);
    return mkcam(lerp(g.th, 0, f), lerp(g.D, De, f), lerp(g.cx, s[0], f), lerp(g.cy, s[1], f), lerp(W / 2, CARD.x + CARD.w / 2, f), lerp(GOY, CARD.y + CARD.h / 2, f));
  }
  function grid3(t, alpha = 1) {
    const N = GC * GR, c = gridCam(t), tFill = on(8, 3) + .2 - P(8).s, tN = P(9).e - .1 - P(9).s, tGo = on(10, 1), tLit = on(10, 4), fly = pr(t, TF0, TF1);
    const ord = []; for (let i = 0; i < N; i++) ord.push(i); const dep = (i) => { const w = cellW(i); return w[0] * c.sn; }; ord.sort((a, b) => dep(b) - dep(a));
    for (const refl of [1, 0]) for (const i of ord) {
      const w = cellW(i), tin = P(8).s + (i / N) * tFill; if (t < tin) continue; if (refl && (i === SURV || fly > 0)) continue;
      const surv = i === SURV, tn = P(9).s + ((i * 7) % N / N) * tN, night = pr(t, tn, tn + .2), td = tGo + hash(i, 9) * .9, burn = surv ? 0 : pr(t, td, td + .5), lit = surv ? pr(t, tLit, tLit + .15) : 0;
      const onk = pr(t, tin, tin + .25), hot = Math.max(1 - pr(t, tin, tin + .2), burn > 0 && burn < .2 ? 1 : 0), yf = (GR / 2) * (chh + gp) + .15;
      const cy0 = refl ? 2 * yf - w[1] : w[1], hh = chh / 2, q = [pj(c, w[0] - cw / 2, cy0 - hh), pj(c, w[0] + cw / 2, cy0 - hh), pj(c, w[0] + cw / 2, cy0 + hh), pj(c, w[0] - cw / 2, cy0 + hh)];
      if (q[0][2] < .3) continue;
      const depth = clamp(1.25 - (q[0][2] + q[1][2]) / 2 / c.D * .45, .35, 1.2), ember = burn >= 1 ? .1 : 1 - .9 * eo(pr(burn, .2, 1)), a = alpha * (refl ? .13 : 1) * depth * (surv ? 1 : (1 - .8 * fly));
      const warm = [255, 244, 226], cold = [120, 138, 255], mixc = warm.map((v, k) => Math.round(lerp(v, cold[k], night))), rgb = lit ? '255,212,0' : (hot > .5 && burn > 0 ? '255,170,90' : mixc.join(','));
      quad(q); ctx.globalAlpha = clamp(a * onk); ctx.fillStyle = `rgba(${rgb},${(lit ? .22 + .12 * Math.sin((t - tLit) * 8) : (.1 + .22 * night) * ember + .75 * hot).toFixed(3)})`;
      if (!refl && (lit || hot > .3)) { ctx.shadowColor = `rgba(${rgb},.9)`; ctx.shadowBlur = lit ? 50 : 28; }
      ctx.fill(); ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(${rgb},${(lit ? 1 : .85 * ember + .1).toFixed(3)})`; ctx.lineWidth = (lit ? 4 : 2.2) * clamp(c.D / q[0][2], .6, 3); ctx.stroke();
      if (!refl && ember > .3) { const m = pj(c, w[0], w[1]), s = f3 / m[2] * .14; ctx.fillStyle = `rgba(${rgb},${(.8 * ember).toFixed(3)})`; ctx.beginPath(); ctx.moveTo(m[0] - s * .7, m[1] - s); ctx.lineTo(m[0] + s, m[1]); ctx.lineTo(m[0] - s * .7, m[1] + s); ctx.closePath(); ctx.fill(); }
      if (surv && fly > .35) {                                        // the last lit frame flies to camera and becomes the footage
        const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]), bb = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }, m = pr(fly, .6, 1);
        const r = { x: lerp(bb.x, CARD.x, m), y: lerp(bb.y, CARD.y, m), w: lerp(bb.w, CARD.w, m), h: lerp(bb.h, CARD.h, m) };
        ctx.globalAlpha = pr(fly, .35, .8); ctx.save(); rr(r.x, r.y, r.w, r.h, 18 * m); ctx.clip(); cover(ctx, pf('iman-raw', 0), r.x, r.y, r.w, r.h, 1, .5, .32); ctx.restore();
        ctx.strokeStyle = `rgba(255,212,0,${1 - m})`; ctx.lineWidth = 4; rr(r.x, r.y, r.w, r.h, 18 * m); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  const BARS = ['CONCEPT', 'CREW', 'LOCATION', 'EDIT', 'SOUND', 'MORE EFFECTS'], BLEN = V ? [2.6, 3.6, 3.1, 4.6, 5.6, 14] : [3.4, 4.8, 4.1, 6.0, 7.4, 20];
  function bars3(t, alpha) {
    const k = pr(t, P(7).s, P(8).s), c = mkcam(lerp(-.62, -.5, k) * (V ? .62 : 1) + 1.5 * ei(pr(t, P(8).s - .22, P(8).s + .05)), lerp(V ? 15.5 : 15.5, V ? 14 : 14, k), 0, 0, W / 2, GOY);
    const x0 = V ? -4.2 : -6.4, dy = V ? 1.5 : 1.02, y0 = -dy * 2.5;
    BARS.forEach((b, i) => {
      const ts = i < 5 ? P(7).s + .04 + i * .12 : on(7, 2), kk = eo(pr(t, ts, ts + (i < 5 ? .5 : .32))); if (t < ts) return;
      const last = i === 5, y = y0 + i * dy, len = BLEN[i] * kk * (1 + .04 * Math.max(0, t - ts - .5)), hh = .17, rgb = last ? '255,212,0' : '255,255,255';
      for (const refl of [1, 0]) {
        const yy = refl ? 2 * (y0 + 5 * dy + .6) - y : y, q = [pj(c, x0, yy - hh), pj(c, x0 + len, yy - hh), pj(c, x0 + len, yy + hh), pj(c, x0, yy + hh)]; if (q[1][2] < .4) { q[1] = pj(c, x0 + len * .8, yy - hh); q[2] = pj(c, x0 + len * .8, yy + hh); }
        const g = ctx.createLinearGradient(q[0][0], 0, q[1][0], 0); g.addColorStop(0, `rgba(${rgb},${refl ? .02 : .35})`); g.addColorStop(1, `rgba(${rgb},${refl ? .14 : 1})`);
        quad(q); ctx.globalAlpha = alpha; ctx.fillStyle = g; if (!refl) { ctx.shadowColor = `rgba(${rgb},.85)`; ctx.shadowBlur = last ? 46 : 22; } ctx.fill(); ctx.shadowBlur = 0;
      }
      const p0 = pj(c, x0, y - hh - .16), p1 = pj(c, x0 + 1, y - hh - .16), p2 = pj(c, x0, y - hh + .84), s = (V ? .5 : .4) / 100;
      ctx.save(); ctx.setTransform((p1[0] - p0[0]) * s, (p1[1] - p0[1]) * s, (p2[0] - p0[0]) * s, (p2[1] - p0[1]) * s, p0[0], p0[1]); ctx.globalAlpha = alpha * pr(t, ts, ts + .15);
      ctx.font = F(700, 100); ctx.letterSpacing = '14px'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillStyle = last ? YEL : 'rgba(255,255,255,.8)'; ctx.fillText(b, 0, 0); ctx.restore(); ctx.letterSpacing = '0px';
    });
    ctx.globalAlpha = 1;
  }
  // the wall of screens (client shot), speed-ramped to the voice: full on "post every day", dying through "every night",
  // one screen left on "disappears"; then the camera flies into that screen and it becomes the footage
  const SCR = G.screens, SMAP = SCR ? [[P(8).s - .25, 0], [on(8, 3) + .3, .7], [P(9).s, 1.0], [P(9).e + .05, 3.8], [on(10, 4), 6.2], [TF0, 7.6], [TF1, 11.6]] : null;
  function pw(tab, x) { if (x <= tab[0][0]) return tab[0].slice(1); for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const k = (x - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]); return tab[i].slice(1).map((v, j) => lerp(tab[i - 1][j + 1], v, k)); } return tab[tab.length - 1].slice(1); }
  function screens(t) {
    const src = pw(SMAP, t)[0], rc = pw(SCR.rect, src), k = eio(pr(t, TF0, TF1)), im = gframe('screens', src), s0 = Math.max(W / 1920, H / 1080);
    const Zend = CARD.w / (rc[2] * 1920 * s0), Z = Math.exp(Math.log(Zend) * k) * (1 + .04 * pr(t, P(8).s, TF0)), S = s0 * Z;
    const qx = lerp(V ? W / 2 : rc[0] * W, CARD.x + CARD.w / 2, k), qy = lerp(rc[1] * H, CARD.y + CARD.h / 2, k);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (im) { ctx.save(); ctx.translate(qx, qy); ctx.scale(S, S); ctx.filter = 'saturate(.9) contrast(1.04)'; ctx.drawImage(im, -rc[0] * 1920, -rc[1] * 1080); ctx.restore(); ctx.filter = 'none'; }
    const ya = pr(src, 5.2, 6.4), rw = rc[2] * 1920 * S * 1.06, rh = rc[3] * 1080 * S * 1.06, m = pr(k, .5, 1), r = { x: lerp(qx - rw / 2, CARD.x, m), y: lerp(qy - rh / 2, CARD.y, m), w: lerp(rw, CARD.w, m), h: lerp(rh, CARD.h, m) };
    if (ya > 0) { ctx.save(); ctx.globalAlpha = ya * .92; ctx.shadowColor = 'rgba(255,212,0,.9)'; ctx.shadowBlur = 30 + 60 * k; ctx.fillStyle = YEL; rr(r.x, r.y, r.w, r.h, 18 * m); ctx.fill(); ctx.restore(); }
    if (k > .3) { ctx.globalAlpha = pr(k, .3, .85); ctx.save(); rr(r.x, r.y, r.w, r.h, 18 * m); ctx.clip(); cover(ctx, pf('iman-raw', 0), r.x, r.y, r.w, r.h, 1, .5, .32); ctx.restore(); ctx.globalAlpha = 1; }
  }
  // ---- idea 4c: "disappears." breaks into dust that drifts into the dying screens
  let DP = null;
  function disappears(t, alpha) {
    const ws = ph(10, []); ws[4].skip = true; const L = caption(ws, W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true, alpha }), w = P(10).words[4]; if (t < w.show - 1e-6) return; mark(`p10w4:${w.w}`, w.show, w.on);
    let ln = null, li = 0; L.forEach((l, i) => l.l.forEach((q) => { if (q.skip) { ln = [l, q]; li = i; } })); const lh = CAPS * 1.2, y = CAPY - (L.length - 1) * lh / 2 + li * lh, x0 = W / 2 - ln[0].w / 2 + ln[1].x, tau = t - w.show - .3;
    if (!DP) { const c = document.createElement('canvas'), m = Math.ceil(ln[1].m) + 8; c.width = m; c.height = Math.ceil(CAPS * 1.5); const x = c.getContext('2d', { willReadFrequently: true }); x.font = F(600, CAPS); x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(w.w, 0, c.height / 2 + CAPS * .04);
      const d = x.getImageData(0, 0, c.width, c.height).data; DP = { pts: [], w: c.width, h: c.height }; for (let yy = 0; yy < c.height; yy += 3) for (let xx = 0; xx < c.width; xx += 3) if (d[(yy * c.width + xx) * 4 + 3] > 110) DP.pts.push([xx, yy]); }
    if (tau < 0) { ctx.font = F(600, CAPS); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.globalAlpha = alpha * (.55 + .45 * pr(t, w.show, w.show + .07)); ctx.fillStyle = YEL; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = CAPS * .4; ctx.fillText(w.w, x0, y + CAPS * .04); ctx.shadowBlur = 0; ctx.globalAlpha = 1; return; }
    const tx = V ? W / 2 : .4997 * W, ty = .49 * H; ctx.fillStyle = YEL;
    DP.pts.forEach((p, i) => { const d = p[0] / DP.w * .45 + hash(i, 61) * .14, k = pr(tau, d, d + .95), hx = x0 + p[0], hy = y - DP.h / 2 + p[1], e = ei(k);
      const px = lerp(hx, tx + (hash(i, 62) - .5) * 60, e) + Math.sin(k * 6 + i) * 26 * k * (1 - k) * 4 * hash(i, 63), py = lerp(hy, ty + (hash(i, 64) - .5) * 40, e) - 90 * k * (1 - k) * (1 + hash(i, 65));
      ctx.globalAlpha = alpha * (1 - k * k); const sz = 3.3 - 1.6 * k; ctx.fillRect(px, py, sz, sz); });
    ctx.globalAlpha = 1;
  }
  // ---- idea 4d: "footage" is struck out by hand and "feeling" is handwritten above it (a path drawn here, no font file)
  const HAND = (() => {
    const pts = []; let c = [0, 0]; const M = (x, y) => { c = [x, y]; pts.push([x, y, 1]); }, Ln = (x, y) => { for (let i = 1; i <= 5; i++) pts.push([lerp(c[0], x, i / 5), lerp(c[1], y, i / 5), 0]); c = [x, y]; };
    const Cb = (x1, y1, x2, y2, x, y) => { for (let i = 1; i <= 12; i++) { const u = i / 12, a = (1 - u) ** 3, b = 3 * (1 - u) ** 2 * u, d = 3 * (1 - u) * u * u, e = u ** 3; pts.push([a * c[0] + b * x1 + d * x2 + e * x, a * c[1] + b * y1 + d * y2 + e * y, 0]); } c = [x, y]; };
    M(0, -.1); Cb(.3, -.3, .62, -1.2, .56, -1.75); Cb(.5, -2.15, .24, -2.1, .24, -1.6); Ln(.24, .55); Cb(.24, 1.0, -.02, 1.0, .02, .6); Cb(.06, .2, .5, 0, .75, -.05);                 // f
    Cb(1.0, -.15, 1.25, -.5, 1.2, -.8); Cb(1.15, -1.05, .9, -1.0, .88, -.6); Cb(.86, -.2, 1.05, .02, 1.3, 0); Cb(1.45, -.02, 1.55, -.1, 1.65, -.2);                            // e
    Cb(1.9, -.3, 2.15, -.55, 2.1, -.8); Cb(2.05, -1.05, 1.8, -1.0, 1.78, -.6); Cb(1.76, -.2, 1.95, .02, 2.2, 0); Cb(2.35, -.02, 2.45, -.1, 2.55, -.2);                         // e
    Cb(2.8, -.5, 3.02, -1.5, 2.92, -1.9); Cb(2.84, -2.15, 2.66, -2.0, 2.66, -1.5); Ln(2.68, -.4); Cb(2.7, -.05, 2.85, .02, 3.0, -.02); Cb(3.1, -.05, 3.15, -.12, 3.22, -.2);   // l
    Ln(3.45, -.95); Ln(3.45, -.3); Cb(3.46, -.05, 3.6, .02, 3.72, -.03); Cb(3.8, -.07, 3.85, -.13, 3.9, -.2);                                                                    // i
    Ln(4.1, -.95); Ln(4.1, 0); Cb(4.12, -.6, 4.3, -.98, 4.5, -.95); Cb(4.68, -.92, 4.66, -.6, 4.66, -.3); Cb(4.66, -.05, 4.8, .02, 4.92, -.03); Cb(5.0, -.07, 5.05, -.13, 5.12, -.22);   // n
    Cb(5.3, -.5, 5.5, -.8, 5.86, -.9); Cb(5.55, -1.05, 5.25, -.8, 5.25, -.45); Cb(5.25, -.1, 5.6, 0, 5.86, -.4); Ln(5.88, -.92); Ln(5.88, .5); Cb(5.88, .95, 5.6, 1.05, 5.4, .85); Cb(5.25, .7, 5.5, .35, 6.2, -.1);   // g
    M(3.44, -1.38); Ln(3.5, -1.3);                                                                                                                                              // the dot
    return pts;
  })();
  function hand(x0, yb, width, frac, col) {
    const sc = width / 6.2, n = Math.floor(HAND.length * clamp(frac)); if (n < 2) return;
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, sc * .15); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 10; ctx.beginPath();
    for (let i = 0; i < n; i++) { const p = HAND[i], x = x0 + p[0] * sc + p[1] * sc * -.18, y = yb + p[1] * sc; (p[2] || i === 0) ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
  }
  function capFootage(t) {
    const L = caption(ph(11, []), W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true }), w = P(11).words[3], ts = w.show + .22; if (t < ts) return;
    let ln = null, li = 0; L.forEach((l, i) => l.l.forEach((q) => { if (q.id === `p11w3:${w.w}`) { ln = [l, q]; li = i; } })); const lh = CAPS * 1.2, y = CAPY - (L.length - 1) * lh / 2 + li * lh, x0 = W / 2 - ln[0].w / 2 + ln[1].x, m = ln[1].m;
    const k = eo(pr(t, ts, ts + .18)); ctx.save(); ctx.strokeStyle = RED; ctx.lineWidth = Math.max(6, CAPS * .12); ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= 16 * k; i++) { const u = i / 16, x = x0 - 10 + (m + 20) * u, yy = y + CAPS * .06 + Math.sin(u * 9) * 3 - u * 5; i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); } ctx.stroke(); ctx.restore();
    hand(x0 - m * .12, y - CAPS * 1.22, m * 1.45, pr(t, ts + .08, ts + .5), YEL);
  }
  function waste(t) {
    if (SCR && t >= P(8).s - .25) {
      screens(t); const sw = pr(t, P(8).s - .25, P(8).s + .02); if (sw < 1) flash(P(8).s - .25, .27, .5);
      dust(t, 18, .12 * (1 - pr(t, TF0, TF1))); vig(.4);
      if (t < P(8).s - .1) cap(7, [2]);
      else if (t < P(10).s - .08) caption([...ph(8, [2, 3]), ...ph(9, [1, 2])], W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true });
      else if (t < P(11).s - 1e-6) disappears(t, 1 - pr(t, TF0, TF0 + .2));
      else capFootage(t);
      return;
    }
    bgB(t, .2); const fly = pr(t, TF0, TF1);
    const lg = ctx.createRadialGradient(W * .5, GOY, 0, W * .5, GOY, W * (V ? .9 : .55)); lg.addColorStop(0, 'rgba(110,120,190,.20)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
    if (G.thumb && t >= P(10).s - .08) genShot('thumb', Math.max(0, t - P(10).s) * .8, .42, pr(t, P(10).s - .08, P(10).s + .3) * (1 - fly));
    const sw = pr(t, P(8).s - .22, P(8).s + .05);
    if (sw < 1) {
      bars3(t, 1 - sw * sw);
      ctx.font = F(600, V ? 34 : 32); ctx.letterSpacing = '10px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = `rgba(255,255,255,${.55 * pr(t, P(7).s, P(7).s + .25) * (1 - sw)})`; ctx.fillText('ONE LAUNCH VIDEO', W / 2, V ? 300 : 96); ctx.letterSpacing = '0px';
    }
    if (t >= P(8).s - .02) grid3(t, 1);
    dust(t, 26, .16 * (1 - fly)); vig(.45);
    if (t < P(8).s - .1) cap(7, [2]);
    else if (t < P(10).s - .08) caption([...ph(8, [2, 3]), ...ph(9, [1, 2])], W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true });
    else if (t < P(11).s - 1e-6) cap(10, [4], { alpha: 1 - pr(t, TF0, TF0 + .2) });
    else capFootage(t);
  }
  // =====================================================================================  the turn: one clip, two first lines
  const LBN = 12, LBDT = .085;
  const TS = P(12).s + .05, TE = P(13).s - .05, TWR = G.writer ? on(12, 5) - .02 : 1e9, TGO = G.goosebumps ? on(13, 5) : 1e9;
  const X0 = X('A1').s - .05, E1 = X('A2').s - .02, SH = [X('A3').s - .03, X('A4').s - .03, X('A5').s - .03], TB = X('A5').e + .5, LBEND = TB + .42 + (LBN - 1) * LBDT, TZ = LBEND + .15;
  const R0 = P(15).s - .06, R1 = R0 + .9, RT = .34, KIN = P(16).s;
  const CA = V ? { x: 40, y: 390, w: 1000, h: 420 } : { x: 24, y: 172, w: 924, h: 660 }, CB = V ? { x: 40, y: 830, w: 1000, h: 460 } : { x: 972, y: 172, w: 924, h: 660 };
  const LA = 'Hey guys, welcome back to my channel.';
  const LB = V ? [[['If', 0], ['you', 1], ['post', 0], ['every', 0], ['day', 0]], [['and', 0], ['nobody', 0], ['stays,', 0]], [['this', 0], ['is', 0], ['for', 1], ['you.', 1]]]
    : [[['If', 0], ['you', 1], ['post', 0], ['every', 0], ['day', 0]], [['and', 0], ['nobody', 0], ['stays,', 0], ['this', 0], ['is', 0], ['for', 1], ['you.', 1]]];
  function attn(r, p, kind, alpha = 1) {              // the attention line: no numbers, just what the viewer does
    if (p <= 0) return; const x0 = r.x + r.w * .045, x1 = r.x + r.w * .955, yb = r.y + r.h - r.h * .035, hgt = r.h * .09, n = 60;
    const yv = (u) => kind === 'A' ? yb - hgt * (1 - Math.pow(pr(u, .22, .8), .7)) * (1 - .12 * u) : yb - hgt * (.82 + .18 * Math.sin(u * 5) * .3 + .18 * u);
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineWidth = Math.max(3, r.w * .0042); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i <= n; i++) { const u = i / n * p, x = lerp(x0, x1, u), y = yv(u); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    const dead = kind === 'A' ? pr(p, .35, .8) : 0, col = kind === 'A' ? `rgb(${Math.round(lerp(255, 227, dead))},${Math.round(lerp(255, 23, dead))},${Math.round(lerp(255, 55, dead))})` : YEL;
    ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 12; ctx.stroke(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lerp(x0, x1, p), yv(p), ctx.lineWidth * 1.7, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = F(700, Math.max(15, r.w * .0165)); ctx.letterSpacing = '4px'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('ATTENTION', x0, yb - hgt - r.w * .012); ctx.restore(); ctx.letterSpacing = '0px';
  }
  function clipCard(r, f, o = {}) {              // the footage: iman-raw, frame f
    const im = pf('iman-raw', f), rad = 18;
    ctx.save(); if (o.shadow !== false) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 18; ctx.fillStyle = '#000'; rr(r.x, r.y, r.w, r.h, rad); ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
    rr(r.x, r.y, r.w, r.h, rad); ctx.clip();
    if (o.dim) ctx.filter = `grayscale(${o.dim}) brightness(${1 - .42 * o.dim})`;
    cover(ctx, im, r.x, r.y, r.w, r.h, o.zoom || 1, .5, .32); ctx.filter = 'none';
    const g = ctx.createLinearGradient(0, r.y + r.h * .42, 0, r.y + r.h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.84)'); ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    const u = r.w / 1280; ctx.textBaseline = 'middle';
    if (o.line === 'A') {
      const n = Math.floor(clamp(o.k) * LA.length), s = (V ? 46 : 48) * (V ? r.w / 1000 : u); ctx.font = F(500, s); ctx.fillStyle = `rgba(255,255,255,${(.92 * (1 - .6 * (o.die || 0))).toFixed(3)})`;
      const full = ctx.measureText(LA).width; ctx.textAlign = 'left'; ctx.fillText(LA.slice(0, n), r.x + r.w / 2 - full / 2, r.y + r.h - Math.max(r.h * .21, s * 2.4));
      if (n < LA.length && n > 0) { ctx.fillRect(r.x + r.w / 2 - full / 2 + ctx.measureText(LA.slice(0, n)).width + 4, r.y + r.h - Math.max(r.h * .21, s * 2.4) - s * .5, 3, s); }
    } else if (o.line === 'B') {
      const s = (V ? 70 * r.w / 1000 : 62 * u) * (o.ls || 1); ctx.font = F(800, s); const sp = s * .28, lh = s * 1.2, yb = r.y + r.h - Math.max(r.h * .19, s * 1.5); let wi = 0;
      LB.forEach((ln, li) => {
        const ms = ln.map((w) => ctx.measureText(w[0]).width), tw = ms.reduce((a, b) => a + b, 0) + sp * (ln.length - 1); let x = r.x + r.w / 2 - tw / 2; const y = yb - (LB.length - 1 - li) * lh;
        ln.forEach((w, j) => {
          const ts = o.t0 + wi * LBDT, k = pr(NOW, ts, ts + .14); wi++;
          if (NOW >= ts) { const sc = 1 + .3 * (1 - eo(k)); ctx.save(); ctx.translate(x + ms[j] / 2, y); ctx.scale(sc, sc); ctx.textAlign = 'center'; ctx.globalAlpha = .5 + .5 * k; ctx.fillStyle = w[1] ? YEL : '#fff'; ctx.shadowColor = 'rgba(0,0,0,.95)'; ctx.shadowBlur = 16; ctx.fillText(w[0], 0, s * .04); ctx.restore(); }
          if (o.mark && li === 0 && j === 1) { ctx.fillStyle = YEL; const mw = (ms[0] + sp + ms[1]) * eo(o.mark); ctx.fillRect(x - ms[0] - sp, y + s * .58, mw, Math.max(5, s * .11)); }
          x += ms[j] + sp;
        });
      });
    }
    ctx.restore();
    if (o.attn) attn(r, o.attn[1], o.attn[0], o.attn[2] == null ? 1 : o.attn[2]);
    if (o.tag) { const s = Math.max(20, r.w * .024); ctx.font = F(700, s); ctx.letterSpacing = '3px'; const w = ctx.measureText(o.tag).width + s * 1.6, h = s * 2.1, x = r.x + r.w * .03, y = r.y + r.w * .03;
      ctx.globalAlpha = o.tagA == null ? 1 : o.tagA; rr(x, y, w, h, h / 2); ctx.fillStyle = o.tagFill || 'rgba(10,10,12,.72)'; ctx.fill(); ctx.fillStyle = o.tagFill ? '#0A0A0C' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.tag, x + w / 2 + 1.5, y + h / 2 + 1); ctx.globalAlpha = 1; ctx.letterSpacing = '0px'; }
  }
  function stmt(parts) {                         // the statement above the footage. parts: [text, colour, t0]
    const s = V ? 62 : 58; ctx.font = F(800, s); ctx.letterSpacing = '2px'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const ms = parts.map((p) => ctx.measureText(p[0]).width), gap = s * .45, tw = ms.reduce((a, b) => a + b, 0) + gap * (parts.length - 1); let x = W / 2 - tw / 2;
    parts.forEach((p, i) => {
      const k = eo(pr(NOW, p[2], p[2] + .22)), a = (p[3] == null ? 1 : p[3]);
      if (NOW >= p[2] && a > 0) { const cx = V ? W / 2 : x + ms[i] / 2, cy = V ? 262 + i * 74 : 84; ctx.save(); ctx.translate(cx, cy); ctx.scale(1.25 - .25 * k, 1.25 - .25 * k); ctx.globalAlpha = a * (.4 + .6 * k); ctx.fillStyle = p[1]; ctx.textAlign = 'center'; ctx.fillText(p[0], 0, 0); ctx.restore(); }
      x += ms[i] + gap;
    });
    ctx.letterSpacing = '0px';
  }
  const mixr = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
  function ghost(y, a) { ctx.globalAlpha = a; ctx.fillStyle = '#25252C'; ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; rr(CARD.x, y, CARD.w, CARD.h, 18); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1; }
  function turnA(t) {                              // take A: the generic first line dies; the viewer scrolls on; the question
    bgB(t); dust(t, 14, .1);
    const sl = ei(pr(t, TS, TS + .3)), step = CARD.h + 80, feed = t > TS ? sl * step + Math.max(0, t - TS - .3) * step / .42 : 0, die = pr(t, TA + 1.4, TS), TH0 = TS + .34, EA = G.goosebumps ? on(13, 3) : on(13, 5);
    if (t >= TGO) genShot('goosebumps', G.goosebumps.a + (t - TGO) * 4.2, 1, 1, 1.03 + .05 * (t - TGO));
    else if (G.eye && t >= TE) genShot('eye', G.eye.a + (t - EA), 1, 1, 1.02 + .02 * (t - TE));
    else if (t >= TWR) genShot('writer', G.writer.a + (t - TWR), 1, 1, 1.05 + .08 * (t - TWR));
    else if (G.thumb && t >= TH0) genShot('thumb', G.thumb.a - ((G.writer ? TWR : (G.eye ? TE : X0)) - t), 1, 1, 1.03);
    else {
      const rA = { ...CARD, y: CARD.y - feed };
      if (rA.y + rA.h > -30) clipCard(rA, (t - TA) * 30, { line: 'A', k: pr(t, TA + .45, TA + 1.35), die, dim: die * .85, attn: t > TA + 1.3 ? ['A', die] : null });
      if (t > TS) for (let i = 1; i < 9; i++) { const y = CARD.y + i * step - feed; if (y < H + 40 && y > -CARD.h - 40) ghost(y, 1); }
      stmt([['THE FOOTAGE.', '#fff', on(11, 3), 1 - sl], ['GENERIC FIRST LINE.', '#9a9aa8', Math.max(TA + .5, on(11, 3) + .3), 1 - sl]]);
      if (SCR) flash(TF1, .45, .55, '236,206,150');
    }
    flash(TE, .14, G.eye ? .5 : 0); flash(TWR, .12, .4); flash(TGO, .14, .45);
    if (t < P(12).s - .06) capFootage(t); else if (t < P(13).s - .06) cap(12, [4, 5]); else caption(ph(13, [5]), W / 2, V ? 1300 : 900, V ? 80 : 86, V ? 940 : 1700, { weight: 700, shadow: true });
    vig(.4);
  }
  // ---- idea 2: the experiment. One flat, neutral shot, three first lines, three different stories (Kuleshov)
  const KL = [[['She', 0], ['said', 0], ['yes.', 1]], [['They', 0], ["didn't", 0], ['call', 1], ['back.', 1]], [["It's", 0], ['your', 1], ['turn.', 1]]], KSRC = .25;
  function face(src, x, y, w, h, z = 1.04) { const g = G.recognition, im = gframe('recognition', src); ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.filter = `saturate(.74) contrast(1.05) brightness(${g.b})`; cover(ctx, im, x, y, w, h, z, .5, V ? .36 : .3); ctx.filter = 'none'; ctx.restore(); }
  function ident(a, n = -1) {
    const s = V ? 40 : 40, y = V ? 256 : 92; ctx.font = F(700, s); ctx.letterSpacing = '9px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = `rgba(255,255,255,${.85 * a})`; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 14;
    ctx.fillText('IDENTICAL SHOT', W / 2 + 4, y); ctx.shadowBlur = 0; ctx.letterSpacing = '0px';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(W / 2 + (i - 1) * 44, y + s * 1.25, 9, 0, 7); if (i === n || n === 3) { ctx.fillStyle = YEL; ctx.globalAlpha = a; ctx.fill(); } else { ctx.strokeStyle = `rgba(255,255,255,${.7 * a})`; ctx.lineWidth = 2.5; ctx.stroke(); } ctx.globalAlpha = 1; }
  }
  function experiment(t) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    let n = -1; SH.forEach((s, i) => { if (t >= s) n = i; });
    if (n < 0 && t >= E1) {                                           // "Same face.": the three takes side by side, frame-identical
      const lt = t - E1, g = V ? 16 : 22, mx = V ? 40 : 56, y0 = V ? 322 : 190, pw_ = V ? W - 2 * mx : (W - 2 * mx - 2 * g) / 3, phh = V ? 318 : 660;
      bgB(t);
      for (let i = 0; i < 3; i++) { const k = eo(pr(lt, i * .08, i * .08 + .2)); if (lt < i * .08) continue; const x = V ? mx : mx + i * (pw_ + g), y = (V ? y0 + i * (phh + g) : y0) + (1 - k) * 40;
        ctx.globalAlpha = k; face(KSRC + lt, x, y, pw_, phh, 1.02); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, pw_, phh); ctx.globalAlpha = 1; }
      ident(pr(lt, .15, .35), 3); flash(E1, .12, .4); caption(phx('A2', [0, 1]), W / 2, CAPY, CAPS * 1.2, CAPW, { weight: 700, shadow: true });
      vig(.35); return;
    }
    const t0 = n < 0 ? X0 : SH[n], lt = t - t0;
    face(KSRC + (n < 0 ? lt * .8 : lt), 0, 0, W, H, 1.05 + .04 * lt); vig(.55);
    if (n >= 0) {                                                     // the same shot, a different first line
      const size = V ? 104 : 128, cy = V ? 1180 : 800, ws = KL[n].map((w) => ({ t: w[0], show: t0, key: !!w[1] })); band(cy, size * (V ? 3.4 : 2.4), .55);
      caption(ws, W / 2, cy, size, V ? 960 : 1700, { weight: 800, shadow: true, slam: true, lh: 1.14 }); ident(1, n); flash(t0, .1, .5);
    } else flash(X0, .12, .45);
    if (n < 0) caption(phx('A1', [0]), W / 2, CAPY, CAPS * 1.2, CAPW, { weight: 700, shadow: true });
    else if (n === 0) caption(phx('A3', [0, 1]), W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true });
    else caption([...phx('A4', [2, 3]), ...phx('A5', [0, 1])], W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true });
  }
  function takeB(t) {                              // now on real work: POWER's clip again, identical picture, a first line written for someone
    bgB(t); dust(t, 14, .1);
    if (G.recognition) { ctx.globalAlpha = 1 - pr(t, TB + .1, TB + .6); face(KSRC + (t - SH[2]), 0, 0, W, H, 1.05 + .04 * (t - SH[2])); ctx.globalAlpha = 1; }
    const rin = eo(pr(t, TB, TB + .34)), sh = (1 - pr(t, LBEND, LBEND + .3)) * (t >= LBEND ? 7 : 0);
    const rB = { ...CARD, x: CARD.x + sh * Math.sin(t * 95), y: CARD.y + (1 - rin) * (H - CARD.y + 60) + sh * Math.cos(t * 83) };
    const f = (t - TB) * 30, zoom = 1 + .045 * eo(pr(t, LBEND, LBEND + .2)) + .05 * eio(pr(t, TZ, TZ + .3)), ap = pr(t, LBEND + .1, R0 + .4);
    clipCard(rB, f, { line: 'B', t0: TB + .42, zoom, attn: ap > 0 ? ['B', ap] : null });
    flash(LBEND, .14, .22); stmt([['SAME FOOTAGE.', '#fff', TB + .3], ['DIFFERENT FIRST LINE.', YEL, TB + .62]]);
    if (t >= P(14).s - .06) cap(14, [4, 5]); else if (t < TB + .3) caption([...phx('A4', [2, 3]), ...phx('A5', [0, 1])], W / 2, CAPY, CAPS, CAPW, { weight: 600, shadow: true, alpha: 1 - pr(t, TB, TB + .3) });
    vig(.4);
  }
  // ---- idea 3: the film rewrites itself. It scrubs back through its own frames to the opening shot and gives it a new first line
  function rewind(t) {
    const k = pr(t, R0, R1), tr = lerp(R0 - .03, RT, eio(k)); NOW = tr; sceneAt(tr); NOW = t;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.letterSpacing = '0px';
    const f = Math.round(FRAME_T * 30);
    for (let i = 0; i < 7; i++) { const y = Math.floor(hash(i, f, 71) * H), h = 10 + Math.floor(hash(i, f, 72) * H * .05), dx = (hash(i, f, 73) - .5) * W * .08; ctx.drawImage(scene, 0, y, W, h, dx, y, W, h); }
    ctx.fillStyle = 'rgba(16,20,40,.22)'; ctx.fillRect(0, 0, W, H); for (let y = (f * 7) % 6; y < H; y += 6) { ctx.fillStyle = 'rgba(0,0,0,.10)'; ctx.fillRect(0, y, W, 2); }
    const hy = V ? 270 : 104, hx = V ? 70 : 96, s = V ? 44 : 44; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 12;
    for (let i = 0; i < 2; i++) { const x = hx + i * 36; ctx.beginPath(); ctx.moveTo(x + 30, hy - 22); ctx.lineTo(x, hy); ctx.lineTo(x + 30, hy + 22); ctx.closePath(); ctx.fill(); }
    ctx.font = F(700, s); ctx.letterSpacing = '8px'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText('REWIND', hx + 90, hy + 2);
    const ss = Math.floor(tr), ff = Math.floor((tr - ss) * 30); ctx.textAlign = 'right'; ctx.letterSpacing = '3px'; ctx.fillText(`00:${String(ss).padStart(2, '0')}:${String(ff).padStart(2, '0')}`, W - hx, hy + 2); ctx.shadowBlur = 0; ctx.letterSpacing = '0px';
    const by = hy + (V ? 70 : 64), x0 = hx, x1 = W - hx, px = lerp(x0, x1, tr / C.D); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x0, by - 3, x1 - x0, 6); ctx.fillStyle = YEL; ctx.fillRect(x0, by - 3, px - x0, 6); ctx.beginPath(); ctx.arc(px, by, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(lerp(x0, x1, R0 / C.D) - 2, by - 14, 4, 28);
    band(CAPY, CAPS * 4.4, .86); cap(15, [3, 4, 10, 11, 12]);          // the line being spoken stays readable over the rewinding picture
  }
  const NL = [["You're about to", 0], ['scroll past this.', 1]];
  function rewrite(t) {                            // the opening shot again, same footage, opposite effect
    const u = t - R1, tau = u + RT; decoy(tau, true);
    const dm = pr(u, .35, .95); ctx.fillStyle = `rgba(10,10,14,${.52 * dm})`; ctx.fillRect(0, 0, W, H);
    if (u < .85) {                                                    // the chrome title is crossed out and drops away
      const fall = ei(pr(u, .42, .85)); ctx.save(); ctx.globalAlpha = 1 - fall; ctx.translate(0, fall * H * .28); ctx.translate(W / 2, H / 2); ctx.rotate(-.05 * fall); ctx.translate(-W / 2, -H / 2);
      chrome([{ t: 'INTRODUCING', on: C.decoy[0].on }], tau);
      const k = eo(pr(u, .1, .3)), cyy = H * (V ? .43 : .5), xw = (V ? 900 : 1500) * .5; ctx.strokeStyle = RED; ctx.lineWidth = V ? 14 : 18; ctx.lineCap = 'round'; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 12; ctx.beginPath();
      for (let i = 0; i <= 20 * k; i++) { const q = i / 20, x = W / 2 - xw + 2 * xw * q, y = cyy + 6 + Math.sin(q * 11) * 6 - q * 16; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } if (k > 0) ctx.stroke(); ctx.restore();
    }
    const size = V ? 104 : 132, lh = size * 1.18, cy = V ? 820 : 520, total = NL[0][0].length + NL[1][0].length, nch = Math.floor(pr(u, .62, 1.55) * total); let left = nch;
    if (u >= .62) { band(cy, lh * 2 + size, .45); ctx.font = F(800, size); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      NL.forEach((l, i) => { const full = ctx.measureText(l[0]).width, x = W / 2 - full / 2, y = cy + (i - .5) * lh, txt = l[0].slice(0, Math.max(0, left)); left -= l[0].length;
        ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = size * .3; ctx.fillStyle = l[1] ? YEL : '#fff'; ctx.fillText(txt, x, y + size * .04); ctx.shadowBlur = 0;
        if (txt.length && txt.length < l[0].length || (i === 1 && left >= 0 && Math.floor(t * 2.5) % 2 === 0)) ctx.fillRect(x + ctx.measureText(txt).width + 6, y - size * .42, 5, size * .84); }); }
    const la = eo(pr(u, .3, .55)); if (la > 0) { const s = V ? 38 : 38, y = V ? 300 : 150; ctx.font = F(700, s); ctx.letterSpacing = '7px'; ctx.textBaseline = 'middle'; const a = 'SAME SHOT.', b = 'NEW FIRST LINE.', wa = ctx.measureText(a).width, wb = ctx.measureText(b).width, gp2 = 22;
      ctx.globalAlpha = la; ctx.fillStyle = 'rgba(8,8,10,.7)'; rr(W / 2 - (wa + wb + gp2) / 2 - 30, y - s, wa + wb + gp2 + 60, s * 2, s); ctx.fill(); ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText(a, W / 2 - (wa + wb + gp2) / 2 + 3, y + 2); ctx.fillStyle = YEL; ctx.fillText(b, W / 2 - (wa + wb + gp2) / 2 + wa + gp2 + 3, y + 2); ctx.globalAlpha = 1; ctx.letterSpacing = '0px'; }
    flash(R1, .16, .5); cap(15, [3, 4, 10, 11, 12]);
  }
  // =====================================================================================  the claim
  const LOGO = P(24).s - .62;
  function fit(txt, weight, base, maxW) { ctx.font = F(weight, 100); ctx.letterSpacing = '0px'; return Math.min(base, maxW / ctx.measureText(txt).width * 100); }
  function slam(txt, show, onT, id, cx, cy, size, col, weight = 900) {
    const t = NOW; if (t < show - 1e-6) return; mark(id, show, onT);
    const k = eo(pr(t, show, show + .2)), sc = 1.4 - .4 * k;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.font = F(weight, size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = size * .22; ctx.shadowOffsetY = size * .03; ctx.fillStyle = col; ctx.fillText(txt, 0, size * .04); ctx.restore(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  }
  const hit = (lt) => ({ z: .12 * (1 - eo(pr(lt, 0, .28))), sx: (1 - pr(lt, 0, .3)) * 9 * Math.sin(lt * 97), sy: (1 - pr(lt, 0, .3)) * 9 * Math.cos(lt * 83) });
  // panels of POWER's own work, sharp and bright.  list: [key, frame offset, fy]
  function panels(list, cols, rows, t0, o = {}) {
    const g = V ? 6 : 8, lt = NOW - t0, pw = (W - g * (cols - 1)) / cols, phh = (H - g * (rows - 1)) / rows; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    list.forEach((p, i) => {
      if (i >= cols * rows) return; const x = (i % cols) * (pw + g), y = Math.floor(i / cols) * (phh + g), d = o.stag ? i * o.stag : 0, k = eo(pr(lt, d, d + .22)); if (lt < d) return;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, pw, phh); ctx.clip(); ctx.filter = `brightness(${o.bright || 1}) saturate(1.06)`;
      cover(ctx, pf(p[0], (p[1] || 0) + lt * 30), x, y, pw, phh, 1.14 - .1 * k + .025 * lt, .5, p[2] == null ? .35 : p[2]); ctx.filter = 'none';
      if (k < 1) { ctx.fillStyle = `rgba(255,255,255,${.16 * (1 - k)})`; ctx.fillRect(x, y, pw, phh); }
      ctx.restore();
    });
  }
  function band(cy, h, a = .6) { const g = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.3, `rgba(0,0,0,${a})`); g.addColorStop(.7, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, cy - h / 2, W, h); }
  const MW = V ? 980 : 1740;
  const WORK = [['iman-edit', 0], ['chess', 30, .5], ['luke-edit', 0, .3], ['thumbnail', 20, .5]];
  const SETS = [[['eric', 0, .3], ['neon', 0, .3], ['robert', 0, .3]], [['luke-type3', 0, .3], ['chess-b', 0, .6], ['luke-raw', 0, .3]], [['iman-edit', 30], ['chess', 60, .5], ['thumbnail', 60, .5], ['luke-edit', 30, .3], ['neon', 20, .3], ['robert', 30, .3]]];
  function claim(t) {
    const ty = V ? 1290 : 836;
    if (t < P(19).s - .05) {                                           // three title cards, each with its own shot and a physical hit
      const WS = ['Curiosity.', 'Recognition.', 'Meaning.']; let i = 0; WS.forEach((w, j) => { if (t >= on(16 + j, 0)) i = j; });
      const t0 = i === 0 ? KIN : on(16 + i, 0), lt = t - t0, h = hit(lt);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(h.sx, h.sy);
      if (i === 0 && SCR) { const src = 8.3 + lt * 1.5, rc = pw(SCR.rect, src), im = gframe('screens', src), S = Math.max(W / 1920, H / 1080) * (V ? 2.6 : 4.6) * (1 + h.z + .05 * lt), qx = W / 2, qy = H * (V ? .44 : .4);
        if (im) { ctx.save(); ctx.translate(qx, qy); ctx.scale(S, S); ctx.drawImage(im, -rc[0] * 1920, -rc[1] * 1080); ctx.restore(); }
        const rw = rc[2] * 1920 * S * 1.06, rh = rc[3] * 1080 * S * 1.06; ctx.save(); ctx.shadowColor = 'rgba(255,212,0,.9)'; ctx.shadowBlur = 70; ctx.fillStyle = YEL; rr(qx - rw / 2, qy - rh / 2, rw, rh, 6); ctx.fill(); ctx.restore(); vig(.5); }
      else if (i === 0 && G.eye) genShot('eye', G.eye.k + lt, 1.1, 1, 1.04 + h.z + .02 * lt);
      else if (i === 1 && G.recognition) genShot('recognition', G.recognition.k + (t - on(17, 0)), 1, 1, 1.04 + h.z + .02 * lt, null, V ? null : .28);
      else { ctx.filter = 'brightness(1.1)'; cover(ctx, pf('chess', 36 + lt * 30), 0, 0, W, H, 1.05 + h.z + .02 * lt, .55, V ? .5 : .62); ctx.filter = 'none'; vig(.5); }
      ctx.restore(); band(ty, (V ? 420 : 460), .5);
      const p = P(16 + i).words[0], size = fit(WS[i], 900, V ? 250 : 330, MW);
      ctx.save(); ctx.translate(h.sx * .6, h.sy * .6); slam(WS[i], p.show, p.on, `p${16 + i}w0:${WS[i]}`, W / 2, ty, size, YEL); ctx.restore();
      flash(t0, .16, .55);
    } else if (t < P(20).s - .05) {
      const t0 = P(19).s - .05, lt = t - t0, h = hit(lt); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.filter = 'brightness(.62)'; cover(ctx, pf('iman-edit', lt * 30), h.sx, h.sy, W, H, 1.06 + h.z + .02 * lt, .5, .3); ctx.filter = 'none'; vig(.55);
      const ws = ph(19, []); if (V) ws[2].br = true; const size = V ? 118 : 136, cyy = V ? 1250 : 830; band(cyy, size * (V ? 3.6 : 2.6), .55);
      const L = caption(ws, W / 2, cyy, size, MW, { weight: 800, shadow: true, lh: 1.18 }), ts = on(19, 2) + .3, k = eo(pr(t, ts, ts + .16));
      if (t >= ts) { const ln = L[L.length - 1], w = ln.l[ln.l.length - 1], x0 = W / 2 - ln.w / 2 + w.x, y = cyy + (L.length - 1) * size * 1.18 / 2 + size * .05; ctx.fillStyle = RED; ctx.fillRect(x0 - 12, y - size * .06, (w.m + 24) * k, size * .12); }
      flash(t0, .14, .4);
    } else if (t < P(21).s - .03) {                                    // "That's the work.": the work itself, sharp
      const n = t >= on(20, 2) ? 4 : (t >= on(20, 1) ? 2 : 1), t0 = n === 4 ? on(20, 2) : (n === 2 ? on(20, 1) : P(20).s - .05);
      panels(WORK.slice(0, n).map((p, i) => [p[0], (p[1] || 0) + (t0 - (P(20).s - .05)) * 30, p[2]]), n === 1 ? 1 : (n === 2 && V ? 1 : 2), n === 4 ? 2 : (n === 2 && V ? 2 : 1), t0, { bright: 1.02 });
      const size = fit("That's the work.", 900, V ? 130 : 190, MW), cyy = H * (V ? .5 : .5); band(cyy, size * 2.3, .62);
      const ws = ph(20, [2]); caption(ws, W / 2, cyy, size, MW + 100, { weight: 900, shadow: true, slam: true });
      flash(on(20, 2), .1, .18);
    } else {
      const i = t >= P(23).s - .03 ? 2 : (t >= P(22).s - .03 ? 1 : 0), t0 = P(21 + i).s - .03, n = 21 + i;
      if (i < 2) panels(SETS[i], V ? 1 : 3, V ? 3 : 1, t0, { stag: .05 }); else panels(SETS[2], V ? 2 : 3, V ? 3 : 2, t0, { stag: .035 });
      // idea 4e: each word is placed deliberately: alignment guides snap, a selection box and a cursor lock it in
      const size = fit('Every second.', 900, V ? 132 : 176, MW), gap = size * 1.2, cyy = H * .5, sp = size * .26; band(cyy, gap * 3 + size * .6, .62);
      ctx.font = F(900, size); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      [21, 22, 23].forEach((pn, li) => {
        const ws = P(pn).words; ctx.font = F(900, size); const ms = ws.map((w) => ctx.measureText(w.w).width), tw = ms.reduce((a, b) => a + b, 0) + sp * (ws.length - 1); let x = W / 2 - tw / 2; const y = cyy + (li - 1) * gap;
        ws.forEach((w, j) => {
          if (t >= w.show - 1e-6) {
            mark(`p${pn}w${j}:${w.w}`, w.show, w.on); const k = eo(pr(t, w.show, w.show + .2)), px = x + (1 - k) * (V ? 70 : 110), py = y - (1 - k) * 34, g = 1 - pr(t, w.show + .34, w.show + .62);
            if (g > 0) { ctx.strokeStyle = `rgba(53,214,255,${.9 * g})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, y + size * .37); ctx.lineTo(W, y + size * .37); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
            ctx.font = F(900, size); ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = size * .3; ctx.fillStyle = li === 2 ? YEL : (j === 1 ? '#fff' : 'rgba(255,255,255,.8)'); ctx.globalAlpha = .6 + .4 * k; ctx.fillText(w.w, px, py + size * .04); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
            if (g > 0) { const bx = px - 12, by = py - size * .52, bw = ms[j] + 24, bh = size * 1.04; ctx.globalAlpha = g; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.strokeRect(bx, by, bw, bh); ctx.fillStyle = '#fff';
              for (const [hx2, hy2] of [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]]) ctx.fillRect(hx2 - 7, hy2 - 7, 14, 14); ctx.globalAlpha = 1; cursor(bx + bw + 4, by + bh + 2, .9 * g + .1, k < 1); }
          }
          x += ms[j] + sp;
        });
      });
      flash(t0, .1, .14);
    }
  }
  // =====================================================================================  the close: liquid-glass P-mark
  const GB = V ? [540, 590, 500] : [960, 335, 430], BT0 = X('B1').s - .4, BT1 = X('B2').s - .04, HOOK = X('B2').words[2].show;
  function close(t) {
    const tg = t - LOGO, z = 1 + .035 * pr(tg, 0, 8.5);
    if (GL && (window.GL_LOST || glassCanvas.getContext('webgl').isContextLost())) throw new Error('WebGL context lost: the glass mark cannot be drawn');
    if (GL) { GL.draw(tg); ctx.drawImage(glassCanvas, GB[0] - GB[0] * z, GB[1] - GB[1] * z, W * z, H * z); } else { ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 7; i++) {
      const dz = .5 + hash(i, 4), x = W * (.5 + .5 * Math.sin(t * (.16 + i * .04) * dz + i * 2.1)), y = H * (.5 + .42 * Math.cos(t * (.13 + i * .03) * dz + i * 1.3)), r = (V ? 430 : 520) * (.5 + .5 * hash(i, 5));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(227,23,55,.10)' : 'rgba(150,165,225,.085)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    for (const s0 of [2.9, 5.3, 7.4, 10.2, 13.0, 15.4]) { const k = pr(tg, s0, s0 + .8); if (k > 0 && k < 1) { const sz = GB[2] * z; ctx.save(); rr(GB[0] - sz / 2, GB[1] - sz / 2, sz, sz, sz * .3); ctx.clip();
      const bx = GB[0] - sz + k * sz * 2, bg = ctx.createLinearGradient(bx - 70, 0, bx + 70, 0); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(.5, 'rgba(255,255,255,.34)'); bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.transform(1, 0, -.45, 1, GB[1] * .45, 0); ctx.fillStyle = bg; ctx.fillRect(GB[0] - sz * 2, GB[1] - sz, sz * 4, sz * 2); ctx.restore(); } }
    ctx.globalCompositeOperation = 'source-over'; dust(t, 30, .2);
    const yW = V ? 950 : 660, yL = V ? 1066 : 782, yU = V ? 1186 : 900, yC = V ? 1256 : 968, pw_ = P(24).words[1];
    if (t >= pw_.show) { mark('p24w1:POWER.', pw_.show, pw_.on); const k = eo(pr(t, pw_.show, pw_.show + .5)), s = V ? 124 : 122; ctx.font = F(800, s); const tr = lerp(s * .9, s * .4, k); ctx.letterSpacing = tr + 'px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.globalAlpha = .5 + .5 * k;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30; ctx.fillText('POWER', W / 2 + tr / 2, yW); ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.letterSpacing = '0px'; }
    if (t < P(26).s - .05) caption(ph(25, []), W / 2, yL, V ? 52 : 50, 1000, { weight: 500, col: 'rgba(255,255,255,.78)', alpha: 1 - pr(t, P(26).s - .2, P(26).s - .05), shadow: true });
    else caption(ph(26, [2], ['We', 'make', 'psychological', 'hooks.']), W / 2, yL, V ? 58 : 70, V ? 1040 : 1600, { weight: 700, shadow: true });
    const u = P(27).words;
    if (t >= u[0].show) { mark('p27w0:powerstudios.online', u[0].show, u[0].on); const k = eo(pr(t, u[0].show, u[0].show + .3)), pu = t >= HOOK ? Math.sin(pr(t, HOOK, HOOK + .55) * Math.PI) : 0;
      ctx.save(); ctx.translate(W / 2, yU + (1 - k) * 10); ctx.scale(1 + .07 * pu, 1 + .07 * pu); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = F(600, V ? 60 : 58); ctx.letterSpacing = '1px'; ctx.fillStyle = pu > 0 ? `rgb(255,${Math.round(lerp(255, 212, pu))},${Math.round(lerp(255, 0, pu))})` : '#fff'; ctx.globalAlpha = .55 + .45 * k;
      if (pu > 0) { ctx.shadowColor = 'rgba(255,212,0,.8)'; ctx.shadowBlur = 40 * pu; } ctx.fillText('powerstudios.online', 0, 0); ctx.restore();
      ctx.fillStyle = RED; ctx.fillRect(W / 2 - 46 * k, yU - (V ? 60 : 56), 92 * k, 4); }
    if (t >= u[1].show) { const k = eo(pr(t, u[1].show, u[1].show + .3)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = F(500, V ? 38 : 36); ctx.letterSpacing = '1px'; ctx.fillStyle = `rgba(215,215,225,${.5 + .5 * k})`; ctx.fillText('contact@powerstudios.online', W / 2, yC + (1 - k) * 8); }
    ctx.letterSpacing = '0px';
    // ---- idea 5: the callback. The Skip button from the opening is back, same corner, still unclicked
    if (t >= BT0) {
      const a = eo(pr(t, BT0, BT0 + .35)), gone = pr(t, HOOK, HOOK + .7), grey = pr(t, BT1, HOOK + .1), br = .5 + .5 * Math.sin((t - BT0) * 3.2);
      skipBtn({ a: a * (1 - gone), ring: 1, grey, hot: grey <= 0 && br > .6, sc: 1 + .012 * br - .05 * gone });
      if (!V) { ctx.globalAlpha = a * (1 - gone); cursor(SK.x - 70, SK.y + SK.h * .4, 1); ctx.globalAlpha = 1; } else touch(SK.x - 84, SK.y + SK.h / 2, .8 * a * (1 - gone), false);
      const ws = t < BT1 ? phx('B1', [1]) : phx('B2', [2]), size = V ? 58 : 50, Lm = layout(ws, size, 2000, 700)[0].w, cx = V ? W / 2 : SK.x + SK.w - Lm / 2, cy = V ? 1338 : SK.y + SK.h + 44;
      caption(ws, cx, cy, size, 2000, { weight: 700, shadow: true });
    }
    flash(LOGO, .3, .6, '227,23,55'); vig(.35);
  }
  // =====================================================================================  master
  function sceneAt(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (t < CUT) decoy(t);
    else if (t < T0 - 1e-6) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    else if (t < WALL0 - .02) { bgB(t); dust(t, 12, .08); const k = t - T0; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1 + .035 * k, 1 + .035 * k); ctx.translate(-W / 2, -H / 2); caption(ph(1, [1]), W / 2, H / 2, V ? 96 : 112, V ? 940 : 1700, { weight: 700 }); ctx.restore(); vig(.45); grain(ctx); }
    else if (t < WALL1) mirror(t);
    else if (t < TF1) { waste(t); grain(ctx); }
    else if (t < X0 - 1e-6) { turnA(t); grain(ctx); }
    else if (t < TB - 1e-6) { experiment(t); grain(ctx, .07); }
    else if (t < R1 - 1e-6) { takeB(t); grain(ctx); }
    else if (t < KIN - 1e-6) { rewrite(t); grain(ctx, .05); }
    else if (t < LOGO) { claim(t); grain(ctx, .05); }
    else { close(t); grain(ctx, .05); }
  }
  function draw(t) { NOW = t; if (t >= R0 && t < R1 - 1e-6) { rewind(t); grain(ctx, .08); } else sceneAt(t); }
  // fast moves get real motion blur: 4 sub-frames across the shutter (only ever looking back in time, so no word can appear early)
  const MB = [[W0, W0 + .45], [P(8).s - .26, P(8).s + .04], [TF0 + .1, TF1 + .02], [TS, TS + .34], [TB, TB + .36], [R0, R1]];
  async function render(t) {
    FRAME_T = t; const blur = MB.some((r) => t > r[0] && t < r[1]), ts = blur ? [t - .75 / 30, t - .5 / 30, t - .25 / 30, t] : [t];
    missing = []; for (const s of ts) draw(s);
    if (missing.length) { const us = [...new Set(missing)]; for (let i = 0; i < us.length; i += 24) await Promise.all(us.slice(i, i + 24).map((u) => load(u))); }
    out.setTransform(1, 0, 0, 1, 0, 0); out.globalCompositeOperation = 'source-over';
    ts.forEach((s, i) => { missing = []; draw(s); out.globalAlpha = 1 / (i + 1); out.drawImage(scene, 0, 0); });
    out.globalAlpha = 1;
    if (cpx > 15e7) for (const [k, im] of cache) { if (cpx < 9e7) break; cpx -= im.width * im.height; cache.delete(k); }
  }
  return { render, LOG, times: { CUT, CLICK, T0, WALL0, W0, WALL1, TF0, TA, TS, TWR, TE, TGO, X0, E1, SH, TB, LBEND, TZ, R0, R1, KIN, LOGO, BT0, BT1, HOOK } };
};
