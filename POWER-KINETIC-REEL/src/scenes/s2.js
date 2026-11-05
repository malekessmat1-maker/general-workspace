// Scene 2 (f300-600): dark room pulse. #080808 with a red radial gradient pulsing on the beat,
// "OKAY." in ultra-wide tracking with a heavy red outer glow (the red period beats like a heart),
// the status line typed in red mono, bokeh drifting toward the camera, then a push through the O.
const PK = window.PK;

export function buildS2(root) {
  const C = PK.COL, cue = PK.cue;
  const F0 = 300, F1 = 600;
  root.style.background = C.dark;
  const glow = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;background:radial-gradient(ellipse 70% 46% at 47% 43%, rgba(255,26,42,0.52) 0%, rgba(255,26,42,0.32) 22%, rgba(255,26,42,0.14) 45%, rgba(255,26,42,0.04) 68%, rgba(8,8,8,0) 90%);will-change:opacity,transform" }, root);
  const bokeh = PK.el("canvas", { width: "1080", height: "1920" }, root);
  const ctx = bokeh.getContext("2d");
  const world = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, root);

  const CX = 505, CY = 820;
  const TR = 0.3;
  const word = new PK.KineticText(world, "OKAY.", { font: "Anton", size: 232, color: C.light, tracking: TR, lineHeight: 1 });
  const GLOW = "0 0 18px rgba(255,26,42,0.95), 0 0 46px rgba(255,26,42,0.85), 0 0 110px rgba(255,26,42,0.7), 0 0 200px rgba(255,26,42,0.45)";
  word.inner.style.textShadow = "0 0 18px rgba(255,26,42,0.95), 0 0 46px rgba(255,26,42,0.85), 0 0 110px rgba(255,26,42,0.7), 0 0 200px rgba(255,26,42,0.45)";
  const dot = word.letters[4];
  dot.style.color = C.red;
  dot.style.transformOrigin = "50% 82%";
  // status line
  const STATUS = "[STATUS: RENDERING MOTION GRAPHS...]";
  const status = PK.el("div", { class: "abs mono", style: `font-size:31px;font-weight:700;color:${C.red};white-space:pre;letter-spacing:0.5px;text-shadow:0 0 14px rgba(255,26,42,.55)` }, world);
  const stTxt = PK.el("span", {}, status);
  const caret = PK.el("span", { style: `display:inline-block;width:0.6em;height:1.05em;background:${C.red};vertical-align:-0.18em;margin-left:2px` }, status);
  const bar = PK.el("div", { class: "abs", style: "width:640px;height:4px;background:rgba(255,26,42,.22)" }, world);
  const barFill = PK.el("div", { class: "abs", style: `height:4px;width:640px;background:${C.red};transform-origin:0 50%;box-shadow:0 0 12px ${C.red}` }, bar);
  const pct = PK.el("div", { class: "abs mono", style: `font-size:22px;font-weight:700;color:#8a8a92;white-space:pre;letter-spacing:2px` }, world);

  const mb = PK.mblur(word.inner);
  const fIn = cue("s2.okay_in"), fT0 = cue("s2.status_type"), fT1 = cue("s2.status_type_end"), fOut = cue("s2.push_out");
  const trk = PK.track([[fIn, 1.6], [fIn + 18, TR, "out"]]);
  const inScale = PK.track([[fIn, 1.35], [fIn + 18, 1, "out"]]);
  const outScale = PK.track([[fOut, 1], [F1 - 1, 60, "in3"]]);
  // O counter centre (measured once at setup): first letter centre
  word.setTracking(TR, true);
  word.letters[3].style.marginRight = '0.06em'; // tight Y-. pair (same override as per frame)
  const wW = word.inner.offsetWidth;
  const o = word.letters[0];
  // exact O-counter centre from the font outline (hhea metrics, line-height 1 box)
  const AN = window.POWER_FONTS3D.anton, gO = AN.glyphs.O, upm = AN.resolution;
  const nums = gO.o.split(" ").filter((t) => t !== "" && isNaN(+t) === false).map(Number);
  let yMin = 1e9, yMax = -1e9;
  for (let i = 1; i < nums.length; i += 2) { yMin = Math.min(yMin, nums[i]); yMax = Math.max(yMax, nums[i]); }
  const asc = AN.ascender / upm, desc = Math.abs(AN.descender) / upm, FS = 232;
  const baseFromTop = ((1 - (asc + desc)) / 2) * FS + asc * FS;
  const oY = baseFromTop - ((yMin + yMax) / 2 / upm) * FS - FS / 2;
  const oX = o.offsetLeft + ((gO.x_min + gO.x_max) / 2 / upm) * FS - wW / 2;

  // seeded bokeh particles: (x, y, z) in a box; z travels toward the camera, wraps deterministically
  const R = PK.rng(2207);
  const parts = [];
  for (let i = 0; i < 70; i++) parts.push({ x: (R() - 0.5) * 2600, y: (R() - 0.5) * 4200, z0: R() * 1000, sp: 2.2 + R() * 3.2, r: 6 + R() * 16, red: R() < 0.6, a: 0.25 + R() * 0.5 });

  PK.themes.push({ from: F0, to: F1, fn: () => "light" });
  PK.impacts.push({ f: fIn + 2, rgb: 10, len: 2 });
  PK.rumbles.push({ f: fIn, amp: 12, len: 14 });
  for (let b = fIn + 50; b < fOut; b += 50) PK.rumbles.push({ f: b, amp: 4, len: 8 });

  PK.on((f) => {
    if (f < F0 - 1 || f > F1 + 1) return;
    const bi = PK.beatInfo(f);
    const beatEnv = Math.exp(-bi.since / 7);
    // heart: lub on even beats, dub 9 frames later
    const hb = bi.n % 2 === 0 ? bi.since : bi.since + bi.len;
    const heart = 1 + 0.55 * Math.exp(-hb / 5) + 0.32 * (hb >= 9 ? Math.exp(-(hb - 9) / 5) : 0);
    PK.css(glow, "opacity", (0.55 + 0.45 * beatEnv * (bi.n % 2 === 0 ? 1 : 0.7)).toFixed(3));
    PK.css(glow, "transform", `scale(${(1 + 0.08 * beatEnv).toFixed(4)})`);
    // word
    const tr = trk(f);
    word.setTracking(+tr.toFixed(4));
    const pulse = 1 + 0.045 * beatEnv;
    const os = outScale(f);
    const s = inScale(f) * pulse * os;
    // scale about the O counter as it pushes out (so we fly through the O)
    const kc = PK.E.inOut(PK.prog(f, fOut, F1 - 6));
    const ox = PK.lerp(CX + oX, 540, kc), oy = PK.lerp(CY + oY, 900, kc);
    word.place(ox - oX * s, oy - oY * s, s, s);
    word.opacity(f < fIn ? 0 : 1);
    word.letters[3].style.marginRight = '0.06em';
    PK.css(dot, "transform", `scale(${heart.toFixed(4)})`);
    const vTr = (trk(f) - trk(f - 1)) * 232 * 4;
    // blur is applied before the root scale, so divide by the scale (radial-ish smear, not a wash)
    const dv = f >= fOut ? ((os - outScale(f - 1)) / Math.max(1, os)) * 160 : 0;
    mb(f >= fOut ? dv : vTr, f >= fOut ? dv * 0.5 : 0);
    if (f >= fOut) { const g = (1 - kc).toFixed(3); word.inner.style.textShadow = `0 0 18px rgba(255,26,42,${0.95 * g}), 0 0 46px rgba(255,26,42,${0.85 * g}), 0 0 110px rgba(255,26,42,${0.7 * g})`; }
    else word.inner.style.textShadow = GLOW;
    // status typing
    const n = Math.max(0, Math.min(STATUS.length, Math.floor((f - fT0) / 2)));
    stTxt.textContent = STATUS.slice(0, n);
    PK.css(status, "opacity", f >= fT0 - 6 && f < fOut + 6 ? "1" : "0");
    PK.css(caret, "opacity", f < fT1 || Math.floor(f / 15) % 2 === 0 ? "1" : "0");
    PK.css(status, "transform", `translate(${CX - 324}px,${CY + 168}px)`);
    const p = PK.prog(f, fT1, fOut - 6);
    PK.css(bar, "transform", `translate(${CX - 320}px,${CY + 246}px)`);
    PK.css(bar, "opacity", f >= fT1 && f < fOut + 4 ? "1" : "0");
    PK.css(barFill, "transform", `scaleX(${(PK.E.inOut(p)).toFixed(4)})`);
    pct.textContent = `RENDER ${String(Math.round(PK.E.inOut(p) * 100)).padStart(3, "0")}%   NODES 248   GPU 0`;
    PK.css(pct, "transform", `translate(${CX - 320}px,${CY + 268}px)`);
    PK.css(pct, "opacity", f >= fT1 && f < fOut + 4 ? "1" : "0");
    // bokeh
    ctx.clearRect(0, 0, 1080, 1920);
    const tt = f - F0;
    const zoomBoost = f >= fOut ? Math.pow(PK.prog(f, fOut, F1), 2) * 30 : 0;
    for (const q of parts) {
      let z = (q.z0 - tt * (q.sp + zoomBoost)) % 1000;
      if (z < 0) z += 1000;
      const zz = 40 + z;
      const px = 540 + (q.x / zz) * 300, py = 900 + (q.y / zz) * 300;
      const rr = (q.r * 300) / zz;
      if (px < -rr || px > 1080 + rr || py < -rr || py > 1920 + rr) continue;
      const near = 1 - z / 1000;
      const a = q.a * Math.min(1, near * 1.6) * Math.min(1, z / 60) * (0.75 + 0.25 * beatEnv);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rr);
      const c = q.red ? "255,40,52" : "244,244,246";
      g.addColorStop(0, `rgba(${c},${(a * 0.55).toFixed(3)})`);
      g.addColorStop(0.72, `rgba(${c},${(a * 0.42).toFixed(3)})`);
      g.addColorStop(0.86, `rgba(${c},${(a * 0.62).toFixed(3)})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, Math.PI * 2);
      ctx.fill();
    }
    // flash at the end of the push (into the tunnel)
    PK.css(world, "opacity", (1 - 0.0 * PK.prog(f, fOut, F1)).toFixed(3));
    if (f >= fOut) PK.css(glow, "opacity", ((0.55 + 0.45 * beatEnv) * (1 - PK.prog(f, fOut + 10, F1))).toFixed(3));
  });
}
