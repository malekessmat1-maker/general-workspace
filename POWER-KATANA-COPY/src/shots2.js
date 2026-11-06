// Shots 25 - 56 s
(function () {
  const { C, F, T, tf, slam, P, out, out3, io, back, lerp, el, css, wt, hit, elastic } = K;

  // 24.98 - ~27.5  THAT'S IT. / ALL YOU NEED / IS TO / SEND THE BRIEF:|
  const tB = wt("Make", K.L[8] - 0.05);
  K.shot(K.L[7], tB - 0.2, C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.3); const bk = K.bokeh(r, 9, 11);
    const ti = T(r, "THAT'S IT.", { size: 280, color: "#fff" });
    const al = T(r, "ALL YOU NEED", { size: 150, color: "#fff", y: 260 });
    const is = T(r, "IS TO", { f: "M", size: 60, color: "#fff", y: 400, ls: 0.5, css: "font-weight:500" });
    const se = T(r, 'SEND THE <span style="color:#FF2232">BRIEF:</span>', { size: 210, color: "#fff", y: 620 });
    const caret = el("div", "position:absolute;left:0;top:520px;width:14px;height:200px;background:#fff;opacity:0", r);
    const t1 = wt("That's", K.L[7] - 0.05), t2 = wt("All", t1), t3 = wt("is", t2), t4 = wt("send", t3), t5 = wt("brief.", t4);
    hit(t1, 14, 10); hit(t2, 12, 8); hit(t4, 12, 8); hit(t5, 16, 12);
    return (t) => {
      bk(t);
      if (t < t2) slam(ti, t, t1, { from: 1.5 }); else css(ti, "opacity", "0");
      if (t >= t2) {
        const ex = P(t, tB - 0.45, tB - 0.2);
        slam(al, t, t2, { from: 0.5, x: 960 - io(ex) * 1500 }); slam(is, t, t3, { from: 1, blur: 4 });
        const n = Math.floor(P(t, t4, t5 + 0.15) * 15), full = "SEND THE BRIEF:";
        if (t >= t4) { css(se, "opacity", "1"); se.innerHTML = full.slice(0, 9 > n ? n : 9) + (n > 9 ? '<span style="color:#FF2232">' + full.slice(9, n) + "</span>" : ""); tf(se, { x: 960 - io(ex) * 1500 + (n < 15 ? 0 : 0), blur: ex * 20 }); }
        else css(se, "opacity", "0");
        const w = se.getBoundingClientRect ? 0 : 0;
        css(caret, "opacity", t >= t4 && Math.floor(t * 4) % 2 === 0 ? "1" : "0");
        css(caret, "transform", `translateX(${(960 + n * 49 - 0).toFixed(0)}px)`);
      } else [al, is, se, caret].forEach((e) => css(e, "opacity", "0"));
    };
  });

  // brief box typing: "Make a 15 second cinematic launch video"
  const tK = wt("Kinetic", tB);
  K.shot(tB - 0.2, tK, C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.35); const bk = K.bokeh(r, 10, 13);
    const box = el("div", `position:absolute;left:260px;top:330px;width:1400px;height:420px;border-radius:30px;background:linear-gradient(180deg,#3b3d5c,#272840);border:3px solid rgba(255,255,255,.28);box-shadow:0 30px 120px rgba(0,0,0,.7),0 0 80px rgba(255,34,50,.25);padding:56px 64px`, r);
    el("div", `display:flex;align-items:center;gap:18px;font:400 34px ${F.A};color:#fff;opacity:.9`, box, `<div style="width:54px;height:54px">${K.PMARK(54, "#fff", "#FF2232")}</div>POWER brief`);
    const txt = el("div", `font:600 68px ${F.M};color:#fff;margin-top:50px;line-height:1.35;white-space:normal`, box, "");
    const send = el("div", `position:absolute;right:46px;bottom:46px;width:96px;height:96px;border-radius:22px;background:#FF2232;color:#fff;font:700 52px ${F.M};display:flex;align-items:center;justify-content:center;box-shadow:0 0 40px rgba(255,34,50,.8)`, box, "↵");
    const full = "Make a 15 second cinematic launch video";
    const W = window.VO_WORDS.filter((w) => w[0] >= tB - 0.01 && w[0] < tK - 0.1);
    const flash = el("div", "position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.9),rgba(255,34,50,.6) 30%,rgba(10,10,10,0) 70%);opacity:0", r);
    const sp = K.speed(r, 40, "rgba(255,255,255,.7)");
    const tEnd = W[W.length - 1][1];
    hit(tEnd + 0.15, 20, 14, 0.5);
    return (t) => {
      bk(t);
      // characters revealed in step with the spoken words
      let n = 0; const words = full.split(" ");
      let acc = 0; for (let i = 0; i < words.length; i++) { const w = W[i]; const st = acc; acc += words[i].length + 1; if (!w) continue; if (t >= w[0]) n = Math.max(n, st + Math.floor(P(t, w[0], w[1]) * words[i].length)); }
      const s = full.slice(0, n);
      const hl = (x) => x.replace(/15 second/, '<span style="background:#FF2232;padding:0 10px;border-radius:8px">15 second</span>').replace(/(15 s?e?c?o?n?d?)$/, '<span style="background:#FF2232;padding:0 10px;border-radius:8px">$1</span>');
      txt.innerHTML = hl(s) + (Math.floor(t * 4) % 2 ? '<span style="opacity:.9">|</span>' : '<span style="opacity:0">|</span>');
      const intro = out(P(t, tB - 0.2, tB + 0.15));
      const push = io(P(t, tEnd + 0.05, tK));
      css(box, "transform", `perspective(1600px) rotateX(${((1 - intro) * 25 + Math.sin(t * 0.8) * 2).toFixed(2)}deg) rotateY(${(Math.sin(t * 0.6) * 3).toFixed(2)}deg) scale(${(lerp(0.7, 1, intro) * (1 + push * 3.5)).toFixed(3)})`);
      css(box, "transformOrigin", `${1400 - 94}px ${420 - 94}px`);
      css(send, "transform", `scale(${(t > tEnd && t < tEnd + 0.2 ? 0.85 : 1).toFixed(2)})`);
      css(flash, "opacity", (P(t, tEnd + 0.15, tEnd + 0.3) * (1 - P(t, tK - 0.25, tK))).toFixed(3));
      sp.upd(t, P(t, tEnd + 0.15, tEnd + 0.3));
    };
  });

  // KINETIC TYPE / MORPHING SHAPES / 3D ELEMENTS / CAMERA MOVES
  const tMo = wt("morphing", tK), t3d = wt("3D", tMo), tFl = wt("fluid", t3d), tNow = wt("Now", tFl);
  K.shot(tK, tMo, C.r, (r) => {
    const a = T(r, "KINETIC", { size: 250, color: C.k, y: 420 }); const L = K.letters(a);
    const b = T(r, "TYPE", { size: 250, color: C.k, y: 680 }); const L2 = K.letters(b);
    const tt = wt("type,", tK); hit(tK, 12, 8); hit(tt, 12, 8);
    return (t) => {
      css(a, "opacity", "1"); tf(a, {});
      L.forEach((s, i) => { const p = P(t, tK + i * 0.04, tK + i * 0.04 + 0.35); css(s, "transform", `translateY(${((1 - elastic(p)) * -300).toFixed(1)}px) rotate(${((1 - out(p)) * (i % 2 ? 30 : -30)).toFixed(1)}deg)`); css(s, "opacity", p > 0 ? "1" : "0"); });
      if (t >= tt) { css(b, "opacity", "1"); tf(b, { sx: 1 + (1 - out(P(t, tt, tt + 0.3))) * 1.2 }); L2.forEach((s, i) => { const p = P(t, tt + i * 0.03, tt + i * 0.03 + 0.25); css(s, "transform", `translateX(${((1 - out(p)) * 400).toFixed(1)}px)`); css(s, "opacity", p > 0 ? "1" : "0"); }); } else css(b, "opacity", "0");
    };
  });
  K.shot(tMo, t3d, C.k, (r) => {
    K.glow(r, "255,30,45", 0.35);
    const sh = el("div", "position:absolute;left:960px;top:560px;width:0;height:0", r);
    sh.innerHTML = `<svg width="600" height="600" viewBox="-300 -300 600 600" style="position:absolute;left:-300px;top:-300px;overflow:visible"><path id="m" fill="#FF2232" style="filter:drop-shadow(0 0 40px rgba(255,34,50,.8))"/></svg>`;
    const path = sh.querySelector("#m");
    const mo = T(r, "MORPHING", { size: 200, color: "#fff", y: 330 }); const sp = T(r, "SHAPES", { size: 200, color: "#fff", y: 800 });
    const tsh = wt("shapes,", tMo); hit(tMo, 12, 8); hit(tsh, 12, 8);
    // shape = polygon of 60 points blending triangle -> square -> circle
    const shapePt = (kind, a) => {
      if (kind === 2) return [Math.cos(a) * 230, Math.sin(a) * 230];
      const n = kind === 0 ? 3 : 4, rot = kind === 0 ? -Math.PI / 2 : -Math.PI / 4, R = kind === 0 ? 280 : 260;
      const seg = (2 * Math.PI) / n, k = Math.floor((a - rot + 20 * Math.PI) / seg) % n, a0 = rot + k * seg, a1 = a0 + seg;
      const p0 = [Math.cos(a0) * R, Math.sin(a0) * R], p1 = [Math.cos(a1) * R, Math.sin(a1) * R];
      const u = (((a - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / seg; return [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u)];
    };
    return (t) => {
      slam(mo, t, tMo, { from: 0.5 }); slam(sp, t, tsh, { from: 1.5 });
      const ph = P(t, tMo, t3d) * 2; const k0 = Math.min(1, Math.floor(ph)), u = io(Math.min(1, (ph - k0) * 1.6));
      let d = ""; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2 - Math.PI / 2; const A = shapePt(k0, a), B = shapePt(k0 + 1, a); d += (i ? "L" : "M") + lerp(A[0], B[0], u).toFixed(1) + " " + lerp(A[1], B[1], u).toFixed(1); }
      path.setAttribute("d", d + "Z");
      css(sh, "transform", `rotate(${((t - tMo) * 60).toFixed(1)}deg) scale(${out(P(t, tMo, tMo + 0.3)).toFixed(3)})`);
    };
  });
  K.shot(t3d, tFl, C.w, (r) => {
    el("div", "", r).className = "dotsd";
    const d3 = T(r, "3D", { size: 420, color: C.k, x: 160, y: 380, a: "l" }); const ele = T(r, "ELEMENTS", { size: 190, color: C.k, x: 160, y: 790, a: "l" });
    const sc = el("div", "position:absolute;left:1340px;top:380px;width:0;height:0;perspective:1400px", r);
    const cube = el("div", "position:absolute;left:0;top:0;transform-style:preserve-3d", sc);
    const S = 300, faces = [["#FF2232", `translateZ(${S / 2}px)`], ["#D9101F", `rotateY(90deg) translateZ(${S / 2}px)`], ["#FF4A57", `rotateX(90deg) translateZ(${S / 2}px)`], ["#C40E1B", `rotateY(180deg) translateZ(${S / 2}px)`], ["#E3141F", `rotateY(-90deg) translateZ(${S / 2}px)`], ["#9E0A15", `rotateX(-90deg) translateZ(${S / 2}px)`]];
    faces.forEach(([c, tr]) => el("div", `position:absolute;left:${-S / 2}px;top:${-S / 2}px;width:${S}px;height:${S}px;background:${c};transform:${tr};backface-visibility:hidden`, cube));
    const shadow = el("div", "position:absolute;left:1190px;top:640px;width:300px;height:50px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.35),rgba(0,0,0,0) 70%)", r);
    const te = wt("elements,", t3d); hit(t3d, 14, 10); hit(te, 12, 8);
    return (t) => {
      slam(d3, t, t3d, { from: 1.6, x: 160 }); slam(ele, t, te, { from: 0.5, x: 160 });
      const p = back(P(t, t3d + 0.05, t3d + 0.45)), dt = t - t3d;
      css(cube, "transform", `translateY(${((1 - p) * -600).toFixed(0)}px) rotateX(${(-25 + dt * 40).toFixed(1)}deg) rotateY(${(35 + dt * 110).toFixed(1)}deg)`);
      const cam = io(P(t, tFl - 0.4, tFl)); css(r, "transform", `perspective(1600px) rotateY(${(cam * -25).toFixed(1)}deg) scale(${(1 + cam * 0.3).toFixed(3)})`);
    };
  });
  K.shot(tFl, tNow, C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.3);
    const fl = T(r, "FLUID", { size: 120, color: C.r, y: 330, ls: 0.3 }); const ca = T(r, "CAMERA", { size: 260, color: "#fff" }); const mv = T(r, "MOVES", { size: 260, color: "transparent", y: 780, css: "-webkit-text-stroke:5px #fff" });
    const tc = wt("camera", tFl), tm = wt("moves.", tc); hit(tc, 12, 8); hit(tm, 14, 10);
    return (t) => {
      slam(fl, t, tFl, { from: 0.4 }); slam(ca, t, tc, { from: 1.4 }); slam(mv, t, tm, { from: 0.6 });
      const dt = t - tFl, whip = io(P(t, tNow - 0.45, tNow));
      css(r, "transform", `perspective(1400px) rotateX(${(10 - dt * 6).toFixed(1)}deg) rotateY(${(-14 + dt * 9 + whip * 60).toFixed(1)}deg) translateX(${(whip * -900).toFixed(0)}px) scale(${(1.08 - dt * 0.03).toFixed(3)})`);
      css(r, "filter", whip > 0.05 ? `blur(${(whip * 26).toFixed(1)}px)` : "none");
    };
  });

  // NOW (red eye in O) / WATCH / THE LETTERS
  const tSt = wt("Stretch.", tNow);
  K.shot(tNow, tSt, C.k, (r) => {
    const now = T(r, 'N<span style="position:relative;display:inline-block">O<span id="eye" style="position:absolute;left:50%;top:50%;width:120px;height:120px;margin:-60px;border-radius:50%;background:radial-gradient(circle,#fff 0 12%,#FF2232 14% 55%,#7a0610 57% 70%,transparent 72%)"></span></span>W', { size: 380, color: "#fff", y: 400 });
    const eye = now.querySelector("#eye");
    const wa = T(r, "WATCH", { size: 210, color: "#fff", y: 760 });
    const lt = el("div", `position:absolute;inset:0;background:${C.w};opacity:0`, r);
    const th = T(lt, "THE", { size: 110, color: C.k, x: 140, y: 330, a: "l" }); const le = T(lt, "LETTERS", { size: 340, color: C.k, x: 120, y: 580, a: "l" });
    const ln = el("div", "position:absolute;left:0;top:780px;width:1920px;height:5px;background:#FF2232;transform-origin:0 50%", lt);
    const tw = wt("watch", tNow), tt = wt("the", tw), tl = wt("letters.", tt);
    hit(tNow, 14, 10); hit(tw, 10, 8); hit(tt, 10, 6); hit(tl, 14, 10);
    return (t) => {
      const lp = t >= tt; css(lt, "opacity", lp ? "1" : "0");
      if (!lp) { slam(now, t, tNow, { from: 1.4 }); slam(wa, t, tw, { from: 0.5, blur: 18 }); css(eye, "transform", `translateX(${(Math.sin((t - tNow) * 6) * 18).toFixed(1)}px) scale(${(1 + Math.sin(t * 20) * 0.04).toFixed(3)})`); }
      else { css(now, "opacity", "0"); css(wa, "opacity", "0"); slam(th, t, tt, { from: 1, x: 140 }); slam(le, t, tl, { from: 0.6, x: 120 }); css(ln, "transform", `scaleX(${out(P(t, tl, tl + 0.4)).toFixed(3)})`); }
    };
  });

  // STRETCH
  const tHm = wt("Mmm,", tSt);
  K.shot(tSt, tHm - 0.05, C.r, (r) => {
    const s = T(r, "STRETCH", { size: 300, color: C.k }); const L = K.letters(s);
    const ln = el("div", "position:absolute;left:0;top:700px;width:1920px;height:6px;background:#0A0A0A", r);
    hit(tSt, 16, 12);
    return (t) => {
      const dt = t - tSt, p = P(t, tSt, tSt + 0.25), back2 = P(t, tSt + 0.35, tSt + 1.1);
      const sx = 1 + (out(p) * 1.4) * (1 - elastic(back2)) , sy = 1 - out(p) * 0.35 * (1 - elastic(back2));
      tf(s, { sx: Math.max(0.2, sx * 0.85 + 0.15), sy: Math.max(0.3, sy), k: (1 - elastic(back2)) * -18 * out(p) });
      L.forEach((e, i) => css(e, "transform", `translateY(${(Math.sin(dt * 9 + i * 0.7) * 30 * (1 - P(t, tSt + 0.4, tSt + 1.2))).toFixed(1)}px) scaleY(${(1 + Math.sin(dt * 7 + i) * 0.25 * (1 - P(t, tSt + 0.4, tSt + 1.2))).toFixed(3)})`));
      css(ln, "transform", `scaleX(${out(P(t, tSt, tSt + 0.5)).toFixed(3)})`);
    };
  });

  // FOLLOW THAT CAMERA (viewfinder; the frame pans to follow the word)
  const tAnd = wt("And", tHm);
  K.shot(tHm - 0.05, tAnd, C.k, (r) => {
    K.glow(r, "255,30,45", 0.25); const sp = K.speed(r, 50, "rgba(255,255,255,.5)");
    const world = el("div", "position:absolute;left:0;top:0;width:1920px;height:1080px", r);
    const fo = T(world, "FOLLOW", { size: 170, color: "#fff", x: 820, y: 470 }); const th = T(world, "THAT", { size: 110, color: C.r, x: 1180, y: 600 });
    const ca = T(world, "CAMERA", { size: 220, color: "#fff", x: 2400, y: 540, css: "text-shadow:0 0 30px rgba(255,34,50,.8)" });
    const vf = el("div", "position:absolute;inset:0", r, `<svg width="1920" height="1080"><g stroke="#fff" stroke-width="5" fill="none"><path d="M560 380 h-60 v60"/><path d="M1360 380 h60 v60"/><path d="M560 700 h-60 v-60"/><path d="M1360 700 h60 v-60"/></g><g stroke="#FF2232" stroke-width="5" fill="none"><path d="M120 120 h-50 v50"/><path d="M1800 120 h50 v50"/><path d="M120 960 h-50 v-50"/><path d="M1800 960 h50 v-50"/></g><circle cx="140" cy="200" r="12" fill="#FF2232"/><text x="170" y="210" fill="#fff" font-family="JetBrains Mono" font-size="28" font-weight="700">REC</text></svg>`);
    const arc = el("div", "position:absolute;inset:0", r, `<svg width="1920" height="1080"><path id="a" d="M1000 260 C 1300 300 1500 420 1600 640" stroke="#FF2232" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="800" stroke-dashoffset="800"/></svg>`);
    const ap = arc.querySelector("#a");
    const tf1 = wt("follow", tHm), tth = wt("that", tf1), tca = wt("camera.", tth);
    hit(tf1, 12, 8); hit(tca, 14, 10);
    return (t) => {
      sp.upd(t, 1 - P(t, tth, tca));
      slam(fo, t, tf1, { from: 1.6 }); slam(th, t, tth, { from: 0.4 });
      const pan = io(P(t, tca - 0.15, tca + 0.35)); css(world, "transform", `translateX(${(-pan * 1440).toFixed(0)}px)`);
      if (t >= tca - 0.15) { css(ca, "opacity", "1"); tf(ca, { x: 2400, s: 1 + (t - tca) * 0.05 }); } else css(ca, "opacity", "0");
      css(vf, "opacity", t >= tca ? "1" : "0");
      const dr = io(P(t, tAnd - 0.6, tAnd)); ap.setAttribute("stroke-dashoffset", (800 * (1 - dr)).toFixed(0));
      css(world, "filter", dr > 0.5 ? `blur(${((dr - 0.5) * 30).toFixed(1)}px)` : "none");
    };
  });

  // AND WAIT FOR THE TRANSITION (red dial) -> slash wipe
  const tAre = wt("Are", tAnd);
  K.shot(tAnd, tAre, C.k, (r) => {
    el("div", "position:absolute;inset:0;background:radial-gradient(circle at 42% 50%, #6d0712 0%, #0A0A0A 60%)", r);
    const dial = el("div", "position:absolute;left:806px;top:540px;width:0;height:0", r);
    let ticks = ""; for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; ticks += `<line x1="${Math.cos(a) * 200}" y1="${Math.sin(a) * 200}" x2="${Math.cos(a) * (i % 5 ? 214 : 226)}" y2="${Math.sin(a) * (i % 5 ? 214 : 226)}" stroke="#fff" stroke-width="3"/>`; }
    dial.innerHTML = `<svg width="600" height="600" viewBox="-300 -300 600 600" style="position:absolute;left:-300px;top:-300px;overflow:visible"><g id="tk">${ticks}</g><circle r="170" fill="#FF2232" style="filter:drop-shadow(0 0 50px #FF2232)"/><circle r="170" fill="none" stroke="#fff" stroke-width="6"/><circle r="26" fill="#fff"/><circle id="dot" cx="0" cy="-185" r="13" fill="#fff"/></svg>`;
    const tk = dial.querySelector("#tk"), dot = dial.querySelector("#dot");
    const tx = el("div", `position:absolute;left:1080px;top:420px;font:500 64px ${F.A};color:#fff;line-height:1.15;white-space:pre`, r, "");
    const slash = el("div", "position:absolute;left:960px;top:540px;width:16px;height:1800px;margin:-900px -8px;background:#fff;box-shadow:0 0 30px #fff,0 0 60px #FF2232;opacity:0", r);
    const W = window.VO_WORDS.filter((w) => w[0] >= tAnd - 0.01 && w[0] < tAre - 0.05);
    const full = "and wait\nfor the\ntransition—";
    hit(tAre - 0.3, 22, 16, 0.4);
    return (t) => {
      const sc = back(P(t, tAnd, tAnd + 0.35)); css(dial, "transform", `scale(${sc.toFixed(3)})`);
      tk.setAttribute("transform", `rotate(${((t - tAnd) * 90).toFixed(1)})`);
      const a = (t - tAnd) * 3.2; dot.setAttribute("cx", (Math.sin(a) * 185).toFixed(1)); dot.setAttribute("cy", (-Math.cos(a) * 185).toFixed(1));
      const n = Math.floor(P(t, W[0][0], W[W.length - 1][1]) * full.length);
      tx.textContent = full.slice(0, n) + (Math.floor(t * 4) % 2 ? "|" : "");
      const sp = P(t, tAre - 0.32, tAre - 0.05); css(slash, "opacity", sp > 0 ? "1" : "0"); css(slash, "transform", `rotate(28deg) scaleY(${out(sp).toFixed(3)})`);
      css(r, "filter", sp > 0.3 ? `blur(${((sp - 0.3) * 8).toFixed(1)}px)` : "none");
    };
  });

  // ARE YOU FUCKING KIDDING ME?! + red starburst -> letters loosen -> red circle -> dark
  const tTh = wt("Think", tAre);
  K.shot(tAre, tTh - 0.25, C.w, (r) => {
    const burst = el("div", "position:absolute;left:1420px;top:620px;width:0;height:0", r);
    let pts = ""; for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, R = i % 2 ? 230 : 480 + K.hash(i) * 120; pts += `${(Math.cos(a) * R).toFixed(0)},${(Math.sin(a) * R).toFixed(0)} `; }
    burst.innerHTML = `<svg width="1400" height="1400" viewBox="-700 -700 1400 1400" style="position:absolute;left:-700px;top:-700px;overflow:visible"><polygon points="${pts}" fill="#FF2232"/></svg>`;
    const circ = el("div", "position:absolute;left:1350px;top:640px;width:700px;height:700px;margin:-350px;border-radius:50%;background:#FF2232;opacity:0", r);
    const lines = [["ARE YOU", 170, 250, 0], ["FUCKING", 210, 450, 1], ["KIDDING", 210, 650, 2], ['ME?!', 300, 880, 3]];
    const E = lines.map(([s, sz, y]) => T(r, s, { size: sz, color: C.k, x: 130, y, a: "l" }));
    const Ls = E.map((e) => K.letters(e));
    const ty = wt("you", tAre), tfk = wt("fucking", tAre), tk = wt("kidding", tfk), tm = wt("me?", tk);
    const ts = [tAre, tfk, tk, tm];
    hit(tAre, 14, 10); hit(tfk, 22, 16, 0.4); hit(tk, 18, 12); hit(tm, 26, 18, 0.5);
    return (t) => {
      const loosen = P(t, tm + 0.7, tm + 2.2), dark = io(P(t, tTh - 0.75, tTh - 0.25));
      E.forEach((e, i) => {
        if (t < ts[i]) { css(e, "opacity", "0"); return; }
        slam(e, t, ts[i], { from: 2, x: 130 + (i === 0 ? (1 - out(P(t, ty, ty + 0.2))) * 0 : 0), blur: 22 });
        Ls[i].forEach((s, j) => css(s, "transform", `translate(${(K.noise(j * 3.1 + i, 1) * 60 * loosen).toFixed(1)}px,${(K.noise(j * 2.3 + i, 2) * 50 * loosen + (j === Ls[i].length - 1 ? loosen * 80 : 0)).toFixed(1)}px) rotate(${(K.noise(j + i * 5, 3) * 25 * loosen).toFixed(1)}deg) scale(${(1 - loosen * 0.2).toFixed(3)})`));
        css(e, "fontWeight", "400"); css(e, "letterSpacing", `${(loosen * 0.12).toFixed(3)}em`);
      });
      const bp = P(t, tfk, tfk + 0.25), bs = out(bp) * (1 + Math.sin((t - tfk) * 18) * 0.03 * (1 - loosen));
      css(burst, "opacity", t >= tfk ? String(1 - P(t, tm + 0.7, tm + 1.1)) : "0");
      css(burst, "transform", `scale(${(bs * (t >= tm ? 1.25 : 1)).toFixed(3)}) rotate(${((t - tfk) * 20).toFixed(1)}deg)`);
      const cp = P(t, tm + 0.7, tm + 1.2); css(circ, "opacity", cp > 0 ? "1" : "0"); css(circ, "transform", `scale(${(back(cp) * (1 + dark * 4)).toFixed(3)})`);
      css(r, "filter", dark > 0 ? `brightness(${(1 - dark * 0.95).toFixed(3)})` : "none");
    };
  });

  // THINK / ABOUT MAKING THIS / the usual way   (dark grey grid)
  const tLa = wt("Layers,", tTh);
  K.shot(tTh - 0.25, tLa, "#232326", (r) => {
    el("div", "position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.06) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.06) 2px,transparent 2px);background-size:240px 240px", r);
    el("div", "position:absolute;inset:0;background:radial-gradient(ellipse at 50% 50%,rgba(255,255,255,.08),rgba(0,0,0,.5) 80%)", r);
    const th = T(r, "THINK", { size: 330, color: "#EDEDED", x: 260, y: 330, a: "l" });
    const ab = T(r, 'ABOUT MAKING <span id="sel" style="position:relative">THIS<span style="position:absolute;inset:-8px -12px;border:3px solid #fff"></span></span>', { size: 96, color: "#EDEDED", x: 270, y: 560, a: "l" });
    const us = T(r, "the usual way", { f: "S", size: 170, color: "#EDEDED", x: 1700, y: 800, a: "r" });
    const cur = el("div", "position:absolute;left:0;top:0;opacity:0", r, `<svg width="54" height="70" viewBox="0 0 24 30"><path d="M2 2 L2 24 L8 18 L12 28 L16 26 L12 16 L20 16 Z" fill="#fff" stroke="#000" stroke-width="1.6"/></svg>`);
    const tab = wt("about", tTh), tthis = wt("this", tab), tus = wt("usual", tthis);
    hit(tTh, 12, 6); hit(tab, 8, 4);
    return (t) => {
      const ex = io(P(t, tLa - 0.4, tLa));
      slam(th, t, tTh, { from: 1.3, x: 260 - ex * 300, blur: 16 }); slam(ab, t, tab, { from: 0.6, x: 270 });
      const sel = ab.querySelector("#sel span"); css(sel, "opacity", t >= tthis ? "1" : "0");
      if (t >= wt("the", tthis)) { css(us, "opacity", "1"); const n = Math.floor(P(t, wt("the", tthis), tus + 0.5) * 13); us.textContent = "the usual way".slice(0, n); tf(us, { k: -6, blur: ex * 20 }); } else css(us, "opacity", "0");
      const cp = out(P(t, tthis - 0.3, tthis)); css(cur, "opacity", t > tab ? "1" : "0"); css(cur, "transform", `translate(${lerp(1500, 1180, cp).toFixed(0)}px,${lerp(800, 590, cp).toFixed(0)}px)`);
      css(r, "filter", ex > 0 ? `blur(${(ex * 10).toFixed(1)}px)` : "none");
    };
  });

  // LAYERS. / KEYFRAMES. / GRAPH EDITOR. / stack / AND THEN THE... / RENDER. (progress + ETA)
  const tHe = wt("Here?", tLa);
  K.shot(tLa, tHe, "#1E1E21", (r) => {
    el("div", "position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 2px,transparent 2px);background-size:100% 60px", r);
    const tk = wt("keyframes,", tLa), tg = wt("graph", tk), tan = wt("and", tg), tthen = wt("then,", tan), tug = wt("ugh,", tthen), tthe = wt("the", tug), tre = wt("render.", tthe);
    // LAYERS
    const lay = T(r, 'LAYERS<span style="color:#FF2232">.</span>', { size: 250, color: "#F0F0F0", y: 820 });
    const bars = ["Title — Text", "Shape Layer 3", "Shape Layer 2", "Null 1", "Adjustment", "BG Solid"].map((n, i) => el("div", `position:absolute;left:${420 + i * 30}px;top:${120 + i * 70}px;width:${1000 - i * 30}px;height:54px;border-radius:8px;background:#D7D7DB;font:600 22px ${F.M};color:#222;padding:12px 22px;opacity:0`, r, "◉ " + n));
    // KEYFRAMES (light panel)
    const kp = el("div", `position:absolute;inset:0;background:#EEEEF0;opacity:0`, r);
    const kt = T(kp, 'KEYFRAMES<span style="color:#FF2232">.</span>', { size: 170, color: C.k, x: 90, y: 160, a: "l" });
    const dia = []; for (let row = 0; row < 6; row++) { el("div", `position:absolute;left:90px;top:${330 + row * 110}px;width:1740px;height:3px;background:#ccc`, kp); for (let j = 0; j < 7; j++) dia.push(el("div", `position:absolute;left:${200 + j * 230 + K.hash(row * 9 + j) * 90}px;top:${318 + row * 110}px;width:28px;height:28px;background:${(row + j) % 4 === 0 ? "#FF2232" : "#0A0A0A"};transform:rotate(45deg) scale(0)`, kp)); }
    // GRAPH EDITOR
    const gp = el("div", "position:absolute;inset:0;opacity:0", r);
    const gt = T(gp, "GRAPH", { size: 200, color: "#F0F0F0", x: 120, y: 200, a: "l" }); const ge = T(gp, 'EDITOR<span style="color:#FF2232">.</span>', { size: 200, color: "#F0F0F0", x: 1800, y: 880, a: "r" });
    const gs = el("div", "position:absolute;inset:0", gp, `<svg width="1920" height="1080"><path id="c" d="M200 820 C 700 820 1000 300 1700 300" stroke="#fff" stroke-width="8" fill="none" stroke-dasharray="1800" stroke-dashoffset="1800"/><line id="h1" x1="200" y1="820" x2="700" y2="820" stroke="#FF2232" stroke-width="4"/><line id="h2" x1="1700" y1="300" x2="1000" y2="300" stroke="#FF2232" stroke-width="4"/><rect x="186" y="806" width="28" height="28" fill="#fff" transform="rotate(45 200 820)"/><rect x="1686" y="286" width="28" height="28" fill="#fff" transform="rotate(45 1700 300)"/><circle id="k2" cx="1000" cy="300" r="14" fill="#FF2232"/></svg>`);
    const gc = gs.querySelector("#c"), h2 = gs.querySelector("#h2"), k2 = gs.querySelector("#k2");
    // stack cascade
    const st = el("div", "position:absolute;inset:0;opacity:0", r);
    const stk = []; for (let i = 0; i < 8; i++) stk.push(T(st, ["LAYERS.", "KEYFRAMES.", "GRAPH EDITOR."][i % 3], { size: 90 + i * 14, color: "#F0F0F0", y: 120 + i * 105 }));
    // AND THEN THE...
    const tp = el("div", `position:absolute;inset:0;background:#EEEEF0;opacity:0`, r);
    const at = T(tp, "AND THEN", { size: 260, color: C.k, x: 140, y: 380, a: "l" }); const the = T(tp, 'THE<span style="color:#FF2232">...</span>', { size: 260, color: C.k, x: 140, y: 680, a: "l" });
    // RENDER
    const rp = el("div", `position:absolute;inset:0;background:#141416;opacity:0`, r);
    const rt = T(rp, 'RENDER<span style="color:#FF2232">.</span>', { size: 260, color: "#F0F0F0", x: 120, y: 300, a: "l", css: "background:repeating-linear-gradient(45deg,#F0F0F0 0 26px,#cfcfcf 26px 52px);-webkit-background-clip:text;color:transparent" });
    el("div", `position:absolute;left:130px;top:520px;font:700 34px ${F.M};color:#ddd;letter-spacing:.1em`, rp, "RENDERING..");
    el("div", "position:absolute;left:130px;top:580px;width:1660px;height:14px;background:#333;border-radius:7px", rp);
    const bar = el("div", "position:absolute;left:130px;top:580px;width:0;height:14px;background:#FF2232;border-radius:7px", rp);
    const pct = el("div", `position:absolute;right:130px;top:520px;font:700 34px ${F.M};color:#ddd`, rp, "0%");
    const eta = el("div", `position:absolute;left:130px;top:660px;font:700 170px ${F.M};color:#F0F0F0`, rp, "");
    [tLa, tk, tg, tan, tthe, tre].forEach((x) => hit(x, 12, 8));
    return (t) => {
      const pL = t < tk, pK = t >= tk && t < tg, pG = t >= tg && t < tan - 0.1, pS = t >= tan - 0.1 && t < tthen + 0.05, pT = t >= tthen + 0.05 && t < tre, pR = t >= tre;
      if (pL) { slam(lay, t, tLa, { from: 1.5 }); bars.forEach((b, i) => { const p = out(P(t, tLa + 0.05 + i * 0.07, tLa + 0.3 + i * 0.07)); css(b, "opacity", p > 0 ? "1" : "0"); css(b, "transform", `translateY(${((1 - p) * -400).toFixed(0)}px)`); }); }
      else { css(lay, "opacity", "0"); bars.forEach((b) => css(b, "opacity", "0")); }
      css(kp, "opacity", pK ? "1" : "0");
      if (pK) { slam(kt, t, tk, { from: 0.6, x: 90 }); dia.forEach((d, i) => css(d, "transform", `rotate(45deg) scale(${back(P(t, tk + (i % 7) * 0.05 + Math.floor(i / 7) * 0.02, tk + 0.2 + (i % 7) * 0.05 + Math.floor(i / 7) * 0.02)).toFixed(3)})`)); }
      css(gp, "opacity", pG ? "1" : "0");
      if (pG) { slam(gt, t, tg, { from: 1.4, x: 120 }); slam(ge, t, wt("editor,", tg), { from: 0.6, x: 1800 }); const dp = io(P(t, tg, tg + 0.6)); gc.setAttribute("stroke-dashoffset", (1800 * (1 - dp)).toFixed(0)); const hx = 1000 + Math.sin((t - tg) * 4) * 120; h2.setAttribute("x2", hx.toFixed(0)); k2.setAttribute("cx", hx.toFixed(0)); gc.setAttribute("d", `M200 820 C 700 820 ${hx.toFixed(0)} 300 1700 300`); }
      css(st, "opacity", pS ? "1" : "0");
      if (pS) stk.forEach((e, i) => slam(e, t, tan - 0.1 + i * 0.04, { from: 0.4, blur: 10, s: 1 + (t - tan) * 0.3 }));
      css(tp, "opacity", pT ? "1" : "0");
      if (pT) { slam(at, t, tthen + 0.05, { from: 1.4, x: 140 }); slam(the, t, tthe, { from: 0.6, x: 140 }); }
      css(rp, "opacity", pR ? "1" : "0");
      if (pR) { slam(rt, t, tre, { from: 1.5, x: 120 }); const pr = Math.min(0.03, (t - tre) * 0.01); css(bar, "width", `${(1660 * pr).toFixed(0)}px`); pct.textContent = Math.floor(pr * 100) + "%"; const s = Math.max(0, 12325 - Math.floor((t - tre) * 7)); eta.textContent = "ETA 03:25:" + String(25 - Math.floor((t - tre) * 3) % 26).padStart(2, "0"); }
    };
  });
})();
