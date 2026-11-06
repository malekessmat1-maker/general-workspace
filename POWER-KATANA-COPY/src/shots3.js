// Shots 56 s - end
(function () {
  const { C, F, T, tf, slam, P, out, io, back, lerp, el, css, wt, hit, elastic } = K;
  const tHe = wt("Here?", K.L[17] - 0.05), tBr = wt("Brief.", tHe), tAndV = wt("And", tBr), tYe = wt("Yeah!", tAndV), tFr = wt("From", tYe), tFu = wt("Fuck!", tFr);

  // HERE? -> POWER pill
  const tPw = wt("Power.", tHe);
  K.shot(tHe, tBr, C.k, (r) => {
    el("div", "position:absolute;inset:0;background:radial-gradient(ellipse 70% 60% at 50% 55%,#8a0a16 0%,#0A0A0A 75%)", r);
    const bk = K.bokeh(r, 14, 21);
    const he = T(r, 'HERE<span style="color:#FF2232">?</span>', { size: 330, color: "#fff", css: "text-shadow:0 0 40px rgba(255,34,50,.7)" });
    const pill = K.pill(r, 1.1);
    const sp = K.speed(r, 36, "rgba(255,90,100,.7)");
    hit(tHe, 14, 10); hit(tPw, 26, 18, 0.7);
    return (t) => {
      bk(t);
      if (t < tPw) slam(he, t, tHe, { from: 1.5, r: -8 + (t - tHe) * 4, s: 1 + (t - tHe) * 0.15 }); else css(he, "opacity", "0");
      if (t >= tPw) { css(pill, "opacity", "1"); css(pill, "transform", `translate(-50%,-50%) scale(${(lerp(0.1, 1, back(P(t, tPw, tPw + 0.3))) + (t - tPw) * 0.04).toFixed(3)})`); sp.upd(t, 1 - P(t, tPw, tPw + 1)); }
      else { css(pill, "opacity", "0"); sp.upd(t, 0); }
    };
  });

  // >_ BRIEF / ✦ EDIT / ▶ DELIVER
  K.shot(tBr, tAndV, C.k, (r) => {
    el("div", "position:absolute;inset:0;background:radial-gradient(ellipse 60% 70% at 20% 50%,#6a0812 0%,#0A0A0A 70%)", r);
    const items = [["›_", "BRIEF", tBr], ["✦", "EDIT", wt("Edit.", tBr)], ["▶", "DELIVER", wt("Deliver.", tBr)]];
    const E = items.map(([g, w], i) => {
      const e = T(r, `<span style="font-family:'JetBrains Mono';font-weight:800;color:#FF2232;font-size:0.6em;vertical-align:middle;margin-right:40px">${g}</span><span class="w">${w}</span>`, { size: 230, color: "#fff", x: 200, y: 260 + i * 280, a: "l" });
      return e;
    });
    items.forEach((x) => hit(x[2], 16, 12));
    return (t) => {
      E.forEach((e, i) => {
        const t0 = items[i][2]; if (t < t0) { css(e, "opacity", "0"); return; }
        slam(e, t, t0, { from: 1.6, x: 200 });
        const active = t < (items[i + 1] ? items[i + 1][2] : 99);
        const w = e.querySelector(".w"); css(w, "color", active ? "#fff" : "transparent"); css(w, "webkitTextStroke", active ? "0" : "4px #fff");
      });
      const ex = io(P(t, tAndV - 0.3, tAndV)); css(r, "transform", `scale(${(1 + ex * 0.8).toFixed(3)})`); css(r, "filter", ex > 0 ? `blur(${(ex * 18).toFixed(1)}px)` : "none");
    };
  });

  // AND THIS VIDEO? / YEAH.
  K.shot(tAndV, tFr - 0.05, C.k, (r) => {
    el("div", "", r).className = "dots"; const bk = K.bokeh(r, 10, 23);
    const pl = el("div", `position:absolute;left:260px;top:170px;width:1400px;height:740px;border-radius:30px;border:5px solid #fff;background:linear-gradient(160deg,#121836,#0A0A0A);box-shadow:0 0 60px rgba(255,255,255,.2)`, r);
    const at = T(pl, "AND THIS", { size: 90, color: "#fff", x: 90, y: 130, a: "l" });
    const tri = el("div", "position:absolute;left:110px;top:300px;width:0;height:0;border-left:170px solid #FF2232;border-top:110px solid transparent;border-bottom:110px solid transparent;filter:drop-shadow(0 0 30px #FF2232)", pl);
    const vi = T(pl, "VIDEO", { size: 300, color: "#fff", x: 330, y: 410, a: "l" });
    el("div", "position:absolute;left:90px;right:90px;bottom:80px;height:8px;background:#444;border-radius:4px", pl);
    const pb = el("div", "position:absolute;left:90px;bottom:80px;height:8px;background:#FF2232;border-radius:4px", pl);
    const tc = el("div", `position:absolute;right:90px;bottom:110px;font:600 26px ${F.M};color:#bbb`, pl, "");
    const ye = T(r, 'YEAH<span style="color:#FF2232">.</span>', { size: 420, color: "#fff" });
    const red = el("div", `position:absolute;inset:0;background:${C.r};opacity:0`, r); r.appendChild(ye);
    const tvid = wt("video?", tAndV); hit(tAndV, 10, 6); hit(tvid, 16, 10); hit(tYe, 22, 16, 0.4);
    return (t) => {
      bk(t);
      const p = out(P(t, tAndV, tAndV + 0.35)); css(pl, "transform", `perspective(1600px) rotateY(${((1 - p) * -40).toFixed(1)}deg) scale(${lerp(0.4, 1, p).toFixed(3)})`); css(pl, "opacity", t < tYe ? "1" : "0");
      slam(at, t, tAndV, { from: 1, x: 90 }); slam(vi, t, tvid, { from: 1.8, x: 330 });
      css(tri, "transform", `scale(${back(P(t, tvid, tvid + 0.3)).toFixed(3)})`);
      const pr = P(t, tAndV, 66); css(pb, "width", `${(1220 * pr).toFixed(0)}px`); tc.textContent = `0:${String(Math.floor(pr * 52)).padStart(2, "0")} / 1:35`;
      css(red, "opacity", t >= tYe ? "1" : "0");
      if (t >= tYe) { slam(ye, t, tYe, { from: 2.4, s: 1 + (t - tYe) * 0.1 }); css(ye, "color", "#0A0A0A"); } else css(ye, "opacity", "0");
    };
  });

  // FROM THE FIRST IDEA / TO THE FINAL FRAME / MADE BY POWER.
  const tMa = wt("Made", tFr);
  K.shot(tFr - 0.05, tFu, C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.25); const bk = K.bokeh(r, 10, 25);
    const tl = el("div", "position:absolute;left:0;top:640px;width:1920px;height:6px;background:#FF2232;box-shadow:0 0 30px #FF2232;transform-origin:0 50%", r);
    const bulb = el("div", "position:absolute;left:150px;top:560px;opacity:0", r, `<svg width="120" height="160" viewBox="0 0 60 80"><circle cx="30" cy="28" r="22" fill="#FF2232" style="filter:drop-shadow(0 0 16px #FF2232)"/><rect x="20" y="50" width="20" height="14" rx="3" fill="#fff"/><rect x="22" y="66" width="16" height="6" rx="3" fill="#fff"/><path d="M22 30 l8 -10 l8 10" stroke="#fff" stroke-width="3" fill="none"/></svg>`);
    const ft = T(r, "FROM THE FIRST", { size: 70, color: "#fff", x: 320, y: 405, a: "l" });
    const id = T(r, "IDEA", { size: 240, color: "#fff", x: 310, y: 570, a: "l" });
    const fr = el("div", "position:absolute;left:1100px;top:250px;width:640px;height:360px;border-radius:18px;background:#FF2232;box-shadow:0 0 50px rgba(255,34,50,.6);opacity:0;display:flex;align-items:center;justify-content:center", r, '<div style="width:0;height:0;border-left:70px solid #fff;border-top:44px solid transparent;border-bottom:44px solid transparent"></div>');
    const tt = T(r, "TO THE", { size: 70, color: "#fff", x: 1740, y: 720, a: "r" });
    const ff = T(r, "FINAL FRAME", { size: 150, color: "#fff", x: 1750, y: 840, a: "r" });
    const red = el("div", `position:absolute;inset:0;background:${C.r};opacity:0`, r);
    const mb = T(red, "MADE BY", { f: "M", size: 50, color: C.k, x: 140, y: 250, a: "l", ls: 0.4, css: "font-weight:800" });
    const pw = el("div", "position:absolute;left:140px;top:330px;display:flex;align-items:center;gap:50px;opacity:0", red);
    el("div", "", pw, K.PMARK(290, "#0A0A0A", "#fff")); el("div", `font:400 300px ${F.A};color:#0A0A0A;line-height:1`, pw, 'POWER<span style="color:#fff">.</span>');
    const tfi = wt("first", tFr), tid = wt("idea", tfi), tto = wt("to", tid), tfn = wt("final", tto), tpw = wt("power.", tMa);
    hit(tid, 14, 10); hit(tfn, 14, 10); hit(tMa, 12, 8); hit(tpw, 24, 16, 0.6);
    return (t) => {
      bk(t);
      css(tl, "transform", `scaleX(${io(P(t, tFr, tMa - 0.1)).toFixed(3)})`);
      css(bulb, "opacity", t >= tid ? "1" : "0"); css(bulb, "transform", `scale(${back(P(t, tid, tid + 0.3)).toFixed(3)})`);
      slam(ft, t, tFr, { from: 0.6, x: 320 }); slam(id, t, tid, { from: 1.8, x: 310 });
      css(fr, "opacity", t >= tto ? "1" : "0"); css(fr, "transform", `translateX(${((1 - out(P(t, tto, tto + 0.35))) * 900).toFixed(0)}px)`);
      slam(tt, t, tto, { from: 0.6, x: 1740 }); slam(ff, t, tfn, { from: 1.6, x: 1750 });
      css(red, "opacity", t >= tMa ? "1" : "0");
      if (t >= tMa) { slam(mb, t, tMa, { from: 1, x: 140 }); const p = P(t, tpw, tpw + 0.25); css(pw, "opacity", p > 0 ? "1" : "0"); css(pw, "transform", `scale(${lerp(1.8, 1, out(p)).toFixed(3)})`); css(pw, "filter", p < 1 && p > 0 ? `blur(${((1 - out(p)) * 14).toFixed(1)}px)` : "none"); }
      const ex = io(P(t, tFu - 0.35, tFu)); css(r, "filter", ex > 0 ? `blur(${(ex * 22).toFixed(1)}px)` : "none"); css(r, "transform", `scale(${(1 + ex * 0.5).toFixed(3)})`);
    };
  });

  // FUUUUUCK
  K.shot(tFu, tFu + 0.85, C.r, (r) => {
    el("div", "position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#ff8a92 0%,#FF2232 60%)", r);
    const f = T(r, "FUUUUUCK", { size: 250, color: C.k, x: 120, y: 540, a: "l" }); const L = K.letters(f);
    hit(tFu, 30, 22, 0.6);
    return (t) => {
      css(f, "opacity", "1"); tf(f, { x: 120 - (t - tFu) * 120, k: -6 });
      L.forEach((s, i) => { const p = P(t, tFu + i * 0.04, tFu + i * 0.04 + 0.1); css(s, "opacity", p > 0 ? "1" : "0"); css(s, "transform", `scaleX(${(1 + (1 - out(p)) * 2).toFixed(3)}) translateY(${(K.noise(t * 14 + i, 4) * 10).toFixed(1)}px)`); css(s, "filter", p < 1 ? `blur(${((1 - p) * 10).toFixed(1)}px)` : "none"); });
      const ex = P(t, tFu + 0.65, tFu + 0.85); css(r, "filter", ex > 0 ? `blur(${(ex * 26).toFixed(1)}px) brightness(${(1 - ex * 0.8).toFixed(2)})` : "none");
    };
  });

  // CLIMAX: strobe recap of the film's key words (accelerating), white flash, POWER pill slams in huge
  // with a red shockwave ring, a 12-point starburst, speed lines, RGB split + shake. Then cut to the CTA.
  const tOut = window.VO_LINES[23].start; // "That's it for this video."
  const tC0 = tFu + 0.85;
  const WORDS = ["NO", "OKAY", "BELIEVE", "ASK", "TEMPLATE", "POWER", "KINETIC", "3D", "STRETCH", "CAMERA", "KIDDING", "LAYERS", "KEYFRAMES", "RENDER", "BRIEF", "EDIT", "DELIVER", "FRAME", "POWER"];
  // frames per word: 5 -> 2 (accelerating)
  const sched = []; { let f = 0; WORDS.forEach((w, i) => { const d = Math.max(2, Math.round(5 - (i / (WORDS.length - 1)) * 3.4)); sched.push({ w, f0: f, f1: f + d }); f += d; }); }
  const strobeEnd = tC0 + sched[sched.length - 1].f1 / 30;
  const tSlam = strobeEnd + 0.1;
  K.climax = { tC0, strobeEnd, tSlam, tOut };
  K.shot(tC0, tOut, C.k, (r) => {
    const bgs = [C.k, C.r, C.w];
    const stw = K.el("div", "position:absolute;inset:0", r);
    const sw = T(stw, "", { size: 330, color: "#fff" });
    const dk = el("div", "position:absolute;inset:0;background:radial-gradient(ellipse 65% 60% at 50% 50%,#8f0b18 0%,#0A0A0A 72%);opacity:0", r);
    const burst = el("div", "position:absolute;left:960px;top:540px;width:0;height:0", dk);
    let pts = ""; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, R = i % 2 ? 300 : 820; pts += `${(Math.cos(a) * R).toFixed(0)},${(Math.sin(a) * R).toFixed(0)} `; }
    burst.innerHTML = `<svg width="1800" height="1800" viewBox="-900 -900 1800 1800" style="position:absolute;left:-900px;top:-900px;overflow:visible"><polygon points="${pts}" fill="#FF2232" opacity="0.92"/></svg>`;
    const sp = K.speed(dk, 60, "rgba(255,255,255,.8)");
    const bk = K.bokeh(dk, 16, 41);
    const rings = [0, 0.12, 0.26].map(() => el("div", "position:absolute;left:960px;top:540px;width:400px;height:400px;margin:-200px;border-radius:50%;border:26px solid #FF2232;box-shadow:0 0 60px #FF2232;opacity:0", dk));
    const pill = K.pill(dk, 1.35);
    const sub = T(dk, "PREMIUM CONTENT PRODUCTION", { f: "M", size: 38, color: "#fff", y: 800, ls: 0.4, css: "font-weight:800" });
    const fl = el("div", "position:absolute;inset:0;background:#fff;opacity:0", r);
    sched.forEach((s, i) => hit(tC0 + s.f0 / 30, 10 + i, 10, 0));
    hit(tSlam, 46, 30, 0); hit(tSlam + 0.35, 20, 14);
    return (t) => {
      const fr = Math.round((t - tC0) * 30);
      const on = t < strobeEnd;
      css(stw, "opacity", on ? "1" : "0");
      if (on) {
        const i = sched.findIndex((s) => fr >= s.f0 && fr < s.f1), s = sched[Math.max(0, i)], k = Math.max(0, i);
        const bg = bgs[k % 3]; css(stw, "background", bg);
        sw.textContent = s.w; css(sw, "color", bg === C.w ? C.k : bg === C.r ? C.k : (k % 2 ? C.r : "#fff"));
        const sz = s.w.length > 7 ? 300 : 440; css(sw, "fontSize", sz + "px");
        tf(sw, { s: 1 + (fr - s.f0) * 0.12, r: (K.hash(k * 7) - 0.5) * 14, k: (K.hash(k * 3) - 0.5) * 16 });
      }
      css(fl, "opacity", (t >= strobeEnd && t < tSlam + 0.25 ? 1 - P(t, tSlam, tSlam + 0.25) : 0).toFixed(3));
      const post = t >= tSlam; css(dk, "opacity", post ? "1" : "0");
      if (post) {
        const d = t - tSlam, ex = io(P(t, tOut - 0.3, tOut));
        bk(t); sp.upd(t, 1 - P(t, tSlam + 0.6, tSlam + 2.2) * 0.7);
        css(burst, "transform", `scale(${(back(P(t, tSlam, tSlam + 0.3)) * (1 + Math.sin(d * 14) * 0.03)).toFixed(3)}) rotate(${(d * 25).toFixed(1)}deg)`);
        rings.forEach((g, j) => { const p = P(t, tSlam + j * 0.14, tSlam + j * 0.14 + 0.7); css(g, "opacity", p > 0 && p < 1 ? (1 - p).toFixed(3) : "0"); css(g, "transform", `scale(${(0.3 + out(p) * 5.5).toFixed(3)})`); });
        const ps = lerp(3.4, 1, back(P(t, tSlam, tSlam + 0.22)));
        css(pill, "opacity", "1"); css(pill, "transform", `translate(-50%,-50%) scale(${(ps * (1 + d * 0.035) * (1 + ex * 2.5)).toFixed(3)}) rotate(${(K.noise(t * 30, 9) * 1.5 * (1 - P(t, tSlam, tSlam + 0.6))).toFixed(2)}deg)`);
        slam(sub, t, tSlam + 0.4, { from: 0.7, blur: 8 });
        css(dk, "filter", ex > 0 ? `blur(${(ex * 24).toFixed(1)}px)` : "none");
      }
    };
  });

  // OUTRO: THAT'S IT FOR THIS VIDEO / WANT THIS FOR YOUR BRAND? / COMMENT POWER / LINK IN BIO / end card
  K.shot(tOut, K.DUR, C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.3); const bk = K.bokeh(r, 12, 29);
    const t1 = wt("That's", tOut - 0.1), t2 = wt("Want", t1), t3 = wt("Comment", t2), tpw = wt("power", t3), t4 = wt("Or", t3), tln = wt("link", t4 + 0.3), tEnd = window.VO_WORDS[window.VO_WORDS.length - 1][1] - 0.1;
    const a = T(r, "THAT'S IT FOR<br>THIS VIDEO", { size: 170, color: "#fff", css: "text-align:center;line-height:1" });
    const b = T(r, 'WANT THIS FOR<br>YOUR <span style="color:#FF2232">BRAND?</span>', { size: 170, color: "#fff", css: "text-align:center;line-height:1" });
    const bub = el("div", `position:absolute;left:960px;top:470px;transform:translate(-50%,-50%);padding:40px 80px;border-radius:40px;background:#fff;opacity:0;display:flex;align-items:center;gap:40px;box-shadow:0 0 80px rgba(255,255,255,.25)`, r);
    el("div", `font:400 90px ${F.A};color:#0A0A0A`, bub, "Comment");
    const pwr = el("div", `display:flex;align-items:center;gap:20px;padding:14px 40px 14px 24px;border-radius:80px;background:#FF2232;box-shadow:0 0 40px rgba(255,34,50,.7)`, bub);
    el("div", "", pwr, K.PMARK(80, "#fff", "#0A0A0A")); el("div", `font:400 90px ${F.A};color:#fff`, pwr, "POWER");
    const tail = el("div", "position:absolute;left:0;top:0", bub, `<svg width="80" height="60" style="position:absolute;left:120px;top:100%;margin-top:-4px"><path d="M0 0 L80 0 L10 60 Z" fill="#fff"/></svg>`);
    const send = T(r, "and we'll send you the link", { f: "M", size: 40, color: "#bbb", y: 680, css: "font-weight:600" });
    const lib = el("div", `position:absolute;left:960px;top:540px;transform:translate(-50%,-50%);display:flex;align-items:center;gap:30px;opacity:0`, r);
    el("div", `font:400 210px ${F.A};color:#fff;line-height:1;white-space:nowrap`, lib, 'LINK IN <span style="color:#FF2232">BIO</span>');
    const arr = el("div", `font:800 160px ${F.M};color:#FF2232`, lib, "↓");
    const end = el("div", `position:absolute;inset:0;opacity:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px`, r);
    el("div", "", end, K.PMARK(220, "#fff", "#FF2232"));
    el("div", `font:400 140px ${F.A};color:#fff;letter-spacing:.06em`, end, "POWER");
    el("div", `font:700 30px ${F.M};color:#aaa;letter-spacing:.45em`, end, "PREMIUM CONTENT PRODUCTION");
    hit(t1, 10, 6); hit(t2, 12, 8); hit(t3, 16, 12, 0.3); hit(t4, 12, 8); hit(tEnd, 14, 10, 0.3);
    return (t) => {
      bk(t);
      if (t < t2) slam(a, t, t1, { from: 1.3 }); else css(a, "opacity", "0");
      if (t >= t2 && t < t3) slam(b, t, t2, { from: 0.6 }); else css(b, "opacity", "0");
      const g3 = t >= t3 && t < t4;
      if (g3) { const p = P(t, t3, t3 + 0.3); css(bub, "opacity", "1"); css(bub, "transform", `translate(-50%,-50%) scale(${back(p).toFixed(3)})`); css(pwr, "transform", `scale(${(t >= tpw ? 1 + Math.max(0, 0.25 - (t - tpw)) : 0.8).toFixed(3)})`); slam(send, t, wt("send", t3), { from: 0.8, blur: 6 }); }
      else { css(bub, "opacity", "0"); css(send, "opacity", "0"); }
      const g4 = t >= t4 && t < tEnd;
      if (g4) { const p = P(t, t4, t4 + 0.3); css(lib, "opacity", "1"); css(lib, "transform", `translate(-50%,-50%) scale(${lerp(1.6, 1, out(p)).toFixed(3)})`); css(arr, "transform", `translateY(${(Math.abs(Math.sin((t - t4) * 6)) * 30).toFixed(0)}px)`); }
      else css(lib, "opacity", "0");
      if (t >= tEnd) { const p = out(P(t, tEnd, tEnd + 0.2)); css(end, "opacity", String(p)); css(end, "transform", `scale(${lerp(1.15, 1, p).toFixed(3)})`); } else css(end, "opacity", "0");
    };
  });
})();
