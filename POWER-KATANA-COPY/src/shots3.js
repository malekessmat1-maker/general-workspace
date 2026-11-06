// Shots 56 s - end
(function () {
  const { C, F, T, tf, slam, P, out, io, back, lerp, el, css, wt, hit, elastic } = K;
  const tHe = wt("Here?", 55), tBr = wt("Brief.", tHe), tAndV = wt("And", tBr), tYe = wt("Yeah!", tAndV), tFr = wt("From", tYe), tFu = wt("Fuck!", tFr);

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
  K.shot(tFu, tFu + 1.3, C.r, (r) => {
    el("div", "position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#ff8a92 0%,#FF2232 60%)", r);
    const f = T(r, "FUUUUUCK", { size: 250, color: C.k, x: 120, y: 540, a: "l" }); const L = K.letters(f);
    hit(tFu, 30, 22, 0.6);
    return (t) => {
      css(f, "opacity", "1"); tf(f, { x: 120 - (t - tFu) * 120, k: -6 });
      L.forEach((s, i) => { const p = P(t, tFu + i * 0.06, tFu + i * 0.06 + 0.12); css(s, "opacity", p > 0 ? "1" : "0"); css(s, "transform", `scaleX(${(1 + (1 - out(p)) * 2).toFixed(3)}) translateY(${(K.noise(t * 14 + i, 4) * 10).toFixed(1)}px)`); css(s, "filter", p < 1 ? `blur(${((1 - p) * 10).toFixed(1)}px)` : "none"); });
      const ex = P(t, tFu + 1.0, tFu + 1.3); css(r, "filter", ex > 0 ? `blur(${(ex * 26).toFixed(1)}px) brightness(${(1 - ex * 0.8).toFixed(2)})` : "none");
    };
  });

  // POWER hero lockup
  const tHow = tFu + 3.9;
  K.shot(tFu + 1.3, tHow, C.k, (r) => {
    el("div", "position:absolute;inset:0;background:radial-gradient(ellipse 65% 55% at 50% 50%,#7a0914 0%,#0A0A0A 75%)", r);
    const bk = K.bokeh(r, 18, 27);
    const flare = el("div", "position:absolute;left:0;top:540px;width:1920px;height:6px;margin-top:-3px;background:linear-gradient(90deg,transparent,#FF2232 25%,#fff 50%,#FF2232 75%,transparent)", r);
    const pill = K.pill(r, 1.2);
    const sub = T(r, "PREMIUM CONTENT PRODUCTION", { f: "M", size: 36, color: "#fff", y: 790, ls: 0.4, css: "font-weight:700" });
    const t0 = tFu + 1.3; hit(t0 + 0.3, 20, 14, 0.5);
    return (t) => {
      bk(t);
      const fp = P(t, t0, t0 + 0.35); css(flare, "transform", `scaleX(${out(fp).toFixed(3)})`); css(flare, "opacity", String(1 - P(t, t0 + 0.5, t0 + 1.2)));
      const p = P(t, t0 + 0.3, t0 + 0.6); css(pill, "opacity", p > 0 ? "1" : "0"); css(pill, "transform", `translate(-50%,-50%) scaleX(${lerp(0.02, 1, out(p)).toFixed(3)}) scale(${(1 + (t - t0) * 0.03).toFixed(3)})`);
      slam(sub, t, t0 + 0.8, { from: 0.8, blur: 6 });
      const ex = io(P(t, tHow - 0.35, tHow)); css(r, "opacity", String(1 - ex));
    };
  });

  // HOW IT WORKS (music section): captioned steps over a POWER project board
  const tOut = window.VO_LINES.find((l) => l.ref > 85).start; // "That's it for this video."
  K.shot(tHow, tOut, "#0E0E11", (r) => {
    el("div", "", r).className = "dots";
    const steps = [
      ["01", "Send the brief", "Tell us what you want to see."],
      ["02", "Script & storyboard", "Every beat planned before a frame is made."],
      ["03", "Edit & motion", "Kinetic type, shapes, 3D, camera."],
      ["04", "Sound & polish", "Music, SFX, mix, colour."],
      ["05", "Delivered", "Every format, ready to post."],
    ];
    const board = el("div", `position:absolute;left:1000px;top:150px;width:780px;height:780px;border-radius:30px;background:#18181D;border:2px solid #2c2c34;box-shadow:0 30px 90px rgba(0,0,0,.6);padding:40px`, r);
    el("div", `display:flex;align-items:center;gap:16px;font:400 34px ${F.A};color:#fff;margin-bottom:30px`, board, `<div style="width:52px;height:52px">${K.PMARK(52, "#fff", "#FF2232")}</div>POWER project`);
    const rows = steps.map(([n, a, b]) => {
      const row = el("div", `display:flex;align-items:center;gap:24px;height:116px;border-top:2px solid #2a2a31`, board);
      const chk = el("div", `width:58px;height:58px;border-radius:50%;border:4px solid #444;display:flex;align-items:center;justify-content:center;font:800 30px ${F.M};color:#fff;flex:none`, row, "");
      const tx = el("div", "", row, `<div style="font:700 20px ${F.M};color:#777;letter-spacing:.2em">STEP ${n}</div><div style="font:400 40px ${F.A};color:#fff;margin-top:6px">${a}</div>`);
      return { row, chk, tx };
    });
    const cap = T(r, "", { size: 108, color: "#fff", x: 120, y: 470, a: "l", css: "line-height:1.05;white-space:normal;width:820px" });
    const sub = T(r, "", { f: "M", size: 32, color: "#aaa", x: 124, y: 700, a: "l", css: "font-weight:500;white-space:normal;width:820px;line-height:1.4" });
    const num = T(r, "", { f: "M", size: 40, color: "#FF2232", x: 124, y: 300, a: "l", css: "font-weight:800;letter-spacing:.3em" });
    const bar = el("div", "position:absolute;left:120px;top:900px;width:780px;height:8px;background:#2a2a31;border-radius:4px", r);
    const barf = el("div", "position:absolute;left:0;top:0;height:8px;background:#FF2232;border-radius:4px", bar);
    const N = steps.length, span = (tOut - tHow - 0.6) / N;
    for (let i = 0; i < N; i++) hit(tHow + 0.3 + i * span, 6, 5);
    return (t) => {
      const p0 = out(P(t, tHow, tHow + 0.5)); css(board, "transform", `translateX(${((1 - p0) * 900).toFixed(0)}px) perspective(1600px) rotateY(${(-8 + Math.sin(t * 0.4) * 2).toFixed(2)}deg)`);
      const k = Math.max(0, Math.min(N - 1, Math.floor((t - tHow - 0.3) / span))); const ts = tHow + 0.3 + k * span;
      const st = steps[k];
      cap.textContent = st[1]; sub.textContent = st[2]; num.textContent = "STEP " + st[0];
      [cap, sub, num].forEach((e, i) => slam(e, t, ts + i * 0.08, { from: i === 0 ? 1.15 : 1, x: e._x, blur: 10 }));
      const ex = P(t, ts + span - 0.25, ts + span); if (k < N - 1 && ex > 0) [cap, sub, num].forEach((e) => css(e, "opacity", String(1 - ex)));
      rows.forEach((o, i) => {
        const done = t >= tHow + 0.3 + i * span + span * 0.6, act = i === k;
        css(o.chk, "borderColor", done ? "#FF2232" : act ? "#fff" : "#444"); css(o.chk, "background", done ? "#FF2232" : "transparent"); o.chk.textContent = done ? "✓" : "";
        css(o.row, "opacity", i <= k ? "1" : "0.35"); css(o.row, "transform", `translateX(${(act ? 16 : 0)}px)`);
      });
      css(barf, "width", `${(780 * P(t, tHow + 0.3, tOut - 0.3)).toFixed(0)}px`);
      const fo = io(P(t, tOut - 0.3, tOut)); css(r, "filter", fo > 0 ? `blur(${(fo * 16).toFixed(1)}px)` : "none");
    };
  });

  // OUTRO: THAT'S IT FOR THIS VIDEO / WANT THIS FOR YOUR BRAND? / COMMENT POWER / LINK IN BIO / end card
  K.shot(tOut, K.DUR, C.k, (r) => {
    el("div", "", r).className = "dots"; K.glow(r, "255,30,45", 0.3); const bk = K.bokeh(r, 12, 29);
    const t1 = wt("That's", tOut - 0.1), t2 = wt("Want", t1), t3 = wt("Comment", t2), tpw = wt("power", t3), t4 = wt("Or", t3), tln = wt("link", t4 + 0.3), tEnd = window.VO_WORDS[window.VO_WORDS.length - 1][1];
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
    hit(t1, 10, 6); hit(t2, 12, 8); hit(t3, 16, 12, 0.3); hit(t4, 12, 8); hit(tEnd + 0.4, 10, 6);
    return (t) => {
      bk(t);
      if (t < t2) slam(a, t, t1, { from: 1.3 }); else css(a, "opacity", "0");
      if (t >= t2 && t < t3) slam(b, t, t2, { from: 0.6 }); else css(b, "opacity", "0");
      const g3 = t >= t3 && t < t4;
      if (g3) { const p = P(t, t3, t3 + 0.3); css(bub, "opacity", "1"); css(bub, "transform", `translate(-50%,-50%) scale(${back(p).toFixed(3)})`); css(pwr, "transform", `scale(${(t >= tpw ? 1 + Math.max(0, 0.25 - (t - tpw)) : 0.8).toFixed(3)})`); slam(send, t, wt("send", t3), { from: 0.8, blur: 6 }); }
      else { css(bub, "opacity", "0"); css(send, "opacity", "0"); }
      const g4 = t >= t4 && t < tEnd + 0.4;
      if (g4) { const p = P(t, t4, t4 + 0.3); css(lib, "opacity", "1"); css(lib, "transform", `translate(-50%,-50%) scale(${lerp(1.6, 1, out(p)).toFixed(3)})`); css(arr, "transform", `translateY(${(Math.abs(Math.sin((t - t4) * 6)) * 30).toFixed(0)}px)`); }
      else css(lib, "opacity", "0");
      if (t >= tEnd + 0.4) { const p = out(P(t, tEnd + 0.4, tEnd + 0.9)); css(end, "opacity", String(p)); css(end, "transform", `scale(${lerp(1.15, 1, p).toFixed(3)})`); } else css(end, "opacity", "0");
    };
  });
})();
