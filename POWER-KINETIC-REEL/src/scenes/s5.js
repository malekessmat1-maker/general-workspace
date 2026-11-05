// Scene 5 (f1320-1680): hero brand + laser slicing.
// Revealed by the red diagonal slash from scene 4. Dark matrix grid with drifting horizontal laser
// beams. Hero lockup in Three.js: P-mark + "POWER" (extruded Archivo Black) inside a glowing pill
// outline with tech corner brackets. A horizontal light flare slashes across the letters and briefly
// lights the technical schematics behind. Slow dimensional 3D rotation, then an explosive forward
// zoom wipe straight through the counter of the "O" into solid red.
import * as THREE from "three";
import { ThreeStage } from "../components/PerspectiveGrid.js";
import { FontLoader } from "../../vendor/addons/FontLoader.js";
import { TextGeometry } from "../../vendor/addons/TextGeometry.js";

const PK = window.PK;

export async function buildS5(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 1284, F1 = 1680;
  const content = PK.el("div", { class: "abs", style: `inset:0;width:1080px;height:1920px;background:${C.dark};overflow:hidden` }, root);
  const band = PK.el("div", { class: "abs", style: `inset:0;width:1080px;height:1920px;background:${C.red};` }, root);

  // matrix grid (DOM): fine lines + major lines + intersection ticks
  const grid = PK.el("div", { class: "abs", style: "inset:-120px;width:1320px;height:2160px;background-image:linear-gradient(rgba(255,255,255,0.055) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.055) 1px,transparent 1px),linear-gradient(#222 2px,transparent 2px),linear-gradient(90deg,#222 2px,transparent 2px);background-size:30px 30px,30px 30px,150px 150px,150px 150px;" }, content);
  const vign = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;background:radial-gradient(ellipse 80% 55% at 50% 45%, rgba(8,8,8,0) 30%, rgba(8,8,8,0.85) 100%)" }, content);
  // schematics (SVG) behind the lockup, lit by the flare
  const CY = 860;
  const sch = PK.svg("svg", { width: 1080, height: 1920, viewBox: "0 0 1080 1920", style: "position:absolute;inset:0" }, content);
  const sg = PK.svg("g", { stroke: "#F4F4F6", fill: "none", "stroke-width": 1.5, "font-family": "JetBrains Mono" }, sch);
  const line = (x1, y1, x2, y2, w = 1.5) => PK.svg("line", { x1, y1, x2, y2, "stroke-width": w }, sg);
  const txt = (x, y, t, anchor = "middle", size = 16) => { const e = PK.svg("text", { x, y, fill: "#F4F4F6", stroke: "none", "font-size": size, "font-weight": 700, "text-anchor": anchor }, sg); e.textContent = t; return e; };
  // overall dimension line
  line(110, CY - 210, 970, CY - 210); line(110, CY - 225, 110, CY - 150); line(970, CY - 225, 970, CY - 150);
  txt(540, CY - 222, "W 860.00  ·  PILL R 125.00");
  line(80, CY - 125, 80, CY + 125); line(70, CY - 125, 140, CY - 125); line(70, CY + 125, 140, CY + 125);
  txt(64, CY + 6, "H 250", "end");
  // construction circles + centre lines
  PK.svg("circle", { cx: 250, cy: CY, r: 92, "stroke-dasharray": "6 8" }, sg);
  PK.svg("circle", { cx: 268, cy: CY - 10, r: 39 }, sg);
  line(130, CY, 1000, CY, 1); line(250, CY - 300, 250, CY + 300, 1);
  for (let i = 0; i < 5; i++) { const x = 395 + i * 118; line(x, CY - 160, x, CY + 160, 1); txt(x, CY + 186, `${String.fromCharCode(80 + [0, -1, 7, -11, 2][i])}  ${(118 * i).toFixed(1)}`, "middle", 13); }
  txt(540, CY + 250, "POWER / LOCKUP_V4  —  SECTION A-A  —  SCALE 1:1", "middle", 15);
  PK.svg("path", { d: `M120 ${CY + 290} h840 M120 ${CY - 290} h840`, "stroke-dasharray": "2 10" }, sg);
  for (let i = 0; i < 18; i++) line(140 + i * 46, CY + 300, 140 + i * 46, CY + (i % 3 === 0 ? 330 : 314), 1.5);
  txt(950, CY - 255, "Ø 78  R 30  ∠ 4°", "end", 14);
  const schMask = (x, a) => {
    sch.style.webkitMaskImage = sch.style.maskImage = `linear-gradient(90deg, rgba(0,0,0,${0.2 * a}) ${x - 260}px, rgba(0,0,0,${0.95 * a}) ${x}px, rgba(0,0,0,${0.2 * a}) ${x + 260}px)`;
  };

  // horizontal laser beams (drift vertically, scanning hot spot)
  const lasers = [];
  const RL = PK.rng(5150);
  for (let i = 0; i < 7; i++) {
    const e = PK.el("div", { class: "abs", style: `width:1080px;height:2px;background:linear-gradient(90deg, rgba(255,26,42,0) 0%, rgba(255,26,42,.9) 50%, rgba(255,26,42,0) 100%);box-shadow:0 0 10px 2px rgba(255,26,42,.55), 0 0 30px 4px rgba(255,26,42,.25);` }, content);
    lasers.push({ e, y0: 180 + RL() * 1500, sp: (RL() - 0.5) * 2.2, ph: RL() * 6.28, w: 0.35 + RL() * 0.5 });
  }

  // ---------------- Three.js lockup ----------------
  const canvas = PK.el("canvas", {}, content);
  const st = new ThreeStage(canvas, { fov: 40, transparent: true, msaa: 4 });
  const { scene, camera } = st;
  const lock = new THREE.Group();
  scene.add(lock);
  const font = new FontLoader().parse(window.POWER_FONTS3D.archivo);
  const frontM = new THREE.MeshStandardMaterial({ color: new THREE.Color("#F4F4F6"), roughness: 0.35, metalness: 0.1, emissive: new THREE.Color("#2a2a2e") });
  const sideM = new THREE.MeshStandardMaterial({ color: new THREE.Color("#3a0a0e"), roughness: 0.5, metalness: 0.2, emissive: new THREE.Color("#1a0204") });
  const CAP = 1.0, DEPTH = 0.34;
  const letters = [];
  const word = "POWER";
  let penX = 0;
  const scaleU = CAP / (0.72 * 1); // Archivo caps ~0.72 em
  const ttfRes = window.POWER_FONTS3D.archivo.resolution;
  for (const ch of word) {
    const g = new TextGeometry(ch, { font, size: scaleU, depth: DEPTH, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 2 });
    g.computeBoundingBox();
    const m = new THREE.Mesh(g, [frontM, sideM]);
    const adv = (window.POWER_FONTS3D.archivo.glyphs[ch].ha / ttfRes) * scaleU;
    m.userData = { x: penX, adv, bb: g.boundingBox };
    penX += adv - 0.02;
    letters.push(m);
  }
  const wordW = penX;
  // P-mark: rounded square minus the P (evenodd path from the brief), extruded
  const pm = new THREE.Shape();
  const r = 30, sz = 100;
  pm.moveTo(30, 0); pm.lineTo(70, 0); pm.absarc(70, 30, 30, -Math.PI / 2, 0, false); pm.lineTo(100, 70); pm.absarc(70, 70, 30, 0, Math.PI / 2, false);
  pm.lineTo(30, 100); pm.absarc(30, 70, 30, Math.PI / 2, Math.PI, false); pm.lineTo(0, 30); pm.absarc(30, 30, 30, Math.PI, 1.5 * Math.PI, false);
  const hole = new THREE.Path();
  hole.moveTo(34, 22); hole.lineTo(30, 80); hole.lineTo(40, 80); hole.lineTo(47, 60); hole.lineTo(58, 60);
  hole.bezierCurveTo(70, 60, 78, 52, 78, 41); hole.bezierCurveTo(78, 30, 70, 22, 58, 22); hole.lineTo(34, 22);
  pm.holes.push(hole);
  const pmG = new THREE.ExtrudeGeometry(pm, { depth: DEPTH * 100 / 1.15, bevelEnabled: false, curveSegments: 18 });
  pmG.translate(-50, -50, 0);
  pmG.scale(1.15 / 100, -1.15 / 100, 1 / 100 * 1.15); // svg y-down -> y-up; 1.15 units tall
  pmG.computeVertexNormals();
  const pmFront = new THREE.MeshStandardMaterial({ color: new THREE.Color(C.red), roughness: 0.35, emissive: new THREE.Color("#5a0008") });
  const pmMesh = new THREE.Mesh(pmG, [pmFront, sideM]);
  // layout: [P-mark] gap [POWER], centred
  const GAP = 0.32, PMW = 1.15;
  const totalW = PMW + GAP + wordW;
  const x0 = -totalW / 2;
  pmMesh.position.set(x0 + PMW / 2, 0, -DEPTH * 0.5 + 0.0);
  lock.add(pmMesh);
  letters.forEach((m) => {
    m.position.set(x0 + PMW + GAP + m.userData.x, -CAP / 2, -DEPTH / 2);
    lock.add(m);
  });
  // pill outline (flat ring) + glow plane
  const PW = totalW + 0.9, PH = 1.95, PR = PH / 2, TH = 0.055;
  const pill = (w, h, rr) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + rr, -h / 2); s.lineTo(w / 2 - rr, -h / 2); s.absarc(w / 2 - rr, 0, rr, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-w / 2 + rr, h / 2); s.absarc(-w / 2 + rr, 0, rr, Math.PI / 2, 1.5 * Math.PI, false); return s; };
  const ring = pill(PW, PH, PR);
  const inner = pill(PW - TH * 2, PH - TH * 2, PR - TH);
  ring.holes.push(new THREE.Path(inner.getPoints(64)));
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.red), transparent: true, opacity: 1 });
  const ringMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.04, bevelEnabled: false, curveSegments: 48 }), ringM);
  ringMesh.position.z = -0.02;
  lock.add(ringMesh);
  // glow (canvas blurred pill)
  const gc = document.createElement("canvas");
  gc.width = 1400; gc.height = 520;
  const gx = gc.getContext("2d");
  gx.filter = "blur(26px)";
  gx.strokeStyle = "rgba(255,40,52,1)";
  gx.lineWidth = 26;
  const gpw = 1180, gph = 300;
  gx.beginPath(); gx.roundRect((1400 - gpw) / 2, (520 - gph) / 2, gpw, gph, gph / 2); gx.stroke();
  const gtex = new THREE.CanvasTexture(gc);
  gtex.colorSpace = THREE.SRGBColorSpace;
  const glowM = new THREE.MeshBasicMaterial({ map: gtex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 });
  const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry((PW * 1400) / gpw, (PH * 520) / gph), glowM);
  glowMesh.position.z = -0.05;
  lock.add(glowMesh);
  // pill draw-on mask: a dark occluder plane that slides off (keeps the ring geometry crisp)
  // corner brackets (white L shapes) outside the pill corners
  const brackets = [];
  const BM = new THREE.MeshBasicMaterial({ color: new THREE.Color("#F4F4F6") });
  const BL = 0.32, BT = 0.045, BX = PW / 2 + 0.16, BY = PH / 2 + 0.16;
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sy]) => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.BoxGeometry(BL, BT, 0.03), BM); a.position.set((-sx * BL) / 2 + (sx * BT) / 2, 0, 0);
    const b = new THREE.Mesh(new THREE.BoxGeometry(BT, BL, 0.03), BM); b.position.set(0, (-sy * BL) / 2 + (sy * BT) / 2, 0);
    g.add(a, b);
    g.userData = { sx, sy };
    lock.add(g);
    brackets.push(g);
  });
  // red disc behind the O's counter (the zoom-through target), and the full red wall beyond it
  const oMesh = letters[1];
  const obb = oMesh.userData.bb;
  const oCx = oMesh.position.x + (obb.min.x + obb.max.x) / 2, oCy = oMesh.position.y + (obb.min.y + obb.max.y) / 2;
  const oInner = Math.min(obb.max.x - obb.min.x, obb.max.y - obb.min.y) * 0.36;
  const redWall = new THREE.Mesh(new THREE.CircleGeometry(oInner, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.red), transparent: true, opacity: 0 }));
  redWall.position.set(oCx, oCy, -DEPTH - 0.3);
  lock.add(redWall);

  // fit: pill = 860 px wide at the resting camera distance (z 14.2)
  const visWU = 2 * 14.2 * Math.tan((20 * Math.PI) / 180) * (1080 / 1920);
  const S = ((860 / 1080) * visWU) / (PW + 0.32);
  lock.scale.setScalar(S);
  const oWx = oCx * S, oWy = oCy * S;
  // lights
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-3, 4, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff3344, 2.5); rim.position.set(4, -2, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x220004, 0.6));
  const flareL = new THREE.PointLight(0xffffff, 0, 4, 1.4); scene.add(flareL);

  // ---------------- timing ----------------
  const fGrid = cue("s5.grid_in"), fPill = cue("s5.pill_draw"), fBr = cue("s5.brackets"), fSlam = cue("s5.power_slam");
  const fFlare = cue("s5.flare"), fRot = cue("s5.rotate"), fZoom = cue("s5.zoom_o");
  const pillScale = PK.track([[fPill, 0.0], [fPill + 22, 1, "out"]]);
  const rotY = PK.track([[fRot - 10, 0], [fRot + 60, -0.42, "inOut"], [fRot + 130, 0.36, "inOut"], [fZoom - 6, 0.0, "inOut"]]);
  const rotX = PK.track([[fRot - 10, 0], [fRot + 60, 0.14, "inOut"], [fRot + 130, -0.1, "inOut"], [fZoom - 6, 0, "inOut"]]);
  const camZ = PK.track([[1296, 16.5], [fSlam, 14.2, "out"], [fZoom, 13.6, "linear"], [F1 - 6, 0.2, "in3"], [F1, -0.15, "linear"]]);
  const flareX = PK.track([[fFlare - 6, -900], [fFlare + 22, 1980, "inOut"]]);
  const flareX2 = PK.track([[fZoom - 60, -900], [fZoom - 36, 1980, "inOut"]]);

  PK.themes.push({ from: 1302, to: F1, fn: () => "light" });
  PK.impacts.push({ f: fSlam + 6, rgb: 14, len: 2 }, { f: fBr, rgb: 6, len: 1 }, { f: fZoom + 40, rgb: 18, len: 2 });
  PK.rumbles.push({ f: fSlam + 6, amp: 14, len: 14 }, { f: 1320, amp: 8, len: 10 });
  PK.chroma = ((prev) => (f) => {
    const p = prev ? prev(f) : null;
    if (f >= fZoom && f < F1) { const v = Math.abs(camZ(f) - camZ(f - 1)); const a = Math.min(16, v * 14); if (!p || a > p.amt) return { amt: a, ang: 0 }; }
    return p;
  })(PK.chroma);
  const flare = PK.el("div", { class: "abs", style: "width:1400px;height:260px;left:0;top:0;background:radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,255,255,0.95) 0%, rgba(255,120,130,0.45) 18%, rgba(255,26,42,0.12) 45%, rgba(255,26,42,0) 70%);mix-blend-mode:screen;" }, content);
  const streak = PK.el("div", { class: "abs", style: "width:1080px;height:6px;left:0;top:0;background:linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.95) 50%, rgba(255,255,255,0));box-shadow:0 0 18px 6px rgba(255,80,90,.6);mix-blend-mode:screen;" }, content);
  // tagline under the lockup (flat, HUD-like): what POWER builds
  const tag = PK.el("div", { class: "abs mono", style: "left:0;width:1010px;text-align:center;font-size:27px;font-weight:700;letter-spacing:9px;color:#F4F4F6;white-space:nowrap" }, content);
  tag.innerHTML = 'EDITING <span style="color:#FF1A2A">/</span> MOTION <span style="color:#FF1A2A">/</span> GROWTH';
  const tag2 = PK.el("div", { class: "abs mono", style: "left:0;width:1010px;text-align:center;font-size:19px;font-weight:700;letter-spacing:6px;color:#7c7c84;white-space:nowrap" }, content);
  tag2.textContent = "PREMIUM CONTENT PRODUCTION STUDIO";
  const redOut = PK.el("div", { class: "abs", style: `inset:0;width:1080px;height:1920px;background:${C.red};opacity:0` }, content);
  const pxPerU = 1920 / (2 * 14.2 * Math.tan((20 * Math.PI) / 180));

  function pose(f) {
    const zp = PK.E.inOut(PK.prog(f, fZoom, F1 - 24));
    camera.position.set(oWx * zp, oWy * zp, camZ(f));
    camera.lookAt(oWx * zp, oWy * zp, -5);
    lock.rotation.set(rotX(f), rotY(f), 0);
    const ps = pillScale(f);
    ringMesh.scale.set(Math.max(0.001, ps), Math.max(0.001, PK.E.out(PK.prog(f, fPill + 4, fPill + 16))), 1);
    glowMesh.scale.set(Math.max(0.001, ps), 1, 1);
    const flick = f >= fPill ? 0.75 + 0.25 * Math.max(0, PK.noise(f * 0.7, 9)) : 0;
    ringM.opacity = ps > 0.002 ? 1 : 0;
    glowM.opacity = 0.9 * flick * ps;
    brackets.forEach((b, i) => {
      const t = (f - fBr - i * 2) / 60;
      const sp = f >= fBr + i * 2 ? PK.spring(t, 4.5, 0.38) : 0;
      const off = (1 - sp) * 0.6;
      b.position.set(b.userData.sx * (BX + off), b.userData.sy * (BY + off), 0.02);
      b.scale.setScalar(Math.max(0.001, sp));
      b.visible = sp > 0.001;
    });
    letters.forEach((m, i) => {
      const t0 = fSlam + i * 3;
      const p = PK.prog(f, t0, t0 + 12);
      const e = PK.E.out(p);
      m.visible = f >= t0;
      m.position.z = -DEPTH / 2 + (1 - e) * 6;
      m.rotation.x = (1 - e) * -0.9;
      m.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * e));
    });
    const pmP = PK.prog(f, fSlam - 8, fSlam + 6);
    pmMesh.visible = f >= fSlam - 8;
    pmMesh.rotation.y = (1 - PK.E.out(pmP)) * Math.PI * 1.5;
    pmMesh.scale.setScalar(Math.max(0.001, PK.E.punch(pmP)));
    // flare light sweeps with the DOM streak
    const fx = Math.max(flareX(f), flareX2(f) > -900 && f > fZoom - 62 ? flareX2(f) : -9999);
    flareL.position.set(((fx - 540) / pxPerU), 0.2 * S, 1.4 * S);
    flareL.intensity = fx > -500 && fx < 1600 ? 30 : 0;
    redWall.material.opacity = f >= fZoom ? 1 : 0;
  }

  PK.on((f) => {
    if (f < F0 || f > F1 + 1) return;
    // slash reveal from scene 4: line x = c - 0.5 y
    const sp = PK.slashP ? PK.slashP(f) : 1;
    const c = -1100 + sp * (1080 + 960 + 1300);
    const bw = 170;
    const poly = (a, b) => `polygon(${a}px 0px, ${b}px 0px, ${b - 960}px 1920px, ${a - 960}px 1920px)`;
    PK.css(content, "clipPath", sp >= 1 ? "none" : poly(-1400, c - bw));
    PK.css(band, "clipPath", poly(c - bw, c));
    PK.css(band, "opacity", sp > 0 && sp < 1 ? "1" : "0");
    // grid drift + lasers
    PK.css(grid, "transform", `translate(${(-(f - F0) * 0.25) % 150}px, ${((f - F0) * 0.6) % 150}px)`);
    lasers.forEach((L, i) => {
      const y = L.y0 + Math.sin((f - F0) * 0.012 * L.sp + L.ph) * 120 + (f - F0) * L.sp * 0.4;
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin((f - F0) * 0.05 * L.w + L.ph));
      PK.css(L.e, "transform", `translate(0px,${y.toFixed(1)}px) scaleX(${(0.6 + 0.4 * L.w).toFixed(3)})`);
      PK.css(L.e, "opacity", a.toFixed(3));
    });
    // flare streak + schematics lit around it
    const fxa = flareX(f), fxb = flareX2(f);
    const fx = fxa > -900 && fxa < 1980 ? fxa : fxb;
    const on = fx > -900 && fx < 1980;
    PK.css(flare, "transform", `translate(${(fx - 700).toFixed(1)}px,${CY - 130}px) scaleX(${on ? 1 : 0})`);
    PK.css(streak, "transform", `translate(0px,${CY - 3}px) scaleX(${on ? 1 : 0})`);
    PK.css(streak, "opacity", on ? "1" : "0");
    schMask(on ? fx : -2000, f >= fPill ? 1 : 0);
    const v = Math.abs(camZ(f) - camZ(f - 1));
    const samples = Math.min(12, 1 + Math.round(v * 3) + (Math.abs(rotY(f) - rotY(f - 1)) > 0.004 ? 1 : 0) + (f >= fSlam && f < fSlam + 26 ? 4 : 0));
    st.draw(pose, f, samples, PK.SHUTTER);
    PK.css(redOut, "opacity", PK.prog(f, F1 - 7, F1 - 1).toFixed(3));
    const ta = PK.prog(f, fFlare + 6, fFlare + 18) * (1 - PK.prog(f, fZoom + 4, fZoom + 16));
    const ty = (1 - E.out(PK.prog(f, fFlare + 6, fFlare + 18))) * 24;
    PK.css(tag, "opacity", ta.toFixed(3)); PK.css(tag2, "opacity", (ta * 0.9).toFixed(3));
    PK.css(tag, "transform", `translate(0px,${(CY + 210 + ty).toFixed(1)}px)`);
    PK.css(tag2, "transform", `translate(0px,${(CY + 262 + ty).toFixed(1)}px)`);
    tag.style.letterSpacing = (9 + 10 * (1 - E.out(PK.prog(f, fFlare + 6, fFlare + 26)))).toFixed(1) + "px";
    PK.css(grid, "opacity", (1 - PK.prog(f, fZoom + 20, F1 - 10)).toFixed(3));
  });
}
