// Procedural artwork for POWER's three hero cards and the folder mark.
// The exact same drawing code feeds both the Three.js textures (intro) and
// the DOM canvases (homepage) so the hand-off between them is seamless.

export type CardKind = "editing" | "motion" | "growth";

export const CARD_ASPECT = 0.72; // width / height
export const CARD_TEX_W = 864;
export const CARD_TEX_H = 1200;

export const CARD_META: Record<CardKind, { index: string; title: string; sub: string; href: string }> = {
  editing: { index: "01", title: "EDITING", sub: "Long & short form", href: "#work" },
  motion: { index: "02", title: "MOTION", sub: "Motion design & Blender 3D", href: "#motion" },
  growth: { index: "03", title: "GROWTH", sub: "Strategy & distribution", href: "#services" },
};

let FONT = `"Geist", "Inter", ui-sans-serif, system-ui, sans-serif`;
let MONO = `"Geist Mono", ui-monospace, monospace`;

/** Real imagery used on the cards (same-origin, so WebGL textures stay untainted). */
const IMAGE_SRC = {
  editA: "/media/cards/edit-a.jpg",
  editB: "/media/cards/edit-b.jpg",
  editC: "/media/cards/edit-c.jpg",
  strip: "/media/strip-yt-edit.jpg",
  sculpture: "/media/studio-intro-dark.jpg",
  phoneA: "/media/phone-dance.jpg",
  phoneB: "/media/stream-short.jpg",
  phoneC: "/media/food-short-still.jpg",
} as const;
type ImageKey = keyof typeof IMAGE_SRC;
const IMG: Partial<Record<ImageKey, HTMLImageElement>> = {};
let imagesPromise: Promise<void> | null = null;

function loadArtworkImages(timeoutMs = 6000) {
  if (imagesPromise) return imagesPromise;
  const all = (Object.keys(IMAGE_SRC) as ImageKey[]).map(
    (k) =>
      new Promise<void>((resolve) => {
        const im = new Image();
        im.decoding = "async";
        im.onload = () => {
          IMG[k] = im;
          resolve();
        };
        im.onerror = () => resolve(); // missing image → that card part falls back to the procedural art
        im.src = IMAGE_SRC[k];
      }),
  );
  imagesPromise = Promise.race([Promise.all(all).then(() => undefined), new Promise<void>((r) => setTimeout(r, timeoutMs))]);
  return imagesPromise;
}

/** Draws `im` to fill the rect (object-fit: cover), optionally biased toward a focal point. */
function drawCover(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5) {
  const ir = im.naturalWidth / im.naturalHeight;
  const r = w / h;
  let sw = im.naturalWidth;
  let sh = im.naturalHeight;
  if (ir > r) sw = sh * r;
  else sh = sw / r;
  const sx = (im.naturalWidth - sw) * fx;
  const sy = (im.naturalHeight - sh) * fy;
  ctx.drawImage(im, sx, sy, sw, sh, x, y, w, h);
}

/** Resolve next/font's hashed family names so canvas text matches the DOM, and load the card imagery. */
export async function prepareArtworkFonts() {
  if (typeof document === "undefined") return;
  const images = loadArtworkImages();
  const cs = getComputedStyle(document.documentElement);
  const sans = cs.getPropertyValue("--font-geist-sans").trim();
  const mono = cs.getPropertyValue("--font-geist-mono").trim();
  if (sans) FONT = `${sans}, ui-sans-serif, system-ui, sans-serif`;
  if (mono) MONO = `${mono}, ui-monospace, monospace`;
  try {
    await Promise.all([document.fonts.load(`700 40px ${FONT}`), document.fonts.load(`600 20px ${MONO}`)]);
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }
  await images;
}

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  if (!(w > 0 && h > 0)) return;
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function grain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, seed: number) {
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < (w * h) / 90; i++) {
    const v = r();
    ctx.fillStyle = v > 0.5 ? `rgba(255,255,255,${amount * r()})` : `rgba(0,0,0,${amount * r()})`;
    ctx.fillRect(r() * w, r() * h, 1.4, 1.4);
  }
  ctx.restore();
}

function title(ctx: CanvasRenderingContext2D, kind: CardKind, w: number, h: number, ink: string, accent: string) {
  const m = CARD_META[kind];
  const pad = w * 0.075;
  ctx.save();
  ctx.fillStyle = ink;
  ctx.font = `600 ${w * 0.034}px ${MONO}`;
  ctx.textBaseline = "top";
  ctx.globalAlpha = 0.7;
  ctx.fillText(`${m.index} / POWER`, pad, pad);
  ctx.textAlign = "right";
  ctx.fillText(m.sub.toUpperCase(), w - pad, pad);
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const size = w * 0.165;
  ctx.font = `700 ${size}px ${FONT}`;
  // tight tracking by drawing per-glyph
  let x = pad - size * 0.04;
  const y = h - pad;
  for (const ch of m.title) {
    ctx.fillText(ch, x, y);
    x += ctx.measureText(ch).width - size * 0.055;
  }
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + size * 0.1, y - size * 0.08, size * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* EDITING — layered footage, letterbox frames, timeline + playhead   */
/* ------------------------------------------------------------------ */
function drawEditing(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(11);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#141418");
  bg.addColorStop(1, "#060607");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // footage frames — three stacked shots, each a mini cinematic scene
  const frames = [
    { x: 0.12, y: 0.16, rot: -0.07, s: 0.66, scene: 0, img: IMG.editB },
    { x: 0.22, y: 0.24, rot: 0.045, s: 0.7, scene: 1, img: IMG.editA },
    { x: 0.14, y: 0.33, rot: -0.015, s: 0.76, scene: 2, img: IMG.editC },
  ];
  frames.forEach((f, i) => {
    const fw = w * f.s;
    const fh = fw * 0.5625;
    ctx.save();
    ctx.translate(w * f.x + fw / 2, h * f.y + fh / 2);
    ctx.rotate(f.rot);
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = w * 0.06;
    ctx.shadowOffsetY = w * 0.02;
    roundRect(ctx, -fw / 2, -fh / 2, fw, fh, w * 0.018);
    ctx.fillStyle = "#000";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save();
    roundRect(ctx, -fw / 2, -fh / 2, fw, fh, w * 0.018);
    ctx.clip();
    if (f.img) {
      drawCover(ctx, f.img, -fw / 2, -fh / 2, fw, fh);
      if (f.scene === 2) {
        // finished shot: kinetic caption under the chin
        ctx.font = `800 ${w * 0.034}px ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        const a = "Every frame, ";
        const b = "on purpose.";
        const aw = ctx.measureText(a).width;
        const bw = ctx.measureText(b).width;
        const x0 = -(aw + bw) / 2;
        const cy = fh * 0.3;
        ctx.textAlign = "left";
        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = w * 0.012;
        ctx.fillStyle = "#ffffff";
        ctx.fillText(a, x0, cy);
        ctx.shadowColor = "transparent";
        roundRect(ctx, x0 + aw - w * 0.006, cy - w * 0.03, bw + w * 0.012, w * 0.04, w * 0.006);
        ctx.fillStyle = "#e31737";
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillText(b, x0 + aw, cy);
      }
    } else if (f.scene === 0) {
      // dusk horizon
      const g = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2);
      g.addColorStop(0, "#1a0a10");
      g.addColorStop(0.55, "#7a1426");
      g.addColorStop(0.56, "#120608");
      g.addColorStop(1, "#050203");
      ctx.fillStyle = g;
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      const sun = ctx.createRadialGradient(fw * 0.12, fh * 0.02, 0, fw * 0.12, fh * 0.02, fw * 0.25);
      sun.addColorStop(0, "rgba(255,120,120,0.95)");
      sun.addColorStop(0.3, "rgba(227,23,55,0.6)");
      sun.addColorStop(1, "rgba(227,23,55,0)");
      ctx.fillStyle = sun;
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
    } else if (f.scene === 1) {
      // studio portrait silhouette w/ key light
      ctx.fillStyle = "#0d0d10";
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      const key = ctx.createRadialGradient(-fw * 0.2, -fh * 0.3, 0, -fw * 0.2, -fh * 0.3, fw * 0.7);
      key.addColorStop(0, "rgba(255,240,235,0.35)");
      key.addColorStop(1, "rgba(255,240,235,0)");
      ctx.fillStyle = key;
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      ctx.fillStyle = "#020203";
      ctx.beginPath();
      ctx.arc(fw * 0.08, -fh * 0.06, fh * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(fw * 0.08, fh * 0.5, fh * 0.42, fh * 0.32, 0, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = "rgba(227,23,55,0.9)";
      ctx.lineWidth = w * 0.004;
      ctx.beginPath();
      ctx.arc(fw * 0.08, -fh * 0.06, fh * 0.2, -Math.PI * 0.95, -Math.PI * 0.35);
      ctx.stroke();
    } else {
      // graded wide shot: gradient sky + mountain bands
      const g = ctx.createLinearGradient(0, -fh / 2, 0, fh / 2);
      g.addColorStop(0, "#26262d");
      g.addColorStop(1, "#0a0a0c");
      ctx.fillStyle = g;
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      const layers = ["#3a1018", "#22090f", "#0c0507"];
      layers.forEach((c, li) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(-fw / 2, fh / 2);
        for (let x = 0; x <= 12; x++) {
          const px = -fw / 2 + (fw * x) / 12;
          const py = -fh * 0.05 + li * fh * 0.13 + Math.sin(x * 1.3 + li * 2) * fh * 0.08 + r() * fh * 0.04;
          ctx.lineTo(px, py);
        }
        ctx.lineTo(fw / 2, fh / 2);
        ctx.fill();
      });
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = `600 ${w * 0.03}px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText("Every frame, on purpose.", 0, fh * 0.36);
      ctx.textAlign = "left";
    }
    // letterbox bars
    ctx.fillStyle = "#000";
    ctx.fillRect(-fw / 2, -fh / 2, fw, fh * 0.09);
    ctx.fillRect(-fw / 2, fh / 2 - fh * 0.09, fw, fh * 0.09);
    // hud
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.font = `500 ${w * 0.019}px ${MONO}`;
    ctx.fillText(`A00${i + 1}_C0${3 + i}`, -fw / 2 + fw * 0.04, -fh / 2 + fh * 0.065);
    ctx.textAlign = "right";
    ctx.fillText(`00:0${i + 2}:1${i}:0${i * 3}`, fw / 2 - fw * 0.04, -fh / 2 + fh * 0.065);
    ctx.textAlign = "left";
    if (i === 2) {
      ctx.fillStyle = "#e31737";
      ctx.beginPath();
      ctx.arc(-fw / 2 + fw * 0.05, fh / 2 - fh * 0.045, w * 0.008, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 2;
    roundRect(ctx, -fw / 2, -fh / 2, fw, fh, w * 0.018);
    ctx.stroke();
    ctx.restore();
  });

  // timeline
  const tx = w * 0.075;
  const ty = h * 0.64;
  const tw = w * 0.85;
  const th = h * 0.14;
  ctx.save();
  roundRect(ctx, tx, ty, tw, th, w * 0.02);
  ctx.fillStyle = "rgba(255,255,255,0.045)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 2;
  ctx.stroke();
  const tracks = 4;
  const colors = ["#e31737", "#f2f2f2", "#5a5a63", "#690e22"];
  for (let t = 0; t < tracks; t++) {
    let x = tx + tw * 0.03;
    const y = ty + th * 0.14 + t * th * 0.2;
    while (x < tx + tw * 0.96) {
      const cw = tw * (0.05 + r() * 0.17);
      if (r() > 0.18) {
        const clipW = Math.min(cw, tx + tw * 0.97 - x);
        roundRect(ctx, x, y, clipW, th * 0.14, 4);
        const strip = IMG.strip;
        if (t === 1 && strip) {
          // footage track: real thumbnails tiled along the clip
          ctx.save();
          ctx.clip();
          const tH = th * 0.14;
          const tW = tH * (16 / 9);
          const frameW = strip.naturalWidth / 10;
          for (let k = 0, fx = x; fx < x + clipW; k++, fx += tW) {
            const fi = Math.floor(r() * 10);
            ctx.drawImage(strip, fi * frameW, 0, frameW, strip.naturalHeight, fx, y, tW, tH);
          }
          ctx.restore();
          ctx.strokeStyle = "rgba(255,255,255,0.35)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.fillStyle = colors[t];
          ctx.globalAlpha = t === 1 ? 0.8 : 0.9;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        if (t === 3) {
          // waveform
          ctx.strokeStyle = "rgba(255,255,255,0.5)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let k = 0; k < cw - 6; k += 4) {
            const a = (r() * th) / 16;
            ctx.moveTo(x + 3 + k, y + th * 0.07 - a);
            ctx.lineTo(x + 3 + k, y + th * 0.07 + a);
          }
          ctx.stroke();
        }
      }
      x += cw + tw * 0.008;
    }
  }
  // playhead
  const px = tx + tw * 0.62;
  ctx.fillStyle = "#e31737";
  ctx.fillRect(px - 1.5, ty - th * 0.12, 3, th * 1.18);
  ctx.beginPath();
  ctx.moveTo(px - w * 0.016, ty - th * 0.16);
  ctx.lineTo(px + w * 0.016, ty - th * 0.16);
  ctx.lineTo(px, ty - th * 0.04);
  ctx.fill();
  ctx.restore();

  grain(ctx, w, h, 0.06, 3);
  title(ctx, "editing", w, h, "#ffffff", "#e31737");
}

function drawKeyframes(ctx: CanvasRenderingContext2D, w: number, h: number) {
  // keyframe strip
  const ky = h * 0.74;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(w * 0.075, ky);
  ctx.lineTo(w * 0.925, ky);
  ctx.stroke();
  // ease curve
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w * 0.075, ky);
  ctx.bezierCurveTo(w * 0.4, ky, w * 0.42, ky - h * 0.07, w * 0.925, ky - h * 0.07);
  ctx.stroke();
  [0.075, 0.3, 0.55, 0.925].forEach((t, i) => {
    const x = w * t;
    const y = i === 0 ? ky : i === 3 ? ky - h * 0.07 : ky - h * 0.07 * (i === 1 ? 0.15 : 0.8);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i === 2 ? "#e31737" : "#fff";
    ctx.fillRect(-w * 0.011, -w * 0.011, w * 0.022, w * 0.022);
    ctx.restore();
  });

}

/* ------------------------------------------------------------------ */
/* MOTION — chrome-crimson ribbons, abstract 3D sculpture              */
/* ------------------------------------------------------------------ */
function drawMotion(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(29);
  ctx.fillStyle = "#050405";
  ctx.fillRect(0, 0, w, h);
  if (IMG.sculpture) {
    // real-time 3D render of the creator channel intro (same scene as the Selected Work card)
    // fit the render to the card width (the scene's backdrop colour fills the rest seamlessly)
    const im = IMG.sculpture;
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(0, 0, w, h);
    const dh = (w * im.naturalHeight) / im.naturalWidth;
    ctx.drawImage(im, 0, h * 0.1, w, dh);
    const fade = ctx.createLinearGradient(0, h * 0.62, 0, h);
    fade.addColorStop(0, "rgba(5,4,5,0)");
    fade.addColorStop(1, "rgba(5,4,5,0.75)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
    drawKeyframes(ctx, w, h);
    grain(ctx, w, h, 0.05, 9);
    title(ctx, "motion", w, h, "#ffffff", "#e31737");
    return;
  }
  const glow = ctx.createRadialGradient(w * 0.55, h * 0.42, 0, w * 0.55, h * 0.42, w * 0.9);
  glow.addColorStop(0, "rgba(105,14,34,0.55)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const ribbon = (seed: number, cx: number, cy: number, scale: number, width: number) => {
    const rr = rng(seed);
    const pts: [number, number][] = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const a = t * Math.PI * (1.6 + rr() * 0.6) + rr();
      pts.push([cx + Math.cos(a) * w * scale * (0.6 + rr() * 0.5), cy + Math.sin(a * 1.3) * h * scale * 0.55 + (t - 0.5) * h * 0.25]);
    }
    // ribbon is drawn as many offset strokes = fake 3D tube with spec highlight
    const steps = 26;
    for (let s = 0; s < steps; s++) {
      const k = s / (steps - 1);
      const off = (k - 0.5) * width;
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + off, pts[0][1] - off * 0.4);
      for (let i = 1; i < pts.length - 2; i++) {
        const xc = (pts[i][0] + pts[i + 1][0]) / 2;
        const yc = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0] + off, pts[i][1] - off * 0.4, xc + off, yc - off * 0.4);
      }
      const last = pts.length - 1;
      ctx.quadraticCurveTo(pts[last - 1][0] + off, pts[last - 1][1] - off * 0.4, pts[last][0] + off, pts[last][1] - off * 0.4);
      // lighting profile across the tube
      const light = Math.pow(Math.sin(k * Math.PI), 1.6);
      const spec = Math.pow(Math.max(0, 1 - Math.abs(k - 0.32) * 7), 3);
      const rim = Math.pow(Math.max(0, 1 - Math.abs(k - 0.9) * 10), 2);
      const red = Math.round(105 + light * 150);
      const green = Math.round(10 + light * 20 + spec * 200);
      const blue = Math.round(30 + light * 30 + spec * 200 + rim * 120);
      ctx.strokeStyle = `rgb(${Math.min(255, red + spec * 60)},${Math.min(255, green)},${Math.min(255, blue)})`;
      ctx.lineWidth = (width / steps) * 1.9;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  };

  ribbon(5, w * 0.5, h * 0.4, 0.42, w * 0.2);
  ribbon(8, w * 0.48, h * 0.48, 0.32, w * 0.13);
  ribbon(13, w * 0.6, h * 0.36, 0.26, w * 0.09);

  // chrome highlight glints
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i++) {
    const x = w * (0.2 + r() * 0.65);
    const y = h * (0.15 + r() * 0.5);
    const g = ctx.createRadialGradient(x, y, 0, x, y, w * (0.02 + r() * 0.05));
    g.addColorStop(0, "rgba(255,210,220,0.5)");
    g.addColorStop(1, "rgba(255,210,220,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - w * 0.1, y - w * 0.1, w * 0.2, w * 0.2);
  }
  ctx.globalCompositeOperation = "source-over";

  drawKeyframes(ctx, w, h);

  grain(ctx, w, h, 0.07, 9);
  title(ctx, "motion", w, h, "#ffffff", "#e31737");
}

/* ------------------------------------------------------------------ */
/* GROWTH — content calendar, rising curve, 9:16 publishing frames    */
/* ------------------------------------------------------------------ */
function drawGrowth(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const r = rng(47);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#fbfaf8");
  bg.addColorStop(1, "#ebe8e3");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // calendar grid
  const gx = w * 0.075;
  const gy = h * 0.13;
  const cols = 7;
  const rows = 4;
  const cell = (w * 0.85) / cols;
  const ch = cell * 0.78;
  ctx.font = `600 ${w * 0.022}px ${MONO}`;
  ctx.fillStyle = "rgba(11,11,13,0.4)";
  "MTWTFSS".split("").forEach((d, i) => ctx.fillText(d, gx + i * cell + cell * 0.12, gy - h * 0.012));
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cx = gx + x * cell;
      const cy = gy + y * ch;
      roundRect(ctx, cx + 3, cy + 3, cell - 6, ch - 6, w * 0.012);
      ctx.fillStyle = "rgba(11,11,13,0.035)";
      ctx.fill();
      const v = r();
      const strip = IMG.strip;
      if (v > 0.7 && strip) {
        // scheduled post: a real thumbnail, crimson underline when it's already live
        const fi = Math.floor(r() * 10);
        const frameW = strip.naturalWidth / 10;
        const bx = cx + cell * 0.12;
        const by = cy + ch * 0.18;
        const bw = cell * 0.76;
        const bh = ch * 0.5;
        ctx.save();
        roundRect(ctx, bx, by, bw, bh, w * 0.008);
        ctx.clip();
        const sw = Math.min(frameW, (strip.naturalHeight * bw) / bh);
        ctx.drawImage(strip, fi * frameW + (frameW - sw) / 2, 0, sw, strip.naturalHeight, bx, by, bw, bh);
        ctx.restore();
        roundRect(ctx, bx, by + bh + ch * 0.07, v > 0.85 ? bw : bw * 0.6, ch * 0.08, 3);
        ctx.fillStyle = v > 0.85 ? "#e31737" : "#17171b";
        ctx.fill();
      } else if (v > 0.55) {
        const kind = v > 0.85 ? "#e31737" : v > 0.7 ? "#17171b" : "#d8d4cd";
        roundRect(ctx, cx + cell * 0.14, cy + ch * 0.48, cell * 0.72, ch * 0.24, 6);
        ctx.fillStyle = kind;
        ctx.fill();
      }
    }
  }

  // growth curve area
  const ax = w * 0.075;
  const ay = h * 0.76;
  const aw = w * 0.85;
  const ah = h * 0.24;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const v = Math.pow(t, 1.9) * 0.85 + Math.sin(t * 9) * 0.03 + 0.05;
    pts.push([ax + aw * t, ay - ah * v]);
  }
  const area = ctx.createLinearGradient(0, ay - ah, 0, ay);
  area.addColorStop(0, "rgba(227,23,55,0.32)");
  area.addColorStop(1, "rgba(227,23,55,0)");
  ctx.beginPath();
  ctx.moveTo(pts[0][0], ay);
  pts.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(pts[pts.length - 1][0], ay);
  ctx.closePath();
  ctx.fillStyle = area;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i][0] + pts[i + 1][0]) / 2;
    const yc = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], xc, yc);
  }
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  ctx.strokeStyle = "#e31737";
  ctx.lineWidth = w * 0.007;
  ctx.lineCap = "round";
  ctx.stroke();
  const end = pts[pts.length - 1];
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(end[0], end[1], w * 0.014, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e31737";
  ctx.lineWidth = w * 0.006;
  ctx.stroke();

  // three floating 9:16 publish frames
  const phones = [
    { x: 0.16, y: 0.43, rot: -0.12 },
    { x: 0.38, y: 0.4, rot: 0.02 },
    { x: 0.6, y: 0.44, rot: 0.13 },
  ];
  phones.forEach((p, i) => {
    const pw = w * 0.24;
    const ph = pw * (16 / 9) * 0.62;
    ctx.save();
    ctx.translate(w * p.x + pw / 2, h * p.y + ph / 2);
    ctx.rotate(p.rot);
    ctx.shadowColor = "rgba(11,11,13,0.25)";
    ctx.shadowBlur = w * 0.05;
    ctx.shadowOffsetY = w * 0.02;
    roundRect(ctx, -pw / 2, -ph / 2, pw, ph, w * 0.03);
    ctx.fillStyle = i === 1 ? "#0b0b0d" : "#ffffff";
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.save();
    roundRect(ctx, -pw / 2 + 8, -ph / 2 + 8, pw - 16, ph * 0.62, w * 0.022);
    ctx.clip();
    const shot = [IMG.phoneA, IMG.phoneB, IMG.phoneC][i];
    if (shot) {
      drawCover(ctx, shot, -pw / 2 + 8, -ph / 2 + 8, pw - 16, ph * 0.62, 0.5, 0.25);
      ctx.restore();
    } else {
    const g = ctx.createLinearGradient(0, -ph / 2, 0, ph * 0.2);
    if (i === 1) {
      g.addColorStop(0, "#e31737");
      g.addColorStop(1, "#690e22");
    } else {
      g.addColorStop(0, i === 0 ? "#2a2a31" : "#d9d5ce");
      g.addColorStop(1, i === 0 ? "#0b0b0d" : "#b9b3aa");
    }
    ctx.fillStyle = g;
    ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
    // play glyph
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.moveTo(-pw * 0.07, -ph * 0.16);
    ctx.lineTo(pw * 0.1, -ph * 0.08);
    ctx.lineTo(-pw * 0.07, 0);
    ctx.fill();
    ctx.restore();
    }
    // status pill
    const label = ["SCHEDULED", "POSTED", "IN REVIEW"][i];
    ctx.font = `700 ${w * 0.017}px ${MONO}`;
    const tw = ctx.measureText(label).width;
    roundRect(ctx, -pw / 2 + 12, ph / 2 - ph * 0.26, tw + 22, w * 0.034, w * 0.017);
    ctx.fillStyle = i === 1 ? "#e31737" : i === 0 ? "#0b0b0d" : "#efece7";
    ctx.fill();
    ctx.fillStyle = i === 2 ? "#0b0b0d" : "#fff";
    ctx.fillText(label, -pw / 2 + 23, ph / 2 - ph * 0.26 + w * 0.024);
    ctx.fillStyle = i === 1 ? "rgba(255,255,255,0.25)" : "rgba(11,11,13,0.12)";
    roundRect(ctx, -pw / 2 + 12, ph / 2 - ph * 0.12, pw * 0.6, w * 0.012, 4);
    ctx.fill();
    ctx.restore();
  });

  grain(ctx, w, h, 0.035, 5);
  title(ctx, "growth", w, h, "#0b0b0d", "#e31737");
}

export function drawCard(ctx: CanvasRenderingContext2D, kind: CardKind, w = CARD_TEX_W, h = CARD_TEX_H) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (kind === "editing") drawEditing(ctx, w, h);
  else if (kind === "motion") drawMotion(ctx, w, h);
  else drawGrowth(ctx, w, h);
  ctx.restore();
}

/** POWER mark: a rounded square with a bolt-cut "P". */
export function drawMark(ctx: CanvasRenderingContext2D, size: number, color = "#ffffff", withWord = true) {
  ctx.save();
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const s = size;
  ctx.fillStyle = color;
  roundRect(ctx, 0, 0, s, s, s * 0.3);
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.moveTo(s * 0.34, s * 0.22);
  ctx.lineTo(s * 0.58, s * 0.22);
  ctx.quadraticCurveTo(s * 0.78, s * 0.22, s * 0.78, s * 0.42);
  ctx.quadraticCurveTo(s * 0.78, s * 0.6, s * 0.58, s * 0.6);
  ctx.lineTo(s * 0.47, s * 0.6);
  ctx.lineTo(s * 0.4, s * 0.8);
  ctx.lineTo(s * 0.3, s * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  if (withWord) {
    ctx.fillStyle = color;
    ctx.font = `700 ${s * 0.62}px ${FONT}`;
    ctx.textBaseline = "middle";
    let x = s * 1.32;
    for (const ch of "POWER") {
      ctx.fillText(ch, x, s * 0.53);
      x += ctx.measureText(ch).width - s * 0.02;
    }
  }
  ctx.restore();
}
