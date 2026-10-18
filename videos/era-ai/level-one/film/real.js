// LEVEL ONE v2 — the real world. Mixkit stock (graded, see scripts/cut_stock.sh) plays as framework-owned <video> clips;
// this module composites onto it per frame (pure function of t):
//  - the NLE timeline / render dialog / finished video / stinger text, corner-pinned behind the keyed green monitor
//    with the per-frame homography tracked by scripts/track_screen.py
//  - the "DUE 9AM!!!" sticky note on the bezel (same homography, extrapolated off-screen)
//  - the escaping orange playhead, the digital bulge (SVG displacement) + push-in on the real monitor
//  - on the return: a faint composited orange glow across the real knuckles.
import { clamp, lerp, inv, smooth, easeInOut, easeIn, easeOut, keys, rng, noise1, FONT, roundRect } from "./core.js";

// v3 (24 fps) cut points
const MON = [
  { id: "monA", start: 3.2, end: 5.6, mode: "nle" },
  { id: "monE", start: 8.8, end: 10.4, mode: "nle" },
  { id: "monB", start: 11.0, end: 14.2, mode: "nle" },
  { id: "monC", start: 59.0, end: 60.05, mode: "era" },
  { id: "monD", start: 74.2, end: 76.45, mode: "sting" },
];
const SD = "assets/stock3";
const NW = 1280, NH = 720;
let R = null;

export async function bootReal() {
  const corners = {};
  await Promise.all(MON.map(async (m) => { corners[m.id] = (await (await fetch(`${SD}/${m.id}-corners.json`)).json()).corners; }));
  const el = (id) => document.getElementById(id);
  const nle = el("ui-nle"), note = el("ui-note"), fx = el("fx-real"), era = el("ui-era");
  nle.width = NW; nle.height = NH; note.width = 300; note.height = 300; fx.width = 1920; fx.height = 1080;
  // seeded NLE content (same recipe as v1's monitor)
  const Rn = rng(99); const clips = [];
  const COLS = ["#3b5bdb", "#5f3dc4", "#2b8a3e", "#1098ad", "#862e9c", "#364fc7", "#0b7285", "#5c940d"];
  for (let tr = 0; tr < 8; tr++) { let x = 0; while (x < 1) { const w = 0.006 + Rn() * 0.05; const off = Rn() < 0.07; clips.push({ tr, x, w: w * 0.92, c: off ? "#c92a2a" : COLS[Math.floor(Rn() * COLS.length)], off, a: tr >= 4 }); x += w + (Rn() < 0.15 ? Rn() * 0.02 : 0); } }
  const wave = Array.from({ length: 600 }, () => Rn());
  drawNote(note.getContext("2d"));
  // radial displacement map for the bulge (R/G = x/y offset, 128 = none)
  const dm = document.createElement("canvas"); dm.width = dm.height = 256; const dg = dm.getContext("2d"); const id = dg.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const dx = (x - 128) / 128, dy = (y - 128) / 128, r = Math.hypot(dx, dy); const k = Math.min(1, Math.pow(1 - Math.min(1, r), 1.6) * 1.15); const i = (y * 256 + x) * 4;
    id.data[i] = 128 - dx * k * 127; id.data[i + 1] = 128 - dy * k * 127; id.data[i + 2] = 128; id.data[i + 3] = 255; }
  dg.putImageData(id, 0, 0); el("bulge-map").setAttribute("href", dm.toDataURL());
  R = { corners, nle, ng: nle.getContext("2d"), note, fx, fg: fx.getContext("2d"), era, clips, wave, rig: el("mon-rig"), disp: el("bulge-disp"), map: el("bulge-map"), knuckle: null, lastKey: "" };
  return R;
}

// ---------- homography helpers ----------
function squareToQuad(q) { // unit square -> quad (x0,y0..x3,y3) TL TR BR BL ; returns 3x3 (row-major)
  const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3];
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1; const g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
function apply(H, u, v) { const w = H[6] * u + H[7] * v + H[8]; return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w]; }
function cssMatrix(q, w, h) { // element of size w x h (origin 0 0) -> quad
  const H = squareToQuad(q);
  // scale element px to unit square first
  const a = H[0] / w, b = H[1] / h, c = H[2], d = H[3] / w, e = H[4] / h, f = H[5], g = H[6] / w, k = H[7] / h, l = H[8];
  return `matrix3d(${a},${d},0,${g},${b},${e},0,${k},0,0,1,0,${c},${f},0,${l})`;
}
function quadAt(id, t, start) {
  const C = R.corners[id]; const f = clamp(Math.floor((t - start) * 24 + 1e-4), 0, C.length - 1); return C[f];
}

// ---------- drawing ----------
function drawNote(g) {
  g.clearRect(0, 0, 300, 300);
  g.save(); g.translate(150, 150); g.rotate(-0.06);
  g.shadowColor = "rgba(0,0,0,0.5)"; g.shadowBlur = 18; g.shadowOffsetY = 6;
  const gr = g.createLinearGradient(0, -110, 0, 110); gr.addColorStop(0, "#f7dc63"); gr.addColorStop(1, "#e9c24a"); g.fillStyle = gr; g.fillRect(-110, -110, 220, 220);
  g.shadowColor = "transparent"; g.fillStyle = "rgba(0,0,0,0.07)"; g.fillRect(-110, -110, 220, 24);
  g.fillStyle = "#1f2a6e"; g.textAlign = "center"; g.font = `800 62px ${FONT.display}`; g.fillText("DUE", 0, -14); g.font = `800 58px ${FONT.display}`; g.fillText("9AM!!!", 0, 52);
  g.strokeStyle = "#b8262c"; g.lineWidth = 6; g.beginPath(); g.moveTo(-80, 72); g.quadraticCurveTo(0, 88, 84, 68); g.stroke(); g.restore();
}
function drawNLE(t, st) {
  const g = R.ng, w = NW, h = NH;
  g.fillStyle = "#141417"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#1c1c20"; g.fillRect(0, 0, w, 26); g.fillStyle = "#8a8a92"; g.font = `500 12px ${FONT.sans}`; g.textAlign = "left";
  ["File", "Edit", "Clip", "Sequence", "Markers", "Graphics", "View", "Window", "Help"].forEach((s, i) => g.fillText(s, 14 + i * 64, 17));
  g.fillStyle = "#e03131"; g.fillText("● project_FINAL_v37_REAL.prproj — 214 media offline", 760, 17);
  g.fillStyle = "#18181c"; g.fillRect(0, 26, 300, 360);
  for (let i = 0; i < 12; i++) { const x = 12 + (i % 3) * 96, y = 40 + Math.floor(i / 3) * 84; g.fillStyle = ["#262b35", "#352626", "#25352c"][i % 3]; g.fillRect(x, y, 88, 50); g.fillStyle = "#6f6f77"; g.font = `500 10px ${FONT.mono}`; g.fillText(`A00${i}_C0${(i * 7) % 10}.mov`, x, y + 64); }
  g.fillStyle = "#0a0a0c"; g.fillRect(310, 34, 640, 352);
  g.fillStyle = "#8f1d1d"; g.fillRect(470, 80, 320, 180); g.fillStyle = "#f1f1f1"; g.font = `700 28px ${FONT.sans}`; g.textAlign = "center"; g.fillText("MEDIA OFFLINE", 630, 178);
  g.font = `500 12px ${FONT.mono}`; g.fillStyle = "#aaa"; g.fillText("00:04:12:07  /  00:31:59:22", 630, 372); g.textAlign = "left";
  g.fillStyle = "#18181c"; g.fillRect(960, 26, 320, 360);
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 4 === 0 ? "#34343c" : "#232328"; g.fillRect(972, 44 + i * 22, 290, 16); }
  const ty = 396; g.fillStyle = "#101013"; g.fillRect(0, ty, w, h - ty);
  g.fillStyle = "#1a1a1e"; g.fillRect(0, ty, w, 22); g.fillStyle = "#62626a"; g.font = `500 10px ${FONT.mono}`;
  for (let i = 0; i < 16; i++) g.fillText(`00:0${Math.floor(i / 2)}:${(i % 2) * 30}`.padEnd(8, "0"), 70 + i * 76, ty + 15);
  const tx = 60, tw = w - 70, lane = 34;
  for (let tr = 0; tr < 8; tr++) { g.fillStyle = tr % 2 ? "#141418" : "#121215"; g.fillRect(0, ty + 24 + tr * lane, w, lane - 2); g.fillStyle = "#505058"; g.fillText((tr < 4 ? "V" : "A") + ((tr % 4) + 1), 18, ty + 24 + tr * lane + 20); }
  const shift = st.shift || 0;
  for (const c of R.clips) {
    const x = tx + (c.x + (c.tr >= 2 ? shift : 0)) * tw, y = ty + 26 + c.tr * lane, cw = c.w * tw;
    g.fillStyle = c.c; g.globalAlpha = 0.85; g.fillRect(x, y, cw, lane - 6); g.globalAlpha = 1;
    if (c.a) { g.strokeStyle = "rgba(200,255,220,0.45)"; g.beginPath(); for (let k = 0; k < cw; k += 2) { const a = R.wave[Math.floor((x + k) % 600)] * (lane - 10) * 0.5; g.moveTo(x + k, y + (lane - 6) / 2 - a); g.lineTo(x + k, y + (lane - 6) / 2 + a); } g.stroke(); }
    if (c.off) { g.strokeStyle = "#ff6b6b"; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cw, y + lane - 6); g.stroke(); }
  }
  if (st.drag) { const d = st.drag; g.fillStyle = "rgba(95,61,196,0.9)"; g.fillRect(d.x, d.y, 120, lane - 6); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(d.x, d.y, 120, lane - 6); }
  const ph = st.playhead;
  if (ph.vis !== false) { g.save(); g.translate(ph.x, ph.y); g.rotate(ph.rot || 0);
    if (ph.glow > 0) { g.shadowColor = "#ff5a1f"; g.shadowBlur = 26 * ph.glow; }
    g.fillStyle = ph.color; g.fillRect(-1.5, ty, 3, h - ty); g.beginPath(); g.moveTo(-9, ty); g.lineTo(9, ty); g.lineTo(0, ty + 12); g.fill(); g.restore(); }
  if (st.dialog) {
    g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#212126"; roundRect(g, 390, 250, 500, 170, 8); g.fill(); g.strokeStyle = "#38383f"; g.stroke();
    g.fillStyle = "#e8e8ea"; g.font = `600 20px ${FONT.sans}`; g.fillText("Rendering…  3%", 420, 292);
    g.fillStyle = "#0e0e10"; g.fillRect(420, 312, 440, 14); g.fillStyle = "#4dabf7"; g.fillRect(420, 312, 440 * 0.03, 14);
    g.fillStyle = "#9a9aa2"; g.font = `500 15px ${FONT.sans}`; g.fillText("Time remaining: 6 hours", 420, 356); g.fillText("Frame 1,204 of 41,880", 420, 382);
    g.fillStyle = "#38383f"; roundRect(g, 770, 368, 90, 30, 5); g.fill(); g.fillStyle = "#ccc"; g.fillText("Cancel", 792, 389);
  }
  if (st.renderModal) {
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#202025"; roundRect(g, 360, 220, 560, 230, 10); g.fill(); g.strokeStyle = "#3a3a42"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "#ececef"; g.font = `600 22px ${FONT.sans}`; g.fillText("Render Sequence", 392, 264);
    g.fillStyle = "#9a9aa2"; g.font = `500 16px ${FONT.sans}`; g.fillText("41,880 frames  ·  214 clips  ·  12 effects", 392, 296);
    g.fillStyle = "#e5484d"; g.font = `600 30px ${FONT.mono}`; g.fillText("Estimated: 6 h 02 min", 392, 346);
    const hov = st.renderHover || 0;
    g.fillStyle = hov > 0.5 ? "#4a8cff" : "#3a6fd8"; roundRect(g, 760, 386, 130, 40, 6); g.fill();
    g.fillStyle = "#fff"; g.font = `600 17px ${FONT.sans}`; g.fillText("Render", 795, 412);
    g.fillStyle = "#34343b"; roundRect(g, 640, 386, 105, 40, 6); g.fill(); g.fillStyle = "#c8c8cc"; g.fillText("Cancel", 664, 412);
  }
  if (st.cursor) { const [cx, cy] = st.cursor; g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 22); g.lineTo(cx + 6, cy + 17); g.lineTo(cx + 11, cy + 27); g.lineTo(cx + 14, cy + 25); g.lineTo(cx + 9, cy + 16); g.lineTo(cx + 16, cy + 16); g.closePath(); g.fill(); g.stroke(); }
}
function drawSting(t) {
  const g = R.ng, w = NW, h = NH;
  g.fillStyle = "#07070a"; g.fillRect(0, 0, w, h);
  const msg = "ready for level 2?"; const n = Math.floor(clamp((t - 74.45) / 1.15) * msg.length); const s = msg.slice(0, n);
  g.font = `500 64px ${FONT.mono}`; g.textAlign = "left"; const full = g.measureText(msg).width; const x0 = (w - full) / 2;
  g.fillStyle = "#e6e0d4"; g.fillText(s, x0, 384);
  const tw = g.measureText(s).width; if (Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = "#ff5a1f"; g.fillRect(x0 + tw + 6, 332, 30, 64); }
  const flick = t > 75.7 && t < 76.3 ? (Math.sin(t * 61) > 0.1 ? 1 : 0.15) : 0;
  if (flick > 0) { g.shadowColor = "#ff5a1f"; g.shadowBlur = 22; g.fillStyle = `rgba(255,90,31,${flick})`; g.fillRect(200, 0, 4, h); g.shadowBlur = 0; }
}

// ---------- per-frame ----------
export function updateReal(t) {
  if (!R) return;
  const active = MON.find((m) => t >= m.start && t < m.end);
  const show = (e, on) => { e.style.visibility = on ? "visible" : "hidden"; };
  show(R.nle, !!active && active.mode !== "era"); show(R.era, !!active && active.mode === "era"); show(R.note, !!active && active.mode === "nle");
  if (active) {
    const q = quadAt(active.id, t, active.start);
    if (active.mode === "era") R.era.style.transform = cssMatrix(q, NW, NH);
    else {
      R.nle.style.transform = cssMatrix(q, NW, NH);
      if (active.mode === "nle") {
        const st = { playhead: { x: 540, y: 0, color: "#ffffff", glow: 0 }, dialog: active.id === "monA" && t > 3.25 && t < 5.55, cursor: [720, 300] };
        if (active.id === "monE") { // he hovers over Render (6 hours)… and doesn't click
          st.renderModal = true; const k = easeInOut(inv(8.9, 9.6, t)); st.cursor = [lerp(560, 818, k), lerp(560, 408, k)]; st.renderHover = t > 9.55 ? 1 : 0;
          st.cursor[0] += Math.sin(t * 2.3) * 2 * smooth(9.6, 10.0, t);
        }
        if (active.id === "monB") {
          const k = easeInOut(inv(11.02, 11.35, t)); st.cursor = [lerp(330, 760, k), lerp(150, 520, k)]; if (t < 11.38) st.drag = { x: st.cursor[0] - 30, y: st.cursor[1] - 10 };
          st.shift = 0.045 * clamp(easeOut(inv(11.38, 11.55, t)) * 1.15);
          const orange = smooth(11.65, 12.1, t), drift = easeIn(inv(12.2, 13.1, t));
          const c = [255, Math.round(255 - 165 * orange), Math.round(255 - 224 * orange)];
          st.playhead = { x: 540 + drift * 110, y: -drift * 340, rot: drift * 0.45, color: `rgb(${c})`, glow: orange, vis: drift < 0.98 };
          if (t > 11.7) st.cursor = [760, 520];
        }
        drawNLE(t, st);
        // the note lives on the bezel, below-left of the screen's bottom-left corner
        const H = squareToQuad(q); const nq = [apply(H, -0.03, 0.86), apply(H, 0.075, 0.86), apply(H, 0.075, 1.07), apply(H, -0.03, 1.07)];
        R.note.style.transform = cssMatrix(nq, 300, 300);
      } else drawSting(t);
    }
  }
  // brace integration: soft occlusion shadow behind the game hands + a little camera shake on the plate
  const bk = t >= 13.38 && t < 14.35 ? clamp(inv(13.4, 13.58, t)) : 0;
  if (!R.shadowEl) R.shadowEl = document.getElementById("brace-shadow");
  R.shadowEl.style.opacity = (bk * (1 - smooth(14.15, 14.35, t))).toFixed(3);
  const shk = t >= 12.3 && t < 14.6 ? smooth(12.3, 13.4, t) * 7 + 9 * Math.exp(-Math.max(0, t - 13.4) * 6) * (t > 13.4 ? 1 : 0) : 0;
  document.getElementById("real").style.transform = shk > 0.05 ? `translate(${(noise1(t * 31) * shk).toFixed(2)}px, ${(noise1(t * 27 + 5) * shk).toFixed(2)}px)` : "none";
  // the pull: push-in + bulge on the real monitor rig
  const push = t >= 11.0 && t < 14.6 ? keys([[12.7, 1], [13.6, 1.18], [14.15, 3.6]], t, easeIn) : 1;
  const bul = t >= 12.3 && t < 14.6 ? keys([[12.3, 0], [13.2, 110], [13.8, 300], [14.15, 650]], t, easeIn) : 0;
  R.disp.setAttribute("scale", bul.toFixed(1));
  R.rig.style.filter = bul > 0.5 ? "url(#bulge)" : "none";
  // aim the push at the screen centre
  let cx = 960, cy = 470;
  if (active && active.id === "monB") { const q = quadAt("monB", t, active.start); cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4; cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4; }
  R.rig.style.transformOrigin = `${cx}px ${cy}px`;
  R.map.setAttribute("x", (cx - 620).toFixed(0)); R.map.setAttribute("y", (cy - 440).toFixed(0));
  R.rig.style.transform = `scale(${push.toFixed(4)})`;
  // fx overlay: escaping playhead line toward the lens, knuckle glow on the return
  const g = R.fg; g.clearRect(0, 0, 1920, 1080);
  if (t > 12.45 && t < 14.2 && active && active.id === "monB") {
    const q = quadAt("monB", t, active.start); const H = squareToQuad(q);
    const k = smooth(12.45, 13.8, t); const [ax, ay] = apply(H, 0.5 + 0.1 * smooth(12.2, 13.1, t), 0.35);
    const sc = push; const P = (x, y) => [cx + (x - cx) * sc, cy + (y - cy) * sc];
    const p0 = P(ax, ay), p3 = [lerp(p0[0], 980, k), lerp(p0[1], 1150, k)];
    const c1 = [lerp(p0[0], p0[0] + 60, k) + noise1(t * 7) * 12, lerp(p0[1], p0[1] + 120, k)], c2 = [lerp(p0[0], 1020, k), lerp(p0[1], 820, k) + noise1(t * 5 + 3) * 14];
    g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (const [wd, al] of [[22 * k + 4, 0.12], [9 * k + 2, 0.3], [2.5 + 3 * k, 0.95]]) {
      g.strokeStyle = `rgba(255,120,60,${al})`; g.lineWidth = wd; g.beginPath(); g.moveTo(...p0); g.bezierCurveTo(...c1, ...c2, ...p3); g.stroke(); }
    g.restore();
  }

}
