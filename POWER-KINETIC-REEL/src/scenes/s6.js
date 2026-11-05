// Scene 6 (f1680-2040): solid #FF1A2A. "S T R E T C H" in black inside a target HUD reticle
// (rotating 0-360 degree ticks, compass lines). The word scales horizontally to 300% with scanline
// trails, snaps back elastically, then collapses into a bar that expands into the centred block
// "THE ANIMATION" (red knocked out of black).
const PK = window.PK;

export function buildS6(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 1680, F1 = 2040;
  root.style.background = C.red;
  const CX = 505, CY = 860;
  // ---------------- reticle ----------------
  const svg = PK.svg("svg", { width: 1080, height: 1920, viewBox: "0 0 1080 1920", style: "position:absolute;inset:0" }, root);
  const ret = PK.svg("g", { transform: `translate(${CX},${CY})`, stroke: "#080808", fill: "none" }, svg);
  const R0 = 392;
  const outer = PK.svg("circle", { r: R0, "stroke-width": 3 }, ret);
  const inner = PK.svg("circle", { r: R0 - 96, "stroke-width": 2, "stroke-dasharray": "4 10" }, ret);
  const ticks = PK.svg("g", {}, ret);
  for (let d = 0; d < 360; d += 5) {
    const long = d % 30 === 0, mid = d % 10 === 0;
    const a = (d * Math.PI) / 180, r1 = R0 - (long ? 34 : mid ? 20 : 12);
    PK.svg("line", { x1: Math.sin(a) * R0, y1: -Math.cos(a) * R0, x2: Math.sin(a) * r1, y2: -Math.cos(a) * r1, "stroke-width": long ? 3.5 : 2 }, ticks);
    if (long) {
      const t = PK.svg("text", { x: Math.sin(a) * (R0 - 58), y: -Math.cos(a) * (R0 - 58) + 7, fill: "#080808", stroke: "none", "font-family": "JetBrains Mono", "font-size": 19, "font-weight": 800, "text-anchor": "middle", transform: `rotate(${d} ${Math.sin(a) * (R0 - 58)} ${-Math.cos(a) * (R0 - 58) + 7})` }, ticks);
      t.textContent = String(d).padStart(3, "0");
    }
  }
  const ring2 = PK.svg("g", {}, ret);
  for (let d = 0; d < 360; d += 2) {
    const a = (d * Math.PI) / 180;
    PK.svg("line", { x1: Math.sin(a) * (R0 + 14), y1: -Math.cos(a) * (R0 + 14), x2: Math.sin(a) * (R0 + (d % 90 === 0 ? 40 : 22)), y2: -Math.cos(a) * (R0 + (d % 90 === 0 ? 40 : 22)), "stroke-width": d % 90 === 0 ? 4 : 1.5 }, ring2);
  }
  const compass = PK.svg("g", { "stroke-width": 2 }, ret);
  PK.svg("path", { d: `M${-R0 - 70} 0H${-R0 + 140}M${R0 - 140} 0H${R0 + 70}M0 ${-R0 - 90}V${-R0 + 130}M0 ${R0 - 130}V${R0 + 90}` }, compass);
  [["N", 0, -R0 - 108], ["E", R0 + 92, 7], ["S", 0, R0 + 122], ["W", -R0 - 92, 7]].forEach(([l, x, y]) => {
    const t = PK.svg("text", { x, y, fill: "#080808", stroke: "none", "font-family": "JetBrains Mono", "font-size": 26, "font-weight": 800, "text-anchor": "middle" }, compass);
    t.textContent = l;
  });
  PK.svg("path", { d: "M-22 0H22M0 -22V22", "stroke-width": 3 }, ret);
  const readout = PK.svg("text", { x: CX - R0, y: CY + R0 + 150, fill: "#080808", "font-family": "JetBrains Mono", "font-size": 22, "font-weight": 800 }, svg);
  const readout2 = PK.svg("text", { x: CX + R0, y: CY + R0 + 150, fill: "#080808", "font-family": "JetBrains Mono", "font-size": 22, "font-weight": 800, "text-anchor": "end" }, svg);

  // ---------------- STRETCH ----------------
  const world = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, root);
  const trail = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;-webkit-mask-image:repeating-linear-gradient(180deg,#000 0px,#000 3px,transparent 3px,transparent 7px);mask-image:repeating-linear-gradient(180deg,#000 0px,#000 3px,transparent 3px,transparent 7px);" }, world);
  const TR = 0.42;
  const ghost = new PK.KineticText(trail, "STRETCH", { font: "Anton", size: 100, color: C.dark, tracking: TR, lineHeight: 1 });
  const word = new PK.KineticText(world, "STRETCH", { font: "Anton", size: 100, color: C.dark, tracking: TR, lineHeight: 1 });
  const w0 = word.inner.offsetWidth;
  const size = (100 * 760) / w0;
  [word, ghost].forEach((k) => (k.inner.style.fontSize = size.toFixed(2) + "px"));
  const halfW = 380;
  const capH = size * 0.74;
  const mb = PK.mblur(word.inner);
  // scanline trail = the word smeared horizontally (static directional blur) seen through scanlines
  const tf = PK.svg("filter", { id: "s6trail", x: "-60%", y: "-20%", width: "220%", height: "140%" }, PK.defs());
  PK.svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: "70 0" }, tf);
  ghost.inner.style.filter = "url(#s6trail)";
  // ---------------- block ----------------
  const block = PK.el("div", { class: "abs", style: `background:${C.dark};transform-origin:50% 50%;` }, world);
  const BW = 780;
  const l1 = new PK.KineticText(world, "THE", { font: "Anton", size: 100, color: C.red, lineHeight: 1 });
  const l2 = new PK.KineticText(world, "ANIMATION", { font: "Anton", size: 100, color: C.red, lineHeight: 1 });
  l2.setTracking(0.01, true);
  const s2 = (100 * (BW - 90)) / l2.inner.offsetWidth;
  l2.inner.style.fontSize = s2.toFixed(2) + "px";
  l1.setTracking(0.01, true);
  l1.inner.style.fontSize = s2.toFixed(2) + "px";
  const lh = s2 * 0.74, gap = 30, pad = 46;
  const BH = lh * 2 + gap + pad * 2;
  block.style.left = CX - BW / 2 + "px";
  block.style.top = CY - BH / 2 + "px";
  block.style.width = BW + "px";
  block.style.height = BH + "px";
  const y1 = CY - gap / 2 - lh / 2, y2 = CY + gap / 2 + lh / 2;

  // ---------------- timing ----------------
  const fIn = cue("s6.stretch_in"), fOut = cue("s6.stretch_out"), fSnap = cue("s6.snap_back"), fComp = cue("s6.compress"), fBlock = cue("s6.block"), fTA = cue("s6.the_animation");
  const sx = (f) => {
    if (f < fOut) return 1;
    if (f < fSnap) return 1 + 2 * E.out(PK.prog(f, fOut, fOut + 16));
    if (f < fComp) return 3 - 2 * PK.elastic(PK.prog(f, fSnap, fSnap + 40));
    return 1 - 0.96 * E.in(PK.prog(f, fComp, fComp + 14));
  };
  // tracking closes up as the word stretches (the letters themselves widen to 300%), re-opens on the snap
  const trk = (f) => {
    if (f < fOut) return TR;
    if (f < fSnap) return TR * (1 - E.out(PK.prog(f, fOut, fOut + 16)));
    if (f < fComp) return TR * PK.elastic(PK.prog(f, fSnap, fSnap + 40));
    return TR - (TR + 0.18) * E.in(PK.prog(f, fComp, fComp + 14));
  };
  const blockSX = PK.track([[fComp + 12, 0.035], [fBlock + 14, 1, "out"]]);
  const blockSY = PK.track([[fComp + 12, capH / BH], [fBlock, capH / BH], [fBlock + 14, 1, "out"]]);
  const reticleIn = PK.track([[fIn, 0], [fIn + 26, 1, "out"]]);

  PK.themes.push({ from: F0, to: F1, fn: () => "dark" });
  // camera pulls back with the stretch so the whole 300%-wide word stays inside the safe width
  const untracked = (() => { word.setTracking(0, true); const w = word.inner.offsetWidth; word.setTracking(TR, true); return w; })();
  const fitK = Math.min(1, 860 / (untracked * 3));
  const camK = (f) => 1 - (1 - fitK) * Math.max(0, (sx(f) - 1) / 2);
  [svg, world].forEach((e) => (e.style.transformOrigin = `${CX}px ${CY}px`));
  PK.impacts.push({ f: fIn, rgb: 12, len: 2 }, { f: fOut + 2, rgb: 18, len: 2 }, { f: fSnap + 2, rgb: 14, len: 2 }, { f: fTA, rgb: 16, len: 2 });
  PK.rumbles.push({ f: fIn, amp: 10, len: 12 }, { f: fOut + 2, amp: 14, len: 14 }, { f: fSnap + 4, amp: 12, len: 12 }, { f: fTA, amp: 16, len: 14 });
  for (let b = fIn + 24; b < F1; b += 24) PK.rumbles.push({ f: b, amp: 3, len: 6 });

  PK.on((f) => {
    if (f < F0 - 1 || f > F1 + 1) return;
    const ck = camK(f).toFixed(4);
    PK.css(svg, "transform", `scale(${ck})`);
    PK.css(world, "transform", `scale(${ck})`);
    const bi = PK.beatInfo(f);
    const beat = Math.exp(-bi.since / 6);
    // reticle
    const ri = reticleIn(f);
    const rot = (f - F0) * (f >= fOut && f < fSnap ? 1.6 : 0.45) + (f >= fSnap ? (fSnap - fOut) * 1.15 : 0);
    ticks.setAttribute("transform", `rotate(${(rot + (1 - ri) * -120).toFixed(2)})`);
    ring2.setAttribute("transform", `rotate(${(-rot * 0.6).toFixed(2)})`);
    ret.setAttribute("transform", `translate(${CX},${CY}) scale(${(0.6 + 0.4 * ri + 0.012 * beat).toFixed(4)})`);
    ret.setAttribute("opacity", ri.toFixed(3));
    outer.setAttribute("stroke-dasharray", `${(2 * Math.PI * R0 * ri).toFixed(1)} 9999`);
    const deg = ((rot % 360) + 360) % 360;
    readout.textContent = `AZ ${deg.toFixed(1).padStart(5, "0")}°  EL 12.0°`;
    readout2.textContent = `SCALE.X ${(sx(f) * 100).toFixed(0).padStart(3, "0")}%`;
    PK.css(svg, "opacity", f >= fTA ? (1 - 0.45 * PK.prog(f, fTA, fTA + 20)).toFixed(3) : "1");
    // letters: staggered pop
    const s = sx(f);
    word.letters.forEach((l, i) => {
      const t = (f - fIn - i * 3) / 60;
      const sp = f >= fIn + i * 3 ? PK.spring(t, 4.2, 0.36) : 0;
      PK.css(l, "transform", `translateY(${((1 - sp) * 40).toFixed(1)}px) scale(${Math.max(0, sp).toFixed(4)})`);
    });
    word.setTracking(+trk(f).toFixed(4));
    const jit = f >= fOut + 16 && f < fSnap ? PK.noise(f * 1.3, 7) * 6 : 0;
    word.place(CX + jit, CY + size * 0.035, s, 1 + (f >= fOut && f < fSnap ? 0.04 * (1 - PK.prog(f, fOut, fOut + 16)) : 0) + 0.015 * beat);
    word.opacity(f >= fIn && f < fComp + 14 ? 1 : 0);
    mb((s - sx(f - 1)) * halfW, 0);
    // scanline trails: wider smear, flickering, only while stretched
    const tOn = f >= fOut && f < fSnap + 14;
    ghost.setTracking(+trk(f).toFixed(4));
    ghost.place(CX + jit * 1.6, CY + size * 0.035, s * 1.12, 1.04);
    PK.css(trail, "opacity", tOn ? (0.85 + 0.15 * Math.max(0, PK.noise(f * 0.9, 11))).toFixed(3) : "0");
    // bar -> block -> THE ANIMATION
    const bOn = f >= fComp + 12;
    PK.css(block, "opacity", bOn ? "1" : "0");
    PK.css(block, "transform", `scale(${blockSX(f).toFixed(4)},${blockSY(f).toFixed(4)})`);
    [l1, l2].forEach((L, i) => {
      const t0 = fTA + i * 3;
      const p = PK.prog(f, t0, t0 + 12);
      const sc = 1.18 - 0.18 * E.out(p) + 0.01 * beat;
      L.place(CX, (i ? y2 : y1) + s2 * 0.035, sc, sc);
      L.reveal(E.out(p), "up");
      L.opacity(f >= t0 ? 1 : 0);
    });
  });
}
