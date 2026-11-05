// Scene 7 (f2040-2400): rapid-fire breakdown. Background strobes #080808 <-> #F4F4F6 every 0.8 s
// (48 frames) with keyword flashes and instant scale-snaps on every cut.
//   34-36 s LAYERS       null bounding boxes, per-letter boxes, anchor points + parent lines
//   36-38 s SPEED GRAPH  neon red bezier speed curve drawing on in a graph editor
//   38-40 s PURE CODE    scrolling terminal source + binary columns
const PK = window.PK;

export function buildS7(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 2040, F1 = 2400, FL = PK.C.cues["s7.flash_every"];
  const fA = cue("s7.layers"), fB = cue("s7.speed_graph"), fC = cue("s7.pure_code");
  const CX = 505;
  const bg = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, root);
  const gridBg = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;background-size:90px 90px;" }, root);
  const svg = PK.svg("svg", { width: 1080, height: 1920, viewBox: "0 0 1080 1920", style: "position:absolute;inset:0;overflow:visible" }, root);
  const world = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, root);
  const fit = (kt, w) => { kt.setTracking(-0.005, true); const s = (100 * w) / kt.inner.offsetWidth; kt.inner.style.fontSize = s.toFixed(2) + "px"; return s; };

  // ---------- A: LAYERS ----------
  const A = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, world);
  const ghosts = [0, 1, 2].map(() => new PK.KineticText(A, "LAYERS", { font: "Anton", size: 100, color: "transparent", lineHeight: 1 }));
  const layers = new PK.KineticText(A, "LAYERS", { font: "Anton", size: 100, color: C.light, lineHeight: 1 });
  const sA = fit(layers, 760);
  ghosts.forEach((g) => { fit(g, 760); g.inner.style.webkitTextStroke = "3px #FF1A2A"; });
  const AY = 820, capA = sA * 0.74;
  const gA = PK.svg("g", {}, svg);
  const mainBox = PK.UI.boundingBox(gA, C.red, "LAYER 04 · TEXT · LAYERS");
  mainBox.set(CX - 400, AY - capA / 2 - 30, 800, capA + 60);
  const letterBoxes = [];
  // per-letter boxes (measured once)
  let lx = CX - 380;
  layers.letters.forEach((l, i) => {
    const w = l.offsetWidth;
    const bx = PK.UI.boundingBox(gA, C.red);
    bx.set(lx + 4, AY - capA / 2 - 8, w - 8, capA + 16);
    letterBoxes.push({ bx, cx: lx + w / 2 });
    lx += w;
  });
  const nullG = PK.svg("g", {}, gA);
  const nul = PK.UI.nullObject(nullG, "NULL_CTRL");
  const parentLines = letterBoxes.map((b) => PK.svg("line", { x1: CX, y1: AY + 360, x2: b.cx, y2: AY, stroke: C.red, "stroke-width": 1.5, "stroke-dasharray": "5 6" }, gA));
  const anchors = letterBoxes.map((b) => { const g = PK.svg("g", { transform: `translate(${b.cx},${AY})` }, gA); PK.svg("circle", { r: 7, fill: "none", stroke: C.red, "stroke-width": 2.5 }, g); PK.svg("path", { d: "M-13 0H13M0 -13V13", stroke: C.red, "stroke-width": 2 }, g); return g; });
  const layerList = PK.el("div", { class: "abs mono", style: "font-size:21px;font-weight:700;line-height:1.75;white-space:pre;letter-spacing:1px" }, A);
  layerList.textContent = "■ 04  TEXT · LAYERS\n□ 03  NULL_CTRL\n□ 02  ADJUSTMENT\n□ 01  PRE-COMP";

  // ---------- B: SPEED GRAPH ----------
  const B = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, world);
  const speed = new PK.KineticText(B, "SPEED", { font: "Anton", size: 100, color: C.light, lineHeight: 1 });
  const graph = new PK.KineticText(B, "GRAPH", { font: "Anton", size: 100, color: C.light, lineHeight: 1 });
  const sB = fit(speed, 700); fit(graph, 700);
  const capB = sB * 0.74;
  const gB = PK.svg("g", {}, svg);
  const GX = 110, GY = 1010, GW = 800, GH = 470;
  const axes = PK.svg("g", { "stroke-width": 2 }, gB);
  const gridLines = [];
  for (let i = 0; i <= 8; i++) gridLines.push(PK.svg("line", { x1: GX + (GW * i) / 8, y1: GY, x2: GX + (GW * i) / 8, y2: GY + GH, "stroke-width": 1 }, axes));
  for (let i = 0; i <= 5; i++) gridLines.push(PK.svg("line", { x1: GX, y1: GY + (GH * i) / 5, x2: GX + GW, y2: GY + (GH * i) / 5, "stroke-width": 1 }, axes));
  const axL = PK.svg("path", { d: `M${GX} ${GY - 10}V${GY + GH}H${GX + GW + 10}`, fill: "none", "stroke-width": 3 }, axes);
  const axT = [];
  const mkT = (x, y, t, a = "start") => { const e = PK.svg("text", { x, y, "font-family": "JetBrains Mono", "font-size": 18, "font-weight": 700, "text-anchor": a }, gB); e.textContent = t; axT.push(e); return e; };
  mkT(GX, GY - 22, "SPEED  px/s");
  mkT(GX + GW, GY + GH + 34, "TIME  f", "end");
  ["0", "12", "24", "36", "48"].forEach((t, i) => mkT(GX + (GW * i) / 4, GY + GH + 34, t, "middle"));
  const vRead = mkT(GX + GW, GY - 22, "", "end");
  // speed curve: fast rise, huge peak, long expo decay (the brief's cubic-bezier(0.16,1,0.3,1) as speed)
  const P = [[GX, GY + GH], [GX + 60, GY + GH - 20], [GX + 110, GY + 10], [GX + 170, GY + 40], [GX + 330, GY + GH - 150], [GX + 560, GY + GH - 12], [GX + GW, GY + GH - 4]];
  const dCurve = `M${P[0][0]} ${P[0][1]} C${P[1][0]} ${P[1][1]} ${P[2][0] - 30} ${P[2][1]} ${P[2][0]} ${P[2][1]} S${P[3][0] + 40} ${P[3][1] + 120} ${P[4][0]} ${P[4][1]} S${P[5][0]} ${P[5][1]} ${P[6][0]} ${P[6][1]}`;
  const glowC = PK.svg("path", { d: dCurve, fill: "none", stroke: C.red, "stroke-width": 22, opacity: 0.22, "stroke-linecap": "round" }, gB);
  const curve = PK.svg("path", { d: dCurve, fill: "none", stroke: C.red, "stroke-width": 6, "stroke-linecap": "round" }, gB);
  const clen = curve.getTotalLength();
  [glowC, curve].forEach((c) => c.setAttribute("stroke-dasharray", `${clen} ${clen}`));
  const handles = [P[2], P[4]].map((p, i) => {
    const g = PK.svg("g", {}, gB);
    PK.svg("line", { x1: p[0] - 90, y1: p[1] + (i ? -30 : 0), x2: p[0] + 90, y2: p[1] + (i ? 30 : 0), stroke: C.red, "stroke-width": 2 }, g);
    [[-90, i ? -30 : 0], [90, i ? 30 : 0]].forEach(([dx, dy]) => PK.svg("circle", { cx: p[0] + dx, cy: p[1] + dy, r: 8, fill: C.red }, g));
    PK.svg("rect", { x: p[0] - 9, y: p[1] - 9, width: 18, height: 18, fill: C.red, transform: `rotate(45 ${p[0]} ${p[1]})` }, g);
    return g;
  });
  const dot = PK.svg("circle", { r: 11, fill: C.red }, gB);

  // ---------- C: PURE CODE ----------
  const Cc = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;overflow:hidden" }, world);
  const CODE = [
    "const tl = gsap.timeline({ paused: true });",
    "tl.fromTo(clock, { t: 0 }, { t: 45, ease: 'none' });",
    "PK.track([[f0, 2.6], [f0 + 9, 1, 'out']]);",
    "ease: cubic-bezier(0.16, 1, 0.3, 1)",
    "st.draw(pose, f, samples, SHUTTER_216);",
    "rgbSplit(impact, 2 /* frames */);",
    "camera.position.z = dolly(f);",
    "kt.setTracking(0.3).reveal(p, 'up');",
    "grid.set('glow', speed * 0.6);",
    "spring(t, 3.4, 0.28); // ! ! !",
    "for (const f of frames) render(f);",
    "export const FPS = 60, FRAMES = 2700;",
    "window.__timelines['main'] = tl;",
    "> npx hyperframes render --fps 60",
  ];
  const codeCol = PK.el("div", { class: "abs mono", style: "left:70px;top:0;width:900px;font-size:24px;font-weight:600;line-height:1.62;white-space:pre;" }, Cc);
  let html = "";
  for (let k = 0; k < 6; k++) CODE.forEach((l, i) => { html += `<div>${String(k * CODE.length + i + 1).padStart(3, "0")}  ${l.replace(/</g, "&lt;")}</div>`; });
  codeCol.innerHTML = html;
  const bin = [];
  const RB = PK.rng(77);
  for (let c = 0; c < 2; c++) {
    const e = PK.el("div", { class: "abs mono", style: `left:${c ? 890 : 40}px;top:0;width:150px;font-size:22px;font-weight:700;line-height:1.25;white-space:pre;color:${C.red};` }, Cc);
    let s = "";
    for (let r = 0; r < 120; r++) { let row = ""; for (let k = 0; k < 6; k++) row += RB() < 0.5 ? "0" : "1"; s += row + "\n"; }
    e.textContent = s;
    bin.push(e);
  }
  const pure = new PK.KineticText(Cc, "PURE", { font: "Anton", size: 100, color: C.light, lineHeight: 1 });
  const code = new PK.KineticText(Cc, "CODE", { font: "Anton", size: 100, color: C.light, lineHeight: 1 });
  const sC = fit(pure, 640); fit(code, 640);
  const capC = sC * 0.74;
  const plate = PK.el("div", { class: "abs", style: "transform-origin:50% 50%" }, Cc);
  Cc.insertBefore(plate, pure.root);
  const caret = PK.el("div", { class: "abs", style: `width:46px;height:${(capC * 0.18).toFixed(0)}px;background:${C.red}` }, Cc);

  // ---------- timing ----------
  const phase = (f) => Math.floor((f - F0) / FL);
  const dark = (f) => phase(f) % 2 === 0;
  // every cut: flashes every 48 f + keyword changes
  const cuts = [];
  for (let k = F0; k < F1; k += FL) cuts.push(k);
  cuts.push(fB);
  cuts.sort((a, b) => a - b);
  const lastCut = (f) => { let c = F0; for (const k of cuts) if (k <= f) c = k; return c; };
  cuts.forEach((k) => PK.impacts.push({ f: k, rgb: 12, len: 2 }));
  cuts.forEach((k) => PK.rumbles.push({ f: k, amp: 7, len: 8 }));
  PK.themes.push({ from: F0, to: F1, fn: (f) => (dark(f) ? "light" : "dark") });

  PK.on((f) => {
    if (f < F0 - 1 || f > F1 + 1) return;
    const dk = dark(f);
    const ink = dk ? C.light : C.dark, paper = dk ? C.dark : C.light;
    PK.css(bg, "background", paper);
    PK.css(gridBg, "backgroundImage", `linear-gradient(${dk ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.06)"} 2px, transparent 2px),linear-gradient(90deg, ${dk ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.06)"} 2px, transparent 2px)`);
    const lc = lastCut(f), since = f - lc;
    const snap = 1 + 0.14 * Math.pow(Math.max(0, 1 - since / 5), 2); // instant scale-snap on every cut
    const sec = f < fB ? 0 : f < fC ? 1 : 2;
    PK.css(A, "opacity", sec === 0 ? "1" : "0");
    PK.css(B, "opacity", sec === 1 ? "1" : "0");
    PK.css(Cc, "opacity", sec === 2 ? "1" : "0");
    gA.setAttribute("opacity", sec === 0 ? "1" : "0");
    gB.setAttribute("opacity", sec === 1 ? "1" : "0");
    if (sec === 0) {
      const k = phase(f); // 0,1,2 within LAYERS
      layers.color(ink);
      layers.place(CX, AY + sA * 0.035, snap, snap);
      ghosts.forEach((g, i) => {
        const sep = (k + 1) * 18 * (i + 1) * E.out(PK.prog(since, 0, 10));
        g.place(CX + sep, AY + sA * 0.035 - sep * 0.6, snap, snap);
        g.opacity(0.85 - i * 0.22);
      });
      mainBox.g.setAttribute("opacity", "1");
      mainBox.g.setAttribute("transform", `translate(${CX} ${AY}) scale(${snap}) translate(${-CX} ${-AY})`);
      letterBoxes.forEach((b, i) => b.bx.g.setAttribute("opacity", k >= 1 && since >= i * 2 ? "1" : "0"));
      anchors.forEach((a, i) => a.setAttribute("opacity", k >= 2 && since >= i * 2 ? "1" : "0"));
      parentLines.forEach((l, i) => l.setAttribute("opacity", k >= 2 && since >= 6 + i * 2 ? "1" : "0"));
      nullG.setAttribute("transform", `translate(${CX},${AY + 360})`);
      nullG.setAttribute("opacity", k >= 2 ? "1" : "0");
      PK.css(layerList, "color", ink);
      PK.css(layerList, "transform", `translate(${CX - 400}px,${AY - capA / 2 - 300}px)`);
    } else if (sec === 1) {
      speed.color(ink); graph.color(ink);
      speed.place(CX, 470 + sB * 0.035, snap, snap);
      graph.place(CX, 470 + capB + 34 + sB * 0.035, snap, snap);
      axes.setAttribute("stroke", ink);
      gridLines.forEach((l) => l.setAttribute("stroke", dk ? "#2a2a2e" : "#d6d6dc"));
      axT.forEach((t) => t.setAttribute("fill", ink));
      const p = E.out(PK.prog(f, fB + 4, fB + 58));
      const off = clen * (1 - p);
      [glowC, curve].forEach((c) => c.setAttribute("stroke-dashoffset", off.toFixed(1)));
      const pt = curve.getPointAtLength(Math.max(0.01, clen * p));
      dot.setAttribute("cx", pt.x.toFixed(1)); dot.setAttribute("cy", pt.y.toFixed(1));
      handles.forEach((h, i) => h.setAttribute("opacity", p > (i ? 0.55 : 0.25) ? "1" : "0"));
      const v = Math.round(((GY + GH - pt.y) / GH) * 4820);
      vRead.textContent = `${String(v).padStart(4, "0")} px/s  ·  F ${String(Math.round(p * 48)).padStart(2, "0")}`;
      vRead.setAttribute("fill", C.red);
    } else {
      pure.color(ink); code.color(ink);
      PK.css(codeCol, "color", dk ? "rgba(244,244,246,.34)" : "rgba(8,8,8,.38)");
      const scroll = (f - fC) * 9.5;
      PK.css(codeCol, "transform", `translateY(${(1500 - scroll).toFixed(1)}px)`);
      bin.forEach((b, i) => PK.css(b, "transform", `translateY(${(-((f - fC) * (i ? 14 : 11)) % 600).toFixed(1)}px)`));
      // key words sit on a solid plate so they read over the scrolling code
      const py = 820;
      PK.css(plate, "background", paper);
      PK.css(plate, "transform", `translate(${CX - 360}px,${py - capC - 60}px) scale(${snap})`);
      plate.style.width = "720px"; plate.style.height = (capC * 2 + 150).toFixed(0) + "px";
      pure.place(CX, py - capC / 2 - 14 + sC * 0.035, snap, snap);
      code.place(CX, py + capC / 2 + 14 + sC * 0.035, snap, snap);
      const typed = PK.prog(f, fC, fC + 30);
      pure.reveal(E.out(PK.prog(f, fC, fC + 8)), "right");
      code.reveal(E.out(PK.prog(f, fC + 6, fC + 14)), "right");
      PK.css(caret, "transform", `translate(${(CX + 330 + 6).toFixed(0)}px,${(py + capC + 14 - capC * 0.18).toFixed(0)}px)`);
      PK.css(caret, "opacity", Math.floor(f / 12) % 2 === 0 || typed < 1 ? "1" : "0");
    }
  });
}
