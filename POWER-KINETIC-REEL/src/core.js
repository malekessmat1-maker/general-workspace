// POWER kinetic reel: core runtime. Everything visual is a pure function of the frame number f (60 fps),
// so any frame can be rendered in any order (seek-safe, deterministic). GSAP's paused timeline is the clock.
(function () {
  const PK = (window.PK = window.PK || {});
  PK.FPS = 60;
  PK.W = 1080;
  PK.H = 1920;
  PK.C = window.POWER_CUES; // generated from src/cues.json by src/tools/build_cues.py
  PK.cue = (name) => {
    const v = PK.C.cues[name];
    if (v === undefined) throw new Error("missing cue " + name);
    return v;
  };
  PK.PROFANITY_WORD = "FUCKING"; // overridden by the composition variable PROFANITY_WORD (TikTok-safe: "F*CKING")
  PK.COL = { dark: "#080808", light: "#F4F4F6", red: "#FF1A2A", grey: "#222222" };

  // ---------- math ----------
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (f, a, b) => clamp((f - a) / (b - a));
  PK.clamp = clamp;
  PK.lerp = lerp;
  PK.prog = prog;
  PK.smooth = (x) => x * x * (3 - 2 * x);

  // cubic-bezier easing (same maths as CSS cubic-bezier)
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
      for (let i = 0; i < 8; i++) {
        const e = sx(t) - x;
        if (Math.abs(e) < 1e-6) break;
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= e / d;
      }
      let lo = 0, hi = 1;
      for (let i = 0; i < 20 && Math.abs(sx(t) - x) > 1e-6; i++) {
        if (sx(t) < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }
  PK.bezier = bezier;
  const E = (PK.E = {
    linear: (x) => x,
    out: bezier(0.16, 1, 0.3, 1), // the brief's snappy deceleration
    inOut: bezier(0.76, 0, 0.24, 1),
    in: bezier(0.7, 0, 0.84, 0),
    in3: (x) => x * x * x,
    out3: (x) => 1 - Math.pow(1 - x, 3),
    // punch ease-out: fast overshoot then settle
    punch: (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      const c1 = 2.4, c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    },
    hold: (x) => (x >= 1 ? 1 : 0),
  });
  // damped spring step response, t in seconds
  PK.spring = (t, freq = 3.2, damp = 0.32) => {
    if (t <= 0) return 0;
    const w = 2 * Math.PI * freq;
    const wd = w * Math.sqrt(1 - damp * damp);
    return 1 - Math.exp(-damp * w * t) * (Math.cos(wd * t) + ((damp * w) / wd) * Math.sin(wd * t));
  };
  // elastic snap (for STRETCH snap-back), x 0..1
  PK.elastic = (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  };

  // keyframe track: keys = [[frame, value, ease?], ...]; ease names the curve INTO that key
  PK.track = (keys) => {
    return (f) => {
      if (f <= keys[0][0]) return keys[0][1];
      for (let i = 1; i < keys.length; i++) {
        const k = keys[i];
        if (f < k[0]) {
          const p = keys[i - 1];
          const e = typeof k[2] === "function" ? k[2] : E[k[2] || "out"];
          return lerp(p[1], k[1], e((f - p[0]) / (k[0] - p[0])));
        }
      }
      return keys[keys.length - 1][1];
    };
  };

  // seeded PRNG + smooth value noise
  PK.rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const hash = (i) => {
    let x = Math.imul(i | 0, 0x27d4eb2d) ^ 0x165667b1;
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
    x ^= x >>> 13;
    return ((x >>> 0) % 100000) / 100000;
  };
  PK.noise = (x, seed = 0) => {
    const i = Math.floor(x), fr = x - i, u = fr * fr * (3 - 2 * fr);
    return lerp(hash(i + seed * 7919), hash(i + 1 + seed * 7919), u) * 2 - 1;
  };

  // beats from the cue sheet's tempo map
  PK.beatInfo = (f) => {
    for (const seg of PK.C.tempo_map) {
      if (f >= seg.from && f < seg.to) {
        const n = Math.floor((f - seg.from) / seg.beat_frames);
        return { n, since: f - seg.from - n * seg.beat_frames, len: seg.beat_frames, segFrom: seg.from };
      }
    }
    return { n: 0, since: 1e9, len: 25, segFrom: 0 };
  };

  // ---------- frame drivers ----------
  PK.updaters = [];
  PK.on = (fn) => PK.updaters.push(fn);
  PK.lastF = -1;
  PK.render = (t) => {
    const f = Math.round(t * PK.FPS * 1000) / 1000; // keep sub-frame precision but kill float noise
    // the runtime seeks t-1ms then t for every captured frame: skip the epsilon pre-seek and the
    // repeated seek (output is a pure function of f, so nothing changes in between)
    const fr = Math.abs(f - Math.round(f));
    if (fr > 1e-6 && fr < 0.1) return;
    if (f === PK.lastF) return;
    PK.lastF = f;
    if (window.__pkTrace) console.log("render f=" + f);
    for (const u of PK.updaters) u(f);
  };

  // ---------- DOM helpers ----------
  PK.el = (tag, attrs = {}, parent) => {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === "style") e.style.cssText = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  };
  const SVGNS = "http://www.w3.org/2000/svg";
  PK.svg = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  // set a style only when it changed (cheap per-frame writes)
  PK.css = (e, prop, v) => {
    const key = "_pk_" + prop;
    if (e[key] !== v) {
      e[key] = v;
      e.style[prop] = v;
    }
  };
  PK.show = (e, on) => PK.css(e, "opacity", on ? "1" : "0");

  // ---------- directional motion blur (velocity-driven, 216° shutter) ----------
  // Each blurred element gets its own SVG gaussian whose x/y deviation follows the element's
  // per-frame velocity (px/frame), computed analytically from its track: v = p(f) - p(f - 1).
  let defs = null;
  PK.defs = () => {
    if (!defs) {
      const s = PK.svg("svg", { width: "0", height: "0", style: "position:absolute;width:0;height:0" }, document.body);
      defs = PK.svg("defs", {}, s);
    }
    return defs;
  };
  let blurN = 0;
  PK.SHUTTER = 0.6; // 216 degrees
  PK.mblur = (target) => {
    const id = "mb" + blurN++;
    const filt = PK.svg("filter", { id, x: "-50%", y: "-50%", width: "200%", height: "200%", "color-interpolation-filters": "sRGB" }, PK.defs());
    const g = PK.svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: "0 0" }, filt);
    let last = "";
    return (vx, vy) => {
      // box shutter of length L ~ gaussian sigma L/2.6
      const sx = Math.min(80, Math.abs(vx) * PK.SHUTTER / 2.6);
      const sy = Math.min(80, Math.abs(vy) * PK.SHUTTER / 2.6);
      const on = sx > 0.35 || sy > 0.35;
      const val = on ? sx.toFixed(1) + " " + sy.toFixed(1) : "";
      if (val !== last) {
        last = val;
        if (on) g.setAttribute("stdDeviation", val);
        target.style.filter = on ? `url(#${id})` : "none";
      }
    };
  };

  // ---------- global post: RGB split + shake ----------
  PK.rgbFilter = () => {
    const filt = PK.svg("filter", { id: "rgbsplit", x: "0", y: "0", width: "100%", height: "100%", "color-interpolation-filters": "sRGB" }, PK.defs());
    const mk = (m, dx, res) => {
      const o = PK.svg("feOffset", { in: "SourceGraphic", dx: "0", dy: "0", result: res + "o" }, filt);
      PK.svg("feColorMatrix", { in: res + "o", type: "matrix", values: m, result: res }, filt);
      return o;
    };
    const r = mk("1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", 0, "r");
    const g = mk("0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", 0, "g");
    const b = mk("0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", 0, "b");
    PK.svg("feComposite", { in: "r", in2: "g", operator: "arithmetic", k1: "0", k2: "1", k3: "1", k4: "0", result: "rg" }, filt);
    PK.svg("feComposite", { in: "rg", in2: "b", operator: "arithmetic", k1: "0", k2: "1", k3: "1", k4: "0" }, filt);
    return (amt, ang = 0) => {
      const dx = Math.cos(ang) * amt, dy = Math.sin(ang) * amt;
      r.setAttribute("dx", (-dx).toFixed(1));
      r.setAttribute("dy", (-dy).toFixed(1));
      b.setAttribute("dx", dx.toFixed(1));
      b.setAttribute("dy", dy.toFixed(1));
    };
  };
})();
