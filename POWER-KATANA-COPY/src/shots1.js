// Shots 0 - 25 s. Beat timing follows the placed POWER VO (src/words.js); designs are POWER's own.
(function () {
  const { C, F, T, tf, slam, P, out, out3, io, back, lerp, el, css, wt, hit } = K;

  // 0.0 - 0.8  ignition: red core + speed lines on near-black
  K.shot(0, K.L[0], "#07080C", (r) => {
    const sp = K.speed(r, 46, "rgba(255,255,255,0.55)");
    const core = el("div", "position:absolute;left:960px;top:540px;width:60px;height:60px;margin:-30px;border-radius:50%;background:radial-gradient(circle,#fff 0%,#FF2232 35%,rgba(255,34,50,0) 70%)", r);
    return (t) => { sp.upd(t, P(t, 0.15, 0.4)); const s = 0.4 + out(P(t, 0, K.L[0])) * 3 + Math.sin(t * 40) * 0.15; css(core, "transform", `scale(${s.toFixed(3)})`); };
  });

  // 0.8 - 3.56  NO / FUCKING / WAY.
  K.shot(K.L[0], K.L[1], C.k, (r) => {
    const bgW = el("div", `position:absolute;inset:0;background:${C.w};opacity:0`, r);
    const glow = K.glow(r, "255,30,45", 0.5);
    const no = T(r, "NO", { size: 560, color: "#fff", css: "text-shadow:0 0 40px rgba(255,40,60,.8)" });
    const fk = T(r, "FUCKING", { size: 300, color: C.r, ls: -0.01 });
    const way = T(r, 'WAY<span style="color:#FF2232">.</span>', { size: 420, color: C.k });
    const no2 = T(r, "NO", { size: 300, color: C.k, y: 300 });
    const fk2 = T(r, "FUCKING", { size: 190, color: C.r, y: 540, css: "font-family:'Anton';letter-spacing:0.04em" });
    const way2 = T(r, 'WAY<span style="color:#FF2232">.</span>', { size: 300, color: C.k, y: 790 });
    const t1 = wt("No"), t2 = wt("fucking"), t3 = wt("way!", K.L[0]);
    hit(t1, 18, 12); hit(t2, 14, 12, 0.5); hit(t3, 16, 10); hit(t3 + 0.55, 10, 8);
    return (t) => {
      const ph = t < t2 ? 0 : t < t3 ? 1 : t < t3 + 0.55 ? 2 : 3;
      css(bgW, "opacity", ph >= 2 ? "1" : "0"); css(glow, "opacity", ph < 2 ? "1" : "0");
      css(r, "background", ph === 1 ? C.r : C.k);
      if (ph === 0) slam(no, t, t1, { from: 1.6, st: {} }); else css(no, "opacity", "0");
      if (ph === 1) { slam(fk, t, t2, { from: 0.5, blur: 20, sx: 1 + 0.25 * (1 - out(P(t, t2, t2 + 0.3))) }); css(fk, "color", "#0A0A0A"); } else css(fk, "opacity", "0");
      if (ph === 2) slam(way, t, t3, { from: 2.2, x: 960 + (1 - out(P(t, t3, t3 + 0.2))) * 300 }); else css(way, "opacity", "0");
      if (ph === 3) {
        const t4 = t3 + 0.55, ex = P(t, K.L[1] - 0.3, K.L[1]);
        [no2, fk2, way2].forEach((e, i) => slam(e, t, t4 + i * 0.05, { from: 0.6, blur: 8, s: 1 + io(ex) * 1.8, y: e._y + (e._y - 540) * io(ex) * 0.9 }));
        if (ex > 0) [no2, fk2, way2].forEach((e) => css(e, "filter", `blur(${(ex * 18).toFixed(1)}px)`));
      } else [no2, fk2, way2].forEach((e) => css(e, "opacity", "0"));
    };
  });

  // 3.56 - 5.42  OKAY, (red) -> OKAY. (black, red dot) -> whip out
  K.shot(K.L[1], K.L[2], C.r, (r) => {
    const a = T(r, "OKAY,", { size: 330, color: C.k });
    const dk = el("div", `position:absolute;inset:0;background:${C.k};opacity:0`, r);
    K.glow(dk, "255,30,45", 0.35);
    const b = T(dk, 'OKAY<span style="color:#FF2232">.</span>', { size: 330, color: "#fff" });
    const t1 = wt("Okay,"), t2 = wt("okay,", t1 + 0.1);
    hit(t1, 14, 10); hit(t2, 14, 12);
    return (t) => {
      css(dk, "opacity", t >= t2 ? "1" : "0");
      if (t < t2) slam(a, t, t1, { from: 1.5, x: 960 - (t - t1) * 40 }); else css(a, "opacity", "0");
      if (t >= t2) { const w = P(t, K.L[2] - 0.22, K.L[2]); slam(b, t, t2, { from: 1.4, x: 960 - io(w) * 1400, sx: 1 + w * 1.5, st: {} }); if (w > 0) css(b, "filter", `blur(${(w * 30).toFixed(1)}px)`); }
    };
  });

  // 5.42 - 10.36  LIKE, CAN YOU BELIEVE / THAT I / DID NOT / EVEN TOUCH / AN EDITING APP (+ editor panel) / FOR THIS VIDEO?
  K.shot(K.L[2], K.L[3], C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.25);
    const bk = K.bokeh(r, 10, 3);
    const like = T(r, "LIKE,", { size: 300, color: "#fff" });
    const can = T(r, "CAN", { size: 290, color: "#fff", y: 300 }), you = T(r, "YOU", { size: 290, color: "#fff", y: 560 }), bel = T(r, "BELIEVE", { size: 210, color: C.r, y: 800 });
    const that = T(r, "THAT", { size: 260, color: "transparent", y: 300, css: "-webkit-text-stroke:5px #fff" }), I = T(r, "I", { size: 420, color: "#fff", y: 640 });
    const did = T(r, "DID", { size: 300, color: "#fff", y: 330 }), not = T(r, "NOT", { size: 360, color: C.r, y: 690 });
    const even = T(r, "EVEN", { size: 220, color: "#fff", y: 350 }), touch = T(r, "TOUCH", { size: 330, color: "#fff", y: 650, css: "text-shadow:10px 10px 0 #FF2232" });
    // editor panel
    const pan = el("div", "position:absolute;left:560px;top:330px;width:800px;height:470px;background:#F3F3F5;border-radius:18px;box-shadow:0 30px 80px rgba(0,0,0,.6);opacity:0;overflow:hidden", r);
    el("div", `height:46px;border-bottom:2px solid #ddd;font:600 20px ${F.M};color:#333;display:flex;align-items:center;justify-content:center`, pan, "After Effects");
    const rows = ["Text 1", "Shape 1", "Shape 2", "Camera", "Null 1"];
    rows.forEach((n, i) => {
      const y = 76 + i * 76;
      el("div", `position:absolute;left:26px;top:${y}px;font:500 17px ${F.M};color:#555`, pan, (i === 1 || i === 2 ? '<span style="color:#FF2232">●</span> ' : "● ") + n);
      el("div", `position:absolute;left:190px;top:${y + 10}px;width:${560}px;height:4px;background:#ddd`, pan);
      const bx = 230 + K.hash(i * 9) * 160, bw = 180 + K.hash(i * 4) * 200;
      el("div", `position:absolute;left:${bx}px;top:${y + 2}px;width:${bw}px;height:20px;border-radius:5px;background:${i === 1 ? "#F08A4B" : i === 2 ? "#FF2232" : "#c9c9cd"}`, pan);
      [bx, bx + bw].forEach((k) => el("div", `position:absolute;left:${k - 8}px;top:${y + 4}px;width:16px;height:16px;background:#111;transform:rotate(45deg)`, pan));
    });
    const head = el("div", "position:absolute;left:300px;top:46px;width:3px;height:430px;background:#FF2232", pan);
    const cur = el("div", "position:absolute;left:0;top:0;opacity:0", r, `<svg width="70" height="90" viewBox="0 0 24 30"><path d="M2 2 L2 24 L8 18 L12 28 L16 26 L12 16 L20 16 Z" fill="#fff" stroke="#000" stroke-width="1.6"/></svg>`);
    const hd = T(r, "AN EDITING APP", { size: 120, color: "#fff", y: 210 });
    const ftv = T(r, 'FOR THIS <span style="color:#FF2232">VIDEO?</span>', { size: 120, color: "#fff", y: 210 });
    const slash = el("div", "position:absolute;left:300px;top:540px;width:1400px;height:22px;background:#FF2232;box-shadow:0 0 40px #FF2232;transform-origin:0 50%;opacity:0", r);
    const T0 = wt("like,"), tc = wt("can"), ty = wt("you", tc), tb = wt("believe"), tt = wt("that", tb), ti = wt("I", tt), td = wt("did"), tn = wt("not"), te = wt("even"), tto = wt("touch"), ta = wt("an", tto), tf2 = wt("for", ta), tv = wt("video?", tf2);
    [T0, tc, tt, td, tn, te, tto, ta, tf2].forEach((x, i) => hit(x, 10 + (i % 3) * 3, 8));
    return (t) => {
      bk(t);
      if (t < tc) slam(like, t, T0, { from: 0.4 }); else css(like, "opacity", "0");
      const g1 = t >= tc && t < tt;
      if (g1) { slam(can, t, tc, { from: 1.6 }); slam(you, t, ty, { from: 1.6 }); slam(bel, t, tb, { from: 0.4, sx: 1 + (1 - out(P(t, tb, tb + 0.3))) * 0.6 }); } else [can, you, bel].forEach((e) => css(e, "opacity", "0"));
      const g2 = t >= tt && t < td;
      if (g2) { slam(that, t, tt, { from: 1.3, y: 300 }); slam(I, t, ti, { from: 2.5 }); } else [that, I].forEach((e) => css(e, "opacity", "0"));
      const g3 = t >= td && t < te;
      if (g3) { slam(did, t, td); slam(not, t, tn, { from: 0.3, blur: 22 }); } else [did, not].forEach((e) => css(e, "opacity", "0"));
      const g4 = t >= te && t < ta;
      if (g4) { slam(even, t, te, { from: 1.4 }); slam(touch, t, tto, { from: 0.5, sx: 1 + (1 - out(P(t, tto, tto + 0.25))) * 0.8, blur: 18 }); } else [even, touch].forEach((e) => css(e, "opacity", "0"));
      const g5 = t >= ta;
      if (g5) {
        const p = out(P(t, ta, ta + 0.35)), ex = io(P(t, K.L[3] - 0.22, K.L[3]));
        css(pan, "opacity", "1");
        css(pan, "transform", `translateY(${((1 - p) * 500 + ex * 0).toFixed(1)}px) perspective(1200px) rotateX(${((1 - p) * 30).toFixed(1)}deg) scale(${(1 + ex * 0.6).toFixed(3)}) rotate(${(ex * -8).toFixed(2)}deg)`);
        css(pan, "filter", ex > 0 ? `blur(${(ex * 16).toFixed(1)}px)` : "none");
        css(head, "transform", `translateX(${(((t - ta) * 260) % 420).toFixed(1)}px)`);
        const cp = out(P(t, ta + 0.3, ta + 0.8)); css(cur, "opacity", "1");
        css(cur, "transform", `translate(${lerp(1560, 1250, cp).toFixed(0)}px,${lerp(900, 640, cp).toFixed(0)}px)`);
        if (t < tf2) slam(hd, t, ta, { from: 0.5 }); else css(hd, "opacity", "0");
        if (t >= tf2) { slam(ftv, t, tf2, { from: 0.5, x: 960 - ex * 400 }); } else css(ftv, "opacity", "0");
        const sp = P(t, tv + 0.08, tv + 0.3);
        css(slash, "opacity", sp > 0 ? "1" : "0"); css(slash, "transform", `rotate(-14deg) scaleX(${out(sp).toFixed(3)})`);
      } else { css(pan, "opacity", "0"); css(cur, "opacity", "0"); css(hd, "opacity", "0"); css(ftv, "opacity", "0"); css(slash, "opacity", "0"); }
    };
  });

  // 10.36 - 13.60  AND BEFORE / YOU / ASK + falling ? shapes ; NO. on red
  K.shot(K.L[3], K.L[4], C.w, (r) => {
    el("div", "", r).className = "dotsd";
    const ab = T(r, "AND BEFORE", { size: 92, color: C.k, x: 120, y: 330, a: "l" });
    const yo = T(r, "YOU", { size: 230, color: C.k, x: 112, y: 510, a: "l" });
    const as = T(r, "ASK", { size: 230, color: C.r, x: 112, y: 730, a: "l" });
    const q = [
      { html: "?", size: 900, col: C.r, x: 1560, y: 520, t: 0, rot: 12 },
      { html: "?", size: 520, col: C.k, x: 1240, y: 700, t: 0.42, rot: -10 },
      { html: "?", size: 300, col: "transparent", x: 1270, y: 300, t: 1.0, rot: 8, css: "-webkit-text-stroke:6px #0A0A0A" },
    ].map((o) => Object.assign(o, { e: T(r, o.html, { size: o.size, color: o.col, x: o.x, y: o.y, css: o.css || "" }) }));
    const red = el("div", `position:absolute;inset:0;background:${C.r};opacity:0`, r);
    const no = T(red, 'NO<span style="color:#fff">.</span>', { size: 560, color: C.k });
    const t1 = wt("And", K.L[3] - 0.05), t2 = wt("you", t1), t3 = wt("ask,"), tu = wt("uh,"), tn = wt("no.", tu);
    hit(t2, 10, 6); hit(t3, 12, 8); hit(tn, 22, 14, 0.4);
    q.forEach((o) => hit(t3 + o.t, 8, 4));
    return (t) => {
      slam(ab, t, t1, { from: 1.2 }); slam(yo, t, t2, { from: 1.5 }); slam(as, t, t3, { from: 1.5 });
      q.forEach((o) => {
        const t0 = t3 + o.t; if (t < t0) { css(o.e, "opacity", "0"); return; }
        const d = t - t0; const fall = Math.min(1, d / 0.32); const yb = o.y - 900 * (1 - fall * fall);
        const bounce = d > 0.32 ? Math.exp(-(d - 0.32) * 7) * Math.sin((d - 0.32) * 26) * 40 : 0;
        tf(o.e, { y: yb - Math.abs(bounce), r: o.rot + bounce * 0.3 + K.noise(t * 2, o.size) * 3 });
      });
      css(red, "opacity", t >= tn ? "1" : "0");
      if (t >= tn) slam(no, t, tn, { from: 2.4, s: 1 + (t - tn) * 0.08 });
    };
  });

  // 13.60 - 16.90  THIS / ISN'T  ->  THIS ISN'T AN AI TEMPLATE + template pipeline -> crushed
  K.shot(K.L[4], K.L[5], C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.3); const bk = K.bokeh(r, 8, 5);
    const th = T(r, "THIS", { size: 330, color: "#fff", y: 330 });
    const isn = T(r, "ISN'T", { size: 330, color: C.r, y: 690, css: "text-shadow:0 0 50px rgba(255,34,50,.7)" });
    const line = el("div", "position:absolute;left:0;top:470px;width:1920px;height:6px;background:#FF2232;box-shadow:0 0 30px #FF2232;transform-origin:50% 50%", r);
    const head = T(r, 'THIS <span style="color:#FF2232">ISN\'T</span> AN <span style="background:#FF2232;padding:0 18px;border-radius:10px">AI TEMPLATE</span>', { size: 92, color: "#fff", y: 150 });
    const card = (x, y, k, t1, t2, red) => {
      const c = el("div", `position:absolute;left:${x}px;top:${y}px;width:300px;height:170px;margin:-85px -150px;border-radius:22px;background:${red ? "linear-gradient(#FF3A48,#D50F1D)" : "#2A2A34"};box-shadow:0 0 ${red ? 60 : 20}px rgba(255,34,50,${red ? 0.7 : 0.25});border:2px solid rgba(255,255,255,.15);opacity:0;padding:26px`, r);
      el("div", `font:700 16px ${F.M};color:${red ? "#fff" : "#9a9aa8"};letter-spacing:.15em`, c, k);
      el("div", `font:400 44px ${F.A};color:#fff;margin-top:14px`, c, t1);
      el("div", `font:500 16px ${F.M};color:${red ? "#ffd0d4" : "#777"};margin-top:6px`, c, t2);
      return c;
    };
    const c1 = card(420, 600, "INPUT", "Template", "drag & drop"), c2 = card(960, 520, "ENGINE", "Auto-edit", "one size fits all", true), c3 = card(1500, 640, "OUTPUT", "Generic", "looks like everyone");
    const svg = el("div", "position:absolute;inset:0", r, `<svg width="1920" height="1080"><path id="w1" d="M570 600 C 700 600 680 520 810 520" stroke="#FF2232" stroke-width="5" fill="none" stroke-dasharray="400" stroke-dashoffset="400"/><path id="w2" d="M1110 520 C 1240 520 1220 640 1350 640" stroke="#FF2232" stroke-width="5" fill="none" stroke-dasharray="400" stroke-dashoffset="400"/></svg>`);
    const w1 = svg.querySelector("#w1"), w2 = svg.querySelector("#w2");
    const X = el("div", "position:absolute;left:960px;top:560px;opacity:0", r, `<svg width="900" height="900" viewBox="-450 -450 900 900" style="position:absolute;left:-450px;top:-450px"><path d="M-330 -330 L330 330 M330 -330 L-330 330" stroke="#FF2232" stroke-width="70" stroke-linecap="square"/></svg>`);
    const flare = el("div", "position:absolute;left:960px;top:540px;width:1700px;height:8px;margin:-4px -850px;background:linear-gradient(90deg,transparent,#FF2232 30%,#fff 50%,#FF2232 70%,transparent);opacity:0", r);
    const t1 = wt("This", K.L[4] - 0.05), t2 = wt("isn't", t1), t3 = wt("some", t2), tai = wt("AI", t3), ttp = wt("template", t3), tdo = wt("doing", t3), ted = wt("edit.", t3);
    hit(t1, 12, 8); hit(t2, 16, 12); hit(t3, 10, 8); hit(ttp, 8, 6); hit(ted + 0.1, 24, 18, 0.3);
    return (t) => {
      bk(t);
      const pA = t < t3;
      if (pA) { slam(th, t, t1, { from: 1.5 }); slam(isn, t, t2, { from: 0.4, blur: 22 }); css(line, "opacity", "1"); css(line, "transform", `scaleX(${out(P(t, t1, t1 + 0.4)).toFixed(3)})`); }
      else { css(th, "opacity", "0"); css(isn, "opacity", "0"); css(line, "opacity", "0"); }
      const crush = P(t, ted + 0.1, ted + 0.45);
      if (!pA) {
        slam(head, t, t3, { from: 1.3, s: 1 - crush * 0.2 });
        [[c1, t3 + 0.05], [c2, tai], [c3, ttp + 0.15]].forEach(([c, a], i) => {
          const p = back(P(t, a, a + 0.35)); css(c, "opacity", t >= a ? String(1 - crush) : "0");
          css(c, "transform", `translateY(${((1 - p) * 120).toFixed(1)}px) scale(${(p * (1 - crush * 0.5)).toFixed(3)}) rotate(${(crush * (i - 1) * 20).toFixed(1)}deg)`);
        });
        w1.setAttribute("stroke-dashoffset", (400 * (1 - P(t, tai - 0.1, tai + 0.3))).toFixed(0));
        w2.setAttribute("stroke-dashoffset", (400 * (1 - P(t, ttp, tdo + 0.2))).toFixed(0));
        css(svg, "opacity", String(1 - crush));
        const xp = P(t, ted + 0.1, ted + 0.25); css(X, "opacity", xp > 0 ? String(1 - P(t, K.L[5] - 0.3, K.L[5] - 0.15)) : "0"); css(X, "transform", `scale(${(1.6 - out(xp) * 0.6).toFixed(3)})`);
        const fp = P(t, K.L[5] - 0.3, K.L[5]); css(flare, "opacity", fp > 0 ? "1" : "0"); css(flare, "transform", `scaleX(${out(fp).toFixed(3)}) scaleY(${(1 + Math.sin(t * 50) * 0.4).toFixed(2)})`);
      } else { [head, c1, c2, c3, X, flare].forEach((e) => css(e, "opacity", "0")); css(svg, "opacity", "0"); }
    };
  });

  // 16.90 - 19.58  THIS IS -> POWER pill
  K.shot(K.L[5], K.L[6], C.r, (r) => {
    const th = T(r, "THIS", { size: 420, color: C.k });
    const is = T(r, "IS", { size: 700, color: C.k });
    const dk = el("div", `position:absolute;inset:0;background:radial-gradient(ellipse 60% 55% at 50% 50%, #5a0710 0%, #0A0A0A 75%);opacity:0`, r);
    const bk = K.bokeh(dk, 14, 9);
    const sp = K.speed(dk, 30, "rgba(255,80,90,0.6)");
    const pill = K.pill(dk, 1);
    const sub = T(dk, "PREMIUM CONTENT PRODUCTION", { f: "M", size: 34, color: "#fff", y: 760, ls: 0.4, css: "font-weight:700" });
    const t1 = wt("This", K.L[5] - 0.05), t2 = wt("is", t1), t3 = wt("power!", t2);
    hit(t1, 12, 8); hit(t2, 18, 14); hit(t3, 26, 20, 0.8);
    return (t) => {
      if (t < t2) slam(th, t, t1, { from: 1.4 }); else css(th, "opacity", "0");
      if (t >= t2 && t < t3) slam(is, t, t2, { from: 2.6, s: 1 + (t - t2) * 0.3 }); else css(is, "opacity", "0");
      css(dk, "opacity", t >= t3 ? "1" : "0");
      if (t >= t3) {
        bk(t); sp.upd(t, 1 - P(t, t3, t3 + 0.8));
        const p = P(t, t3, t3 + 0.3);
        css(pill, "opacity", "1"); css(pill, "transform", `translate(-50%,-50%) scale(${(K.lerp(0.2, 1, back(p)) + (t - t3) * 0.03).toFixed(3)})`);
        slam(sub, t, t3 + 0.45, { from: 0.8, blur: 8 });
      }
    };
  });

  // 19.58 - 24.98  tunnel -> SO, YOU TELL US / WHAT YOU WANT TO SEE + brief card / POWER pill / TURNS THAT INTO / THE VIDEO.
  K.shot(K.L[6], K.L[7], C.w, (r) => {
    const tun = el("div", `position:absolute;inset:0;background:${C.k};overflow:hidden`, r);
    const rings = []; for (let i = 0; i < 9; i++) rings.push(el("div", `position:absolute;left:960px;top:540px;width:1600px;height:900px;margin:-450px -800px;border:10px solid ${i % 2 ? "#FF2232" : "#fff"};border-radius:24px`, tun));
    const so = T(r, "SO,", { size: 300, color: C.k });
    const yt = T(r, 'YOU TELL <span style="color:#FF2232">US</span>', { size: 190, color: C.k });
    const wy = T(r, "WHAT YOU<br>WANT TO<br>SEE", { size: 150, color: "#fff", x: 110, y: 540, a: "l", css: "line-height:1.0" });
    const dkb = el("div", `position:absolute;inset:0;background:${C.k};opacity:0`, r); el("div", "", dkb).className = "dots";
    r.appendChild(wy);
    const card = el("div", `position:absolute;left:1060px;top:300px;width:720px;height:470px;border-radius:26px;background:#F7F7F8;box-shadow:0 30px 90px rgba(0,0,0,.6);padding:34px;opacity:0`, r);
    el("div", `display:flex;align-items:center;gap:14px;font:400 30px ${F.A};color:#111`, card, `<div style="width:46px;height:46px">${K.PMARK(46, "#111", "#FF2232")}</div>POWER brief`);
    el("div", `font:500 22px ${F.M};color:#888;margin-top:26px`, card, "What should we make for you?");
    const ctx = el("div", `font:600 30px ${F.M};color:#111;margin-top:40px;line-height:1.5;white-space:pre-wrap`, card, "");
    el("div", `position:absolute;right:30px;bottom:30px;width:64px;height:64px;border-radius:50%;background:#FF2232;color:#fff;font:700 36px ${F.M};display:flex;align-items:center;justify-content:center`, card, "↑");
    const pillW = el("div", "position:absolute;inset:0;opacity:0", r); const pill = K.pill(pillW, 1.25);
    const strip = el("div", `position:absolute;left:0;top:150px;width:3000px;height:150px;background:#111;opacity:0;display:flex;align-items:center;gap:24px;padding-left:20px`, r);
    for (let i = 0; i < 24; i++) el("div", `width:150px;height:96px;border-radius:10px;background:${i % 3 === 1 ? "#FF2232" : "#2b2b31"};flex:none;display:flex;align-items:center;justify-content:center`, strip, i % 3 === 1 ? '<div style="width:0;height:0;border-left:30px solid #fff;border-top:18px solid transparent;border-bottom:18px solid transparent"></div>' : "");
    const tti = T(r, 'TURNS THAT<br>INTO <span style="color:#FF2232">THE</span>', { size: 110, color: "#fff", x: 110, y: 470, a: "l", css: "line-height:1" });
    const vid = T(r, "VIDEO.", { size: 290, color: "#fff", x: 110, y: 790, a: "l" });
    const player = el("div", `position:absolute;left:1200px;top:340px;width:620px;height:370px;border-radius:20px;background:#F4F4F6;box-shadow:0 20px 70px rgba(0,0,0,.6);opacity:0;overflow:hidden`, r);
    const pshape = el("div", "position:absolute;left:255px;top:110px;width:110px;height:110px;background:#FF2232;border-radius:14px", player);
    el("div", "position:absolute;left:30px;right:30px;bottom:36px;height:6px;background:#ccc;border-radius:3px", player);
    const pbar = el("div", "position:absolute;left:30px;bottom:36px;height:6px;width:0;background:#FF2232;border-radius:3px", player);
    const ts = K.L[6], tso = wt("So", ts), ty = wt("you", tso), tu = wt("us", ty), tw = wt("what", tu), tse = wt("see,", tw), tp = wt("power", tse), ttu = wt("turns", tp), tth = wt("the", ttu), tv = wt("video.", ttu);
    hit(ty, 12, 8); hit(tu, 10, 8); hit(tp, 20, 16, 0.4); hit(ttu, 12, 8); hit(tv, 18, 12);
    const brief = "Launch film for our new product.\nBold. Fast. Premium.";
    return (t) => {
      const tp0 = P(t, ts, ty);
      css(tun, "opacity", t < ty ? "1" : "0");
      rings.forEach((g, i) => { const z = ((i / 9 + (t - ts) * 1.4) % 1); const s = Math.pow(z, 3) * 4 + 0.02; css(g, "transform", `scale(${s.toFixed(4)}) rotate(${((t - ts) * 40 + i * 8).toFixed(1)}deg)`); css(g, "opacity", (Math.min(1, z * 3) * (1 - tp0 * 0.3)).toFixed(3)); });
      if (t >= tso && t < ty) { slam(so, t, tso, { from: 0.3 }); css(so, "color", "#fff"); } else css(so, "opacity", "0");
      if (t >= ty && t < tw) slam(yt, t, ty, { from: 1.4, x: 960 + (t - ty) * -60 }); else css(yt, "opacity", "0");
      const g3 = t >= tw && t < tp;
      css(dkb, "opacity", t >= tw ? "1" : "0");
      if (g3) {
        slam(wy, t, tw, { from: 0.6, x: 110 });
        const cp = out(P(t, tw + 0.15, tw + 0.5)); css(card, "opacity", "1");
        css(card, "transform", `translateX(${((1 - cp) * 900).toFixed(0)}px) rotate(${((1 - cp) * 8).toFixed(1)}deg)`);
        ctx.textContent = brief.slice(0, Math.floor(P(t, tw + 0.4, tp - 0.1) * brief.length));
      } else { css(wy, "opacity", "0"); css(card, "opacity", "0"); }
      const g4 = t >= tp && t < ttu;
      css(pillW, "opacity", g4 ? "1" : "0");
      if (g4) css(pill, "opacity", "1"), css(pill, "transform", `translate(-50%,-50%) scale(${(lerp(2.5, 1, out(P(t, tp, tp + 0.2))) + (t - tp) * 0.2).toFixed(3)})`);
      const g5 = t >= ttu;
      if (g5) {
        css(strip, "opacity", "1"); css(strip, "transform", `translateX(${(-(t - ttu) * 500).toFixed(0)}px)`);
        slam(tti, t, ttu, { from: 0.5, x: 110 });
        slam(vid, t, tv, { from: 1.6, x: 110, sx: 1 });
        const pp = out(P(t, ttu + 0.1, ttu + 0.45)); css(player, "opacity", "1"); css(player, "transform", `translateY(${((1 - pp) * 700).toFixed(0)}px)`);
        const morph = P(t, tth, K.L[7] - 0.3); css(pshape, "transform", `rotate(${(morph * 225).toFixed(1)}deg)`); css(pshape, "borderRadius", `${(14 + 41 * Math.abs(Math.sin(morph * 3.14))).toFixed(0)}px`);
        css(pbar, "width", `${(P(t, ttu, K.L[7]) * 560).toFixed(0)}px`);
        const ex = io(P(t, K.L[7] - 0.22, K.L[7])); css(r, "filter", ex > 0 ? `blur(${(ex * 20).toFixed(1)}px)` : "none");
      } else { [strip, player].forEach((e) => css(e, "opacity", "0")); css(tti, "opacity", "0"); css(vid, "opacity", "0"); css(r, "filter", "none"); }
    };
  });
})();
