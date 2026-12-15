// Procedural demo compositions used by the showcase, about band and services.
// These are clearly-labelled placeholders until real portfolio assets exist.

export type ArtKind = "ribbons" | "spheres" | "timeline" | "vertical" | "poster" | "grid" | "transform" | "waves";

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (!(w > 0 && h > 0)) return; // tiny/collapsed frames (e.g. mid-animation) draw nothing
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

const FONT = "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif";
function font(ctx: CanvasRenderingContext2D, weight: number, size: number, mono = false) {
  const fam = getComputedStyle(document.documentElement).getPropertyValue(mono ? "--font-geist-mono" : "--font-geist-sans").trim();
  ctx.font = `${weight} ${size}px ${fam || (mono ? "ui-monospace, monospace" : FONT)}`;
}

/** Chrome-crimson tube ribbons (reference-1 artwork language). `t` animates the light. */
export function paintRibbons(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 5, t = 0, bg = "#050405") {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.75);
  glow.addColorStop(0, "rgba(105,14,34,0.6)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  const R = rng(seed);
  const m = Math.min(w, h);
  for (let rb = 0; rb < 4; rb++) {
    const pts: [number, number][] = [];
    const n = 6;
    const phase = R() * 6;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      pts.push([
        -w * 0.1 + u * w * 1.2,
        h * (0.25 + R() * 0.5) + Math.sin(u * 4 + phase + t * 0.35) * h * 0.12,
      ]);
    }
    const width = m * (0.12 + R() * 0.18);
    const steps = 22;
    const tilt = R() * 0.8 - 0.4;
    for (let s = 0; s < steps; s++) {
      const k = s / (steps - 1);
      const off = (k - 0.5) * width;
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + off * tilt, pts[0][1] + off);
      for (let i = 1; i < pts.length - 1; i++) {
        const xc = (pts[i][0] + pts[i + 1][0]) / 2;
        const yc = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0] + off * tilt, pts[i][1] + off, xc + off * tilt, yc + off);
      }
      const L = pts.length - 1;
      ctx.lineTo(pts[L][0] + off * tilt, pts[L][1] + off);
      const sp = 0.3 + Math.sin(t * 0.8 + rb) * 0.08;
      const light = Math.pow(Math.sin(k * Math.PI), 1.5);
      const spec = Math.pow(Math.max(0, 1 - Math.abs(k - sp) * 7), 3);
      const rim = Math.pow(Math.max(0, 1 - Math.abs(k - 0.92) * 12), 2);
      const r = Math.min(255, 90 + light * 160 + spec * 50);
      const g = Math.min(255, 8 + light * 18 + spec * 205 + rim * 60);
      const b = Math.min(255, 28 + light * 30 + spec * 205 + rim * 140);
      ctx.strokeStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
      ctx.lineWidth = (width / steps) * 1.9;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }
}

/** Shaded "Blender" spheres + torus on a soft studio floor. */
export function paintSpheres(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 3, t = 0) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#f4f3f1");
  bg.addColorStop(1, "#dcd8d2");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const R = rng(seed);
  const m = Math.min(w, h);
  const objs = [
    { x: 0.36, y: 0.58, r: 0.22, c: ["#ff7b8e", "#e31737", "#3b0613"] },
    { x: 0.68, y: 0.66, r: 0.14, c: ["#ffffff", "#9a9aa2", "#17171b"] },
    { x: 0.62, y: 0.34, r: 0.09, c: ["#ffffff", "#2a2a31", "#050506"] },
  ];
  objs.forEach((o, i) => {
    const bob = Math.sin(t * 1.2 + i * 2) * m * 0.012;
    const cx = w * o.x + (R() - 0.5) * 4;
    const cy = h * o.y + bob;
    const r = m * o.r;
    // contact shadow
    const sh = ctx.createRadialGradient(cx, h * o.y + r * 1.02, 0, cx, h * o.y + r * 1.02, r * 1.1);
    sh.addColorStop(0, "rgba(11,11,13,0.35)");
    sh.addColorStop(1, "rgba(11,11,13,0)");
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(cx, h * o.y + r * 1.02, r * 1.1, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.45, r * 0.05, cx, cy, r);
    g.addColorStop(0, o.c[0]);
    g.addColorStop(0.45, o.c[1]);
    g.addColorStop(1, o.c[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.38, cy - r * 0.42, r * 0.16, r * 0.09, -0.6, 0, Math.PI * 2);
    ctx.fill();
  });
  // torus ring
  ctx.save();
  ctx.translate(w * 0.36, h * 0.58 + Math.sin(t * 1.2) * m * 0.012);
  ctx.rotate(-0.35 + Math.sin(t * 0.5) * 0.05);
  ctx.lineWidth = m * 0.035;
  const tg = ctx.createLinearGradient(-m * 0.35, 0, m * 0.35, 0);
  tg.addColorStop(0, "#17171b");
  tg.addColorStop(0.5, "#f5f5f5");
  tg.addColorStop(1, "#17171b");
  ctx.strokeStyle = tg;
  ctx.beginPath();
  ctx.ellipse(0, 0, m * 0.33, m * 0.09, 0, Math.PI * 0.05, Math.PI * 0.95, true);
  ctx.stroke();
  ctx.restore();
}

/** Editing timeline composition with tracks and playhead. */
export function paintTimeline(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 7, t = 0, dark = true) {
  ctx.fillStyle = dark ? "#0e0e11" : "#f4f3f1";
  ctx.fillRect(0, 0, w, h);
  const R = rng(seed);
  // viewer frame
  const vw = w * 0.84;
  const vh = Math.min(h * 0.5, vw * 0.5625);
  const vx = (w - vw) / 2;
  const vy = h * 0.08;
  rr(ctx, vx, vy, vw, vh, 10);
  const g = ctx.createLinearGradient(0, vy, 0, vy + vh);
  g.addColorStop(0, "#2a0a12");
  g.addColorStop(0.6, "#8a1528");
  g.addColorStop(1, "#140507");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  rr(ctx, vx, vy, vw, vh, 10);
  ctx.clip();
  ctx.fillStyle = "rgba(0,0,0,0.85)";
  ctx.beginPath();
  ctx.arc(vx + vw * 0.55, vy + vh * 0.62, vh * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(vx + vw * 0.55, vy + vh * 1.15, vh * 0.45, vh * 0.35, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  // tracks
  const tx = vx;
  const ty = vy + vh + h * 0.07;
  const tw = vw;
  const rows = 4;
  const rh = Math.min((h - ty - h * 0.06) / rows, 26);
  const cols = ["#e31737", dark ? "#f2f2f2" : "#17171b", "#6b6b73", "#690e22"];
  for (let r = 0; r < rows; r++) {
    let x = tx;
    while (x < tx + tw) {
      const cw = tw * (0.06 + R() * 0.16);
      if (R() > 0.2) {
        rr(ctx, x, ty + r * rh * 1.25, Math.min(cw, tx + tw - x), rh, 4);
        ctx.fillStyle = cols[r];
        ctx.globalAlpha = 0.9;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      x += cw + 4;
    }
  }
  const p = tx + ((t * 0.08) % 1) * tw;
  ctx.fillStyle = "#e31737";
  ctx.fillRect(p - 1, ty - 10, 2, rows * rh * 1.25 + 14);
  ctx.beginPath();
  ctx.moveTo(p - 7, ty - 14);
  ctx.lineTo(p + 7, ty - 14);
  ctx.lineTo(p, ty - 5);
  ctx.fill();
}

/** 9:16 vertical edit with captions. */
export function paintVertical(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 9, t = 0) {
  const R = rng(seed);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#17171b");
  g.addColorStop(1, "#050506");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.3, h * 0.25, 0, w * 0.3, h * 0.25, h * 0.6);
  glow.addColorStop(0, "rgba(227,23,55,0.55)");
  glow.addColorStop(1, "rgba(227,23,55,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  // subject
  const zoom = 1 + Math.sin(t * 0.9) * 0.03;
  ctx.save();
  ctx.translate(w / 2, h * 0.55);
  ctx.scale(zoom, zoom);
  ctx.fillStyle = "#020203";
  ctx.beginPath();
  ctx.arc(0, -h * 0.08, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, h * 0.3, w * 0.42, h * 0.28, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
  // captions
  const words = ["STOP", "SCROLLING.", "THIS", "CHANGES", "IT."];
  const idx = Math.floor(t * 1.4 + R()) % words.length;
  font(ctx, 800, w * 0.13);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.fillText(words[idx], w / 2, h * 0.72);
  ctx.fillStyle = "#e31737";
  ctx.fillText(words[(idx + 1) % words.length], w / 2, h * 0.72 + w * 0.14);
  ctx.textAlign = "left";
  // progress bar
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(w * 0.06, h * 0.04, w * 0.88, 3);
  ctx.fillStyle = "#fff";
  ctx.fillRect(w * 0.06, h * 0.04, w * 0.88 * ((t * 0.1) % 1), 3);
}

/** Editorial kinetic poster. */
export function paintPoster(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 2, t = 0, word = "FRAME") {
  ctx.fillStyle = "#f7f7f7";
  ctx.fillRect(0, 0, w, h);
  const s = Math.min(w, h);
  font(ctx, 800, s * 0.36);
  ctx.textBaseline = "middle";
  for (let i = 0; i < 5; i++) {
    const y = h * 0.18 + i * s * 0.24;
    const x = -w * 0.1 + Math.sin(t * 0.6 + i * 0.9 + seed) * w * 0.06;
    ctx.fillStyle = i === 2 ? "#e31737" : i % 2 ? "rgba(11,11,13,0.08)" : "#0b0b0d";
    ctx.fillText(word, x, y);
  }
  ctx.textBaseline = "alphabetic";
}

/** Strategy grid: calendar + growth curve, no numbers. */
export function paintGrid(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 4, t = 0) {
  const R = rng(seed);
  ctx.fillStyle = "#fbfaf8";
  ctx.fillRect(0, 0, w, h);
  const cols = 7;
  const rows = 5;
  const pad = w * 0.08;
  const cw = (w - pad * 2) / cols;
  const ch = (h * 0.55) / rows;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      rr(ctx, pad + x * cw + 3, pad + y * ch + 3, cw - 6, ch - 6, 6);
      ctx.fillStyle = "rgba(11,11,13,0.04)";
      ctx.fill();
      const v = R();
      const on = (Math.floor(t * 2) + x + y * 3) % 9 === 0;
      if (v > 0.6 || on) {
        rr(ctx, pad + x * cw + cw * 0.15, pad + y * ch + ch * 0.45, cw * 0.7, ch * 0.28, 4);
        ctx.fillStyle = on ? "#e31737" : v > 0.85 ? "#17171b" : "#d6d2cb";
        ctx.fill();
      }
    }
  ctx.beginPath();
  const base = h - pad;
  for (let i = 0; i <= 40; i++) {
    const u = i / 40;
    const y = base - (Math.pow(u, 1.8) * 0.8 + 0.05 + Math.sin(u * 10 + t) * 0.015) * h * 0.3;
    if (i === 0) ctx.moveTo(pad + u * (w - pad * 2), y);
    else ctx.lineTo(pad + u * (w - pad * 2), y);
  }
  ctx.strokeStyle = "#e31737";
  ctx.lineWidth = 3;
  ctx.stroke();
}

/** Before → after split: raw grey footage morphing into a graded frame. */
export function paintTransform(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 6, t = 0) {
  const split = w * (0.5 + Math.sin(t * 0.7) * 0.25);
  // raw
  ctx.fillStyle = "#8d8c89";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#5f5e5b";
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, Math.min(w, h) * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 1.02, w * 0.3, h * 0.38, 0, Math.PI, 0);
  ctx.fill();
  // graded
  ctx.save();
  ctx.beginPath();
  ctx.rect(split, 0, w - split, h);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#1a0509");
  g.addColorStop(0.5, "#8f1529");
  g.addColorStop(1, "#090203");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#050203";
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, Math.min(w, h) * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 1.02, w * 0.3, h * 0.38, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,120,140,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.48, Math.min(w, h) * 0.16, -2.8, -1.2);
  ctx.stroke();
  font(ctx, 800, Math.min(w, h) * 0.08);
  ctx.fillStyle = "#fff";
  ctx.fillText("GRADED.", w * 0.08, h * 0.88);
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.fillRect(split - 1, 0, 2, h);
  void seed;
}

/** Soft sound/wave lines for audio & pacing. */
export function paintWaves(ctx: CanvasRenderingContext2D, w: number, h: number, seed = 8, t = 0) {
  ctx.fillStyle = "#0b0b0d";
  ctx.fillRect(0, 0, w, h);
  const R = rng(seed);
  for (let l = 0; l < 26; l++) {
    ctx.beginPath();
    const amp = h * (0.04 + R() * 0.12);
    const f = 2 + R() * 4;
    for (let x = 0; x <= w; x += 6) {
      const u = x / w;
      const env = Math.sin(u * Math.PI);
      const y = h / 2 + Math.sin(u * f * Math.PI * 2 + t * 1.2 + l * 0.3) * amp * env + (l - 13) * 2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = l % 6 === 0 ? "rgba(227,23,55,0.9)" : `rgba(255,255,255,${0.06 + (l % 3) * 0.05})`;
    ctx.lineWidth = l % 6 === 0 ? 2 : 1;
    ctx.stroke();
  }
}

export function paint(kind: ArtKind, ctx: CanvasRenderingContext2D, w: number, h: number, seed: number, t: number) {
  switch (kind) {
    case "ribbons":
      return paintRibbons(ctx, w, h, seed, t);
    case "spheres":
      return paintSpheres(ctx, w, h, seed, t);
    case "timeline":
      return paintTimeline(ctx, w, h, seed, t);
    case "vertical":
      return paintVertical(ctx, w, h, seed, t);
    case "poster":
      return paintPoster(ctx, w, h, seed, t);
    case "grid":
      return paintGrid(ctx, w, h, seed, t);
    case "transform":
      return paintTransform(ctx, w, h, seed, t);
    case "waves":
      return paintWaves(ctx, w, h, seed, t);
  }
}
