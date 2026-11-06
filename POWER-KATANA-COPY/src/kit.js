// POWER kinetic promo kit: every visual is a pure function of time t (seconds), seek-safe.
(function () {
  const K = (window.K = {});
  K.W = 1920; K.H = 1080; K.FPS = 30; K.DUR = window.FILM_DUR;
  K.L = window.VO_LINES.map((l) => l.start); K.LE = window.VO_LINES.map((l) => l.end);
  K.C = { k: "#0A0A0A", w: "#F2F2F0", r: "#FF2232", rd: "#B0101C", g: "#17171A", y: "#FFFFFF" };
  K.F = { A: "'Archivo Black'", N: "'Anton'", M: "'JetBrains Mono'", S: "'SerifI'" };
  const clamp = (K.clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x));
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.P = (t, a, b) => clamp((t - a) / (b - a));
  K.out = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
  K.out3 = (x) => 1 - Math.pow(1 - x, 3);
  K.in3 = (x) => x * x * x;
  K.io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  K.back = (x) => { const c1 = 2.2, c3 = c1 + 1; return x >= 1 ? 1 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  K.elastic = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1);
  const hash = (i) => { let x = Math.imul(i | 0, 0x27d4eb2d) ^ 0x165667b1; x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); x ^= x >>> 13; return ((x >>> 0) % 100000) / 100000; };
  K.hash = hash;
  K.noise = (x, s = 0) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return K.lerp(hash(i + s * 7919), hash(i + 1 + s * 7919), u) * 2 - 1; };
  // word time lookup: first VO word matching `w` at or after `after` seconds
  K.wt = (w, after = 0) => {
    const n = (s) => s.toLowerCase().replace(/[^a-z0-9']/g, "");
    for (const x of window.VO_WORDS) if (x[0] >= after - 0.12 && n(x[2]) === n(w)) return x[0];
    throw new Error("word not found " + w + " after " + after);
  };
  K.el = (tag, css, parent, text) => {
    const e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text !== undefined) e.innerHTML = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const cache = new WeakMap();
  K.css = (e, p, v) => { let c = cache.get(e); if (!c) cache.set(e, (c = {})); if (c[p] !== v) { c[p] = v; e.style[p] = v; } };
  // text block centred on (x,y) by default; anchor 'l' = left-centre, 'r' = right-centre
  K.T = (parent, html, o = {}) => {
    const f = o.f || "A", size = o.size || 200, col = o.color || K.C.w;
    const e = K.el("div", `font-family:${K.F[f]};font-size:${size}px;color:${col};letter-spacing:${o.ls || 0}em;${o.css || ""}`, parent, html);
    e.className = "t";
    e._x = o.x === undefined ? 960 : o.x; e._y = o.y === undefined ? 540 : o.y; e._a = o.a || "c";
    K.css(e, "opacity", "0");
    return e;
  };
  // set transform: {x,y,s,sx,sy,r,k(skewX),o,blur}
  K.tf = (e, s = {}) => {
    const x = s.x === undefined ? e._x : s.x, y = s.y === undefined ? e._y : s.y;
    const ax = e._a === "l" ? "0%" : e._a === "r" ? "-100%" : "-50%";
    const sc = s.s === undefined ? 1 : s.s;
    const v = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${ax},-50%) rotate(${(s.r || 0).toFixed(2)}deg) skewX(${(s.k || 0).toFixed(2)}deg) scale(${(sc * (s.sx || 1)).toFixed(4)},${(sc * (s.sy || 1)).toFixed(4)})`;
    K.css(e, "transform", v);
    K.css(e, "opacity", (s.o === undefined ? 1 : s.o).toFixed(3));
    K.css(e, "filter", s.blur > 0.3 ? `blur(${s.blur.toFixed(1)}px)` : "none");
  };
  // standard slam-in: big -> 1 in 0.14 s with blur; returns visible flag
  K.slam = (e, t, t0, o = {}) => {
    if (t < t0) { K.css(e, "opacity", "0"); return false; }
    const p = K.P(t, t0, t0 + (o.d || 0.16)), q = K.out(p);
    const from = o.from === undefined ? 1.9 : o.from;
    K.tf(e, Object.assign({}, o.st || {}, { s: K.lerp(from, 1, q) * (o.s || 1), o: Math.min(1, p * 4), blur: (1 - q) * (o.blur === undefined ? 14 : o.blur), x: o.x, y: o.y, r: o.r, k: o.k, sx: o.sx, sy: o.sy }));
    return true;
  };
  // per-letter spans
  K.letters = (e) => {
    const txt = e.textContent; e.textContent = "";
    return [...txt].map((ch) => { const s = K.el("span", "display:inline-block;will-change:transform", e, ch === " " ? "&nbsp;" : ch); return s; });
  };
  // POWER mark (P inside rounded square) as inline SVG
  K.PMARK = (size, fill = "#fff", dot = K.C.r) =>
    `<svg width="${size}" height="${size * 1.0}" viewBox="0 0 100 100" style="display:block;overflow:visible;margin-right:${size * 0.2}px"><path fill="${fill}" fill-rule="evenodd" d="M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z"/><circle cx="116" cy="90" r="10" fill="${dot}"/></svg>`;
  // global impact registry -> camera shake + RGB split + flash
  K.impacts = []; // {t, amp, rgb, flash}
  K.hit = (t, amp = 14, rgb = 10, flash = 0) => K.impacts.push({ t, amp, rgb, flash });
  // red bokeh particles (radial gradients, cheap)
  K.bokeh = (parent, n, seed, col = "255,34,50") => {
    const ps = [];
    for (let i = 0; i < n; i++) {
      const r = 8 + hash(seed * 31 + i) * 26;
      const e = K.el("div", `position:absolute;left:0;top:0;width:${r * 2}px;height:${r * 2}px;border-radius:50%;background:radial-gradient(circle, rgba(${col},0.85) 0%, rgba(${col},0.25) 45%, rgba(${col},0) 70%);`, parent);
      ps.push({ e, x: hash(seed * 7 + i) * 1920, y: hash(seed * 13 + i) * 1080, v: 10 + hash(seed * 17 + i) * 40, ph: hash(seed + i * 3) * 6.28, r });
    }
    return (t) => ps.forEach((p) => K.css(p.e, "transform", `translate(${(p.x + Math.sin(t * 0.6 + p.ph) * 30 - p.r).toFixed(1)}px,${(((p.y - t * p.v) % 1180) + 1180) % 1180 - 50 - p.r}px)`));
  };
  K.glow = (parent, col = "255,30,45", a = 0.55, w = 70, h = 70) =>
    K.el("div", `position:absolute;inset:0;background:radial-gradient(ellipse ${w}% ${h}% at 50% 50%, rgba(${col},${a}) 0%, rgba(${col},0) 70%);`, parent);
  // speed lines (SVG) radiating from centre
  K.speed = (parent, n = 40, col = "#fff") => {
    const s = K.el("div", "position:absolute;inset:0", parent);
    s.innerHTML = `<svg width="1920" height="1080" viewBox="0 0 1920 1080"><g id="g"></g></svg>`;
    const g = s.querySelector("g"); const ls = [];
    for (let i = 0; i < n; i++) {
      const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      l.setAttribute("stroke", col); l.setAttribute("stroke-width", (1.5 + hash(i * 5) * 3).toFixed(1)); g.appendChild(l);
      ls.push({ l, a: hash(i * 11) * 6.283, sp: 0.6 + hash(i * 3) * 0.8, off: hash(i * 7) });
    }
    s.upd = (t, amt = 1) => {
      K.css(s, "opacity", amt.toFixed(3));
      ls.forEach((o) => {
        const ph = (t * o.sp * 1.6 + o.off) % 1; const r0 = 120 + ph * 1100, r1 = r0 + 80 + ph * 260;
        o.l.setAttribute("x1", (960 + Math.cos(o.a) * r0).toFixed(0)); o.l.setAttribute("y1", (540 + Math.sin(o.a) * r0).toFixed(0));
        o.l.setAttribute("x2", (960 + Math.cos(o.a) * r1).toFixed(0)); o.l.setAttribute("y2", (540 + Math.sin(o.a) * r1).toFixed(0));
      });
    };
    return s;
  };
  K.shots = [];
  K.shot = (a, b, bg, build) => K.shots.push({ a, b, bg, build });
  // POWER pill lockup: glowing red pill with P-mark + POWER wordmark
  K.pill = (parent, scale = 1) => {
    const w = K.el("div", `position:absolute;left:960px;top:540px;transform:translate(-50%,-50%);display:flex;align-items:center;gap:${34 * scale}px;padding:${26 * scale}px ${70 * scale}px ${26 * scale}px ${44 * scale}px;border-radius:${200 * scale}px;background:linear-gradient(180deg,#FF3A48,#E0101E);box-shadow:0 0 ${60 * scale}px rgba(255,30,45,0.85),0 0 ${180 * scale}px rgba(255,30,45,0.55), inset 0 ${3 * scale}px 0 rgba(255,255,255,0.35);`, parent);
    K.el("div", "", w, K.PMARK(150 * scale, "#fff", "#fff"));
    K.el("div", `font-family:${K.F.A};font-size:${190 * scale}px;color:#fff;letter-spacing:0.02em;line-height:1;text-shadow:0 0 30px rgba(255,255,255,0.45)`, w, "POWER");
    K.css(w, "opacity", "0");
    return w;
  };
})();
