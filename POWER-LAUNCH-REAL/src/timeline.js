// POWER launch "SAME FOOTAGE. DIFFERENT POWER." : one paused, seek-safe GSAP timeline.
// Every value is a function of timeline time (no clocks / randomness). Cue times come from window.CFG (src/build.py).
(function () {
  const { W, H, VERT, D, C, VR, P, GAPS, cutpts, grid, TRK, mont, box, F } = window.CFG;
  const $ = (id) => document.getElementById(id);
  const tl = gsap.timeline({ paused: true });
  const Z = ["grid", "editor", "vframe", "viewer", "rec", "rawLab", "same3", "tlp", "s8", "s9", "s10", "s11", "grain"];
  Z.forEach((id, i) => { $(id).style.zIndex = i + 1; $(id).style.position = "absolute"; });
  const scene = (id, t0, t1) => { const e = $(id); tl.set(e, { autoAlpha: 0 }, 0); tl.set(e, { autoAlpha: 1 }, t0); if (t1 < D) tl.set(e, { autoAlpha: 0 }, t1); };
  const pop = (el, t, from, to, dur, ease) => tl.fromTo(el, Object.assign({ immediateRender: false }, from), Object.assign({ duration: dur || 0.3, ease: ease || "power3.out" }, to), t);
  const pad = (n) => String(n).padStart(2, "0");
  const tc = (sec) => { const f = Math.floor(sec * 30 + 1e-6); return `00:${pad(Math.floor(f / 1800))}:${pad(Math.floor(f / 30) % 60)}:${pad(f % 30)}`; };

  // ---------- S1 wall of uploads -> one raw clip ----------
  scene("grid", 0, C.zoomEnd + 0.05);
  const g = $("grid"), s0 = 1.10;
  const cx = (s) => W / 2 - grid.gx - s * grid.GW / 2, cy = (s) => H / 2 - grid.gy - s * grid.GH / 2;
  const k = W / grid.tw;
  // keep the target tile centred while the wall pulls back, then dive into it
  const tcx = grid.tx + grid.tw / 2, tcy = grid.ty + grid.th / 2;
  tl.fromTo(g, { x: cx(s0), y: cy(s0), scale: s0 }, { x: cx(1.0), y: cy(1.0), scale: 1.0, duration: C.most, ease: "sine.inOut" }, 0);
  tl.to(g, { x: -grid.gx - k * grid.tx, y: -grid.gy - k * grid.ty, scale: k, duration: C.zoomEnd - C.most, ease: "power3.inOut" }, C.most);
  tl.to("#grid .tlab", { opacity: 0, duration: 0.2 }, C.most);
  tl.to("#grid .tile", { borderRadius: 0, duration: 0.3 }, C.zoomEnd - 0.3);

  // ---------- program viewer ----------
  scene("viewer", C.zoomEnd, C.seen + 0.04);
  const vw = $("viewer"), vc = $("vcontent");
  tl.set(vw, { x: 0, y: 0, scale: 1 }, 0);
  tl.fromTo(vc, { scale: 1.0 }, { scale: 1.065, duration: C.now - C.zoomEnd, ease: "none" }, C.zoomEnd);
  tl.to(vw, { x: VR.x, y: VR.y, scale: VR.s, duration: 0.5, ease: "power3.inOut" }, C.now);
  tl.set(vc, { scale: 1.0 }, C.rewind);
  tl.to(vw, { x: 0, y: 0, scale: 1, duration: 0.36, ease: "power3.inOut" }, C.move);

  // ---------- REC overlay + raw labels ----------
  tl.set("#rec", { autoAlpha: 1 }, 0);
  tl.to("#rec", { autoAlpha: 0, duration: 0.25 }, C.now);
  pop("#rawLab", C.zoomEnd + 0.15, { opacity: 0 }, { opacity: 1 }, 0.3);
  tl.to("#rawLab", { opacity: 0, duration: 0.2 }, C.now);
  ["camera", "person", "idea"].forEach((c, i) => pop("#sm" + i, C[c], { opacity: 0, y: 10 }, { opacity: 1, y: 0 }, 0.28));
  tl.to("#same3", { opacity: 0, duration: 0.2 }, C.now);

  // ---------- editor + timeline ----------
  scene("editor", C.now, C.move + 0.3); scene("vframe", C.now, C.move + 0.3);
  pop("#editor", C.now, { opacity: 0 }, { opacity: 1 }, 0.35);
  pop("#vframe", C.now + 0.35, { opacity: 0 }, { opacity: 1 }, 0.15);
  tl.to(["#editor", "#vframe"], { opacity: 0, duration: 0.25 }, C.move);
  scene("tlp", C.now, C.move + 0.4);
  pop("#tlp", C.now + 0.1, { y: P.tx ? 420 : 420, opacity: 0 }, { y: 0, opacity: 1 }, 0.45);
  tl.to("#tlp", { y: 460, opacity: 0, duration: 0.32, ease: "power3.in" }, C.move);
  // razor cut marks + blade clicks
  const vy = TRK + 12 + TRK / 2;
  const segsV = document.querySelectorAll("#rowV .seg"), segsA = document.querySelectorAll("#rowA .seg");
  [segsV, segsA].forEach((L) => L.forEach((s, j) => { if (j) { const c = document.createElement("div"); c.className = "cutl"; c.style.cssText = "position:absolute;left:0;top:0;bottom:0;width:2px;background:#fff;opacity:0"; s.appendChild(c); } }));
  const blade = $("blade");
  const bx = (c) => c * P.pps - 4, by = vy - 22 + 10;
  tl.set(blade, { x: bx(cutpts[0]) + 40, y: by + 30, opacity: 0 }, 0);
  pop(blade, C.cutStart, { opacity: 0 }, { opacity: 1, x: bx(cutpts[0]), y: by }, 0.16);
  const clickT = [11.10, 11.25, 11.40, 11.55];
  clickT.forEach((t, i) => {
    if (i) tl.to(blade, { x: bx(cutpts[i]), y: by, duration: 0.1, ease: "power2.inOut" }, t - 0.11);
    tl.to(blade, { scale: 0.82, duration: 0.04, yoyo: true, repeat: 1, transformOrigin: "15% 85%" }, t);
    tl.set([segsV[i + 1].querySelector(".cutl"), segsA[i + 1].querySelector(".cutl")], { opacity: 0.95 }, t + 0.02);
  });
  tl.to(blade, { opacity: 0, duration: 0.15 }, C.air - 0.02);
  const gapEls = document.querySelectorAll(".seg.gap");
  tl.set(document.querySelectorAll(".seg.gap .sel"), { backgroundColor: "rgba(227,23,55,.38)", borderWidth: 2 }, 11.62);
  const tip = $("rippleTip");
  tl.set(tip, { x: bx(cutpts[3]) + 28, y: by - 34 }, 0);
  pop(tip, 11.62, { opacity: 0 }, { opacity: 1 }, 0.08);
  tl.to(tip, { opacity: 0, duration: 0.12 }, C.resume - 0.05);
  tl.to(gapEls, { width: 0, duration: 0.2, ease: "power2.inOut" }, C.air);
  // caption track + caption blocks
  pop("#trT", 12.24, { opacity: 0 }, { opacity: 1 }, 0.2); pop("#labT", 12.24, { opacity: 0 }, { opacity: 1 }, 0.2);
  const seqS = (t) => t < C.rewind ? 0 : t < C.cutStart ? t - C.rewind : t < C.resume ? C.cutStart - C.rewind : (C.cutStart - C.rewind) + (t - C.resume);
  [[C.wmake, 0.15], [C.wevery, 0.45], [C.wword, 0.75]].forEach(([t, w], i) => {
    tl.set("#tc" + i, { left: seqS(t) * P.pps, width: w * P.pps }, 0);
    pop("#tc" + i, t, { opacity: 0, scaleX: 0.2, transformOrigin: "0 50%" }, { opacity: 1, scaleX: 1 }, 0.12);
  });
  pop("#fxChip", 13.90, { opacity: 0, y: -4 }, { opacity: 1, y: 0 }, 0.2);

  // ---------- captions demo ----------
  pop("#cw0", C.wmake, { opacity: 0, scale: 0.6, y: 24 }, { opacity: 1, scale: 1, y: 0, ease: "back.out(2.4)" }, 0.18);
  pop("#cw1", C.wevery, { opacity: 0, scale: 0.6, y: 24 }, { opacity: 1, scale: 1, y: 0, ease: "back.out(2.4)" }, 0.16);
  pop("#cw2", C.wword, { opacity: 0, scale: 1.45, y: 0 }, { opacity: 1, scale: 1, y: 0, ease: "back.out(2.0)" }, 0.2);
  tl.to(".cw", { opacity: 0, duration: 0.12 }, C.capOut);

  // ---------- colour grade wipe (before | after) ----------
  const gl_ = $("gradeL"), sl = document.querySelector("#splitLine .sl");
  tl.set(gl_, { clipPath: "inset(0px 0px 0px " + W + "px)" }, 0);
  tl.set(sl, { x: W }, 0);
  pop("#splitLine", 13.88, { opacity: 0 }, { opacity: 1 }, 0.08);
  const mid = Math.round(W * 0.52);
  tl.to(gl_, { clipPath: "inset(0px 0px 0px " + mid + "px)", duration: 0.32, ease: "power2.out" }, 13.90);
  tl.to(sl, { x: mid, duration: 0.32, ease: "power2.out" }, 13.90);
  tl.to(gl_, { clipPath: "inset(0px 0px 0px 0px)", duration: 0.36, ease: "power2.inOut" }, 14.42);
  tl.to(sl, { x: 0, duration: 0.36, ease: "power2.inOut" }, 14.42);
  tl.to("#splitLine", { opacity: 0, duration: 0.1 }, 14.78);
  pop(["#lblB", "#lblA"], 13.98, { opacity: 0 }, { opacity: 1 }, 0.15);
  tl.to(["#lblB", "#lblA"], { opacity: 0, duration: 0.12 }, 14.40);

  // ---------- make it move ----------
  tl.to(vc, { scale: 1.16, duration: 0.34, ease: "power3.out" }, C.wmake && 15.08);
  pop("#leak", 15.12, { opacity: 0 }, { opacity: 0.8 }, 0.22, "sine.out");
  tl.fromTo(".lk1", { x: -W * 0.15 }, { x: W * 0.25, duration: 0.65, ease: "none" }, 15.12);
  tl.to("#leak", { opacity: 0, duration: 0.3 }, 15.42);
  pop("#lt", 15.24, { opacity: 0, x: -30 }, { opacity: 1, x: 0 }, 0.3);
  pop(".ltbar", 15.24, { scaleY: 0, transformOrigin: "50% 100%" }, { scaleY: 1 }, 0.22);
  pop("#callout", 15.42, { opacity: 0 }, { opacity: 1 }, 0.1);
  pop(".cdot", 15.42, { scale: 0 }, { scale: 1, ease: "back.out(3)" }, 0.18);
  pop(".cline", 15.45, { scaleX: 0 }, { scaleX: 1 }, 0.14);
  pop(".cbox", 15.52, { opacity: 0, y: 8 }, { opacity: 1, y: 0 }, 0.16);
  tl.set(["#lt", "#callout"], { opacity: 0 }, C.editCut);
  tl.set(vc, { scale: 1.0 }, C.editCut);

  // ---------- S8 gets seen ----------
  scene("s8", C.seen, C.same);
  const hero = VERT ? "F_v916" : "F_h169", hr = F[VERT ? "v916" : "h169"];
  tl.fromTo("#" + hero, { x: -hr[0], y: -hr[1], scale: W / hr[2], transformOrigin: "0 0" }, { x: 0, y: 0, scale: 1, duration: 0.38, ease: "power3.inOut" }, C.seen);
  const others = ["F_v916", "F_h169", "F_sq"].filter((x) => x !== hero);
  others.forEach((id, i) => pop("#" + id, 16.46 + i * 0.07, { opacity: 0, scale: 0.7, y: 40, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1, y: 0, ease: "back.out(1.6)" }, 0.34));
  pop("#" + hero + " .flab", 16.5, { opacity: 0 }, { opacity: 1 }, 0.2);
  const cards = document.querySelectorAll("#wall .card");
  cards.forEach((c, i) => pop(c, 16.85 + (i % 6) * 0.04, { opacity: 0, scale: 0.86, transformOrigin: "50% 50%" }, { opacity: 1, scale: 1 }, 0.36));
  tl.fromTo("#wall", { scale: 1.0, transformOrigin: "50% 50%" }, { scale: 1.06, duration: C.same - 16.8, ease: "none" }, 16.8);
  tl.fromTo("#fmts", { scale: 1.0, transformOrigin: "50% 50%" }, { scale: 1.035, duration: C.same - 16.6, ease: "none" }, 16.6);
  pop("#cnt", 16.62, { opacity: 0, y: 10 }, { opacity: 1, y: 0 }, 0.25);

  // ---------- S9 split ----------
  scene("s9", C.same, C.mont + 0.16);
  tl.fromTo(".hin", { scale: 1.0, transformOrigin: "50% 40%" }, { scale: 1.045, duration: C.mont - C.same, ease: "none" }, C.same);
  pop(".s9scrim", C.same + 0.1, { opacity: 0 }, { opacity: 1 }, 0.3);
  pop("#s9a", C.footage - 0.06, { opacity: 0, y: 26 }, { opacity: 1, y: 0 }, 0.3);
  pop("#s9b", C.different - 0.06, { opacity: 0, y: 26 }, { opacity: 1, y: 0 }, 0.3);
  // whip-pan into the montage
  tl.to("#s9", { x: -W, filter: "blur(16px)", duration: 0.28, ease: "power2.inOut" }, C.mont - 0.14);

  // ---------- S10 montage ----------
  scene("s10", C.mont - 0.14, C.black);
  mont.forEach(([a, b], i) => { const e = $("mc" + i); tl.set(e, { autoAlpha: 0 }, 0); tl.set(e, { autoAlpha: 1 }, a); tl.set(e, { autoAlpha: 0 }, Math.min(b, C.black)); });
  tl.fromTo("#mc0", { x: W, filter: "blur(16px)" }, { x: 0, filter: "blur(0px)", duration: 0.28, ease: "power2.inOut" }, C.mont - 0.14);
  // subtle per-shot push so stills of motion never feel static
  mont.forEach(([a, b], i) => tl.fromTo("#mc" + i + " video", { scale: 1.0 }, { scale: 1.04, duration: b - a, ease: "none", immediateRender: false }, a));
  const dk = $("mdark");
  tl.set(dk, { opacity: 0 }, 0);
  tl.to(dk, { opacity: 0.45, duration: 0.12 }, 21.34);
  tl.to(dk, { opacity: 0.32, duration: 0.2 }, 22.10);
  tl.to(dk, { opacity: 0.55, duration: 0.1 }, C.editing - 0.08);
  pop("#pw", 21.34, { opacity: 0 }, { opacity: 1 }, 0.06);
  tl.set(".pww", { opacity: 0 }, 0);
  pop(".pwk", 21.34, { opacity: 0, y: 10 }, { opacity: 1, y: 0 }, 0.2);
  pop("#kscrim", C.content - 0.1, { opacity: 0 }, { opacity: 1 }, 0.2);
  tl.to("#kscrim", { opacity: 0, duration: 0.15 }, C.editing - 0.15);
  pop(".pww", 21.34, { opacity: 0, scale: 1.18, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }, 0.26);
  tl.to("#pw", { opacity: 0, duration: 0.15 }, 22.02);
  pop("#k0", C.content - 0.05, { opacity: 0, y: 8 }, { opacity: 1, y: 0 }, 0.25);
  ["creators", "streamers", "brands"].forEach((c, i) => pop("#k" + (i + 1), C[c] - 0.04, { opacity: 0, y: 12 }, { opacity: 1, y: 0 }, 0.22));
  tl.to("#kick", { opacity: 0, duration: 0.15 }, C.editing - 0.15);
  ["editing", "motion", "growth"].forEach((c, i) => {
    pop("#sl" + i, C[c] - 0.03, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, ease: "power4.out" }, 0.16);
    if (i < 2) tl.set("#sl" + i, { opacity: 0 }, C[["motion", "growth"][i]] - 0.03);
  });
  tl.set("#sl2", { opacity: 0 }, C.black);

  // ---------- S11 launch ----------
  scene("s11", C.black, D);
  const cv = $("glass");
  const blk = document.createElement("canvas"); blk.width = 64; blk.height = 36; const bc = blk.getContext("2d"); bc.fillStyle = "#000"; bc.fillRect(0, 0, 64, 36);
  const G = window.POWERGlass ? window.POWERGlass(cv, { imgA: blk, imgB: blk, box: box, form0: C.form0, form1: C.form1, set1: C.set1, sw0: C.sw0, sw1: C.sw1, bgFade0: C.black + 0.1, bgFade1: C.black + 1.1 }) : null;
  pop("#ewm", C.form1 - 0.05, { opacity: 0, y: 22, letterSpacing: "0.32em" }, { opacity: 1, y: 0, letterSpacing: "0.14em" }, 0.6);
  pop("#live", C.live, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, ease: "back.out(2)" }, 0.28);
  pop("#mail", C.email, { opacity: 0, y: 10 }, { opacity: 1, y: 0 }, 0.4);

  // ---------- per-frame derived values (timecodes, playhead, counter, typing, glass) ----------
  const recTC = $("recTC"), edTC = $("edTC"), tlTC = $("tlTC"), ph = $("ph"), tool = $("toolLab"), cntN = $("cntN"), domT = $("domT"), caret = $("caret"), ldot = $("ldot"), grain = $("grain"), rdot = document.querySelector(".rdot");
  const DOM = "powerstudios.online";
  let lastGlass = -1;
  function U(t) {
    const f = Math.round(t * 30);
    recTC.textContent = tc(t + 14.4);
    rdot.style.opacity = (Math.floor(t * 2) % 2) ? 0.25 : 1;
    const s = seqS(t);
    edTC.textContent = tc(s); tlTC.textContent = tc(s);
    ph.style.transform = `translateX(${s * P.pps}px)`;
    tool.textContent = t >= C.cutStart && t < 11.6 ? "RAZOR (C)" : t >= 11.6 && t < C.resume ? "RIPPLE DELETE" : "SELECTION (V)";
    const n = t < 16.9 ? 3 : Math.min(24, 3 + Math.floor((t - 16.9) / 1.15 * 21));
    cntN.textContent = pad(n);
    const k2 = Math.max(0, Math.min(DOM.length, Math.floor((t - C.domain) / (C.domainEnd - C.domain) * DOM.length + 1e-6)));
    domT.textContent = t < C.domain ? "" : DOM.slice(0, Math.max(1, k2));
    caret.style.opacity = t >= C.domain - 0.1 && t < 31.2 ? ((Math.floor(t * 3) % 2 && t > C.domainEnd) ? 0 : 1) : 0;
    const p = (t - C.live) % 1.0; const pa = t >= C.live ? Math.max(0, 1 - p) : 0;
    ldot.style.boxShadow = `0 0 0 ${(p * 14).toFixed(1)}px rgba(227,23,55,${(0.55 * pa).toFixed(2)})`;
    grain.style.backgroundPosition = `${(f * 137) % 512}px ${(f * 263) % 512}px`;
    if (G && t >= C.black - 0.01 && f !== lastGlass) { G.draw(t); lastGlass = f; }
  }
  tl.to({ v: 0 }, { v: 1, duration: D, ease: "none", onUpdate: () => U(tl.time()) }, 0);
  U(0);
  window.__timelines["main"] = tl;
})();
