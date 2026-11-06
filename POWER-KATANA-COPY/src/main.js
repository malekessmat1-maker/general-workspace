// POWER kinetic promo: builds all shots and registers ONE paused GSAP timeline that drives render(t).
(function () {
  window.__hf = window.__hf || {}; window.__hf.buildReady = window.__hf.buildReady || {};
  window.__timelines = window.__timelines || {};
  async function build() {
    await Promise.all(["100px 'Anton'", "100px 'Archivo Black'", "700 100px 'JetBrains Mono'", "500 100px 'JetBrains Mono'", "100px 'SerifI'"].map((f) => document.fonts.load(f)));
    await document.fonts.ready;
    const stage = document.getElementById("stage"), post = document.getElementById("post"), flash = document.getElementById("flash"), fade = document.getElementById("fade");
    const S = K.shots.map((s) => { const r = K.el("div", `background:${s.bg}`, stage); r.className = "shot"; const upd = s.build(r); return Object.assign(s, { r, upd }); });
    let last = -1;
    function render(t) {
      const f = Math.round(t * K.FPS); if (f === last) return; last = f; t = f / K.FPS;
      for (const s of S) { const on = t >= s.a && t < s.b; K.css(s.r, "display", on ? "block" : "none"); if (on) s.upd(t); }
      // impacts: shake + RGB split + flash
      let sx = 0, sy = 0, rgb = 0, fl = 0;
      for (const im of K.impacts) { const d = t - im.t; if (d >= 0 && d < 0.3) { const a = im.amp * Math.pow(1 - d / 0.3, 2); sx += a * K.noise(t * 60 + im.t, 1); sy += a * K.noise(t * 60 + im.t, 2); } if (d >= 0 && d < 0.1) rgb = Math.max(rgb, im.rgb * (1 - d / 0.1)); if (d >= 0 && d < 0.1 && im.flash) fl = Math.max(fl, im.flash * (1 - d / 0.1)); }
      K.css(stage, "transform", `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`);
      K.css(post, "filter", rgb > 1 ? `drop-shadow(${rgb.toFixed(1)}px 0 0 rgba(255,0,40,.75)) drop-shadow(${(-rgb).toFixed(1)}px 0 0 rgba(0,220,255,.55))` : "none");
      K.css(flash, "opacity", fl.toFixed(3));
      K.css(fade, "opacity", K.P(t, K.DUR - 0.25, K.DUR - 1 / 30) * 0.85.toFixed(3));
    }
    window.__render = render;
    const tl = gsap.timeline({ paused: true }); const clock = {}; let tv = 0;
    Object.defineProperty(clock, "t", { get: () => tv, set: (v) => { tv = v; render(v); } });
    tl.fromTo(clock, { t: 0 }, { t: K.DUR, duration: K.DUR, ease: "none" }, 0);
    render(0);
    window.__timelines["main"] = tl;
  }
  window.__hf.buildReady["power-katana"] = build();
})();
