// Scene 8 (f2400-2700): climax + terminal outro on dark carbon.
// "ARE YOU KIDDING ME?" inside a spiky 12-point pop-art starburst sticker (neon red): hard slam with
// screen vibration, then the starburst collapses (vertex morph) into a minimal black terminal window.
// `> power --edit --motion --growth --output video.mp4` types in with a blinking cursor, the P-mark +
// POWER flash subtly on the terminal's last line, then fade to black, fully black on f2699 (45.0 s).
const PK = window.PK;

export function buildS8(root) {
  const C = PK.COL, cue = PK.cue, E = PK.E;
  const F0 = 2400, F1 = 2700;
  const CX = 505, CY = 860;
  root.style.background = C.dark;
  const grid = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px;background-image:linear-gradient(rgba(255,255,255,.035) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.035) 2px,transparent 2px);background-size:90px 90px;" }, root);
  const svg = PK.svg("svg", { width: 1080, height: 1920, viewBox: "0 0 1080 1920", style: "position:absolute;inset:0;overflow:visible" }, root);
  const defs = PK.svg("defs", {}, svg);
  const fl = PK.svg("filter", { id: "s8glow", x: "-30%", y: "-30%", width: "160%", height: "160%" }, defs);
  PK.svg("feGaussianBlur", { in: "SourceGraphic", stdDeviation: "22", result: "b" }, fl);
  const mg = PK.svg("feMerge", {}, fl);
  PK.svg("feMergeNode", { in: "b" }, mg);
  PK.svg("feMergeNode", { in: "SourceGraphic" }, mg);
  const NV = 24; // 12 spikes
  const RO = 455, RI = 300;
  // terminal window rectangle (morph target)
  const TW = 880, TH = 520, TX = CX - TW / 2, TY = CY - TH / 2;
  const star = [], rect = [];
  const seedR = PK.rng(1212);
  for (let i = 0; i < NV; i++) {
    const a = (i / NV) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? RO * (0.92 + 0.1 * seedR()) : RI * (0.95 + 0.1 * seedR());
    star.push([Math.cos(a) * r, Math.sin(a) * r]);
    // ray / rectangle boundary intersection (rect centred at 0,0)
    const dx = Math.cos(a), dy = Math.sin(a);
    const t = Math.min(TW / 2 / Math.max(1e-6, Math.abs(dx)), TH / 2 / Math.max(1e-6, Math.abs(dy)));
    rect.push([dx * t, dy * t]);
  }
  // add rectangle corners so the final shape is a true rectangle: snap the vertex nearest each corner
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
    const ca = Math.atan2(sy * TH, sx * TW);
    let best = 0, bd = 9;
    for (let i = 0; i < NV; i++) { const a = (i / NV) * Math.PI * 2 - Math.PI / 2; let d = Math.abs(Math.atan2(Math.sin(a - ca), Math.cos(a - ca))); if (d < bd) { bd = d; best = i; } }
    rect[best] = [(sx * TW) / 2, (sy * TH) / 2];
  });
  const stickerG = PK.svg("g", {}, svg);
  const shadow = PK.svg("polygon", { fill: C.light }, stickerG);
  const glowP = PK.svg("polygon", { fill: C.red, filter: "url(#s8glow)", opacity: 0.55 }, stickerG);
  const body = PK.svg("polygon", { fill: C.red, stroke: "#080808", "stroke-width": 8, "stroke-linejoin": "miter" }, stickerG);
  // halftone dots inside the sticker (pop-art)
  const pat = PK.svg("pattern", { id: "s8dots", width: 22, height: 22, patternUnits: "userSpaceOnUse", patternTransform: "rotate(20)" }, defs);
  PK.svg("circle", { cx: 6, cy: 6, r: 3.2, fill: "rgba(8,8,8,0.16)" }, pat);
  const dots = PK.svg("polygon", { fill: "url(#s8dots)" }, stickerG);
  const textWrap = PK.el("div", { class: "abs", style: "inset:0;width:1080px;height:1920px" }, root);
  const L = ["ARE YOU", "KIDDING", "ME?"].map((t) => new PK.KineticText(textWrap, t, { font: "Anton", size: 100, color: C.dark, lineHeight: 1 }));
  const fitW = [560, 600, 330];
  const sizes = L.map((k, i) => { k.setTracking(0.0, true); const s = (100 * fitW[i]) / k.inner.offsetWidth; k.inner.style.fontSize = s.toFixed(2) + "px"; return s; });
  const caps = sizes.map((s) => s * 0.74);
  const tGap = 18, tTot = caps.reduce((a, b) => a + b, 0) + tGap * 2;
  const ly = [];
  let yy = -tTot / 2;
  caps.forEach((c) => { ly.push(yy + c / 2); yy += c + tGap; });
  const mbT = PK.mblur(textWrap);

  // terminal (DOM)
  const term = PK.el("div", { class: "abs", style: `left:${TX}px;top:${TY}px;width:${TW}px;height:${TH}px;background:#0c0c0e;border:2px solid #34343a;border-radius:14px;overflow:hidden;box-shadow:0 40px 120px rgba(0,0,0,.6), 0 0 0 1px rgba(255,26,42,.0);` }, root);
  const bar = PK.el("div", { style: "height:56px;background:#17171a;border-bottom:2px solid #26262b;display:flex;align-items:center;padding:0 22px;gap:12px;" }, term);
  ["#FF1A2A", "#3a3a40", "#3a3a40"].forEach((c) => PK.el("div", { style: `width:16px;height:16px;border-radius:50%;background:${c}` }, bar));
  PK.el("div", { class: "mono", style: "flex:1;text-align:center;font-size:19px;font-weight:700;color:#7c7c84;letter-spacing:1px;margin-right:64px", text: "power — zsh — 80×24" }, bar);
  const body2 = PK.el("div", { class: "mono", style: "padding:30px 36px;font-size:34px;font-weight:600;line-height:1.5;color:#F4F4F6;white-space:pre-wrap;word-break:normal;" }, term);
  const CMD = "power --edit --motion --growth --output video.mp4";
  const cmdLine = PK.el("div", {}, body2);
  const prompt = PK.el("span", { style: `color:${C.red};font-weight:800`, text: "> " }, cmdLine);
  const typed = PK.el("span", {}, cmdLine);
  const cursor = PK.el("span", { style: `display:inline-block;width:0.6em;height:1.1em;background:#F4F4F6;vertical-align:-0.2em;margin-left:2px` }, cmdLine);
  const OUT = [
    ["  ▸ edit     ", "done", "#7c7c84"],
    ["  ▸ motion   ", "done", "#7c7c84"],
    ["  ▸ growth   ", "done", "#7c7c84"],
  ];
  const outEls = OUT.map(([a, b]) => { const d = PK.el("div", { style: "font-size:26px;color:#8a8a92;line-height:1.55" }, body2); d.innerHTML = `${a}<span style="color:#F4F4F6">${b}</span>`; return d; });
  const okLine = PK.el("div", { style: "font-size:26px;color:#F4F4F6;line-height:1.55" }, body2);
  okLine.innerHTML = `  <span style="color:${C.red}">✓</span> video.mp4  1080×1920 · 60 fps · 2700 f`;
  const last = PK.el("div", { style: "display:flex;align-items:center;gap:16px;margin-top:14px;height:64px" }, body2);
  last.innerHTML = `<span style="color:${C.red};font-weight:800">&gt;</span><svg width="52" height="52" viewBox="0 0 100 100"><path fill="#FF1A2A" fill-rule="evenodd" d="M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z"/></svg><span style="font-family:'Archivo Black';font-size:50px;letter-spacing:1px;color:#F4F4F6">POWER</span>`;
  const lastCursor = PK.el("span", { style: "display:inline-block;width:20px;height:40px;background:#F4F4F6;margin-left:4px" }, last);

  // timing
  const fSlam = cue("s8.starburst_slam"), fCol = cue("s8.collapse"), fPop = cue("s8.terminal_pop"), fType = cue("s8.type"), fTypeEnd = cue("s8.type_end"), fFlash = cue("s8.power_flash");
  const slamS = PK.track([[fSlam, 3.2], [fSlam + 8, 1, "out"]]);
  const morph = PK.track([[fCol, 0], [fPop + 2, 1, "inOut"]]);
  PK.themes.push({ from: F0, to: F1, fn: () => "light" });
  PK.hudAlphas.push({ from: cue("s8.fade") - 30, to: F1, fn: (f) => 1 - PK.prog(f, cue("s8.fade") - 30, cue("s8.fade")) });
  PK.impacts.push({ f: fSlam + 7, rgb: 24, len: 2 }, { f: fSlam + 20, rgb: 12, len: 1 }, { f: fPop, rgb: 10, len: 1 }, { f: fFlash, rgb: 6, len: 1 });
  PK.rumbles.push({ f: fSlam + 7, amp: 34, len: 34 }, { f: fSlam + 32, amp: 10, len: 12 }, { f: fSlam + 57, amp: 10, len: 12 }, { f: fPop, amp: 6, len: 8 });

  PK.on((f) => {
    if (f < F0 - 1 || f > F1 + 1) return;
    const s = slamS(f), m = morph(f);
    const wob = f >= fSlam + 8 ? Math.exp(-(f - fSlam - 8) / 18) * Math.sin((f - fSlam - 8) * 0.55) * 6 : 0;
    const rot = (-7 + wob) * (1 - m);
    const em = E.inOut(m);
    const pts = star.map((p, i) => {
      // spikes retract first (to a circle), then the circle squares off into the window
      const r1 = Math.hypot(p[0], p[1]);
      const a = Math.atan2(p[1], p[0]);
      const k1 = PK.clamp(em * 2), k2 = PK.clamp(em * 2 - 1);
      const rc = PK.lerp(r1, RI * 1.15, k1);
      const cx = Math.cos(a) * rc, cy = Math.sin(a) * rc;
      return [PK.lerp(cx, rect[i][0], k2), PK.lerp(cy, rect[i][1], k2)];
    });
    const sc = s * (1 + 0.012 * Math.exp(-PK.beatInfo(f).since / 6)) * (1 - 0.0 * m);
    const tf = (x, y, dx = 0, dy = 0) => {
      const c = Math.cos((rot * Math.PI) / 180), sn = Math.sin((rot * Math.PI) / 180);
      return `${(CX + dx + (x * c - y * sn) * sc).toFixed(1)},${(CY + dy + (x * sn + y * c) * sc).toFixed(1)}`;
    };
    const P = pts.map((p) => tf(p[0], p[1])).join(" ");
    body.setAttribute("points", P);
    dots.setAttribute("points", P);
    glowP.setAttribute("points", P);
    shadow.setAttribute("points", pts.map((p) => tf(p[0], p[1], 16, 18)).join(" "));
    // colour: red sticker -> terminal black
    body.setAttribute("fill", m < 0.5 ? C.red : "#0c0c0e");
    body.setAttribute("stroke", m < 0.5 ? "#080808" : "#34343a");
    body.setAttribute("stroke-width", m < 0.5 ? "8" : "2");
    shadow.setAttribute("opacity", (1 - PK.clamp(m * 3)).toFixed(3));
    glowP.setAttribute("opacity", (0.55 * (1 - PK.clamp(m * 2))).toFixed(3));
    dots.setAttribute("opacity", (1 - PK.clamp(m * 3)).toFixed(3));
    PK.css(svg, "opacity", f < fPop + 4 ? "1" : "0");
    // sticker text
    const tA = f < fCol ? 1 : 1 - PK.clamp((f - fCol) / 6);
    L.forEach((k, i) => {
      const c = Math.cos((rot * Math.PI) / 180), sn = Math.sin((rot * Math.PI) / 180);
      const x = -ly[i] * sn * sc, y = ly[i] * c * sc;
      const ts = sc * (1 - 0.4 * PK.clamp((f - fCol) / 6));
      k.place(CX + x, CY + y + sizes[i] * 0.035 * ts, ts, ts, 0, rot);
      k.opacity(tA);
    });
    mbT(0, 0);
    // terminal
    const tOn = f >= fPop + 2;
    PK.css(term, "opacity", tOn ? "1" : "0");
    const n = Math.max(0, Math.min(CMD.length, Math.floor(((f - fType) / (fTypeEnd - fType)) * CMD.length)));
    const tk = CMD.slice(0, n);
    if (typed._t !== tk) { typed._t = tk; typed.innerHTML = tk.split(" ").map((w) => `<span style="white-space:nowrap">${w}</span>`).join(" "); }
    const typing = f >= fType && f < fTypeEnd;
    PK.css(cursor, "opacity", f < fTypeEnd + 2 && (typing || Math.floor(f / 15) % 2 === 0) ? "1" : "0");
    outEls.forEach((e, i) => PK.css(e, "opacity", f >= fTypeEnd + 2 + i * 2 ? "1" : "0"));
    PK.css(okLine, "opacity", f >= fTypeEnd + 8 ? "1" : "0");
    // subtle flash: 2 bright frames, a dip, then settle at 0.92
    let la = 0;
    if (f >= fFlash) { const d = f - fFlash; la = d < 2 ? 1 : d < 4 ? 0.35 : d < 6 ? 1 : 0.92; }
    PK.css(last, "opacity", la.toFixed(3));
    PK.css(last, "filter", f >= fFlash && f < fFlash + 6 ? "drop-shadow(0 0 14px rgba(255,26,42,.9))" : "none");
    PK.css(lastCursor, "opacity", f >= fFlash + 6 && Math.floor(f / 15) % 2 === 0 ? "1" : "0");
  });
}
