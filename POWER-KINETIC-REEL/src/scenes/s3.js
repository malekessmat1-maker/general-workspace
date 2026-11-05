// Scene 3 (f600-960): 3D wireframe grid tunnel (Three.js) + floating motion-tool UI.
// "CAN YOU BELIEVE THIS?" split across staggered z-depth planes; a fast dolly down the centre passes
// between the words with a depth-of-field rack focus (pre-blurred texture levels, cross-faded by CoC).
// Real motion blur: sub-frame accumulation (ThreeStage) scaled by camera speed.
// UI panels: timeline layers with [Layer 01: Pre-comp] / [Layer 02: Adjustment] chips, keyframe
// diamonds, a scrubbing playhead, and a graph editor where the cursor clicks and drags a bezier handle.
import * as THREE from "three";
import { ThreeStage, PerspectiveGrid, textTexture } from "../components/PerspectiveGrid.js";

const PK = window.PK;

export async function buildS3(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 597, F1 = 960;
  root.style.background = C.dark;
  const canvas = PK.el("canvas", {}, root);
  const st = new ThreeStage(canvas, { fov: 64, clear: 0x080808, msaa: 4 });
  const { scene, camera } = st;
  const grid = new PerspectiveGrid(scene, { width: 12, height: 9, length: 360, cell: 1, major: 6, line: 0x3a3a3e, accent: 0xff1a2a, fade: 0.028, lineW: 1.15, accentW: 1.5, accentAmt: 0.85 });
  // vanishing-point glow
  const vg = document.createElement("canvas");
  vg.width = vg.height = 256;
  const vctx = vg.getContext("2d");
  const rg = vctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, "rgba(255,60,70,0.9)");
  rg.addColorStop(0.25, "rgba(255,26,42,0.35)");
  rg.addColorStop(1, "rgba(255,26,42,0)");
  vctx.fillStyle = rg;
  vctx.fillRect(0, 0, 256, 256);
  const vtex = new THREE.CanvasTexture(vg);
  vtex.colorSpace = THREE.SRGBColorSpace;
  const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(34, 22), new THREE.MeshBasicMaterial({ map: vtex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  glowMesh.position.set(0, 0, -200);
  scene.add(glowMesh);

  // words on depth planes
  const LEVELS = [0, 3, 8, 16, 30];
  const WORDS = [
    { t: "CAN", x: -1.25, y: 1.35, z: -14, read: 6.4, fill: 0.5, color: "#F4F4F6", rf: cue("s3.word_can") },
    { t: "YOU", x: 1.2, y: -0.55, z: -27, read: 6.4, fill: 0.5, color: "#F4F4F6", rf: cue("s3.word_you") },
    { t: "BELIEVE", x: 0.0, y: 0.95, z: -40, read: 7.0, fill: 0.74, color: "#F4F4F6", rf: cue("s3.word_believe") },
    { t: "THIS?", x: 0.0, y: -0.95, z: -56, read: 7.2, fill: 0.74, color: "#FF1A2A", rf: cue("s3.word_this") },
  ];
  const aspect = 1080 / 1920, tanH = Math.tan(THREE.MathUtils.degToRad(64 / 2));
  for (const w of WORDS) {
    const visW = 2 * w.read * tanH * aspect;
    w.meshes = LEVELS.map((b) => {
      const tt = textTexture(w.t, { font: "Anton", size: 260, color: w.color, pad: 70, blur: b, tracking: 0.02 });
      const worldW = visW * w.fill * (tt.w / (tt.w - 140 - b * 4));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(worldW, (worldW * tt.h) / tt.w), new THREE.MeshBasicMaterial({ map: tt.tex, transparent: true, depthWrite: false, opacity: 0 }));
      m.position.set(w.x, w.y, w.z);
      m.renderOrder = 10;
      scene.add(m);
      return m;
    });
  }

  // camera path (world z), eased dolly bursts between reads, creep while reading
  const cz = (w, d) => w.z + d;
  const [A, B, Cw, D] = WORDS;
  const fDive = cue("s3.dive_out");
  const camZ = PK.track([
    [600, 14], [A.rf + 26, cz(A, 7.0), "out"], [B.rf - 18, cz(A, 6.0), "linear"],
    [B.rf + 16, cz(B, 7.0), "inOut"], [Cw.rf - 14, cz(B, 6.1), "linear"],
    [Cw.rf + 22, cz(Cw, 7.6), "inOut"], [D.rf - 50, cz(Cw, 6.3), "linear"],
    [D.rf, cz(D, 8.2), "inOut"], [fDive, cz(D, 6.6), "linear"], [F1, cz(D, -70), "in3"],
  ]);
  const camX = PK.track([[600, 0], [A.rf + 26, -0.25], [B.rf + 16, 0.3, "inOut"], [Cw.rf + 22, 0, "inOut"], [D.rf, 0, "inOut"], [F1, 0]]);
  const camY = PK.track([[600, 0.2], [A.rf + 26, 0.25], [B.rf + 16, -0.1, "inOut"], [Cw.rf + 22, 0.2, "inOut"], [D.rf, -0.25, "inOut"], [fDive, -0.3, "linear"], [F1, 0.1, "in3"]]);
  const camRoll = PK.track([[600, 0.06], [A.rf + 26, -0.02], [B.rf + 16, 0.035, "inOut"], [Cw.rf + 22, -0.025, "inOut"], [D.rf, 0, "inOut"], [fDive, 0.0], [F1, 0.12, "in3"]]);
  // focus target: which word is racked in (eased rack between words)
  const focusIdx = PK.track([[600, 0], [B.rf - 10, 0], [B.rf + 4, 1, "inOut"], [Cw.rf - 8, 1], [Cw.rf + 6, 2, "inOut"], [D.rf - 30, 2], [D.rf - 8, 3, "inOut"]]);

  function pose(f) {
    camera.position.set(camX(f), camY(f), camZ(f));
    camera.rotation.set(0, 0, camRoll(f));
    camera.updateMatrixWorld();
    const fi = focusIdx(f);
    const i0 = Math.floor(fi), i1 = Math.min(3, i0 + 1), k = fi - i0;
    const dist = (w) => Math.max(0.01, camera.position.z - w.z);
    const fd = PK.lerp(dist(WORDS[i0]), dist(WORDS[i1]), k);
    WORDS.forEach((w, wi) => {
      const d = dist(w);
      const behind = camera.position.z < w.z + 0.25;
      // circle of confusion (texture px), aperture tuned by eye
      const coc = Math.min(30, (Math.abs(d - fd) / d) * 46);
      let li = 0;
      while (li < LEVELS.length - 2 && coc > LEVELS[li + 1]) li++;
      const t = PK.clamp((coc - LEVELS[li]) / (LEVELS[li + 1] - LEVELS[li]));
      // fade in from the fog, fade out as the camera passes the plane
      const fog = PK.clamp((70 - d) / 30) * PK.clamp((d - 0.6) / 2.2);
      const appear = PK.clamp((f - (w.rf - 40)) / 14);
      const a = behind ? 0 : fog * appear;
      w.meshes.forEach((m, mi) => {
        const o = mi === li ? (1 - t) * a : mi === li + 1 ? t * a : 0;
        m.material.opacity = o;
        m.visible = o > 0.002;
      });
    });
    const dz = camZ(f) - camZ(f - 1);
    grid.set("glow", PK.clamp(Math.abs(dz) * 0.6, 0, 1.2));
    grid.set("glowZ", camera.position.z - 6);
  }

  // ---------------- UI panels (DOM over the canvas) ----------------
  const ui = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;perspective:1600px;" }, root);
  const panelCss = "position:absolute;background:rgba(14,14,16,0.86);border:2px solid #2c2c30;border-radius:10px;box-shadow:0 24px 60px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.04);overflow:hidden;";
  // timeline panel
  const TL = { x: 70, y: 1250, w: 860, h: 270 };
  const tlp = PK.el("div", { style: panelCss + `left:${TL.x}px;top:${TL.y}px;width:${TL.w}px;height:${TL.h}px;transform-origin:50% 100%;` }, ui);
  const tsvg = PK.svg("svg", { width: TL.w, height: TL.h, viewBox: `0 0 ${TL.w} ${TL.h}`, style: "position:absolute;inset:0" }, tlp);
  const T = (x, y, s, col, txt, w = 700, anchor = "start") => { const e = PK.svg("text", { x, y, "font-family": "JetBrains Mono", "font-size": s, "font-weight": w, fill: col, "text-anchor": anchor }, tsvg); e.textContent = txt; return e; };
  PK.svg("rect", { x: 0, y: 0, width: TL.w, height: 40, fill: "#18181b" }, tsvg);
  T(16, 27, 17, "#bdbdc4", "TIMELINE");
  T(118, 27, 17, "#6c6c74", "▸ COMP_POWER_REEL");
  const tc = T(TL.w - 16, 27, 17, "#FF1A2A", "0;00;10;00", 700, "end");
  // ruler
  const RX0 = 300, RX1 = TL.w - 24, RY = 62;
  for (let i = 0; i <= 24; i++) {
    const x = RX0 + ((RX1 - RX0) * i) / 24;
    PK.svg("line", { x1: x, y1: RY - (i % 4 === 0 ? 14 : 7), x2: x, y2: RY, stroke: "#4a4a50", "stroke-width": 1.5 }, tsvg);
    if (i % 4 === 0) T(x + 3, RY - 16, 12, "#6c6c74", `${10 + i / 4}s`, 500);
  }
  PK.svg("line", { x1: 0, y1: RY + 4, x2: TL.w, y2: RY + 4, stroke: "#26262a", "stroke-width": 2 }, tsvg);
  // layer rows
  const rows = [
    { y: 112, chip: "[Layer 01: Pre-comp]", col: "#FF1A2A", bar: [0.02, 0.78], f: cue("s3.chip1") },
    { y: 172, chip: "[Layer 02: Adjustment]", col: "#9a9aa3", bar: [0.18, 0.98], f: cue("s3.chip2") },
    { y: 232, chip: "[Layer 03: Text — CAN YOU BELIEVE THIS?]", col: "#5a5a62", bar: [0.0, 1.0], f: cue("s3.chip2") + 10, small: true },
  ];
  rows.forEach((r, i) => {
    r.g = PK.svg("g", {}, tsvg);
    PK.svg("line", { x1: 0, y1: r.y + 26, x2: TL.w, y2: r.y + 26, stroke: "#202024", "stroke-width": 1.5 }, r.g);
    const chipW = r.small ? 260 : 262;
    r.chipG = PK.svg("g", {}, r.g);
    PK.svg("rect", { x: 12, y: r.y - 20, width: chipW, height: 36, rx: 6, fill: i === 0 ? "rgba(255,26,42,0.16)" : "rgba(255,255,255,0.05)", stroke: r.col, "stroke-width": 2 }, r.chipG);
    const ct = PK.svg("text", { x: 24, y: r.y + 5, "font-family": "JetBrains Mono", "font-size": r.small ? 12.5 : 16, "font-weight": 700, fill: i === 0 ? "#FF6A74" : "#d4d4da" }, r.chipG);
    ct.textContent = r.small ? "[Layer 03: Text]" : r.chip;
    r.barEl = PK.svg("rect", { x: RX0 + (RX1 - RX0) * r.bar[0], y: r.y - 13, width: (RX1 - RX0) * (r.bar[1] - r.bar[0]), height: 22, rx: 4, fill: r.col, opacity: i === 0 ? 0.55 : 0.32 }, r.g);
  });
  // keyframe diamonds on layer 01/02 rows
  const kfs = [];
  const kfPos = [[0, 0.06], [0, 0.3], [0, 0.52], [0, 0.74], [1, 0.22], [1, 0.47], [1, 0.9]];
  kfPos.forEach(([ri, u], i) => {
    const x = RX0 + (RX1 - RX0) * u, y = rows[ri].y - 2;
    const g = PK.svg("g", { transform: `translate(${x},${y})` }, tsvg);
    const d = PK.svg("path", { d: "M0 -12L12 0L0 12L-12 0Z", fill: ri === 0 ? "#FF1A2A" : "#F4F4F6", stroke: "#080808", "stroke-width": 2 }, g);
    kfs.push({ g, d, x, y, f: cue("s3.keyframes") + i * 3 });
  });
  const playhead = PK.svg("g", {}, tsvg);
  PK.svg("path", { d: "M-9 42h18v10l-9 9l-9-9z", fill: "#FF1A2A" }, playhead);
  PK.svg("line", { x1: 0, y1: 58, x2: 0, y2: TL.h, stroke: "#FF1A2A", "stroke-width": 2.5 }, playhead);

  // graph editor panel (top), with bezier handle the cursor grabs
  const GE = { x: 470, y: 168, w: 460, h: 300 };
  const gep = PK.el("div", { style: panelCss + `left:${GE.x}px;top:${GE.y}px;width:${GE.w}px;height:${GE.h}px;transform-origin:100% 0%;` }, ui);
  const gsvg = PK.svg("svg", { width: GE.w, height: GE.h, viewBox: `0 0 ${GE.w} ${GE.h}`, style: "position:absolute;inset:0" }, gep);
  PK.svg("rect", { x: 0, y: 0, width: GE.w, height: 40, fill: "#18181b" }, gsvg);
  const gt = PK.svg("text", { x: 16, y: 27, "font-family": "JetBrains Mono", "font-size": 17, "font-weight": 700, fill: "#bdbdc4" }, gsvg);
  gt.textContent = "GRAPH EDITOR · SPEED";
  const gv = PK.svg("text", { x: GE.w - 16, y: 27, "font-family": "JetBrains Mono", "font-size": 15, "font-weight": 700, fill: "#FF1A2A", "text-anchor": "end" }, gsvg);
  for (let i = 1; i < 6; i++) PK.svg("line", { x1: 30, y1: 40 + i * 48, x2: GE.w - 20, y2: 40 + i * 48, stroke: "#222226", "stroke-width": 1.5 }, gsvg);
  for (let i = 0; i < 9; i++) PK.svg("line", { x1: 40 + i * 52, y1: 52, x2: 40 + i * 52, y2: GE.h - 18, stroke: "#1d1d21", "stroke-width": 1.5 }, gsvg);
  const P0 = [44, GE.h - 34], P3 = [GE.w - 34, 66];
  const curve = PK.svg("path", { fill: "none", stroke: "#FF1A2A", "stroke-width": 4, "stroke-linecap": "round" }, gsvg);
  const curveGlow = PK.svg("path", { fill: "none", stroke: "#FF1A2A", "stroke-width": 12, opacity: 0.18, "stroke-linecap": "round" }, gsvg);
  const h1 = PK.svg("line", { stroke: "#d4d4da", "stroke-width": 2 }, gsvg);
  const h2 = PK.svg("line", { stroke: "#d4d4da", "stroke-width": 2 }, gsvg);
  const k0 = PK.svg("rect", { x: P0[0] - 8, y: P0[1] - 8, width: 16, height: 16, fill: "#F4F4F6", transform: `rotate(45 ${P0[0]} ${P0[1]})` }, gsvg);
  const k3 = PK.svg("rect", { x: P3[0] - 8, y: P3[1] - 8, width: 16, height: 16, fill: "#F4F4F6", transform: `rotate(45 ${P3[0]} ${P3[1]})` }, gsvg);
  const hd1 = PK.svg("circle", { r: 9, fill: "#080808", stroke: "#F4F4F6", "stroke-width": 3 }, gsvg);
  const hd2 = PK.svg("circle", { r: 9, fill: "#080808", stroke: "#F4F4F6", "stroke-width": 3 }, gsvg);
  const ring = PK.svg("circle", { r: 9, fill: "none", stroke: "#FF1A2A", "stroke-width": 3 }, gsvg);
  // cursor (in ui space)
  const curSvg = PK.svg("svg", { width: 1080, height: 1920, viewBox: "0 0 1080 1920", style: "position:absolute;inset:0;overflow:visible" }, ui);
  const cur = PK.UI.cursor(curSvg);

  const fChip1 = cue("s3.chip1"), fMove = cue("s3.cursor_move"), fClick = cue("s3.click");
  const tlIn = PK.track([[fChip1 - 14, 0], [fChip1, 1, "out"]]);
  const geIn = PK.track([[fMove - 44, 0], [fMove - 30, 1, "out"]]);
  const outT = PK.track([[fDive, 0], [F1, 1, "in3"]]);
  // handle 2 position: rest -> dragged (steeper ease: classic expo-out shape)
  const H2rest = [GE.w - 190, 66], H2drag = [GE.w - 330, 64];
  const H1rest = [150, GE.h - 34], H1drag = [118, 120];
  const drag = PK.track([[fClick + 4, 0], [fClick + 34, 1, "out"]]);
  // cursor path in stage coordinates
  const h2Stage = (p) => [GE.x + p[0], GE.y + p[1]];
  const curX = PK.track([[fMove - 20, 990], [fClick, h2Stage(H2rest)[0], "out"], [fClick + 4, h2Stage(H2rest)[0]], [fClick + 34, h2Stage(H2drag)[0], "out"], [fDive, h2Stage(H2drag)[0] - 40, "inOut"]]);
  const curY = PK.track([[fMove - 20, 640], [fClick, h2Stage(H2rest)[1], "out"], [fClick + 4, h2Stage(H2rest)[1]], [fClick + 34, h2Stage(H2drag)[1], "out"], [fDive, h2Stage(H2drag)[1] + 90, "inOut"]]);

  PK.themes.push({ from: 600, to: F1, fn: () => "light" });
  PK.impacts.push({ f: 600, rgb: 16, len: 2 }, { f: D.rf, rgb: 10, len: 2 });
  PK.rumbles.push({ f: 600, amp: 10, len: 12 });
  PK.chroma = ((prev) => (f) => {
    const p = prev ? prev(f) : null;
    if (f >= 600 && f < F1) {
      const v = Math.abs(camZ(f) - camZ(f - 1));
      const a = Math.min(9, v * 7);
      if (!p || a > p.amt) return { amt: a, ang: 0 };
    }
    return p;
  })(PK.chroma);
  const flash = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;background:#F4F4F6;opacity:0" }, root);

  PK.on((f) => {
    if (f < F0 || f > F1 + 1) return;
    const v = Math.abs(camZ(f) - camZ(f - 1));
    const samples = Math.min(12, 1 + Math.round(v * 9));
    st.draw(pose, f, samples, PK.SHUTTER);
    // timeline panel
    const a = tlIn(f), o = outT(f);
    PK.css(tlp, "opacity", (a * (1 - o)).toFixed(3));
    PK.css(tlp, "transform", `translateY(${((1 - a) * 160 + o * 500).toFixed(1)}px) rotateX(${(10 - 4 * a + o * 30).toFixed(2)}deg) scale(${(0.9 + 0.1 * a + o * 0.6).toFixed(4)})`);
    rows.forEach((r) => {
      const t = (f - r.f) / 60;
      const sp = PK.spring(t, 4, 0.42);
      r.chipG.setAttribute("transform", `translate(${(1 - Math.min(1, sp)) * -40},0)`);
      r.g.setAttribute("opacity", f >= r.f ? Math.min(1, t * 12).toFixed(3) : "0");
    });
    kfs.forEach((k) => {
      const t = (f - k.f) / 60;
      const s = f >= k.f ? PK.spring(t, 5, 0.35) : 0;
      // selected keyframes flash white when the playhead crosses them
      k.g.setAttribute("transform", `translate(${k.x},${k.y}) scale(${Math.max(0, s).toFixed(3)})`);
    });
    const ph = RX0 + (RX1 - RX0) * PK.prog(f, 600, F1);
    playhead.setAttribute("transform", `translate(${ph.toFixed(1)},0)`);
    const secs = 10 + (f - 600) / 60;
    tc.textContent = `0;00;${String(Math.floor(secs)).padStart(2, "0")};${String(Math.floor(f % 60)).padStart(2, "0")}`;
    // graph editor
    const g = geIn(f);
    PK.css(gep, "opacity", (g * (1 - o)).toFixed(3));
    PK.css(gep, "transform", `translate(${((1 - g) * 60 + o * 200).toFixed(1)}px,${(-o * 300).toFixed(1)}px) rotateY(${(-14 * (1 - g) - o * 30).toFixed(2)}deg) scale(${(0.85 + 0.15 * g + o * 0.5).toFixed(4)})`);
    const dr = drag(f);
    const H1 = [PK.lerp(H1rest[0], H1drag[0], dr), PK.lerp(H1rest[1], H1drag[1], dr)];
    const H2 = [PK.lerp(H2rest[0], H2drag[0], dr), PK.lerp(H2rest[1], H2drag[1], dr)];
    const dpath = `M${P0[0]} ${P0[1]} C${H1[0]} ${H1[1]} ${H2[0]} ${H2[1]} ${P3[0]} ${P3[1]}`;
    curve.setAttribute("d", dpath);
    curveGlow.setAttribute("d", dpath);
    h1.setAttribute("x1", P0[0]); h1.setAttribute("y1", P0[1]); h1.setAttribute("x2", H1[0]); h1.setAttribute("y2", H1[1]);
    h2.setAttribute("x1", P3[0]); h2.setAttribute("y1", P3[1]); h2.setAttribute("x2", H2[0]); h2.setAttribute("y2", H2[1]);
    hd1.setAttribute("cx", H1[0]); hd1.setAttribute("cy", H1[1]);
    hd2.setAttribute("cx", H2[0]); hd2.setAttribute("cy", H2[1]);
    const pressed = f >= fClick && f < fClick + 40;
    hd2.setAttribute("fill", pressed ? "#FF1A2A" : "#080808");
    const rp = PK.prog(f, fClick, fClick + 18);
    ring.setAttribute("cx", H2[0]); ring.setAttribute("cy", H2[1]);
    ring.setAttribute("r", (9 + rp * 30).toFixed(1));
    ring.setAttribute("opacity", f >= fClick && rp < 1 ? (1 - rp).toFixed(3) : "0");
    gv.textContent = `INFLUENCE ${Math.round(33 + dr * 52)}%`;
    // cursor: visible from its entrance until the dive; presses at fClick (scale-down for 6 frames)
    const cx = curX(f), cy = curY(f);
    const press = f >= fClick && f < fClick + 6 ? 0.82 : 1;
    cur.setAttribute("transform", `translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${press})`);
    cur.setAttribute("opacity", f >= fMove - 20 && f < fDive + 10 ? (g * (1 - o)).toFixed(3) : "0");
    // white flash into scene 4
    const fp = PK.prog(f, F1 - 5, F1 - 1);
    PK.css(flash, "opacity", (fp * fp).toFixed(3));
    PK.css(canvas, "filter", fp > 0 ? `brightness(${(1 + 4 * fp).toFixed(2)})` : "none");
  });
}
