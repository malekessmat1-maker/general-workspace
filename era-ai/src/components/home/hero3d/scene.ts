/**
 * Hero 3D scene (vanilla three.js, loaded lazily on the client only).
 *
 * A floating edit suite: glossy video frames drift around the headline while a curved timeline
 * ribbon sweeps beneath it with three tracks (footage, captions, motion). A glowing playhead runs
 * along the ribbon and lights each clip it passes; caption chips float above the tracks. The scene
 * leans toward the pointer and lifts / spreads apart as the hero scrolls away.
 *
 * Performance: devicePixelRatio is capped, the loop stops while the canvas is offscreen or the
 * tab is hidden, and with reduced motion a single still frame is rendered (re-rendered on resize).
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  Shape,
  ShapeGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export type HeroSceneOptions = {
  canvas: HTMLCanvasElement;
  /** Element whose on-screen position drives the scroll response and visibility pause. */
  container: HTMLElement;
  reducedMotion: boolean;
  onReady?: () => void;
};

const ACCENT = "#ff5a1f";
const FOOTAGE = "#2f8f89";
const MOTION = "#6a5cf5";

/** Small deterministic PRNG so the layout is identical on every load. */
function mulberry(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedRect(w: number, h: number, r: number) {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** ShapeGeometry with UVs remapped to 0..1 over its bounds (so a texture fills it). */
function screenGeometry(w: number, h: number, r: number) {
  const g = new ShapeGeometry(roundedRect(w, h, r), 6);
  const pos = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return g;
}

function slabGeometry(w: number, h: number, r: number, depth: number) {
  const g = new ExtrudeGeometry(roundedRect(w, h, r), { depth, bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: Math.min(r * 0.5, 0.03), bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
}

function fontFamily(varName: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v || fallback;
}

type Plate = { base: [string, string]; glows: { x: number; y: number; r: number; c: string }[] };
const plates: Plate[] = [
  // dusk: violet sky, orange horizon
  { base: ["#1a1530", "#0d0d0b"], glows: [{ x: 0.82, y: 1.05, r: 0.9, c: ACCENT }, { x: 0.1, y: 0, r: 0.8, c: "#3b2e8f" }] },
  // coast: warm sky into teal water
  { base: ["#e9b98a", "#14202a"], glows: [{ x: 0.5, y: 1.1, r: 0.8, c: FOOTAGE }, { x: 0.2, y: 0.2, r: 0.5, c: "#6b4a63" }] },
  // studio: neutral key light
  { base: ["#1c1c19", "#0b0b0a"], glows: [{ x: 0.5, y: 0.4, r: 0.6, c: "#4a4a44" }, { x: 0.9, y: 0.1, r: 0.5, c: MOTION }] },
  // neon: motion violet + accent
  { base: ["#120f2a", "#050506"], glows: [{ x: 0.2, y: 0.9, r: 0.7, c: MOTION }, { x: 0.85, y: 0.3, r: 0.55, c: ACCENT }] },
];

type ScreenSpec = { plate: number; ratio: "wide" | "tall"; words: [string, string]; code: string };

/** Paints one "video frame": a graded plate, a subject silhouette, a caption and a scrub bar. */
function paintScreen(spec: ScreenSpec, display: string, mono: string): CanvasTexture {
  const W = spec.ratio === "wide" ? 640 : 360;
  const H = spec.ratio === "wide" ? 360 : 640;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const p = plates[spec.plate];
  const lin = g.createLinearGradient(0, 0, W * 0.3, H);
  lin.addColorStop(0, p.base[0]);
  lin.addColorStop(1, p.base[1]);
  g.fillStyle = lin;
  g.fillRect(0, 0, W, H);
  for (const gl of p.glows) {
    const rad = g.createRadialGradient(gl.x * W, gl.y * H, 0, gl.x * W, gl.y * H, gl.r * Math.max(W, H));
    rad.addColorStop(0, gl.c);
    rad.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = 0.85;
    g.fillStyle = rad;
    g.fillRect(0, 0, W, H);
  }
  g.globalAlpha = 1;
  // Subject silhouette (head + shoulders) for a talking-head feel
  g.fillStyle = "rgba(5,5,8,0.55)";
  const cx = W * (spec.ratio === "wide" ? 0.62 : 0.5);
  const base = H * 1.02;
  const s = Math.min(W, H) * (spec.ratio === "wide" ? 0.5 : 0.62);
  g.beginPath();
  g.ellipse(cx, base - s * 0.98, s * 0.2, s * 0.25, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(cx, base, s * 0.55, s * 0.55, 0, Math.PI, 0);
  g.fill();
  // Vignette
  const vig = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  // Timecode + rec dot
  const u = W / 640;
  const fs = Math.round((spec.ratio === "wide" ? 16 : 18) * (spec.ratio === "wide" ? u : 1));
  g.font = `500 ${fs}px ${mono}`;
  g.fillStyle = "rgba(255,255,255,0.8)";
  g.textBaseline = "middle";
  g.fillText(spec.code, fs * 2.2, fs * 2);
  g.fillStyle = "#ff3b30";
  g.beginPath();
  g.arc(fs * 1.3, fs * 2, fs * 0.32, 0, Math.PI * 2);
  g.fill();
  // Caption: second word highlighted in accent, like a caption template
  const cs = Math.round(spec.ratio === "wide" ? 46 * u : 44);
  g.font = `800 ${cs}px ${display}`;
  g.textBaseline = "alphabetic";
  const [a, b] = spec.words;
  const gap = cs * 0.28;
  const wa = g.measureText(a).width;
  const wb = g.measureText(b).width;
  const total = wa + gap + wb;
  const tx = (W - total) / 2;
  const ty = H * (spec.ratio === "wide" ? 0.8 : 0.72);
  g.shadowColor = "rgba(0,0,0,0.6)";
  g.shadowBlur = cs * 0.4;
  g.fillStyle = "#ffffff";
  g.fillText(a, tx, ty);
  // highlight pill behind the second word
  g.shadowBlur = 0;
  g.fillStyle = ACCENT;
  const px = tx + wa + gap - cs * 0.16;
  const pw = wb + cs * 0.32;
  const ph = cs * 1.12;
  const py = ty - cs * 0.86;
  const pr = cs * 0.22;
  g.beginPath();
  g.roundRect(px, py, pw, ph, pr);
  g.fill();
  g.fillStyle = "#12110f";
  g.fillText(b, tx + wa + gap, ty);
  // Scrub bar
  const by = H - (spec.ratio === "wide" ? 18 * u : 26);
  g.fillStyle = "rgba(255,255,255,0.18)";
  g.fillRect(W * 0.06, by, W * 0.88, 3);
  g.fillStyle = "#ffffff";
  g.fillRect(W * 0.06, by, W * 0.88 * (0.3 + spec.plate * 0.15), 3);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function paintChip(label: string, color: string, display: string): { tex: CanvasTexture; aspect: number } {
  const H = 96;
  const c = document.createElement("canvas");
  const g0 = c.getContext("2d")!;
  g0.font = `700 44px ${display}`;
  const tw = g0.measureText(label).width;
  const W = Math.ceil(tw + H * 1.25 + 24);
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  g.font = `700 44px ${display}`;
  g.textBaseline = "middle";
  const r = H / 2 - 4;
  g.beginPath();
  g.roundRect(4, 4, W - 8, H - 8, r);
  g.fillStyle = "rgba(18,18,22,0.88)";
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = "rgba(255,255,255,0.22)";
  g.stroke();
  g.beginPath();
  g.arc(H / 2 + 2, H / 2, 11, 0, Math.PI * 2);
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 14;
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = "#f3f0e8";
  g.fillText(label, H * 0.82, H / 2 + 2);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, aspect: W / H };
}

function glowTexture(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,0.45)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Timeline ruler texture for the ribbon: ticks every second, longer every five. */
function rulerTexture(): CanvasTexture {
  const W = 2048;
  const H = 128;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "rgba(40,40,46,0.95)");
  grad.addColorStop(1, "rgba(16,16,20,0.95)");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // lane separators
  g.fillStyle = "rgba(255,255,255,0.07)";
  for (const y of [0.36, 0.64]) g.fillRect(0, y * H, W, 2);
  // ruler ticks along the top edge
  for (let i = 0; i <= 120; i++) {
    const x = (i / 120) * W;
    const long = i % 5 === 0;
    g.fillStyle = long ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.16)";
    g.fillRect(x, 0, 2, long ? 14 : 7);
  }
  // edge highlights
  g.fillStyle = "rgba(255,255,255,0.28)";
  g.fillRect(0, 0, W, 2);
  g.fillRect(0, H - 2, W, 2);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ── Ribbon path ────────────────────────────────────────────────────────────
const SURFACE_N = new Vector3(0, 0.86, 0.5).normalize();
function ribbonPoint(t: number, out = new Vector3()) {
  return out.set(-10 + 20 * t, -2.75 + 0.38 * Math.sin(t * Math.PI * 1.7 + 0.5), -2.6 + 2.2 * Math.sin(t * Math.PI));
}
function ribbonFrame(t: number) {
  const p = ribbonPoint(t);
  const tan = ribbonPoint(Math.min(1, t + 0.002)).sub(ribbonPoint(Math.max(0, t - 0.002))).normalize();
  const across = new Vector3().crossVectors(SURFACE_N, tan).normalize(); // points "up/back" across the lanes
  const normal = new Vector3().crossVectors(tan, across).normalize();
  return { p, tan, across, normal };
}
const RIBBON_W = 1.3;

function ribbonGeometry(segments: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const { p, across } = ribbonFrame(t);
    const a = p.clone().addScaledVector(across, RIBBON_W / 2);
    const b = p.clone().addScaledVector(across, -RIBBON_W / 2);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(t, 1, t, 0);
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

type Clip = { lane: 0 | 1 | 2; t0: number; t1: number };
// lane 0 = motion (back), 1 = captions, 2 = footage (front)
const clips: Clip[] = [
  { lane: 2, t0: 0.03, t1: 0.19 }, { lane: 2, t0: 0.2, t1: 0.41 }, { lane: 2, t0: 0.42, t1: 0.58 }, { lane: 2, t0: 0.59, t1: 0.8 }, { lane: 2, t0: 0.81, t1: 0.97 },
  { lane: 1, t0: 0.06, t1: 0.11 }, { lane: 1, t0: 0.12, t1: 0.18 }, { lane: 1, t0: 0.22, t1: 0.27 }, { lane: 1, t0: 0.29, t1: 0.36 }, { lane: 1, t0: 0.44, t1: 0.49 },
  { lane: 1, t0: 0.5, t1: 0.56 }, { lane: 1, t0: 0.62, t1: 0.68 }, { lane: 1, t0: 0.7, t1: 0.75 }, { lane: 1, t0: 0.84, t1: 0.9 },
  { lane: 0, t0: 0.09, t1: 0.2 }, { lane: 0, t0: 0.31, t1: 0.43 }, { lane: 0, t0: 0.52, t1: 0.6 }, { lane: 0, t0: 0.66, t1: 0.79 }, { lane: 0, t0: 0.86, t1: 0.94 },
];
const laneColor = [MOTION, ACCENT, FOOTAGE];
const laneOffset = [0.4, 0, -0.4];

/** A clip that bends with the ribbon: a thin extruded strip sampled along the curve. */
function clipGeometry(c: Clip) {
  const segs = Math.max(6, Math.round((c.t1 - c.t0) * 120));
  const h = c.lane === 2 ? 0.3 : 0.25;
  const lift = 0.045;
  const pos: number[] = [];
  const idx: number[] = [];
  const ring = (t: number) => {
    const { p, across, normal } = ribbonFrame(t);
    const center = p.clone().addScaledVector(across, laneOffset[c.lane]);
    const pts = [
      center.clone().addScaledVector(across, h / 2).addScaledVector(normal, 0.012),
      center.clone().addScaledVector(across, h / 2).addScaledVector(normal, lift),
      center.clone().addScaledVector(across, -h / 2).addScaledVector(normal, lift),
      center.clone().addScaledVector(across, -h / 2).addScaledVector(normal, 0.012),
    ];
    for (const q of pts) pos.push(q.x, q.y, q.z);
  };
  for (let i = 0; i <= segs; i++) ring(c.t0 + ((c.t1 - c.t0) * i) / segs);
  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = a + 4;
    for (let k = 0; k < 3; k++) idx.push(a + k, b + k, a + k + 1, a + k + 1, b + k, b + k + 1);
  }
  // end caps
  const last = segs * 4;
  idx.push(0, 1, 2, 0, 2, 3, last, last + 2, last + 1, last, last + 3, last + 2);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function mountHeroScene({ canvas, container, reducedMotion, onReady }: HeroSceneOptions): () => void {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "default" });
  } catch {
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.4;
  pmrem.dispose();

  const camera = new PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 0.15, 13.5);

  const key = new DirectionalLight(new Color("#ffb27a"), 2.2);
  key.position.set(6, 6, 5);
  scene.add(key);
  const rim = new DirectionalLight(new Color("#8f84ff"), 1.4);
  rim.position.set(-7, 2, -3);
  scene.add(rim);

  const display = fontFamily("--font-bricolage", "system-ui, sans-serif");
  const mono = fontFamily("--font-jetbrains", "ui-monospace, monospace");
  const textures: Texture[] = [];
  const glowTex = glowTexture();
  textures.push(glowTex);

  const root = new Group();
  scene.add(root);

  // ── Floating frames ──
  const bodyMat = new MeshPhysicalMaterial({ color: "#16161a", metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12 });
  type FrameSpec = ScreenSpec & { pos: [number, number, number]; rot: [number, number, number]; size: number; side: -1 | 1; glow: string };
  const frameSpecs: FrameSpec[] = [
    { plate: 0, ratio: "wide", words: ["Your", "idea"], code: "00:01:12", pos: [-5.25, 1.35, -0.8], rot: [0.08, 0.52, -0.06], size: 2.55, side: -1, glow: ACCENT },
    { plate: 1, ratio: "tall", words: ["finished", "video"], code: "00:00:08", pos: [-4.55, -1.15, 0.7], rot: [-0.05, 0.4, 0.07], size: 1.7, side: -1, glow: FOOTAGE },
    { plate: 3, ratio: "tall", words: ["Every", "look"], code: "00:00:21", pos: [4.75, 1.05, 0], rot: [0.05, -0.48, 0.05], size: 1.95, side: 1, glow: MOTION },
    { plate: 2, ratio: "wide", words: ["Captions", "pop"], code: "00:02:04", pos: [5.4, -1.45, -1.4], rot: [-0.05, -0.56, -0.04], size: 2.15, side: 1, glow: ACCENT },
  ];
  type Floater = { group: Group; base: Vector3; baseRot: Vector3; phase: number; side: number; depth: number };
  const floaters: Floater[] = [];
  frameSpecs.forEach((f, i) => {
    const w = f.ratio === "wide" ? f.size : f.size * (9 / 16);
    const h = f.ratio === "wide" ? f.size * (9 / 16) : f.size;
    const group = new Group();
    const body = new Mesh(slabGeometry(w + 0.09, h + 0.09, 0.12, 0.07), bodyMat);
    group.add(body);
    const tex = paintScreen(f, display, mono);
    textures.push(tex);
    const screen = new Mesh(
      screenGeometry(w, h, 0.08),
      new MeshStandardMaterial({ color: "#000000", emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 1, roughness: 0.18, metalness: 0 }),
    );
    screen.position.z = 0.062;
    group.add(screen);
    const glow = new Sprite(new SpriteMaterial({ map: glowTex, color: f.glow, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false }));
    glow.scale.set(w * 2.4, h * 2.4, 1);
    glow.position.z = -0.4;
    group.add(glow);
    group.position.set(...f.pos);
    group.rotation.set(...f.rot);
    root.add(group);
    floaters.push({ group, base: new Vector3(...f.pos), baseRot: new Vector3(...f.rot), phase: i * 1.37, side: f.side, depth: f.pos[2] });
  });

  // ── Timeline ribbon ──
  const ribbonGroup = new Group();
  root.add(ribbonGroup);
  const ruler = rulerTexture();
  textures.push(ruler);
  const ribbon = new Mesh(
    ribbonGeometry(220),
    new MeshPhysicalMaterial({ map: ruler, transparent: true, opacity: 0.94, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.2, side: DoubleSide }),
  );
  ribbonGroup.add(ribbon);
  const clipMeshes = clips.map((c) => {
    const col = new Color(laneColor[c.lane]);
    const mat = new MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.08, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, side: DoubleSide });
    const mesh = new Mesh(clipGeometry(c), mat);
    ribbonGroup.add(mesh);
    return { mesh, mat, mid: (c.t0 + c.t1) / 2, half: (c.t1 - c.t0) / 2 };
  });

  // Playhead: a bar across the lanes with a glowing head
  const playhead = new Group();
  const bar = new Mesh(new BoxGeometry(0.035, RIBBON_W + 0.35, 0.035), new MeshBasicMaterial({ color: "#ffd2b0", toneMapped: false }));
  playhead.add(bar);
  const head = new Mesh(new BoxGeometry(0.16, 0.16, 0.05), new MeshBasicMaterial({ color: ACCENT, toneMapped: false }));
  head.position.y = (RIBBON_W + 0.35) / 2;
  head.rotation.z = Math.PI / 4;
  playhead.add(head);
  const phGlow = new Sprite(new SpriteMaterial({ map: glowTex, color: ACCENT, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false }));
  phGlow.scale.set(1.6, 2.6, 1);
  playhead.add(phGlow);
  ribbonGroup.add(playhead);
  const placePlayhead = (t: number) => {
    const { p, tan, across, normal } = ribbonFrame(t);
    playhead.position.copy(p).addScaledVector(normal, 0.08);
    playhead.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(tan, across, normal));
  };

  // Caption chips floating above the tracks (labels from the hero's flow diagram)
  const chipSpecs: { label: string; color: string; t: number; lift: number }[] = [
    { label: "Footage", color: FOOTAGE, t: 0.2, lift: 0.7 },
    { label: "Prompt", color: "#f3f0e8", t: 0.37, lift: 1.0 },
    { label: "Captions", color: ACCENT, t: 0.5, lift: 1.3 },
    { label: "Motion", color: MOTION, t: 0.63, lift: 1.0 },
    { label: "Your video", color: "#f3f0e8", t: 0.82, lift: 0.7 },
  ];
  const chips = chipSpecs.map((c, i) => {
    const { tex, aspect } = paintChip(c.label, c.color, display);
    textures.push(tex);
    const s = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    const h = 0.27;
    s.scale.set(h * aspect, h, 1);
    const { p, normal } = ribbonFrame(c.t);
    const base = p.clone().addScaledVector(normal, c.lift);
    s.position.copy(base);
    ribbonGroup.add(s);
    return { s, base, phase: i * 0.9 };
  });

  // Glow under the centre of the ribbon
  const floorGlow = new Sprite(new SpriteMaterial({ map: glowTex, color: ACCENT, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false }));
  floorGlow.scale.set(9, 2.4, 1);
  floorGlow.position.copy(ribbonPoint(0.5)).add(new Vector3(0, -0.2, -0.6));
  ribbonGroup.add(floorGlow);

  // Dust particles
  const rand = mulberry(7);
  const N = 240;
  const dust = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    dust[i * 3] = (rand() - 0.5) * 20;
    dust[i * 3 + 1] = (rand() - 0.5) * 9;
    dust[i * 3 + 2] = -7 + rand() * 10;
  }
  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute("position", new Float32BufferAttribute(dust, 3));
  const points = new Points(dustGeo, new PointsMaterial({ map: glowTex, color: "#ffd9bf", size: 0.07, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending }));
  root.add(points);

  // ── Sizing ──
  let width = 0;
  let height = 0;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(r.width));
    height = Math.max(1, Math.round(r.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep the composition's width in view on narrower screens.
    camera.position.z = 13.5 * Math.max(1, 1.6 / camera.aspect);
    camera.updateProjectionMatrix();
  };
  resize();

  // ── Input ──
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  let scrollP = 0;
  const readScroll = () => {
    const r = container.getBoundingClientRect();
    scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
  };
  readScroll();

  // ── Loop ──
  let raf = 0;
  let running = false;
  let visible = true;
  let last = performance.now();
  let time = 0;
  let smoothScroll = scrollP;

  const tmp = new Vector3();
  const update = (dt: number) => {
    time += dt;
    const k = 1 - Math.exp(-dt * 3.2);
    pointer.x += (pointer.tx - pointer.x) * k;
    pointer.y += (pointer.ty - pointer.y) * k;
    smoothScroll += (scrollP - smoothScroll) * (1 - Math.exp(-dt * 6));
    const sp = smoothScroll;

    root.rotation.y = pointer.x * 0.12;
    root.rotation.x = pointer.y * 0.05 + sp * 0.22;
    root.position.y = sp * 2.4;
    camera.position.x = pointer.x * 0.35;
    camera.position.y = 0.15 - pointer.y * 0.2;
    camera.lookAt(0, sp * 0.6, 0);

    for (const f of floaters) {
      const bob = Math.sin(time * 0.6 + f.phase);
      f.group.position.set(f.base.x + f.side * sp * 1.6, f.base.y + bob * 0.12 + sp * (f.depth + 2) * 0.35, f.base.z);
      f.group.rotation.set(f.baseRot.x + Math.sin(time * 0.4 + f.phase) * 0.04, f.baseRot.y + Math.cos(time * 0.35 + f.phase) * 0.05 + f.side * sp * 0.25, f.baseRot.z);
    }

    const tp = (time * 0.055) % 1;
    placePlayhead(0.04 + tp * 0.92);
    const ph = 0.04 + tp * 0.92;
    for (const c of clipMeshes) {
      const d = Math.abs(ph - c.mid) - c.half;
      const lit = d < 0 ? 1 : Math.max(0, 1 - d / 0.04);
      c.mat.emissiveIntensity = 0.08 + lit * 0.7;
    }
    chips.forEach((c, i) => {
      tmp.copy(c.base);
      tmp.y += Math.sin(time * 0.9 + c.phase) * 0.08;
      c.s.position.copy(tmp);
      (c.s.material as SpriteMaterial).opacity = 0.92 + Math.sin(time + i) * 0.08;
    });
    points.rotation.y = time * 0.01;
    points.position.y = Math.sin(time * 0.2) * 0.1;
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    renderer.render(scene, camera);
  };
  const start = () => {
    if (running || reducedMotion || !visible || document.hidden) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  const renderStill = () => {
    update(0);
    renderer.render(scene, camera);
  };

  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start();
    else stop();
  });
  io.observe(canvas);
  const onVis = () => (document.hidden ? stop() : start());
  document.addEventListener("visibilitychange", onVis);
  const ro = new ResizeObserver(() => {
    resize();
    if (!running) renderStill();
  });
  ro.observe(canvas);
  if (!reducedMotion) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", readScroll, { passive: true });
  }

  // Place everything (and the playhead) on its first frame, then show.
  time = 9; // start the playhead mid-ribbon
  renderStill();
  onReady?.();
  start();

  return () => {
    stop();
    io.disconnect();
    ro.disconnect();
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("pointermove", onPointer);
    window.removeEventListener("scroll", readScroll);
    const mats = new Set<Material>();
    scene.traverse((o) => {
      const m = o as Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as Material | Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => mats.add(x));
      else if (mat) mats.add(mat);
    });
    mats.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    envTarget.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
