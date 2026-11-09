// POWER "THREE SECONDS": core runtime (adapted from POWER-KINETIC-REEL/src/core.js).
// Everything visual is a pure function of the frame number f (30 fps), so any frame renders in any order
// (seek-safe, deterministic). GSAP's paused timeline is only the clock.
(function () {
  const P3 = (window.P3 = window.P3 || {});
  P3.FPS = 30;
  P3.C = window.P3_CUES;
  P3.cue = (name) => {
    const v = P3.C.cues[name];
    if (v === undefined) throw new Error("missing cue " + name);
    return v;
  };
  P3.FMT = document.documentElement.getAttribute("data-format") || "16x9";
  P3.V = P3.FMT === "9x16";
  P3.W = P3.V ? 1080 : 1920;
  P3.H = P3.V ? 1920 : 1080;
  P3.RED = 0xe31737;

  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  P3.clamp = clamp;
  P3.lerp = lerp;
  P3.prog = (t, a, b) => clamp((t - a) / (b - a));
  P3.smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  P3.smoother = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 8; i++) { const e = sx(t) - x; if (Math.abs(e) < 1e-6) break; const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= e / d; }
      let lo = 0, hi = 1;
      for (let i = 0; i < 20 && Math.abs(sx(t) - x) > 1e-6; i++) { if (sx(t) < x) lo = t; else hi = t; t = (lo + hi) / 2; }
      return sy(t);
    };
  }
  P3.bezier = bezier;
  P3.E = {
    linear: (x) => x,
    out: bezier(0.16, 1, 0.3, 1),
    inOut: bezier(0.76, 0, 0.24, 1),
    cine: bezier(0.45, 0, 0.15, 1), // slow-in, long settle: camera moves
    in: bezier(0.7, 0, 0.84, 0),
    in2: (x) => x * x,
    in3: (x) => x * x * x,
    out3: (x) => 1 - Math.pow(1 - x, 3),
    sine: (x) => 0.5 - 0.5 * Math.cos(Math.PI * x),
    hold: (x) => (x >= 1 ? 1 : 0),
  };
  P3.spring = (t, freq = 3.2, damp = 0.32) => {
    if (t <= 0) return 0;
    const w = 2 * Math.PI * freq, wd = w * Math.sqrt(1 - damp * damp);
    return 1 - Math.exp(-damp * w * t) * (Math.cos(wd * t) + ((damp * w) / wd) * Math.sin(wd * t));
  };
  // keyframe track in SECONDS: keys = [[t, value, ease?], ...]; ease names the curve INTO that key
  P3.track = (keys) => (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const k = keys[i];
      if (t < k[0]) {
        const p = keys[i - 1];
        const e = typeof k[2] === "function" ? k[2] : P3.E[k[2] || "cine"];
        return lerp(p[1], k[1], e((t - p[0]) / (k[0] - p[0])));
      }
    }
    return keys[keys.length - 1][1];
  };
  P3.rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash = (i) => {
    let x = Math.imul(i | 0, 0x27d4eb2d) ^ 0x165667b1;
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); x ^= x >>> 13;
    return ((x >>> 0) % 100000) / 100000;
  };
  P3.noise = (x, seed = 0) => {
    const i = Math.floor(x), fr = x - i, u = fr * fr * (3 - 2 * fr);
    return lerp(hash(i + seed * 7919), hash(i + 1 + seed * 7919), u) * 2 - 1;
  };

  // frame drivers: render(t) -> every updater(t, f)
  P3.updaters = [];
  P3.on = (fn) => P3.updaters.push(fn);
  P3.lastF = -1;
  P3.render = (t) => {
    const f = Math.round(t * P3.FPS * 1000) / 1000;
    const fr = Math.abs(f - Math.round(f));
    if (fr > 1e-6 && fr < 0.1) return; // runtime's t-1ms pre-seek
    if (f === P3.lastF) return;
    P3.lastF = f;
    for (const u of P3.updaters) u(f / P3.FPS, f);
  };
  P3.css = (e, prop, v) => {
    const key = "_p3_" + prop;
    if (e[key] !== v) { e[key] = v; e.style[prop] = v; }
  };
})();
