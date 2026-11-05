// Scene 1 (f0-300): cold open on off-white. Stacked "NO / <PROFANITY_WORD> / WAY." as a justified
// brutalist stack: NO and WAY. in matte black, the middle word inverted white inside an expanding red box.
// Zoom slams with 2-frame RGB shifts, micro rumble on every beat, red "! ! !" springing out of the corners,
// then a slice-glitch cut into scene 2.
const PK = window.PK;

export function buildS1(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 0, F1 = 300;
  root.style.background = C.light;
  // faint orthographic grid texture
  const grid = PK.el("div", { class: "abs", style: `inset:0;width:1080px;height:1920px;background-image:linear-gradient(#E3E3E8 2px, transparent 2px),linear-gradient(90deg,#E3E3E8 2px, transparent 2px);background-size:90px 90px;background-position:0 30px;opacity:.9` }, root);
  const world = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, root);

  const CX = 505; // stack centre x (safe zone 60..950)
  const STACK_W = 740;
  // build lines at a probe size, then fit each to the stack width (justified stack)
  const no = new PK.KineticText(world, "NO", { font: "Archivo Black", size: 100, color: C.dark, lineHeight: 1 });
  const way = new PK.KineticText(world, "WAY.", { font: "Archivo Black", size: 100, color: C.dark, lineHeight: 1 });
  const boxWrap = PK.el("div", { class: "abs" }, world);
  const box = PK.el("div", { class: "abs", style: `background:${C.red};` }, boxWrap);
  const mid = new PK.KineticText(boxWrap, PK.PROFANITY_WORD, { font: "Anton", size: 100, color: C.light, lineHeight: 1 });
  const fit = (kt, w) => {
    kt.setTracking(-0.02, true);
    const w0 = kt.inner.offsetWidth;
    const size = (100 * w) / w0;
    kt.inner.style.fontSize = size.toFixed(2) + "px";
    return size;
  };
  const sNo = fit(no, STACK_W);
  const sWay = fit(way, STACK_W);
  const PADX = 34;
  const sMid = fit(mid, STACK_W - PADX * 2);
  // cap heights (Archivo Black caps ~0.72em, Anton caps ~0.73em)
  const hNo = sNo * 0.74, hWay = sWay * 0.74, hMid = sMid * 0.75;
  const GAP = 26, BOXPADY = 26;
  const boxH = hMid + BOXPADY * 2;
  const total = hNo + GAP + boxH + GAP + hWay;
  const top = 860 - total / 2;
  const yNo = top + hNo / 2, yBox = top + hNo + GAP + boxH / 2, yWay = top + hNo + GAP + boxH + GAP + hWay / 2;
  box.style.cssText += `;left:${CX - STACK_W / 2}px;top:${yBox - boxH / 2}px;width:${STACK_W}px;height:${boxH}px;transform-origin:50% 50%;`;
  const boxRect = { x: CX - STACK_W / 2, y: yBox - boxH / 2, w: STACK_W, h: boxH };
  // Anton/Archivo glyph boxes are taller than caps: nudge the visual centre onto the cap centre
  const capNudge = (s, font) => (font === "Anton" ? s * 0.035 : s * 0.02);

  // "! ! !" clusters at the four corners of the stack
  const bangs = [];
  // cluster anchors sit just outside the stack corners, inside the safe zone even at the 1.12 zoom
  const corners = [
    { x: CX - STACK_W / 2 + 70, y: top - 100, dx: -1, dy: -1, rot: -12 },
    { x: CX + STACK_W / 2 - 70, y: top - 100, dx: 1, dy: -1, rot: 10 },
    { x: CX - STACK_W / 2 + 70, y: top + total + 92, dx: -1, dy: 1, rot: 9 },
    { x: CX + STACK_W / 2 - 70, y: top + total + 92, dx: 1, dy: 1, rot: -11 },
  ];
  corners.forEach((c, ci) => {
    for (let k = 0; k < 3; k++) {
      const e = PK.el("div", { class: "abs anton", style: `font-size:118px;line-height:1;color:${C.red};will-change:transform;transform-origin:50% 90%;` }, world);
      e.textContent = "!";
      bangs.push({ e, c, k, ci });
    }
  });

  // tiny technical annotations (matte grey mono) that ride with the stack
  const ann = PK.el("div", { class: "abs mono", style: `font-size:20px;font-weight:700;color:#6b6b72;letter-spacing:2px;white-space:nowrap` }, world);
  ann.textContent = "TAKE 01  //  COLD_OPEN.EXR  //  1080x1920  60P";
  const ann2 = PK.el("div", { class: "abs mono", style: `font-size:20px;font-weight:700;color:${C.red};letter-spacing:2px;white-space:nowrap` }, world);
  ann2.textContent = "[ IMPACT ]";

  const mbNo = PK.mblur(no.inner), mbWay = PK.mblur(way.inner), mbBox = PK.mblur(boxWrap);

  // ---- tracks ----
  const fNo = cue("s1.no_slam"), fMid = cue("s1.fucking_box"), fWay = cue("s1.way_slam"), fBang = cue("s1.bangs");
  const fZoom = cue("s1.zoom_slam"), fP2 = cue("s1.punch2"), fGl = cue("s1.glitch_out");
  const noScale = PK.track([[fNo, 2.6], [fNo + 9, 1, "out"]]);
  const boxSX = PK.track([[fMid, 0], [fMid + 12, 1, "punch"]]);
  const boxSY = PK.track([[fMid, 0.18], [fMid + 7, 1, "out"]]);
  const midTrack = PK.track([[fMid + 2, 0.55], [fMid + 18, -0.02, "out"]]);
  const wayY = PK.track([[fWay, 760], [fWay + 10, 0, "out"]]);
  // slow expansion of the red box after it lands ("expanding red box")
  const boxGrow = PK.track([[fMid + 12, 1], [F1, 1.045, "inOut"]]);
  // camera: zoom slams (about the stack centre) + slow push
  const camS = PK.track([[0, 1], [fZoom, 1.0, "linear"], [fZoom + 4, 1.1, "out"], [fP2, 1.07, "inOut"], [fP2 + 4, 1.1, "out"], [fGl, 1.08, "inOut"], [F1, 1.5, "in3"]]);
  const camR = PK.track([[fP2, 0], [fP2 + 4, -1.8, "out"], [fGl, -1.2, "inOut"], [F1, -1.2]]);

  PK.cams.push({ from: F0, to: F1, fn: (f) => ({ s: camS(f), r: camR(f), x: 0, y: 0, ox: CX, oy: 860 }) });
  PK.themes.push({ from: F0, to: F1, fn: () => "dark" });

  // impacts (RGB 2 frames) + beat rumbles
  PK.impacts.push({ f: fNo + 8, rgb: 14, len: 2 }, { f: fMid + 8, rgb: 12, len: 2 }, { f: fWay + 9, rgb: 12, len: 2, ang: Math.PI / 2 }, { f: fZoom, rgb: 22, len: 2 }, { f: fP2, rgb: 20, len: 2, ang: 0.3 });
  PK.rumbles.push({ f: fNo + 8, amp: 16, len: 14 }, { f: fMid + 8, amp: 10, len: 12 }, { f: fWay + 9, amp: 14, len: 12 }, { f: fZoom, amp: 22, len: 18 }, { f: fP2, amp: 22, len: 18 });
  for (let b = fZoom + 25; b < fGl; b += 25) if (b !== fP2) PK.rumbles.push({ f: b, amp: 6, len: 10 });
  PK.glitches.push({ from: fGl, to: F1, amt: (f) => 26 + 70 * PK.prog(f, fGl, F1) });
  PK.impacts.push({ f: fGl, rgb: 18, len: 2 }, { f: fGl + 5, rgb: 30, len: 2, ang: 0.2 }, { f: F1 - 3, rgb: 40, len: 3 });

  PK.on((f) => {
    if (f < F0 - 1 || f > F1 + 1) return;
    // NO
    const s = noScale(f), sPrev = noScale(f - 1);
    no.place(CX, yNo + capNudge(sNo, "x"), s, s);
    no.opacity(f >= fNo ? 1 : 0);
    mbNo(((s - sPrev) * STACK_W) / 2, ((s - sPrev) * hNo) / 2);
    // red box + middle word
    const bx = boxSX(f), by = boxSY(f), g = boxGrow(f);
    PK.css(boxWrap, "opacity", f >= fMid ? "1" : "0");
    PK.css(box, "transform", `scale(${(bx * g).toFixed(4)},${(by * (1 + (g - 1) * 1.6)).toFixed(4)})`);
    const vis = Math.max(0.0001, bx);
    // clip the word to the box while it expands
    const clipX = ((1 - vis) * STACK_W) / 2;
    PK.css(boxWrap, "clipPath", f < fMid + 12 ? `inset(${boxRect.y + boxH * (1 - by) / 2}px ${1080 - boxRect.x - boxRect.w + clipX}px ${1920 - boxRect.y - boxH + boxH * (1 - by) / 2}px ${boxRect.x + clipX}px)` : "none");
    mid.setTracking(midTrack(f));
    const ms = 1 + (g - 1) * 0.6;
    mid.place(CX, yBox + capNudge(sMid, "Anton"), ms, ms);
    mbBox(((boxSX(f) - boxSX(f - 1)) * STACK_W) / 2, 0);
    // WAY.
    const wy = wayY(f);
    way.place(CX, yWay + wy + capNudge(sWay, "x"), 1, 1);
    way.opacity(f >= fWay ? 1 : 0);
    mbWay(0, wy - wayY(f - 1));
    // ! ! ! springs (each cluster pops out of its corner; marks fan out "! ! !")
    for (const b of bangs) {
      const t0 = fBang + b.ci * 3 + b.k * 2;
      const t = (f - t0) / 60;
      const sp = PK.spring(t, 3.4, 0.3);
      let kick = 0;
      for (const kb of [fZoom, fZoom + 50, fP2, fP2 + 50]) { const tk = (f - kb - b.k * 2) / 60; if (tk > 0) kick += Math.exp(-tk * 8) * Math.sin(tk * 38) * 0.22; }
      const spread = (b.k - 1) * 44 * b.c.dx;          // "! ! !" side by side, fanning outward
      const x = b.c.x + spread * sp + b.c.dx * 26 * sp - 22;
      const y = b.c.y + b.c.dy * 24 * sp - 60 + Math.abs(b.k - 1) * 8 * b.c.dy * -1;
      const sc = Math.max(0, sp) * (1 + kick) * (1 - Math.abs(b.k - 1) * 0.1);
      const rot = b.c.rot + (b.k - 1) * 9 * b.c.dx + (1 - sp) * 30 * b.c.dx;
      PK.css(b.e, "transform", `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`);
      PK.css(b.e, "opacity", f >= t0 ? "1" : "0");
    }
    // annotations
    const ay = top + total + 200;
    PK.css(ann, "transform", `translate(${CX - STACK_W / 2}px,${ay}px)`);
    PK.css(ann, "opacity", f >= fWay + 12 ? "1" : "0");
    PK.css(ann2, "transform", `translate(${CX - 72}px,${top - 120}px)`);
    PK.css(ann2, "opacity", f >= fZoom && Math.floor(f / 6) % 2 === 0 ? "1" : "0");
    PK.css(grid, "opacity", (0.9 - 0.4 * PK.prog(f, fGl, F1)).toFixed(3));
  });
}
