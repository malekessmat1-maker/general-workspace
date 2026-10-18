// LEVEL ONE — engine core: renderer, post pipeline, time + math helpers. Deterministic (no clocks, seeded noise).
import * as THREE from "three";

export const W = 1920, H = 1080; // internal 3D resolution (CSS-scaled to 1920x1080; HUD is HTML at 1080p)
export const ORANGE = new THREE.Color(0xff5a1f);
export const CREAM = new THREE.Color(0xf3f0e8);

// ---------- math / time ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = inv(a, b, x); return t * t * (3 - 2 * t); };
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const easeOutBack = (t, s = 1.7) => { t = clamp(t) - 1; return t * t * ((s + 1) * t + s) + 1; };
export const win = (t, a, b) => t >= a && t < b;
export const pulse = (t, at, w) => Math.exp(-((t - at) * (t - at)) / (2 * w * w));

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// smooth 1D value noise (deterministic)
function hash1(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; }

// ---------- canvas textures ----------
export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (draw) draw(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (opts.repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
  tex.userData = { canvas: c, g };
  return tex;
}
export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ---------- footage atlases (pre-extracted frames; seek = UV offset) ----------
export function atlasTexture(url, cols, rows, frames, fps) {
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1 / cols, 1 / rows);
  tex.userData = { cols, rows, frames, fps };
  return tex;
}
export function atlasSeek(tex, localTime, loop = true) {
  const { cols, rows, frames, fps } = tex.userData;
  let f = Math.floor(localTime * fps);
  f = loop ? ((f % frames) + frames) % frames : clamp(f, 0, frames - 1);
  const cx = f % cols, cy = Math.floor(f / cols);
  tex.offset.set(cx / cols, 1 - (cy + 1) / rows);
}

// ---------- post pipeline ----------
const FSVERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

function rt(w, h, depth) {
  const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: !!depth });
  if (depth) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; }
  return t;
}

const BLUR = `uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec4 c = texture2D(tSrc, vUv) * 0.2270270270;
  c += texture2D(tSrc, vUv + uDir * 1.3846153846) * 0.3162162162; c += texture2D(tSrc, vUv - uDir * 1.3846153846) * 0.3162162162;
  c += texture2D(tSrc, vUv + uDir * 3.2307692308) * 0.0702702703; c += texture2D(tSrc, vUv - uDir * 3.2307692308) * 0.0702702703;
  gl_FragColor = c; }`;
const DOWN = `uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh; uniform float uKnee; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0,-1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0,-1.0)).rgb
  + texture2D(tSrc, vUv + uTexel * vec2(-1.0,1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0,1.0)).rgb; c *= 0.25;
  if (uThresh > 0.0) { float l = max(c.r, max(c.g, c.b)); float k = clamp((l - uThresh) / uKnee, 0.0, 1.0); c *= k * k; }
  gl_FragColor = vec4(c, 1.0); }`;

const COMPOSITE = `
uniform sampler2D tColor; uniform sampler2D tDepth; uniform sampler2D tDof; uniform sampler2D tB1; uniform sampler2D tB2;
uniform float uNear, uFar, uFocus, uAperture, uDofMax;
uniform vec2 uSmear; uniform float uRadial; uniform vec2 uRadialC; uniform int uTaps;
uniform float uCA, uDistort, uGrain, uTime, uVignette, uExposure, uFade, uFlash, uLid, uTear, uVHS, uBurn, uGlitch, uBloom, uSat;
uniform vec3 uTint; uniform vec2 uMask; uniform float uMaskOn; uniform vec2 uRes; uniform float uLift; uniform float uAlpha, uBars, uHalation, uSplit, uClarity, uContrast, uBlack;
varying vec2 vUv;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float linDepth(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
vec3 aces(vec3 x){ const float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
vec3 sampleScene(vec2 uv){
  vec3 c = vec3(0.0);
  vec2 dir = uSmear + (uv - uRadialC) * uRadial;
  if (uTaps <= 1) {
    c.r = texture2D(tColor, uv + (uv - 0.5) * uCA).r; c.g = texture2D(tColor, uv).g; c.b = texture2D(tColor, uv - (uv - 0.5) * uCA).b;
    return c;
  }
  float n = float(uTaps);
  for (int i = 0; i < 12; i++) { if (i >= uTaps) break; float o = (float(i) / (n - 1.0) - 0.5);
    vec2 p = uv + dir * o; c.r += texture2D(tColor, p + (p - 0.5) * uCA).r; c.g += texture2D(tColor, p).g; c.b += texture2D(tColor, p - (p - 0.5) * uCA).b; }
  return c / n;
}
void main(){
  vec2 uv = vUv;
  // lens distortion (barrel)
  vec2 cc = uv - 0.5; float r2 = dot(cc, cc); uv = 0.5 + cc * (1.0 + uDistort * r2) / (1.0 + uDistort * 0.25);
  // VHS tearing / glitch blocks
  float band = floor(uv.y * 48.0);
  uv.x += uTear * (hash(vec2(band, floor(uTime * 24.0))) - 0.5) * 0.08 * step(0.55, hash(vec2(band * 1.7, floor(uTime * 12.0))));
  uv.x += uVHS * 0.004 * sin(uv.y * 40.0 + uTime * 9.0);
  if (uGlitch > 0.0) { vec2 blk = floor(uv * vec2(14.0, 22.0)); float g = hash(blk + floor(uTime * 15.0)); if (g < 0.18 * uGlitch) uv.x += (hash(blk.yx) - 0.5) * 0.12 * uGlitch; }
  vec3 col = sampleScene(uv);
  // depth of field: blend toward pre-blurred buffer by circle of confusion
  float z = linDepth(texture2D(tDepth, uv).r);
  float coc = clamp(abs(z - uFocus) / max(z, 0.001) * uAperture, 0.0, uDofMax);
  vec3 blurC = texture2D(tDof, uv).rgb;
  col += (col - blurC) * uClarity * (1.0 - coc) * smoothstep(0.0, 0.08, dot(col, vec3(0.33)));
  col = mix(col, blurC, coc);
  // bloom
  col += (texture2D(tB1, uv).rgb * 0.9 + texture2D(tB2, uv).rgb * 1.3) * uBloom;
  // looks
  if (uGlitch > 0.0) { col.r = mix(col.r, texture2D(tColor, uv + vec2(0.012 * uGlitch, 0.0)).r, 0.8); }
  if (uBurn > 0.0) { float b = smoothstep(0.25, 1.0, length((uv - vec2(0.85, 0.2)) * vec2(1.6, 1.0)) * -1.0 + 1.1 + 0.25 * sin(uTime * 3.0 + uv.y * 6.0));
    col += vec3(1.8, 0.7, 0.15) * b * uBurn * 0.75; col = mix(col, col * vec3(1.15, 0.9, 0.7), uBurn); }
  col += texture2D(tB1, uv).rgb * vec3(1.0, 0.36, 0.16) * uHalation;
  col *= uExposure * (1.0 + uFlash * 2.2);
  col += vec3(1.0, 0.62, 0.34) * uFlash * 0.12;
  col = aces(col);
  // saturation / tint
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, uSat) * uTint;
  col = max(col - uBlack, 0.0) / (1.0 - uBlack);
  col = mix(col, col * col * (3.0 - 2.0 * col), uContrast);
  col += uLift;
  { float sl = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += vec3(-0.010, 0.006, 0.016) * pow(1.0 - sl, 3.0) * uSplit;
    col *= mix(vec3(1.0), vec3(1.035, 1.0, 0.955), smoothstep(0.45, 1.0, sl) * uSplit); }
  if (uVHS > 0.0) { col *= 1.0 - uVHS * 0.22 * (0.5 + 0.5 * sin(vUv.y * uRes.y * 1.5)); col = mix(col, col * vec3(1.05, 0.95, 1.1), uVHS);
    col += uVHS * 0.06 * step(0.985, hash(vec2(floor(vUv.y * 140.0), floor(uTime * 30.0)))); }
  // vignette
  vec2 vv = vUv - 0.5; col *= 1.0 - uVignette * smoothstep(0.25, 0.85, length(vv * vec2(1.25, 1.0)));
  col = toSRGB(col);
  // grain (display space)
  col += (hash(vUv * uRes + fract(uTime * 7.13) * 100.0) - 0.5) * uGrain;
  // aspect mask (format folding)
  if (uMaskOn > 0.0) { vec2 d = abs(vUv - 0.5) - uMask; float inside = step(max(d.x, d.y), 0.0);
    float edge = smoothstep(0.004, 0.0, abs(max(d.x, d.y))) ;
    vec2 gp = fract(vUv * vec2(48.0, 27.0)); float grid = step(0.96, max(gp.x, gp.y)) * 0.05;
    col = mix(vec3(0.055, 0.05, 0.045) + grid, col, inside) + vec3(1.0, 0.35, 0.12) * edge * uMaskOn; }
  // eyelids (blink): curved lids from top and bottom
  if (uLid > 0.0) { float x = (vUv.x - 0.5) * 1.6; float open = (1.0 - uLid) * (0.62 - 0.22 * x * x);
    float m = smoothstep(open, open - 0.06 - 0.06 * uLid, abs(vUv.y - 0.5)); col *= m; }
  col = min(col, vec3(0.965));
  col *= 1.0 - uFade;
  if (uBars > 0.0 && abs(vUv.y - 0.5) > 0.5 - uBars) col = vec3(0.0);
  if (uAlpha > 0.5) { float a = clamp(texture2D(tColor, uv).a, 0.0, 1.0); gl_FragColor = vec4(col * a, a); }
  else gl_FragColor = vec4(col, 1.0);
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.scene = rt(W, H, true);
    const q = [W / 4, H / 4], e = [W / 8, H / 8], s = [W / 16, H / 16];
    this.q1 = rt(...q); this.q2 = rt(...q); this.e1 = rt(...e); this.e2 = rt(...e); this.s1 = rt(...s); this.s2 = rt(...s);
    this.d1 = rt(...q); this.d2 = rt(...q);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.fs = new THREE.Scene(); this.fs.add(this.quad);
    const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FSVERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.mDown = mk(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0 }, uKnee: { value: 0.5 } });
    this.mBlur = mk(BLUR, { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.u = {
      tColor: { value: this.scene.texture }, tDepth: { value: this.scene.depthTexture }, tDof: { value: this.d1.texture },
      tB1: { value: this.q1.texture }, tB2: { value: this.s1.texture },
      uNear: { value: 0.05 }, uFar: { value: 500 }, uFocus: { value: 2 }, uAperture: { value: 0 }, uDofMax: { value: 1 },
      uSmear: { value: new THREE.Vector2() }, uRadial: { value: 0 }, uRadialC: { value: new THREE.Vector2(0.5, 0.5) }, uTaps: { value: 1 },
      uCA: { value: 0.004 }, uDistort: { value: 0.06 }, uGrain: { value: 0.05 }, uTime: { value: 0 }, uVignette: { value: 0.55 },
      uExposure: { value: 1 }, uFade: { value: 0 }, uFlash: { value: 0 }, uLid: { value: 0 }, uTear: { value: 0 }, uVHS: { value: 0 },
      uBurn: { value: 0 }, uGlitch: { value: 0 }, uBloom: { value: 1 }, uSat: { value: 1 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      uMask: { value: new THREE.Vector2(0.5, 0.5) }, uMaskOn: { value: 0 }, uRes: { value: new THREE.Vector2(W, H) }, uLift: { value: 0 },
      uAlpha: { value: 0 }, uBars: { value: 0 }, uHalation: { value: 0.12 }, uSplit: { value: 1 }, uClarity: { value: 0 }, uContrast: { value: 0 }, uBlack: { value: 0 },
    };
    this.mComp = mk(COMPOSITE, this.u);
    this.bloomThresh = 1.0;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.fs, this.cam); }
  down(src, dst, srcW, srcH, thresh) {
    this.mDown.uniforms.tSrc.value = src.texture; this.mDown.uniforms.uTexel.value.set(1 / srcW, 1 / srcH); this.mDown.uniforms.uThresh.value = thresh;
    this.pass(this.mDown, dst);
  }
  blur(a, b, w, h, scale = 1) {
    this.mBlur.uniforms.tSrc.value = a.texture; this.mBlur.uniforms.uDir.value.set(scale / w, 0); this.pass(this.mBlur, b);
    this.mBlur.uniforms.tSrc.value = b.texture; this.mBlur.uniforms.uDir.value.set(0, scale / h); this.pass(this.mBlur, a);
  }
  render(scene, camera, p) {
    const r = this.r;
    r.setClearColor(0x000000, p.alpha ? 0 : 1); r.setRenderTarget(this.scene); r.clear(); r.render(scene, camera); r.setClearColor(0x000000, 1);
    // bloom chain (bright pass at 1/4, then 1/8, 1/16)
    this.down(this.scene, this.q1, W, H, p.bloomThresh ?? 1.0); this.blur(this.q1, this.q2, W / 4, H / 4);
    this.down(this.q1, this.e1, W / 4, H / 4, 0); this.blur(this.e1, this.e2, W / 8, H / 8);
    this.down(this.e1, this.s1, W / 8, H / 8, 0); this.blur(this.s1, this.s2, W / 16, H / 16, 1.5);
    // dof buffer
    this.down(this.scene, this.d1, W, H, 0); this.blur(this.d1, this.d2, W / 4, H / 4, 1.4);
    const u = this.u;
    u.uNear.value = camera.near; u.uFar.value = camera.far;
    for (const k of ["focus", "aperture", "dofMax", "radial", "taps", "ca", "distort", "grain", "time", "vignette", "exposure", "fade", "flash", "lid", "tear", "vhs", "burn", "glitch", "bloom", "sat", "maskOn", "lift", "alpha", "bars", "halation", "split", "clarity", "contrast", "black"]) {
      const key = "u" + (k === "ca" || k === "vhs" ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1));
      if (p[k] !== undefined && u[key]) u[key].value = p[k];
    }
    u.uSmear.value.set(p.smearX ?? 0, p.smearY ?? 0);
    u.uRadialC.value.set(p.radialCX ?? 0.5, p.radialCY ?? 0.5);
    u.uTint.value.set(...(p.tint ?? [1, 1, 1]));
    u.uMask.value.set(p.maskX ?? 0.5, p.maskY ?? 0.5);
    this.pass(this.mComp, null);
  }
}

export function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // composite does tonemap + sRGB itself
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = true;
  renderer.setClearColor(0x000000, 1);
  return renderer;
}

// toon gradient (3 steps) for the game hands
export function toonGradient() {
  const data = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return t;
}

// keyframe track: list of [time, value(number|array)]; eased (smoothstep-cubic) between neighbours, held outside.
export function keys(list, t, ease = easeInOut) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) {
    if (t < list[i][0]) {
      const [t0, a] = list[i - 1], [t1, b] = list[i]; const u = ease((t - t0) / (t1 - t0));
      if (Array.isArray(a)) return a.map((x, k) => x + (b[k] - x) * u);
      return a + (b - a) * u;
    }
  }
  return list[list.length - 1][1];
}
// font helper for canvas text
export const FONT = { mono: "'JetBrains Mono'", display: "'Bricolage Grotesque'", serif: "'Instrument Serif'", sans: "'Inter'" };
