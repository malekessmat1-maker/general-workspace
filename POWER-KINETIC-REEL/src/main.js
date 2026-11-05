// POWER kinetic reel: entry. Builds every scene, the global post chain (RGB split, glitch, camera
// shake, HUD, final fade) and registers ONE paused GSAP timeline whose single proxy tween drives
// PK.render(t) through a setter, so every seek renders exactly that frame.
import { buildS1 } from "./scenes/s1.js";
import { buildS2 } from "./scenes/s2.js";
import { buildS3 } from "./scenes/s3.js";
import { buildS4 } from "./scenes/s4.js";
import { buildS5 } from "./scenes/s5.js";
import { buildS6 } from "./scenes/s6.js";
import { buildS7 } from "./scenes/s7.js";
import { buildS8 } from "./scenes/s8.js";

const PK = window.PK;
window.__hf = window.__hf || {};
window.__hf.buildReady = window.__hf.buildReady || {};

async function build() {
  console.log("build start");
  await Promise.all([
    document.fonts.load("100px 'Anton'"),
    document.fonts.load("100px 'Archivo Black'"),
    document.fonts.load("700 100px 'JetBrains Mono'"),
    document.fonts.load("400 100px 'JetBrains Mono'"),
  ]);
  await document.fonts.ready;
  try {
    const v = window.__hyperframes && window.__hyperframes.getVariables ? window.__hyperframes.getVariables() : {};
    if (v && typeof v.PROFANITY_WORD === "string" && v.PROFANITY_WORD.trim()) PK.PROFANITY_WORD = v.PROFANITY_WORD.trim();
  } catch (e) {}

  // ---------- post chain ----------
  const post = document.getElementById("post");
  const stage = document.getElementById("stage");
  const setRGB = PK.rgbFilter();
  // glitch: horizontal slice displacement (deterministic turbulence seeded per frame)
  const gf = PK.svg("filter", { id: "glitch", x: "-5%", y: "0", width: "110%", height: "100%", "color-interpolation-filters": "sRGB" }, PK.defs());
  const turb = PK.svg("feTurbulence", { type: "turbulence", baseFrequency: "0.00001 0.045", numOctaves: "1", seed: "1", result: "n" }, gf);
  const disp = PK.svg("feDisplacementMap", { in: "SourceGraphic", in2: "n", scale: "0", xChannelSelector: "R", yChannelSelector: "B" }, gf);

  PK.impacts = []; // {f, rgb, len, shake, ang}
  PK.glitches = []; // {from, to, amt}
  PK.rumbles = []; // {f, amp, len}
  PK.cams = []; // per-scene camera transforms {from, to, fn(f) -> {s, r, x, y, ox, oy}}
  PK.camera = (f) => { for (const c of PK.cams) if (f >= c.from && f < c.to) return c.fn(f); return null; };
  PK.themes = []; // HUD ink per range {from, to, fn(f) -> 'dark' | 'light'}
  PK.hudTheme = (f) => { for (const c of PK.themes) if (f >= c.from && f < c.to) return c.fn(f); return "light"; };
  PK.hudAlphas = [];
  PK.hudAlpha = (f) => { for (const c of PK.hudAlphas) if (f >= c.from && f < c.to) return c.fn(f); return 1; };

  const hud = new PK.UI.HUD(document.getElementById("overlay"));
  const fade = document.getElementById("fade");

  console.log("b0");
  buildS1(document.getElementById("s1"));
  buildS2(document.getElementById("s2"));
  console.log("b2");
  await buildS3(document.getElementById("s3"));
  console.log("b3");
  await buildS4(document.getElementById("s4"));
  await buildS5(document.getElementById("s5"));
  buildS6(document.getElementById("s6"));
  buildS7(document.getElementById("s7"));
  buildS8(document.getElementById("s8"));

  PK.on((f) => {
    // RGB split: impacts hold for `len` frames (1-2), plus any scene-driven chroma amount
    let rgb = 0, ang = 0;
    for (const im of PK.impacts) {
      if (f >= im.f && f < im.f + im.len) { rgb = Math.max(rgb, im.rgb * (1 - (f - im.f) / (im.len + 1) * 0.35)); ang = im.ang || 0; }
    }
    if (PK.chroma) { const c = PK.chroma(f); if (c && c.amt > rgb) { rgb = c.amt; ang = c.ang || 0; } }
    let g = 0, seed = 1;
    for (const gl of PK.glitches) if (f >= gl.from && f < gl.to) { g = Math.max(g, gl.amt(f)); seed = 1 + (Math.floor(f) % 23); }
    const filters = [];
    if (g > 0.5) {
      turb.setAttribute("seed", String(seed));
      turb.setAttribute("baseFrequency", `0.00001 ${(0.02 + 0.03 * ((seed * 7) % 5) / 5).toFixed(4)}`);
      disp.setAttribute("scale", g.toFixed(1));
      filters.push("url(#glitch)");
    }
    if (rgb > 0.4) { setRGB(rgb, ang); filters.push("url(#rgbsplit)"); }
    PK.css(post, "filter", filters.length ? filters.join(" ") : "none");

    // camera: per-scene transform + beat rumbles + impact shakes
    let sx = 0, sy = 0;
    for (const r of PK.rumbles) {
      const d = f - r.f;
      if (d >= 0 && d < r.len) {
        const a = r.amp * Math.pow(1 - d / r.len, 2);
        sx += a * PK.noise(f * 0.9 + r.f, 1);
        sy += a * PK.noise(f * 0.9 + r.f, 2);
      }
    }
    const cam = PK.camera ? PK.camera(f) : null;
    const s = cam ? cam.s : 1, rot = cam ? cam.r : 0, cx = (cam ? cam.x : 0) + sx, cy = (cam ? cam.y : 0) + sy;
    const ox = cam && cam.ox !== undefined ? cam.ox : 540, oy = cam && cam.oy !== undefined ? cam.oy : 960;
    PK.css(stage, "transformOrigin", `${ox}px ${oy}px`);
    PK.css(stage, "transform", `translate(${cx.toFixed(2)}px,${cy.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${s.toFixed(4)})`);

    hud.update(f, PK.hudTheme(f), null, PK.hudAlpha(f));
    // final fade: fully black on the last frame (f2699 -> t = 44.983 s)
    const fd = PK.prog(f, PK.cue("s8.fade"), PK.C.total_frames - 1);
    PK.css(fade, "opacity", (fd * fd * (3 - 2 * fd)).toFixed(4));
  });

  // ---------- the clock ----------
  const tl = gsap.timeline({ paused: true });
  const clock = {};
  let tv = 0;
  Object.defineProperty(clock, "t", { get: () => tv, set: (v) => { tv = v; PK.render(v); } });
  tl.fromTo(clock, { t: 0 }, { t: 45, duration: 45, ease: "none" }, 0);
  window.addEventListener("hf-seek", (e) => { if (e && e.detail && typeof e.detail.time === "number") PK.render(e.detail.time); });
  PK.render(0);
  window.__timelines["main"] = tl;
}

window.__hf.buildReady["power-reel"] = build();
