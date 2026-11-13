// POWER "It was never the footage": the whole picture as one pure function of time.
// window.FILM(canvas, glassCanvas, C, CL, fmt) -> { render(t) (async: loads the frames it needs, then draws), log }
// C = production/cues.json (every on-screen word hangs off its spoken onset), CL = clip index from src/prep.py, fmt = 'h' (1920x1080) | 'v' (1080x1920).
window.FILM = function (canvas, glassCanvas, C, CL, fmt, GL) {
  const V = fmt === 'v', W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
  const YEL = '#FFD400', RED = '#E31737', INK = '#18181D';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
  const pr = (t, a, b) => clamp((t - a) / (b - a)), eo = (k) => 1 - Math.pow(1 - k, 3), eio = (k) => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, ei = (k) => k * k * k;
  const hash = (a, b = 0, c = 0) => { let x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
  const P = (n) => C.P[n - 1], on = (n, j) => P(n).words[j].show;
  const F = (w, s) => `${w} ${s}px Montserrat`;
  // ---------- frame cache
  const cache = new Map(); let missing = [];
  function img(key, i) {
    const u = `frames/${key}/${String(i).padStart(3, '0')}.jpg`; const im = cache.get(u);
    if (im) { cache.delete(u); cache.set(u, im); return im; }
    missing.push(u); return null;
  }
  function load(u, n = 0) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => { cache.set(u, im); res(); }; im.onerror = () => n < 4 ? setTimeout(() => load(u, n + 1).then(res, rej), 120) : rej(new Error('missing ' + u)); im.src = u + (n ? '?r=' + n : ''); }); }
  const portFrame = (k, f) => img(CL.port[k].key, clamp(Math.floor(f), 0, CL.port[k].n - 1));
  function cover(im, x, y, w, h, z = 1, fx = .5, fy = .5) {       // draw image covering rect, zoom z
    if (!im) return; const s = Math.max(w / im.width, h / im.height) * z, sw = w / s, sh = h / s;
    ctx.drawImage(im, (im.width - sw) * fx, (im.height - sh) * fy, sw, sh, x, y, w, h);
  }
  // generated human shots (held emotional shots), graded into World B: darker, slightly desaturated
  const G = CL.gen || {};
  function genShot(k, srcT, bright = 1, alpha = 1, z = 1.04, fxo = null) {
    const g = G[k], im = img(g.key, clamp(Math.floor(srcT * 30), 0, g.n - 1)); if (alpha <= 0) return;
    ctx.globalAlpha = alpha; ctx.filter = `saturate(.74) contrast(1.05) brightness(${(bright * (g.b || 1)).toFixed(3)})`; cover(im, 0, 0, W, H, z, fxo != null ? fxo : (V ? g.vx : g.hx), V ? g.vy : g.hy); ctx.filter = 'none'; ctx.globalAlpha = 1;
    const v = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${.55 * alpha})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  // ---------- on-screen word log (for the caption-timing QC): first time each timed word is drawn
  const LOG = {}; let NOW = 0;
  function mark(id, show, onset) { if (!(id in LOG)) LOG[id] = { first: NOW, show, onset }; }
  // ---------- captions: words appear on their own frame, never before
  // words: [{t:text, show, on, key, id}]
  function layout(words, size, maxW, weight, track = 0) {
    ctx.font = F(weight, size); ctx.letterSpacing = track + 'px';
    const sp = ctx.measureText(' ').width + track; const lines = [[]]; let x = 0;
    for (const w of words) {
      const m = ctx.measureText(w.t).width;
      if (w.br || (x > 0 && x + m > maxW)) { lines.push([]); x = 0; }
      lines[lines.length - 1].push({ ...w, x, m }); x += m + sp;
    }
    return lines.map((l) => ({ l, w: l.length ? l[l.length - 1].x + l[l.length - 1].m : 0 }));
  }
  function caption(words, cx, cy, size, maxW, o = {}) {
    const weight = o.weight || 700, lh = size * (o.lh || 1.22), L = layout(words, size, maxW, weight, o.track || 0);
    const t = NOW; let y = cy - (L.length - 1) * lh / 2;
    if (o.panel && words.some((w) => t >= w.show)) {
      const pw = Math.max(...L.map((x) => x.w)) + size * 1.3, ph = L.length * lh + size * .75;
      ctx.fillStyle = o.panel; rr(cx - pw / 2, cy - ph / 2, pw, ph, size * .32); ctx.fill();
    }
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = F(weight, size); ctx.letterSpacing = (o.track || 0) + 'px';
    for (const ln of L) {
      const x0 = o.left != null ? o.left : cx - ln.w / 2;
      for (const w of ln.l) {
        if (t < w.show - 1e-6) continue;
        if (w.id) mark(w.id, w.show, w.on);
        const k = pr(t, w.show, w.show + .13), a = (.55 + .45 * pr(t, w.show, w.show + .07)) * (o.alpha == null ? 1 : o.alpha);
        ctx.globalAlpha = a; ctx.fillStyle = w.key ? YEL : (w.col || o.col || '#fff');
        if (o.shadow) { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = size * .35; }
        ctx.fillText(w.t, x0 + w.x, y + (1 - eo(k)) * size * .16 + size * .04);
        ctx.shadowBlur = 0;
      }
      y += lh;
    }
    ctx.globalAlpha = 1; ctx.letterSpacing = '0px';
    return L;
  }
  // phrase n -> word list; keys = indices of yellow words; txt overrides whisper spelling
  function ph(n, keys = [], txt = null) { return P(n).words.map((w, j) => ({ t: txt ? txt[j] : w.w, show: w.show, on: w.on, key: keys.includes(j), id: `p${n}w${j}:${w.w}` })); }
  const CAPY = V ? 1330 : 936, CAPS = V ? 54 : 62, CAPW = V ? 920 : 1500;
  // ---------- world B background: near-black, a slow drifting glow, grain
  const noise = document.createElement('canvas'); noise.width = noise.height = 256;
  { const n = noise.getContext('2d'), d = n.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = Math.floor(hash(i, 3) * 255); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } n.putImageData(d, 0, 0); }
  function grain(a = .05) {
    const f = Math.round(NOW * 30), ox = Math.floor(hash(f, 1) * 256), oy = Math.floor(hash(f, 2) * 256);
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'overlay'; ctx.translate(-ox, -oy); ctx.fillStyle = ctx.createPattern(noise, 'repeat'); ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
  }
  function bgB(t, glow = .16) {
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    const gx = W * (.5 + .22 * Math.sin(t * .37)), gy = H * (.42 + .12 * Math.cos(t * .29)), g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(W, H) * .62);
    g.addColorStop(0, `rgba(120,124,150,${glow})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // =====================================================================================  WORLD A: the decoy
  const CUT = C.CUT, T0 = C.T0, GLITCH = CUT - 4 / 30;
  const DW = [['INTRODUCING'], ['THE', 'FUTURE'], ['OF', 'EVERYTHING'], ['YOU', 'LOVE']];
  function decoy(t) {
    const FL = .25, k = Math.min(CL.decoy.length - 1, Math.floor(t / FL)), c = CL.decoy[k], lt = t - k * FL;
    const im = img(c.key, Math.min(c.n - 1, Math.floor(lt * 24)));
    ctx.filter = 'saturate(1.7) contrast(1.12) brightness(1.08)'; cover(im, 0, 0, W, H, 1.16 - .12 * eo(lt / FL)); ctx.filter = 'none';
    // glossy "launch film" grade: moving colour wash + light sweep + letterbox
    const g = ctx.createLinearGradient(0, 0, W, H), s = t * .5;
    g.addColorStop(clamp(.0 + s * .1), 'rgba(255,40,160,.42)'); g.addColorStop(.5, 'rgba(255,170,40,.20)'); g.addColorStop(1, 'rgba(40,120,255,.45)');
    ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const sx = ((t * .9) % 1.3) * (W + 800) - 600, sw = ctx.createLinearGradient(sx, 0, sx + 420, 0);
    sw.addColorStop(0, 'rgba(255,255,255,0)'); sw.addColorStop(.5, 'rgba(255,255,255,.34)'); sw.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save(); ctx.transform(1, 0, -.35, 1, 0, 0); ctx.fillStyle = sw; ctx.fillRect(-W, 0, W * 3, H); ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    const v = ctx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    // the announcer's words, big, chrome, generic
    const d = C.decoy; let gi = 0, wi = 0, cur = null;
    for (const grp of DW) { const ws = grp.map((x) => ({ t: x, on: d[wi] ? d[wi++].on : 99 })); if (t >= ws[0].on) cur = ws; }
    if (cur) {
      const size = V ? 96 : 150, tr = size * .1; ctx.font = F(800, size); ctx.letterSpacing = tr + 'px'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const lines = V ? cur.map((w) => [w]) : [cur]; let y = H / 2 - (lines.length - 1) * size * .6;
      const sc = 1 + .06 * (t - cur[0].on);
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.translate(-W / 2, -H / 2);
      for (const ln of lines) {
        const ms = ln.map((w) => ctx.measureText(w.t).width), sp = size * .42, tw = ms.reduce((a, b) => a + b, 0) + sp * (ln.length - 1); let x = W / 2 - tw / 2;
        ln.forEach((w, i) => {
          if (t >= w.on) {
            const cg = ctx.createLinearGradient(0, y - size * .5, 0, y + size * .5); cg.addColorStop(0, '#ffffff'); cg.addColorStop(.48, '#dfe9ff'); cg.addColorStop(.52, '#9db6ff'); cg.addColorStop(1, '#ffffff');
            ctx.shadowColor = 'rgba(120,160,255,.9)'; ctx.shadowBlur = 40; ctx.fillStyle = cg; ctx.fillText(w.t, x, y); ctx.shadowBlur = 0;
          }
          x += ms[i] + sp;
        });
        y += size * 1.2;
      }
      ctx.restore(); ctx.letterSpacing = '0px';
    }
    const lb = V ? 0 : 70; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, lb); ctx.fillRect(0, H - lb, W, lb);
    if (t >= GLITCH) {                                               // it breaks: slices tear sideways, then it stops dead
      const f = Math.round((t - GLITCH) * 30), n = 14;
      for (let i = 0; i < n; i++) { const y = Math.floor(hash(i, f, 5) * H), h = 20 + Math.floor(hash(i, f, 6) * H * .09), dx = (hash(i, f, 7) - .5) * W * .22 * (1 + f * .5); ctx.drawImage(canvas, 0, y, W, h, dx, y, W, h); }
      ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = f % 2 ? 'rgba(255,0,60,.35)' : 'rgba(0,255,220,.30)'; ctx.fillRect(0, hash(f, 9) * H * .6, W, H * .3); ctx.globalCompositeOperation = 'source-over';
    }
  }
  // =====================================================================================  the wall of look-alikes
  const wallC = document.createElement('canvas'); wallC.width = W; wallC.height = H; const wx = wallC.getContext('2d');
  const TW = V ? 264 : 232, TH = TW * 9 / 16, TG = 8, SAME = [on(3, 0), on(4, 0), on(5, 0)], WALL0 = P(2).s, WALL1 = P(7).s - .12;
  function wall(t) {
    const zs = lerp(V ? 3.4 : 3.6, 1, eo(pr(t, WALL0, P(5).e))) * (1 - .05 * pr(t, P(5).e, WALL1));
    if (G['scroll-face'] && t >= P(6).s - 1e-6) {                  // "nothing": cut from the wall to the person it was for
      const out = pr(t, WALL1 - .3, WALL1), lt = t - P(6).s; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      genShot('scroll-face', G['scroll-face'].a + lt, 1, 1 - out, 1.03 + .025 * lt);
      caption(ph(6, [3]), W / 2, V ? 1250 : 880, V ? 78 : 92, V ? 900 : 1700, { weight: 800, shadow: true, alpha: 1 - out }); grain(.06); return;
    }
    wx.fillStyle = '#000'; wx.fillRect(0, 0, W, H);
    wx.save(); wx.translate(W / 2, H / 2); wx.scale(zs, zs);
    const nx = Math.ceil(W / zs / (TW + TG) / 2) + 1, ny = Math.ceil(H / zs / (TH + TG) / 2) + 1;
    let base = WALL0; for (const s of SAME) if (t >= s) base = s;      // every tile re-cuts together on each "Same"
    const N = CL.wall.length;
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      const ring = Math.max(Math.abs(i), Math.abs(j) * 1.2), tin = WALL0 + ring * .16 + hash(i, j, 1) * .1; if (t < tin) continue;
      const per = .34 + hash(i, j, 2) * .26, lt = t - base, seg = Math.floor(lt / per), c = CL.wall[Math.floor(hash(i, j, seg + (base * 10 | 0)) * N) % N];
      const im = img(c.key, Math.min(c.n - 1, Math.floor((lt - seg * per) * 24))), pop = eo(pr(t, tin, tin + .16));
      const x = i * (TW + TG) - TW / 2, y = j * (TH + TG) - TH / 2;
      if (im) { wx.save(); wx.translate(x + TW / 2, y + TH / 2); wx.scale(pop, pop); wx.drawImage(im, -TW / 2, -TH / 2, TW, TH);
        const g = wx.createLinearGradient(0, TH * .1, 0, TH / 2); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.7)'); wx.fillStyle = g; wx.fillRect(-TW / 2, 0, TW, TH / 2);
        wx.fillStyle = '#fff'; wx.font = F(800, TW * .072); wx.letterSpacing = (TW * .012) + 'px'; wx.textBaseline = 'alphabetic'; wx.textAlign = 'left'; wx.fillText('INTRODUCING', -TW / 2 + TW * .06, TH / 2 - TH * .1);
        wx.restore(); }
    }
    wx.restore(); wx.letterSpacing = '0px';
    const dr = pr(t, P(6).s, on(6, 3) + .25), out = pr(t, P(6).e + .15, WALL1);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.filter = `saturate(${lerp(1.45, 0, dr).toFixed(3)}) brightness(${(lerp(1.05, .42, dr) * (1 - out)).toFixed(3)})`; ctx.drawImage(wallC, 0, 0); ctx.filter = 'none';
    for (const s of SAME) { const a = 1 - pr(t, s, s + .14); if (t >= s && a > 0) { ctx.fillStyle = `rgba(255,255,255,${.38 * a})`; ctx.fillRect(0, 0, W, H); } }
    const PAN = 'rgba(6,6,8,.9)';
    if (t < P(3).s - .1) caption(ph(2, [4, 5]), W / 2, H / 2, V ? 62 : 68, V ? 860 : 1500, { panel: PAN, weight: 700 });
    else if (t < P(6).s - .06) {
      const ws = [...ph(3, [0]), ...ph(4, [0]), ...ph(5, [0])]; ws[2].br = ws[4].br = true;
      caption(ws, W / 2, H / 2, V ? 92 : 100, 1400, { panel: PAN, weight: 800, lh: 1.25 });
    } else caption(ph(6, [3]), W / 2, H / 2, V ? 78 : 104, V ? 900 : 1700, { weight: 800, shadow: true, alpha: 1 - out });
  }
  // =====================================================================================  WORLD B: the waste
  const cap = (n, keys, o = {}) => caption(ph(n, keys), W / 2, CAPY, CAPS, CAPW, { weight: 600, ...o });
  const BARS = ['CONCEPT', 'CREW', 'LOCATION', 'EDIT', 'SOUND', 'MORE EFFECTS'], BLEN = [.34, .46, .40, .58, .72, 1.3];
  function bars(t) {
    const out = ei(pr(t, P(8).s - .2, P(8).s)), ox = -out * W * 1.1; if (out >= 1) return;
    const x0 = V ? 90 : 250, y0 = V ? 430 : 230, dy = V ? 122 : 100, bx = V ? 90 : 640, bw = V ? 900 : 1000, bh = V ? 30 : 40;
    ctx.save(); ctx.translate(ox, 0); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = F(600, V ? 30 : 30); ctx.letterSpacing = '7px'; ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.globalAlpha = pr(t, P(7).s, P(7).s + .2); ctx.fillText('ONE LAUNCH VIDEO', x0, y0 - (V ? 100 : 92)); ctx.globalAlpha = 1;
    BARS.forEach((b, i) => {
      const ts = i < 5 ? P(7).s + .04 + i * .12 : on(7, 2), k = eo(pr(t, ts, ts + .5)); if (t < ts) return;
      const y = y0 + i * dy, creep = 1 + .05 * Math.max(0, t - ts - .5), len = BLEN[i] * bw * k * creep, last = i === 5;
      ctx.font = F(600, V ? 30 : 34); ctx.letterSpacing = '4px'; ctx.fillStyle = last ? YEL : 'rgba(255,255,255,.72)'; ctx.fillText(b, x0, V ? y - 34 : y);
      ctx.fillStyle = last ? YEL : 'rgba(255,255,255,.86)'; rr(bx, y - bh / 2 + (V ? 6 : 0), len, bh, 5); ctx.fill();
    });
    ctx.restore(); ctx.letterSpacing = '0px';
  }
  const GC = V ? 5 : 7, GR = V ? 7 : 4, CW = V ? 170 : 216, CH = CW * 9 / 16, CG = V ? 20 : 24, GX = (W - (GC * CW + (GC - 1) * CG)) / 2, GY = V ? 330 : 150, SURV = V ? 17 : 11;
  const cell = (i) => ({ x: GX + (i % GC) * (CW + CG), y: GY + Math.floor(i / GC) * (CH + CG), w: CW, h: CH });
  function grid(t) {
    const N = GC * GR, tFill = on(8, 3) + .2 - P(8).s, tN = P(9).e - .1 - P(9).s, tGo = on(10, 1), tLit = on(10, 4);
    for (let i = 0; i < N; i++) {
      const c = cell(i), tin = P(8).s + (i / N) * tFill; if (t < tin) continue;
      const pop = eo(pr(t, tin, tin + .14)), tn = P(9).s + (i / N) * tN, night = eo(pr(t, tn, tn + .14));
      const surv = i === SURV, td = tGo + hash(i, 9) * .85, gone = surv ? 0 : pr(t, td, td + .32), lit = surv ? pr(t, tLit, tLit + .12) : 0;
      if (gone >= 1) continue;
      ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2 + gone * 26); const s = pop * (1 - .25 * gone) * (1 + .05 * lit * (1 + .4 * Math.sin((t - tLit) * 7))); ctx.scale(s, s); ctx.globalAlpha = 1 - gone;
      if (night > 0 && !lit) { ctx.globalAlpha = (1 - gone) * night; ctx.fillStyle = '#1A1C3E'; ctx.strokeStyle = 'rgba(126,138,255,.85)'; ctx.lineWidth = 2.5; rr(-c.w / 2 + 9, -c.h / 2 + 9, c.w, c.h, 9); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1 - gone; }
      ctx.fillStyle = lit ? `rgba(255,212,0,${.16 + .1 * lit})` : '#222229'; ctx.strokeStyle = lit ? YEL : 'rgba(255,255,255,.78)'; ctx.lineWidth = lit ? 4 : 2.5;
      if (lit) { ctx.shadowColor = 'rgba(255,212,0,.8)'; ctx.shadowBlur = 36 * lit; }
      rr(-c.w / 2, -c.h / 2, c.w, c.h, 9); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = lit ? YEL : 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(13, 0); ctx.lineTo(-9, 12); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  function waste(t) {
    bgB(t);
    if (t < P(8).s) { bars(t); cap(7, [2]); }
    else if (t < P(10).s - .08) { grid(t); caption([...ph(8, [2, 3]), ...ph(9, [1, 2])], W / 2, CAPY, CAPS, CAPW, { weight: 600 }); }
    else { if (G.thumb) genShot('thumb', Math.max(0, t - P(10).s) * .8, .5, pr(t, P(10).s - .08, P(10).s + .3)); grid(t); cap(10, [4], { shadow: true }); }
  }
  // =====================================================================================  the turn: one clip, two first lines
  const TA = P(11).s, TS = on(12, 1) + .3, TB = P(13).e + .05, TZ = TB + 1.5, TC = P(15).s - .12, TE = P(13).s - .05, KIN = P(16).s;
  const CARD = V ? { x: 40, y: 430, w: 1000, h: 562.5 } : { x: 400, y: 140, w: 1120, h: 630 };
  const CB = V ? { x: 40, y: 742, w: 1000, h: 562.5 } : { x: 876, y: 196, w: 944, h: 531 };
  const CA = V ? { x: 170, y: 262, w: 740, h: 416 } : { x: 100, y: 272, w: 700, h: 394 };
  const LA = 'Hey guys, welcome back to my channel.', LB = [['If', 0], ['you', 1], ['post', 0], ['every', 0], ['day', 0], ['and', 0, 1], ['nobody', 0], ['stays,', 0], ['this', 0], ['is', 0], ['for', 1], ['you.', 1]];
  function chip(txt, x, y, o = {}) {
    const s = o.size || (V ? 26 : 28); ctx.font = F(700, s); ctx.letterSpacing = '3px'; const w = ctx.measureText(txt).width + s * 1.5, h = s * 2;
    const k = o.pop == null ? 1 : eo(o.pop); if (k <= 0) return;
    ctx.save(); const ax = o.right ? x - w : x; ctx.translate(ax + w / 2, y + h / 2); ctx.scale(.7 + .3 * k, .7 + .3 * k); ctx.globalAlpha = (o.alpha == null ? 1 : o.alpha) * Math.min(1, k * 2);
    rr(-w / 2, -h / 2, w, h, h / 2); if (o.fill) { ctx.fillStyle = o.fill; ctx.fill(); } else { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = o.fill ? '#0A0A0C' : 'rgba(255,255,255,.8)'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(txt, 1.5, 1); ctx.restore(); ctx.letterSpacing = '0px';
  }
  function clipCard(r, f, o = {}) {              // the footage: iman-raw, frame f. o: line 'A'|'B', typed/words progress, zoom, dim
    const im = portFrame('iman-raw', f);
    ctx.save(); rr(r.x, r.y, r.w, r.h, 18); ctx.clip();
    if (o.dim) ctx.filter = `grayscale(${o.dim}) brightness(${1 - .45 * o.dim})`;
    cover(im, r.x, r.y, r.w, r.h, o.zoom || 1, .5, .32); ctx.filter = 'none';
    const g = ctx.createLinearGradient(0, r.y + r.h * .5, 0, r.y + r.h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.78)'); ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, r.h);
    const u = r.w / 1120; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    if (o.line === 'A') {
      const n = Math.floor(clamp(o.k) * LA.length), s = 38 * u * (V ? 1.25 : 1); ctx.font = F(500, s); ctx.fillStyle = `rgba(255,255,255,${o.dim ? .75 : .92})`;
      const full = ctx.measureText(LA).width; ctx.textAlign = 'left'; ctx.fillText(LA.slice(0, n), r.x + r.w / 2 - full / 2, r.y + r.h * .86);
    } else if (o.line === 'B') {
      const s = 56 * u * (V ? 1.04 : 1); ctx.font = F(800, s); const sp = s * .28; const lines = [[]]; LB.forEach((w, i) => { if (w[2]) lines.push([]); lines[lines.length - 1].push({ t: w[0], key: w[1], i }); });
      lines.forEach((ln, li) => {
        const ms = ln.map((w) => ctx.measureText(w.t).width), tw = ms.reduce((a, b) => a + b, 0) + sp * (ln.length - 1); let x = r.x + r.w / 2 - tw / 2; const y = r.y + r.h * (li ? .885 : .765);
        ln.forEach((w, j) => {
          const ts = o.t0 + w.i * .085, k = pr(NOW, ts, ts + .1);
          if (NOW >= ts) { ctx.textAlign = 'left'; ctx.globalAlpha = .5 + .5 * k; ctx.fillStyle = w.key ? YEL : '#fff'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 14; ctx.fillText(w.t, x, y + (1 - eo(k)) * s * .2); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
          if (o.mark && li === 0 && j === 1) { ctx.fillStyle = YEL; const mw = (ms[0] + sp + ms[1]) * eo(o.mark); ctx.fillRect(x - ms[0] - sp, y + s * .56, mw, Math.max(4, s * .1)); }
          x += ms[j] + sp;
        });
      });
    }
    ctx.restore();
    if (o.border) { ctx.strokeStyle = o.border; ctx.lineWidth = 4; rr(r.x, r.y, r.w, r.h, 18); ctx.stroke(); }
  }
  const mix = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });
  function ghost(y, a) { ctx.globalAlpha = a; ctx.fillStyle = '#25252C'; ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 2; rr(CARD.x, y, CARD.w, CARD.h, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.beginPath(); ctx.moveTo(CARD.x + CARD.w / 2 - 22, y + CARD.h / 2 - 30); ctx.lineTo(CARD.x + CARD.w / 2 + 32, y + CARD.h / 2); ctx.lineTo(CARD.x + CARD.w / 2 - 22, y + CARD.h / 2 + 30); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; }
  function turn(t) {
    bgB(t); const chipY = CARD.y - (V ? 72 : 74);
    if (t < TB) {                                                   // take A, then the viewer scrolls on
      const kin = eio(pr(t, TA, TA + .38)), r = mix(cell(SURV), CARD, kin), sl = ei(pr(t, TS, TS + .3)), step = CARD.h + 60, feed = t > TS ? sl * step + Math.max(0, t - TS - .3) * step / .42 : 0;
      const rA = { ...r, y: r.y - feed };
      if (rA.y + rA.h > -20) clipCard(rA, (t - TA) * 30, { line: 'A', k: pr(t, TA + .45, TA + 1.35), border: kin < 1 ? `rgba(255,212,0,${1 - kin})` : null });
      const TH0 = TS + .34; if (G.eye && t >= TE) genShot('eye', G.eye.a + (t - on(13, 5)), 1, 1, 1.02 + .02 * (t - TE));   // the eye: the noise clears on "feel?"
      else if (G.thumb && t >= TH0) genShot('thumb', G.thumb.a - ((G.eye ? TE : TB) - t), 1, 1, 1.03);   // the scroll, until the thumb stops
      else if (t > TS) for (let i = 1; i < 9; i++) { let y = CARD.y + i * step - feed; const stop = TB - .02; if (y < H + 40 && y > -CARD.h - 40) ghost(y, 1 - pr(t, stop - .25, stop)); }
      if (t < TS + .2) { if (t >= on(11, 3)) chip('THE FOOTAGE', CARD.x, chipY, { pop: pr(t, on(11, 3), on(11, 3) + .16), alpha: 1 - sl }); chip('GENERIC FIRST LINE', CARD.x + CARD.w, chipY, { right: true, pop: pr(t, TA + .45, TA + .6), alpha: 1 - sl }); }
      if (t < P(12).s - .06) cap(11, [3]); else if (t < P(13).s - .06) cap(12, [4, 5], { shadow: true }); else caption(ph(13, [5]), W / 2, CAPY, CAPS * 1.15, CAPW, { weight: 700, shadow: true });
    } else {                                                        // take B: the identical picture, a first line written for someone
      const kc = eio(pr(t, TC, TC + .4)), rin = eo(pr(t, TB, TB + .32)), rB0 = mix(CARD, CB, kc), rB = { ...rB0, y: rB0.y + (1 - rin) * (H - CARD.y + 40) };
      if (G.eye) genShot('eye', G.eye.a + (t - on(13, 5)), 1, 1 - pr(t, TB + .15, TB + .7), 1.02 + .02 * (t - TE));
      else if (G.thumb) genShot('thumb', G.thumb.a + (t - TB), 1, 1 - pr(t, TB + .1, TB + .6), 1.03);
      const f = (t - TB) * 30, zoom = 1 + .07 * eio(pr(t, TZ, TZ + .3)) * (1 - kc), mk = pr(t, on(15, 3), on(15, 3) + .3);
      if (kc > 0) { ctx.globalAlpha = kc * (1 - .25 * mk); clipCard(CA, f, { line: 'A', k: 1, dim: 1 }); ctx.globalAlpha = 1;
        chip('GENERIC FIRST LINE', V ? CA.x : CA.x, CA.y - (V ? 70 : 72), { alpha: kc }); }
      clipCard(rB, f, { line: 'B', t0: TB + .42, zoom, mark: t >= on(15, 3) ? mk : 0 });
      if (kc < 1 && t < TC + .1) chip('SAME FOOTAGE. NEW FIRST LINE.', CARD.x, chipY, { fill: YEL, pop: pr(t, TB + .3, TB + .46), alpha: 1 - pr(t, TC, TC + .1) });
      if (kc > 0) { chip('WRITTEN FOR ONE PERSON', V ? CB.x : CB.x, V ? CB.y - 70 : CB.y - 72, { fill: YEL, alpha: kc });
        ctx.font = F(600, V ? 28 : 28); ctx.letterSpacing = '7px'; ctx.fillStyle = `rgba(255,255,255,${.55 * kc})`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('IDENTICAL FOOTAGE', W / 2, V ? CB.y + CB.h + 44 : 800); ctx.letterSpacing = '0px'; }
      const cy = V ? lerp(CAPY, 1440, kc) : CAPY, cs = V ? lerp(CAPS, 44, kc) : CAPS;
      if (t < P(14).s - .06) caption(ph(13, [5]), W / 2, cy, cs, CAPW, { weight: 600 });
      else if (t < P(15).s - .06) caption(ph(14, [4, 5]), W / 2, cy, cs, CAPW, { weight: 600 });
      else caption(ph(15, [3, 4, 10, 11, 12]), W / 2, V ? 1430 : cy, cs, CAPW, { weight: 600 });
    }
  }
  // =====================================================================================  the claim: kinetic type over POWER's own work
  const LOGO = P(24).s - .62;
  const KB = [[P(16).s, 'chess-3d'], [P(17).s, 'robert-doc'], [P(18).s, 'luke-raw'], [P(19).s - .05, 'level-complex'], [P(20).s - .05, 'mg-thumbnail-design'], [P(21).s - .03, 'luke-type3'], [P(22).s - .03, 'podcast-neon'], [P(23).s - .03, 'luke-edit']];
  if (G.eye) KB[0] = [P(16).s, 'eye', 1];
  if (G.recognition) { KB[1] = [P(17).s, 'recognition', 1]; KB.splice(2, 1); }
  function kbg(t, bright = .34) {
    let c = KB[0]; for (const k of KB) if (t >= k[0]) c = k; const lt = t - c[0];
    if (c[2]) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); genShot(c[1], G[c[1]].k + lt, .9, 1, (V ? 1.03 : 1.3) + .02 * lt, V ? null : .04); return { c, lt, im: null }; }
    const im = portFrame(c[1], lt * 30);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.filter = `blur(${V ? 14 : 12}px) brightness(${bright + .06}) saturate(.9)`; cover(im, 0, 0, W, H, 1.12 - .05 * eo(pr(lt, 0, .5)) + .02 * lt, .5, .3); ctx.filter = 'none';
    const v = ctx.createRadialGradient(W / 2, H / 2, H * .25, W / 2, H / 2, Math.max(W, H) * .7); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    return { c, lt, im };
  }
  function fit(txt, weight, base, maxW) { ctx.font = F(weight, 100); ctx.letterSpacing = '0px'; return Math.min(base, maxW / ctx.measureText(txt).width * 100); }
  function slam(txt, show, onT, id, cx, cy, size, col, weight = 900) {      // a word that lands hard on its onset
    const t = NOW; if (t < show - 1e-6) return; mark(id, show, onT);
    const k = eo(pr(t, show, show + .2)), sc = 1.32 - .32 * k, sh = (1 - pr(t, show, show + .3)) * 7;
    ctx.save(); ctx.translate(cx + sh * Math.sin(t * 90), cy + sh * Math.cos(t * 77)); ctx.scale(sc, sc); ctx.font = F(weight, size); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = size * .25; ctx.fillStyle = col; ctx.fillText(txt, 0, size * .04); ctx.restore(); ctx.shadowBlur = 0;
  }
  const MW = V ? 940 : 1640;
  function kinetic(t) {
    const cy = V ? 860 : 540;
    if (t < P(19).s - .05) {
      kbg(t); const side = G.eye && G.recognition, sx = side && !V ? 560 : W / 2, sy = side && V ? 1285 : cy;
      const WS = ['Curiosity.', 'Recognition.', 'Meaning.'], size = fit('Recognition.', 900, V ? 150 : 210, side && !V ? 900 : MW), gap = size * 1.18;
      let last = 0; WS.forEach((w, i) => { if (t >= on(16 + i, 0)) last = i; });
      WS.forEach((w, i) => { const p = P(16 + i).words[0]; slam(w, p.show, p.on, `p${16 + i}w0:${w}`, sx, sy + (i - 1) * gap, size, i === last ? YEL : 'rgba(255,255,255,.92)'); });
    } else if (t < P(20).s - .05) {
      kbg(t, .28); const ws = ph(19, []); if (V) ws[2].br = true; const size = V ? 104 : 118;
      const L = caption(ws, W / 2, cy, size, MW, { weight: 800, shadow: true, lh: 1.2 });
      const ts = on(19, 2) + .3, k = eo(pr(t, ts, ts + .16));       // "decoration" is struck out
      if (t >= ts) { const ln = L[L.length - 1], w = ln.l[ln.l.length - 1], x0 = W / 2 - ln.w / 2 + w.x, y = cy + (L.length - 1) * size * 1.2 / 2 + size * .05; ctx.fillStyle = RED; ctx.fillRect(x0 - 10, y - size * .06, (w.m + 20) * k, size * .11); }
    } else if (t < P(21).s - .03) {
      const b = kbg(t, .26), s1 = V ? 72 : 84, big = fit('WORK.', 900, V ? 330 : 420, MW), y1 = cy - big * .62, y2 = cy + big * .12;
      caption(ph(20, []).slice(0, 2), W / 2, y1, s1, MW, { weight: 700, shadow: true });
      const p = P(20).words[2];
      if (t >= p.show) {                                            // WORK. : the type is a window onto the work itself
        mark('p20w2:work.', p.show, p.on); const k = eo(pr(t, p.show, p.show + .2)), sc = 1.25 - .25 * k;
        const o = wallC; wx.save(); wx.setTransform(1, 0, 0, 1, 0, 0); wx.clearRect(0, 0, W, H); wx.translate(W / 2, y2); wx.scale(sc, sc); wx.font = F(900, big); wx.textAlign = 'center'; wx.textBaseline = 'middle'; wx.fillStyle = '#fff'; wx.fillText('WORK.', 0, big * .04);
        wx.setTransform(1, 0, 0, 1, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.filter = 'brightness(1.25) saturate(1.2)';
        if (b.im) { const s = Math.max(W / b.im.width, H / b.im.height) * 1.2, sw = W / s, sh = H / s; wx.drawImage(b.im, (b.im.width - sw) / 2, (b.im.height - sh) * .3, sw, sh, 0, 0, W, H); }
        wx.filter = 'none'; wx.globalCompositeOperation = 'source-atop'; wx.fillStyle = 'rgba(255,255,255,.3)'; wx.fillRect(0, 0, W, H); wx.globalCompositeOperation = 'source-over'; wx.restore();
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 40; ctx.drawImage(o, 0, 0); ctx.restore();
        ctx.save(); ctx.translate(W / 2, y2); ctx.scale(sc, sc); ctx.font = F(900, big); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = YEL; ctx.lineWidth = 6; ctx.lineJoin = 'round'; ctx.strokeText('WORK.', 0, big * .04); ctx.restore();
      }
    } else {
      kbg(t, .28); const size = fit('Every second.', 900, V ? 132 : 150, MW), gap = size * 1.25;
      [21, 22, 23].forEach((n, i) => {
        const ws = ph(n, n === 23 ? [0, 1] : []); if (n !== 23) ws[0].col = 'rgba(255,255,255,.7)';
        caption(ws, W / 2, cy + (i - 1) * gap, size, MW + 200, { weight: 900, shadow: true });
      });
    }
  }
  // =====================================================================================  the close: liquid-glass P-mark
  const GB = V ? [540, 600, 400] : [960, 330, 330];
  function close(t) {
    const tg = t - LOGO; if (GL) { GL.draw(tg); ctx.drawImage(glassCanvas, 0, 0, W, H); } else { ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H); }
    // slow drifting light so the end card never sits still
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 5; i++) { const x = W * (.5 + .45 * Math.sin(t * (.21 + i * .05) + i * 2.1)), y = H * (.5 + .4 * Math.cos(t * (.17 + i * .04) + i * 1.3)), r = (V ? 420 : 520) * (.6 + .4 * hash(i, 4));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(227,23,55,.085)' : 'rgba(150,160,210,.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'source-over';
    const yW = V ? 930 : 612, yL = V ? 1075 : 742, yU = V ? 1270 : 880, yC = V ? 1345 : 950;
    const pw = P(24).words[1];
    if (t >= pw.show) { mark('p24w1:POWER.', pw.show, pw.on); const k = eo(pr(t, pw.show, pw.show + .5)), s = V ? 104 : 96; ctx.font = F(800, s); ctx.letterSpacing = lerp(s * .9, s * .42, k) + 'px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.globalAlpha = .5 + .5 * k;
      ctx.fillText('POWER', W / 2 + lerp(s * .45, s * .21, k), yW); ctx.globalAlpha = 1; ctx.letterSpacing = '0px'; }
    if (t < P(26).s - .05) caption(ph(25, []), W / 2, yL, V ? 46 : 42, 1000, { weight: 500, col: 'rgba(255,255,255,.72)', alpha: 1 - pr(t, P(26).s - .2, P(26).s - .05) });
    else caption(ph(26, [2], ['We', 'make', 'psychological', 'hooks.']), W / 2, yL, V ? 56 : 58, 1040, { weight: 700 });
    const u = P(27).words;
    if (t >= u[0].show) { mark('p27w0:powerstudios.online', u[0].show, u[0].on); const k = eo(pr(t, u[0].show, u[0].show + .3)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = F(600, V ? 56 : 56); ctx.letterSpacing = '1px'; ctx.fillStyle = '#fff'; ctx.globalAlpha = .55 + .45 * k; ctx.fillText('powerstudios.online', W / 2, yU + (1 - k) * 10);
      ctx.fillStyle = RED; ctx.fillRect(W / 2 - 40 * k, yU - (V ? 62 : 60), 80 * k, 3); ctx.globalAlpha = 1; }
    if (t >= u[1].show) { const k = eo(pr(t, u[1].show, u[1].show + .3)); ctx.font = F(500, V ? 34 : 34); ctx.letterSpacing = '1px'; ctx.fillStyle = `rgba(200,200,210,${.5 + .5 * k})`; ctx.fillText('contact@powerstudios.online', W / 2, yC + (1 - k) * 8); }
    ctx.letterSpacing = '0px';
  }
  // =====================================================================================  master
  function draw(t) {
    NOW = t; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
    if (t < CUT) decoy(t);
    else if (t < T0 - 1e-6) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
    else if (t < WALL0 - .04) { bgB(t); const k = t - T0; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(1 + .03 * k, 1 + .03 * k); ctx.translate(-W / 2, -H / 2); caption(ph(1, [1]), W / 2, H / 2, V ? 84 : 96, V ? 900 : 1700, { weight: 700 }); ctx.restore(); grain(); }
    else if (t < WALL1) wall(t);
    else if (t < TA) { waste(t); grain(); }
    else if (t < KIN - 1e-6) { turn(t); grain(); }
    else if (t < LOGO) { kinetic(t); grain(.06); }
    else { close(t); grain(.045); }
  }
  async function render(t) {
    missing = []; draw(t);
    if (missing.length) { await Promise.all([...new Set(missing)].map(load)); missing = []; draw(t); }
    if (cache.size > 500) { let n = cache.size - 350; for (const k of cache.keys()) { if (n-- <= 0) break; cache.delete(k); } }
  }
  return { render, LOG, times: { CUT, T0, WALL0, WALL1, TA, TS, TE, TB, TZ, TC, KIN, LOGO, GLITCH } };
};
