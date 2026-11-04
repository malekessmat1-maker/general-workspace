(function () {
  const F = 1 / 24;
  const Q = (t) => Math.round(t * 24) / 24;          // snap to the nearest frame
  const S = (t) => Math.max(0, Q(t) - 0.002);         // set-position just before that frame (never negative: a negative child shifts the whole timeline)
  const $ = (id) => document.getElementById(id);
  const IR = { immediateRender: false };
  function build() {
    const tl = gsap.timeline({ paused: true });
    const flash = (t, o = 0.85, n = 3) => tl.fromTo("#flash", { opacity: o }, { opacity: 0, duration: n * F, ease: "power1.out", ...IR }, S(t));
    // incoming transition on an element (shot wrapper or scene inner)
    function trIn(el, kind, t) {
      const a = S(t);
      if (kind === "whip") tl.fromTo(el, { x: 340, filter: "blur(22px)" }, { x: 0, filter: "blur(0px)", duration: 4 * F, ease: "power3.out", ...IR }, a);
      else if (kind === "smear") tl.fromTo(el, { scaleX: 1.3, x: -220, filter: "blur(26px)" }, { scaleX: 1, x: 0, filter: "blur(0px)", duration: 5 * F, ease: "power3.out", ...IR }, a);
      else if (kind === "vwhip") tl.fromTo(el, { y: -420, filter: "blur(22px)" }, { y: 0, filter: "blur(0px)", duration: 4 * F, ease: "power3.out", ...IR }, a);
      else if (kind === "flash") flash(t);
      else if (kind === "splice") { flash(t, 0.95, 2); tl.fromTo(el, { y: -70 }, { y: 0, duration: 2 * F, ease: "none", ...IR }, a); }   // a hard film splice: white frame + frame-line jump
      else if (kind === "burn") { tl.fromTo("#burn", { opacity: 0, scale: 0.7 }, { opacity: 0.95, scale: 1.25, duration: 4 * F, ease: "power2.out", ...IR }, a - 2 * F); tl.to("#burn", { opacity: 0, duration: 6 * F, ease: "power2.in" }, a + 2 * F); }
    }
    function trOut(el, kind, t) {   // the outgoing picture smears into the next one (last 3 frames)
      if (kind === "whip" || kind === "smear") tl.to(el, { x: -300, filter: "blur(20px)", duration: 3 * F, ease: "power2.in" }, S(t) - 3 * F);
      else if (kind === "vwhip") tl.to(el, { y: 380, filter: "blur(20px)", duration: 3 * F, ease: "power2.in" }, S(t) - 3 * F);
    }
    const base = [...PLAN.shots.map((s, n) => ({ s, el: $("sh" + n), inner: $("cam" + n) })), ...PLAN.scenes.map((s, k) => ({ s, el: $("g" + k + "i"), inner: $("g" + k + "i") }))]
      .sort((a, b) => a.s.t0 - b.s.t0);
    base.forEach((b, i) => { trIn(b.el, b.s.tr, b.s.t0); if (i > 0) trOut(base[i - 1].el, b.s.tr, b.s.t0); });

    // ---------- video shots: camera moves, punch-ins, grade swings ----------
    PLAN.shots.forEach((s, n) => {
      const cam = $("cam" + n), sh = $("sh" + n), v = $("v" + n) || $("v" + n + "_0"), a = S(s.t0), d = s.t1 - s.t0;
      if (s.t0 > 0.01) { tl.set(sh, { autoAlpha: 0 }, 0); tl.set(sh, { autoAlpha: 1 }, a); } tl.set(sh, { autoAlpha: 0 }, S(s.t1));   // wrapper only paints in its window
      if (s.layout === "mosaic") s.cells.forEach((c, j) => { const ce = "#sh" + n + "c" + j;
        if (c.t > s.t0 + 0.01) tl.fromTo(ce, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.16, ease: "back.out(1.6)" }, S(c.t));
        tl.fromTo(ce + " video", { scale: 1.0 }, { scale: 1.12, duration: d, ease: "none", ...IR }, a); });
      if (s.layout === "feed") {   // a phone feed: each card flicks up, faster and faster, landing on the last card
        const col = "#sh" + n + "col", step = 940, N = s.cells.length; let tt = 0.25; const gaps = []; let g = 0.62;
        for (let k = 1; k < N; k++) { gaps.push(g); g *= 0.72; }
        const sc = (d - 0.55) / gaps.reduce((x, y) => x + y, 0);
        tl.set(col, { y: 0 }, a);
        for (let k = 1; k < N; k++) { tt += gaps[k - 1] * sc; tl.to(col, { y: -step * k, duration: Math.max(0.1, Math.min(0.32, gaps[k - 1] * sc * 0.8)), ease: "power3.out" }, a + tt - Math.min(0.32, gaps[k - 1] * sc * 0.8)); }
        tl.fromTo("#sh" + n + "k" + (N - 1), { scale: 1 }, { scale: 1.06, duration: 0.3, ease: "power2.out", ...IR }, a + d - 0.3);
      }
      if (s.layout === "player" && PLAN.v83) {
        tl.fromTo("#sh" + n + "pb", { scale: 0.22 }, { scale: 1, duration: 0.32, ease: "back.out(1.7)", ...IR }, a);
        tl.to("#sh" + n + "pb", { scale: 1.08, duration: d - 0.62, ease: "none" }, a + 0.32);
        tl.to("#sh" + n + "pb", { scale: 2.6, duration: 0.28, ease: "power3.in" }, a + d - 0.3);
        flash(s.t1, 0.9, 3);
      }
      if (s.layout === "phone") tl.fromTo("#sh" + n + "ph", { clipPath: "inset(40px 765px 40px 765px round 34px)" }, { clipPath: "inset(0px 0px 0px 0px round 0px)", duration: 0.36, ease: "power3.inOut", ...IR }, a + 0.2);
      if (s.layout === "wipe") {
        const w0 = S(s.wipe[0]), w1 = S(s.wipe[1]);
        tl.set("#sh" + n + "e", { clipPath: "inset(0% 0% 0% 100%)" }, 0);
        tl.fromTo("#sh" + n + "e", { clipPath: "inset(0% 0% 0% 100%)" }, { clipPath: "inset(0% 0% 0% 50%)", duration: 0.28, ease: "power3.out", ...IR }, w0);
        tl.fromTo("#sh" + n + "bar", { x: 0 }, { x: -960, duration: 0.28, ease: "power3.out", ...IR }, w0);
        tl.to("#sh" + n + "e", { clipPath: "inset(0% 0% 0% 0%)", duration: 0.3, ease: "power3.inOut" }, w1);
        tl.to("#sh" + n + "bar", { x: -1930, duration: 0.3, ease: "power3.inOut" }, w1);
        tl.fromTo("#sh" + n + "l2", { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.2, ...IR }, w0);
        tl.to("#sh" + n + "l1", { opacity: 0, duration: 0.15 }, w1);
      }
      if (s.layout === "grid3") s.cells.forEach((c, j) => j > 0 && tl.fromTo("#sh" + n + "c" + j, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.15, ease: "power3.out" }, S(c[1])));
      if (s.layout === "grid4") s.cells.forEach((c, j) => j > 0 && tl.fromTo("#sh" + n + "c" + j, { scale: 0.86, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.18, ease: "power3.out" }, S(c[1])));
      if (s.layout === "card") tl.fromTo("#sh" + n + " .tilt", { y: 60, scale: 0.94, rotation: s.rot * 2 }, { y: 0, scale: 1, rotation: s.rot, duration: 0.3, ease: "power3.out" }, a);
      const mv = { zoomin: [1.0, 1.42, 0, 0], push: [1.0, 1.09, 0, 0], pull: [1.12, 1.0, 0, 0], panl: [1.12, 1.12, 2.5, -2.5], panr: [1.12, 1.12, -2.5, 2.5], none: [1.05, 1.05, 0, 0] }[s.move];
      tl.fromTo(cam, { scale: mv[0], xPercent: mv[2] }, { scale: mv[1], xPercent: mv[3], duration: d, ease: "none", ...IR }, a);
      s.punch.forEach((p) => { tl.set(sh, { scale: 1.14 }, S(p)); });
      if (s.punch.length) tl.set(sh, { scale: 1 }, S(s.t1));
      if (s.grade === "bw2warm") tl.to(v, { filter: "grayscale(0) sepia(0.22) saturate(1.18) contrast(1.06)", duration: 0.25 }, a + d * 0.45);
      if (s.grade === "warm2bw") tl.to(v, { filter: "grayscale(1) sepia(0) saturate(1) contrast(1.18)", duration: 0.25 }, a + d * 0.5);
    });

    // ---------- graphic scenes ----------
    PLAN.scenes.forEach((s, k) => {
      const g = (x) => $("g" + k + x), inner = g("i"), a = S(s.t0), d = s.t1 - s.t0;
      const push = (from = 1.0, to = 1.07, origin = "50% 50%") => { tl.set(inner, { transformOrigin: origin }, 0); tl.fromTo(inner, { scale: from }, { scale: to, duration: d, ease: "none", ...IR }, a); };
      const flip = (pid, j, t) => {
        tl.to(`#${pid}-v${j}`, { y: -48, duration: 0.07, ease: "power4.in" }, S(t) - 0.07);
        tl.set(`#${pid}-v${j}`, { background: "linear-gradient(180deg,#FF6A80 0%,#E31737 55%,#8E0A20 100%)", boxShadow: "0 0 26px rgba(227,23,55,0.7), inset 0 1px 0 #ffd0d8" }, S(t));
        tl.set(`#${pid}-l${j}`, { background: "#FF2A47", boxShadow: "0 0 14px 4px rgba(255,42,71,0.85), 0 0 40px 10px rgba(227,23,55,0.45)" }, S(t));
        tl.set(`#${pid}-s${j} .lab`, { color: "#fff" }, S(t));
        tl.fromTo(`#${pid}`, { y: 7 }, { y: 0, duration: 0.25, ease: "power2.out", ...IR }, S(t));
      };
      switch (s.kind) {
        case "collage":
          push(1.0, 1.06);
          s.pics.forEach((p, j) => {
            const fromX = [-1300, 1300, 0, 1300, -1300][j % 5], fromY = [0, -200, 1100, 300, 600][j % 5], rot = [-7, 5, -3, 8, 4][j % 5] + (s.pics.length === 4 ? [1, -1, 8, -13][j] : 0);
            tl.fromTo(g("p" + j), { x: fromX, y: fromY, rotation: rot + 25 }, { x: 0, y: 0, rotation: rot, duration: 0.34, ease: "power3.out" }, S(s.times[j]) - 0.12);
          });
          break;
        case "panel":
          push(1.25, 1.5, "50% 50%");
          tl.fromTo(g("w"), { opacity: 0.6, y: 50, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "power3.out" }, S(s.appear));
          [0, 1, 2].forEach((j) => tl.fromTo(`#g${k}pn-l${j}`, { opacity: 0.3 }, { opacity: 1, duration: 0.06, ...IR }, S(s.appear) + 0.25 + j * 0.12));
          (s.flips || []).forEach((t, j) => flip(`g${k}pn`, j, t));
          break;
        case "wall":
          push(1.0, 1.1);
          for (let j = 0; j < s.pics.length; j++) tl.fromTo(g("t" + j), { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1, duration: 0.18, ease: "power2.out" }, a + j * 0.025);
          s.flips.forEach((t, j) => [j * 2, j * 2 + 1].forEach((x) => { if (x < s.pics.length) tl.to(`#g${k}t${x} img`, { filter: "grayscale(0) brightness(1) contrast(1.05)", duration: 0.12 }, S(t)); }));
          break;
        case "chapter":
          push(1.0, 1.08);
          tl.fromTo(g("n"), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.2, ease: "power3.out" }, S(s.tn));
          tl.fromTo(g("t"), { opacity: 0, scale: 1.25, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.22, ease: "power3.out" }, S(s.at));
          tl.fromTo(g("w"), { opacity: 0, y: 60, scale: 0.72 }, { opacity: 1, y: 0, scale: 0.72, duration: 0.3, ease: "power3.out" }, a + 0.05);
          flip(`g${k}pn`, s.flip, s.at);
          tl.fromTo(`#g${k} .glow`, { opacity: 1.6 }, { opacity: 1, duration: 0.5, ...IR }, S(s.at));
          flash(s.at, 0.35, 2);
          break;
        case "retention": {
          push(1.0, 1.1, "30% 45%");
          const L = 1500, rl = g("RL");
          tl.set(rl, { strokeDasharray: L, strokeDashoffset: L }, 0);
          tl.fromTo(rl, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: 1.4, ease: "power2.out", ...IR }, a + 0.15);
          tl.fromTo(g("RZ"), { attr: { width: 0 } }, { attr: { width: 200 }, duration: 0.5, ease: "power2.out" }, a + 0.8);
          tl.fromTo(g("RD"), { opacity: 0, scale: 0, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, duration: 0.2, ease: "back.out(3)" }, a + 0.75);
          tl.fromTo(g("RN"), { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.3 }, a + 1.0);
          tl.fromTo(`#g${k} .card`, { rotationX: 18, y: 60, transformPerspective: 1600 }, { rotationX: 0, y: 0, duration: 0.5, ease: "power3.out" }, a);
          break; }
        case "namecard":
          push(1.0, 1.08);
          tl.fromTo(g("p"), { rotation: s.rot + 14, scale: 1.35, y: -120, opacity: 0 }, { rotation: s.rot, scale: 1, y: 0, opacity: 1, duration: 0.26, ease: "power3.out" }, a);
          tl.fromTo(`#g${k} .nbg`, { scale: 1.0 }, { scale: 1.12, duration: d, ease: "none", ...IR }, a);
          break;
        case "doc": {
          tl.set(inner, { transformOrigin: "50% 60%" }, 0);
          tl.fromTo(inner, { scale: 0.94 }, { scale: 1.42, duration: d, ease: "sine.inOut", ...IR }, a);
          tl.fromTo(g("pg"), { rotation: -5, y: 160 }, { rotation: -1.2, y: 0, duration: 0.5, ease: "power3.out" }, a);
          tl.fromTo(g("dt"), { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.85, ease: "steps(16)" }, a + 0.06);
          const hl = s.hl;
          for (let j = 0; j < hl.length - 1; j++) {
            tl.set(g("h" + j), { scaleX: 0 }, 0);
            tl.fromTo(g("h" + j), { scaleX: 0 }, { scaleX: 1, duration: Math.max(0.08, hl[j + 1] - hl[j]), ease: "none", ...IR }, S(hl[j]));
          }
          break; }
        case "budget":
          push(1.0, 1.12);
          for (let j = 0; j < 7; j++) {
            tl.fromTo(g("d" + j), { yPercent: 0 }, { yPercent: -(60 + j * 3), duration: s.strike - s.t0 + 0.2, ease: "power1.out", ...IR }, a);
          }
          tl.fromTo(`#g${k} .money`, { filter: "blur(3px)" }, { filter: "blur(0px)", duration: s.strike - s.t0, ease: "power2.in", ...IR }, a);
          tl.set(g("x"), { scaleX: 0 }, 0);
          tl.fromTo(g("x"), { scaleX: 0 }, { scaleX: 1, duration: 0.14, ease: "power3.out", ...IR }, S(s.strike));
          break;
        case "minute": {
          push(1.0, 1.1);
          const L = 2 * Math.PI * 270, r = g("r"), m = g("m"), o = { v: 0 };
          tl.set(r, { strokeDasharray: L, strokeDashoffset: L }, 0);
          tl.fromTo(r, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: d - 0.15, ease: "power1.inOut", ...IR }, a);
          tl.fromTo(o, { v: 0 }, { v: 60, duration: d - 0.15, ease: "power1.inOut", ...IR, onUpdate: () => { const v = Math.round(o.v); m.textContent = v >= 60 ? "1:00" : "0:" + String(v).padStart(2, "0"); } }, a);
          break; }
        case "silence":
          push(1.0, 1.15);
          tl.set(g("fl"), { opacity: 0 }, 0);
          tl.fromTo(g("wv"), { scaleY: 1, transformOrigin: "50% 50%" }, { scaleY: 0.85, duration: s.flat - s.t0, ease: "sine.inOut", ...IR }, a);
          tl.to(g("wv"), { scaleY: 0.01, opacity: 0.2, duration: 0.18, ease: "power3.in" }, S(s.flat));
          tl.fromTo(g("fl"), { opacity: 0 }, { opacity: 1, duration: 0.06, ...IR }, S(s.flat) + 0.12);
          break;
        case "timeline": {
          push(1.0, 1.08, "40% 50%");
          tl.fromTo(g("ph"), { x: 0 }, { x: 1250, duration: d, ease: "none", ...IR }, a);
          const tc = g("tc"), o = { v: 14 * 24 + 6 };
          tl.fromTo(o, { v: 14 * 24 + 6 }, { v: 21 * 24 + 2, duration: d, ease: "none", ...IR, onUpdate: () => { const f = Math.round(o.v); tc.textContent = "00:00:" + String(Math.floor(f / 24)).padStart(2, "0") + ":" + String(f % 24).padStart(2, "0"); } }, a);
          ["v", "a"].forEach((r) => {
            const segs = [0, 1, 2, 3, 4, 5].map((j) => g(r + j)), wpx = segs.map((e) => e.offsetWidth + 4);
            [[1, s.cuts[0]], [3, s.cuts[1]]].filter((x) => x[1] !== undefined).forEach(([j, t]) => {
              tl.fromTo(segs[j], { opacity: 1 }, { opacity: 0.25, duration: 0.05, yoyo: true, repeat: 1, ...IR }, S(t) - 0.12);
              tl.set(segs[j], { transformOrigin: "0% 50%" }, 0);
              tl.to(segs[j], { scaleX: 0, duration: 0.22, ease: "power3.inOut" }, S(t));
              for (let m = j + 1; m < 6; m++) tl.to(segs[m], { x: "-=" + wpx[j], duration: 0.22, ease: "power3.inOut" }, S(t));
            });
          });
          break; }
        case "calendar": {
          push(1.0, 1.06);
          const n = 40, span = s.t365 - s.t0 - 0.1;
          for (let j = 0; j < n; j++) tl.fromTo(g("c" + j), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.12, ease: "back.out(2)" }, a + 0.05 + (j / n) * span);
          const day = g("day"), o = { v: 1 };
          tl.fromTo(o, { v: 1 }, { v: 366, duration: span + 0.05, ease: "power1.in", ...IR, onUpdate: () => { const v = Math.floor(o.v); day.textContent = v >= 366 ? "DAY 365+" : "DAY " + String(v).padStart(3, "0"); } }, a + 0.05);
          break; }
        case "genre":
          tl.fromTo(g("gw"), { scale: 1.55 }, { scale: 1.0, duration: d, ease: "power2.out", ...IR }, a);
          break;
        case "grid50": {
          push(1.0, 1.05);
          tl.fromTo(g("one"), { scale: 1 }, { scale: 1.06, duration: s.burst - s.t0, ease: "none", ...IR }, a);
          tl.to(g("one"), { scale: 0.12, opacity: 0, duration: 0.14, ease: "power3.in" }, S(s.burst) - 0.04);
          const tw = 169, th = 160;
          for (let j = 0; j < 50; j++) {
            const c = j % 10, r = Math.floor(j / 10), cx = 70 + c * (tw + 10) + tw / 2, cy = 120 + r * (th + 10) + th / 2;
            const dist = Math.hypot(cx - 960, cy - 540);
            tl.fromTo(g("t" + j), { x: 960 - cx, y: 540 - cy, scale: 0.2, opacity: 0 }, { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.3, ease: "power3.out" }, S(s.burst) + dist / 1100 * 0.25);
          }
          tl.fromTo(`#g${k} .g5`, { scale: 1 }, { scale: 1.04, duration: 0.12, yoyo: true, repeat: 1, ...IR }, S(s.second));
          tl.fromTo(g("cnt"), { opacity: 0 }, { opacity: 1, duration: 0.2 }, S(s.second));
          break; }
        case "split": {
          push(1.0, 1.06);
          tl.fromTo(g("wd"), { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: "power3.out" }, a);
          tl.to(g("wd"), { scale: 1.08, opacity: 0, duration: 0.18, ease: "power2.in" }, S(s.split));
          for (let j = 0; j < 9; j++) {
            const fx = (j - 4) * 205, fy = j % 2 ? 46 : -46, early = j >= 3 && j <= 5;
            const t = early ? s.split : s.more + Math.abs(j - 4) * 0.05;
            const from = early ? { x: (j - 4) * 120, y: 0, scale: 0.95, opacity: 0, rotation: 0 } : { x: fx > 0 ? 1500 : -1500, y: fy * 3, scale: 0.6, opacity: 0, rotation: fx > 0 ? 18 : -18 };
            tl.fromTo(g("f" + j), from, { x: fx, y: fy, scale: 0.72, opacity: 1, rotation: (j - 4) * 1.5, duration: 0.32, ease: "power3.out" }, S(t));
          }
          tl.fromTo(g("pl"), { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.3 }, S(s.plat));
          tl.fromTo(g("fr"), { x: 0 }, { x: -40, duration: s.t1 - s.split, ease: "none", ...IR }, S(s.split));
          break; }
        case "glass": {
          const cv = g("c");
          if (cv && window.POWERGlass) {
            const G8 = window.POWERGlass(cv, { imgA: g("a"), imgB: g("b"), box: [960, 380, 440], form0: s.form0, form1: s.form1, set1: s.set1, sw0: s.sw0, sw1: s.sw1, bgFade0: s.bgFade0, bgFade1: s.bgFade1 });
            const pr = { v: 0 }; if (G8) { G8.draw(0); tl.fromTo(pr, { v: 0 }, { v: d, duration: d, ease: "none", ...IR, onUpdate: () => G8.draw(pr.v) }, a); }
          } else if (g("sw")) tl.fromTo(g("sw"), { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ease: "elastic.out(1,0.5)", ...IR }, a + s.form0);
          tl.set(g("wm"), { opacity: 0 }, 0);
          tl.fromTo(g("wm"), { opacity: 0, y: 24, scale: 1.08 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out", ...IR }, a + s.wm);
          break; }
        case "still":
          tl.fromTo(g("s"), { scale: 1.0 }, { scale: 1.035, duration: d, ease: "none", ...IR }, a);
          break;
        case "endcard": {
          const pm = g("pm"), seq = [0, 0.7, 0.1, 0.9, 0.25, 1];
          tl.set(pm, { opacity: 0 }, 0);
          seq.forEach((o, j) => tl.set(pm, { opacity: o }, a + 0.22 + j * F));
          tl.fromTo(pm, { scale: 0.9 }, { scale: 1.0, duration: d, ease: "power2.out", ...IR }, a);
          const DOT = PLAN.dot || ["#3a0b13", "#E31737"];
          tl.set(g("dot"), { attr: { fill: DOT[0] } }, 0);
          tl.set(g("dot"), { attr: { fill: DOT[1] } }, S(s.on));
          tl.fromTo(g("dot"), { filter: "drop-shadow(0 0 0px #E31737)" }, { filter: "drop-shadow(0 0 6px #FF2A47)", duration: 0.3, ...IR }, S(s.on));
          tl.fromTo(g("eg"), { opacity: 0 }, { opacity: 1, duration: 0.6, ...IR }, S(s.on));
          tl.fromTo(g("wm"), { opacity: 0, scale: 1.12, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.7, ease: "power3.out" }, a + 0.4);
          tl.fromTo(g("sv"), { opacity: 0 }, { opacity: 1, duration: 0.5 }, a + 0.75);
          break; }
      }
    });

    // ---------- overlays ----------
    PLAN.overlays.forEach((o, k) => {
      const g = (x) => $("o" + k + x), a = S(o.t0), d = o.t1 - o.t0;
      switch (o.kind) {
        case "counter":
          for (let j = 0; j < 7; j++) tl.fromTo(g("d" + j), { yPercent: 0 }, { yPercent: -(40 + j * 7), duration: d, ease: "power1.in", ...IR }, a);
          for (let j = 0; j < 5; j++) tl.fromTo(g("p" + j), { scale: 0, rotation: (j % 2 ? 1 : -1) * 30, opacity: 0 }, { scale: 1, rotation: [-8, 7, 6, -6, 3][j], opacity: 1, duration: 0.2, ease: "back.out(2)" }, S(6.72) + j * 0.06);
          tl.fromTo("#shots", { x: -18, y: 10 }, { x: 0, y: 0, duration: 0.35, ease: "elastic.out(1,0.3)", ...IR }, S(6.72));
          flash(6.72, 0.9, 3);
          break;
        case "stopwatch": {
          const L = 2 * Math.PI * 180, r = g("r"), t = g("t");
          tl.set(r, { strokeDasharray: L, strokeDashoffset: L }, 0);
          tl.fromTo(r, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: d, ease: "none", ...IR }, a);
          tl.set(t, { textContent: "0:00" }, 0); tl.set(t, { textContent: "0:01" }, S(o.tick));
          tl.fromTo(t, { scale: 1.2 }, { scale: 1, duration: 0.2, ...IR }, S(o.tick));
          break; }
        case "longbar":
          tl.fromTo(g("b"), { scaleX: 0 }, { scaleX: 1, duration: d, ease: "none", ...IR }, a);
          break;
        case "floaters":
          for (let j = 0; j < 18; j++) {
            const t0 = S(o.start) + j * 0.12 - 0.1;
            tl.fromTo(g("f" + j), { y: 240, opacity: 0, scale: 0.7 }, { y: -160, opacity: 1, scale: 1, duration: 1.6, ease: "power1.out" }, t0);
          }
          break;
        case "panelglow":
          tl.fromTo(g("w"), { opacity: 0, y: 40, scale: 0.5 }, { opacity: 1, y: 0, scale: 0.5, duration: 0.4, ...IR }, a + 0.05);
          o.times.forEach((t, j) => {
            const pid = `o${k}pn`;
            tl.to(`#${pid}-v${j}`, { y: -48, duration: 0.07 }, S(t) - 0.07);
            tl.set(`#${pid}-v${j}`, { background: "linear-gradient(180deg,#FF6A80 0%,#E31737 55%,#8E0A20 100%)" }, S(t));
            tl.set(`#${pid}-l${j}`, { background: "#FF2A47", boxShadow: "0 0 14px 4px rgba(255,42,71,0.85), 0 0 40px 10px rgba(227,23,55,0.45)" }, S(t));
            tl.set(`#${pid}-s${j} .lab`, { color: "#fff" }, S(t));
          });
          break;
        case "clock":
          for (let t = 0; t < d; t += 0.5) tl.set(g("dot"), { opacity: Math.round(t * 2) % 2 ? 0.15 : 1 }, a + t);
          break;
        case "racer": {
          const L = 2 * Math.PI * 180, r = g("r"), tx = g("t"), pr = { v: 0 };
          tl.fromTo(`#o${k} .rc8`, { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.22, ease: "back.out(2)", ...IR }, a);
          tl.set(r, { strokeDasharray: L, strokeDashoffset: L }, 0);
          tl.fromTo(r, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: d - 0.1, ease: "power1.in", ...IR }, a);
          tl.fromTo(pr, { v: 0 }, { v: 60, duration: d - 0.1, ease: "power1.in", ...IR, onUpdate: () => { tx.textContent = String(Math.floor(pr.v)); } }, a);
          break; }
        case "years":
          o.ticks.forEach(([t, y], j) => { tl.set(g("y"), { textContent: y }, S(t)); tl.fromTo(g("y"), { scale: 1.35, opacity: j ? 1 : 0 }, { scale: 1, opacity: 1, duration: 0.14, ease: "power3.out", ...IR }, S(t)); });
          break;
        case "strip":
          tl.fromTo(g("s"), { x: 0 }, { x: -6200, duration: d, ease: "power3.in", ...IR }, a);
          break;
        case "chapter":
          tl.fromTo(g("n"), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.18, ease: "power3.out" }, S(o.tn));
          tl.fromTo(g("t"), { opacity: 0, scale: 1.2, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)", duration: 0.22, ease: "power3.out" }, S(o.at));
          break;
        case "player": {
          const tm = g("tm"), bar = g("b"), pr = { v: 0 };
          if (PLAN.v83) { const ch = `#o${k} .pchrome`; tl.set(ch, { transformOrigin: "332px 294px" }, 0);
            tl.fromTo(ch, { scale: 0.22 }, { scale: 1, duration: 0.32, ease: "back.out(1.7)", ...IR }, a); tl.to(ch, { scale: 1.08, duration: d - 0.62, ease: "none" }, a + 0.32);
            tl.to(ch, { scale: 2.6, opacity: 0, duration: 0.28, ease: "power3.in" }, a + d - 0.3); }
          tl.set(bar, { scaleX: 0 }, 0);
          tl.fromTo(pr, { v: 0 }, { v: d, duration: d, ease: "none", ...IR, onUpdate: () => { const v = Math.floor(pr.v); tm.textContent = "0:" + String(v).padStart(2, "0") + " / 0:19"; } }, a);
          tl.fromTo(bar, { scaleX: 0 }, { scaleX: d / 19, duration: d, ease: "none", ...IR }, a);
          break; }
        case "hud":
          tl.fromTo(g("hud"), { opacity: 0 }, { opacity: 0.9, duration: 0.3, ...IR }, a + 1.7);
          o.flips.forEach((t, j) => {
            tl.set(`#o${k}h${j} i`, { background: "#E31737", boxShadow: "0 0 12px rgba(227,23,55,0.8)" }, S(t));
            tl.set(`#o${k}h${j} b`, { x: 14, background: "#fff" }, S(t));
            tl.set(`#o${k}h${j} span`, { color: "#fff" }, S(t));
          });
          PLAN.scenes.forEach((s) => { if (["chapter", "panel", "namecard", "endcard"].includes(s.kind) && s.t0 >= o.t0) { tl.set(g("hud"), { opacity: 0 }, S(s.t0)); tl.set(g("hud"), { opacity: 0.9 }, S(s.t1)); } });
          break;
      }
    });

    // ---------- captions: every word on the frame nearest its VO start ----------
    document.querySelectorAll(".ch .bigrow").forEach((row) => {
      const w = row.scrollWidth, maxW = 1560;
      const ws = row.querySelectorAll(".w"); const fs0 = parseFloat(getComputedStyle(ws[0]).fontSize);
      const fs = Math.min(560, fs0 * maxW / Math.max(1, w));
      ws.forEach((x) => { x.style.fontSize = fs.toFixed(1) + "px"; });
    });
    // v8.2: a caption word may never be visible before its spoken onset -> it appears on the first frame AT/AFTER the onset (ceil)
    const SC = PLAN.capCeil ? (t) => Math.max(0, Math.ceil(t * 24 - 1e-6) / 24 - 0.002) : S;
    PLAN.chunks.forEach((c, ci) => {
      const el = $("c" + ci);
      tl.set(el, { opacity: 1 }, SC(c.t0)); tl.set(el, { opacity: 0 }, SC(c.t1));
      c.words.forEach((w) => {
        const e = $("w" + w.i), big = w.role === "B" || w.role === "S";
        tl.set(e, { opacity: 1 }, SC(w.t0));
        tl.fromTo(e, { scale: big ? 1.07 : 1.1 }, { scale: 1, duration: (big ? 5 : 3) * F, ease: "power2.out", ...IR }, SC(w.t0));
      });
      if (c.strike !== undefined) { tl.set("#x" + ci, { scaleX: 0 }, 0); tl.fromTo("#x" + ci, { scaleX: 0 }, { scaleX: 1, duration: 0.14, ease: "power3.out", ...IR }, S(c.strike)); }
    });
    if (PLAN.v83) PLAN.shots.forEach((s, n) => { if (["feed", "player", "phone"].includes(s.layout)) for (let r = 0; r < 4; r++) tl.fromTo("#sh" + n + "w" + r, { x: r % 2 ? -700 : 0 }, { x: r % 2 ? 0 : -700, duration: s.t1 - s.t0, ease: "none", ...IR }, S(s.t0)); });
    // ---------- v8 film devices: gate weave + projector flicker, light leaks, film burns, evolving aspect (sprocket matte) ----------
    if (PLAN.v8) {
      let sd = 97; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
      (PLAN.weave || []).forEach(([a0, a1]) => {
        for (let t = Q(a0); t < a1; t += F) {
          tl.set("#shots", { x: (rnd() - 0.5) * 5, y: (rnd() - 0.5) * 6 }, Math.max(0, t - 0.002));   // never a negative position (GSAP would shift every child)
          tl.set("#flick", { opacity: rnd() * 0.09 }, Math.max(0, t - 0.002));
        }
        tl.set("#shots", { x: 0, y: 0 }, S(a1)); tl.set("#flick", { opacity: 0 }, S(a1));
      });
      (PLAN.leaks || []).forEach((t, j) => {
        tl.fromTo("#leak", { opacity: 0, x: j % 2 ? 260 : -260 }, { opacity: 0.85, x: 0, duration: 0.22, ease: "power2.out", ...IR }, S(t) - 0.05);
        tl.to("#leak", { opacity: 0, x: j % 2 ? -200 : 200, duration: 0.55, ease: "power2.in" }, S(t) + 0.18);
      });
      (PLAN.burns || []).forEach((t) => { tl.fromTo("#burn", { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.35, duration: 5 * F, ease: "power2.out", ...IR }, S(t) - 3 * F); tl.to("#burn", { opacity: 0, duration: 8 * F }, S(t) + 2 * F); });
      const asp = PLAN.aspect || [[0, 1.3333]];
      const sx = (r) => Math.max(0, Math.min(1, (1.7778 - r) / (1.7778 - 1.3333)));
      tl.set(["#mbl", "#mbr"], { scaleX: sx(asp[0][1]) }, 0);
      for (let k = 1; k < asp.length; k++) tl.fromTo(["#mbl", "#mbr"], { scaleX: sx(asp[k - 1][1]) }, { scaleX: sx(asp[k][1]), duration: Math.max(F, asp[k][0] - asp[k - 1][0]), ease: "power2.inOut", ...IR }, S(asp[k - 1][0]));
    }
    window.__timelines["main"] = tl;
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
})();
