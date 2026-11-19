// ATTENTION PRO: the product. A floating glass video slab in a studio void (Three.js r170, software WebGL).
// Real bevelled rounded-box geometry (extruded rounded rectangle), transmissive glass rim, glossy screen, a studio environment map built here
// (soft boxes + gradient dome -> PMREM), mirrored floor reflection, contact shadow, screen glow on the floor. Depth of field and bloom are done in film.js.
const T = window.THREE;
export const GW = 1920, GH = 1080;
export const glc = document.createElement('canvas'); glc.width = GW; glc.height = GH;
export const R = new T.WebGLRenderer({ canvas: glc, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.setSize(GW, GH, false); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = T.SRGBColorSpace;
export const scene = new T.Scene();
export const cam = new T.PerspectiveCamera(26, GW / GH, 0.1, 200);
export const FLOOR = -1.62;
export const INSIDE = new URLSearchParams(location.search).get('inside') !== '0';   // screen laminated inside the glass (seen through real transmission) or mounted on its face

function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function ctex(c) { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; }

// ---- studio environment: big top soft box, two side strips, a low back strip in brand red, a faint dome
function buildEnv() {
  const s = new T.Scene();
  const box = (w, h, col, int, pos, look) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(int), side: T.DoubleSide })); m.position.set(...pos); m.lookAt(...look); s.add(m); return m; };
  s.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), new T.MeshBasicMaterial({ color: 0x040405, side: T.BackSide })));
  box(9, 4.2, 0xffffff, 7.5, [0, 8, 2.5], [0, 0, 0]);            // key: overhead soft box, slightly forward
  box(1.3, 9, 0xfff4ea, 3.2, [-9, 1.5, 3], [0, 0.5, 0]);           // left strip
  box(1.0, 9, 0xeaf2ff, 3.0, [9, 2, -1], [0, 0.5, 0]);             // right strip, cooler
  box(7, .8, 0xe31737, 2.0, [0, -1.2, -10], [0, 0, 0]);         // low back strip in POWER red: rims the bottom edge
  box(5, 2.2, 0xffffff, 2.2, [3.5, 3.5, 9], [0, 0, 0]);          // front fill for the screen's sheen
  box(16, 0.5, 0xffffff, 2.0, [0, 4.6, -9], [0, 0, 0]);          // thin back line: a crisp edge highlight
  const pm = new T.PMREMGenerator(R); const tex = pm.fromScene(s, 0.012).texture; pm.dispose(); return tex;
}
scene.environment = buildEnv(); scene.environmentIntensity = 1;

// ---- backdrop + floor
const bgc = cvs(1024, 576), bg = bgc.getContext('2d');
export const bgTex = ctex(bgc); scene.background = bgTex;
export function paintBg(glow = 1, tint = 0) {            // soft studio void; tint 0..1 adds the warm gradient family behind the product
  const g = bg.createRadialGradient(512, 250, 20, 512, 300, 720); const a = 0.085 * glow;
  g.addColorStop(0, `rgb(${Math.round(255 * (a + .05 * tint))},${Math.round(255 * a)},${Math.round(255 * (a + .012))})`); g.addColorStop(.55, `rgb(${Math.round(255 * a * .38)},${Math.round(255 * a * .36)},${Math.round(255 * a * .42)})`); g.addColorStop(1, '#020203');
  bg.fillStyle = g; bg.fillRect(0, 0, 1024, 576); bgTex.needsUpdate = true;
}
paintBg(1);
function radial(stops, size = 512) { const c = cvs(size, size), x = c.getContext('2d'); const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([p, col]) => g.addColorStop(p, col)); x.fillStyle = g; x.fillRect(0, 0, size, size); return ctex(c); }
const flat = (w, h, mat, ro) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = ro; scene.add(m); return m; };
// the floor is a dark, partly transparent sheet over the mirrored product: the reflection fades with distance; far away the sheet itself fades into the backdrop
export const floor = flat(70, 70, new T.MeshBasicMaterial({ map: radial([[0, 'rgba(7,7,9,0.28)'], [0.07, 'rgba(6,6,8,0.55)'], [0.2, 'rgba(5,5,7,0.94)'], [0.42, 'rgba(4,4,5,0.9)'], [0.75, 'rgba(3,3,4,0)'], [1, 'rgba(3,3,4,0)']]), transparent: true, depthWrite: false }), 5); floor.position.y = FLOOR;
export const pool = flat(22, 14, new T.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,0.16)'], [0.35, 'rgba(255,255,255,0.06)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 6); pool.position.y = FLOOR + .002;

// ---- geometry
function rr(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function face(w, h, r) { const g = new T.ShapeGeometry(rr(w, h, r), 20); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
export const glassMat = () => new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: 1, roughness: 0.035, metalness: 0, ior: 1.52, thickness: 0.55, attenuationColor: new T.Color(0xdfe8f2), attenuationDistance: 2.5, clearcoat: .25, clearcoatRoughness: 0.03, envMapIntensity: 1.1, specularIntensity: 1 });

export function makeSlab(w, h, texW, texH) {
  const m = 0.14, depth = 0.13, bt = 0.06, bs = 0.06, rad = 0.33;
  const g = new T.Group(); scene.add(g);
  const fc = cvs(texW, texH), fx = fc.getContext('2d'), tex = ctex(fc);
  const geo = new T.ExtrudeGeometry(rr(w + 2 * m - 2 * bs, h + 2 * m - 2 * bs, rad - bs), { depth, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelSegments: 10, curveSegments: 28 }); geo.translate(0, 0, -depth / 2);
  const glass = new T.Mesh(geo, glassMat()); g.add(glass);
  const zf = depth / 2 + bt;
  const back = new T.Mesh(face(w, h, rad - m), new T.MeshStandardMaterial({ color: 0x050506, roughness: .5, metalness: .2 })); back.position.z = INSIDE ? -0.02 : -zf + .004; back.rotation.y = Math.PI; g.add(back);   // dark backing so the lit screen does not show through as a mirror image
  const screen = new T.Mesh(face(w, h, rad - m), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); screen.position.z = INSIDE ? 0.0 : zf + .003; g.add(screen);
  const hc = cvs(48, Math.round(48 * h / w)), hx2 = hc.getContext('2d'), htex = new T.CanvasTexture(hc); htex.colorSpace = T.SRGBColorSpace;
  const halo = new T.Mesh(face(w + 2 * m - .05, h + 2 * m - .05, rad - .03), new T.MeshBasicMaterial({ map: htex, toneMapped: false })); halo.position.z = -0.006; halo.visible = INSIDE; g.add(halo);
  const gloss = new T.Mesh(face(w, h, rad - m), new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.07, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .5, transparent: true, blending: T.AdditiveBlending, depthWrite: false })); gloss.position.z = zf + .006; gloss.renderOrder = 8; g.add(gloss); gloss.visible = !INSIDE;
  const dot = new T.Mesh(new T.SphereGeometry(0.052, 24, 16), new T.MeshStandardMaterial({ color: 0xE31737, emissive: 0xE31737, emissiveIntensity: 1.6, roughness: .25, transparent: true })); dot.scale.z = .5; dot.position.set(w / 2 + m - .13, -h / 2 - m + .13, zf + .012); g.add(dot);
  // mirror image under the floor (cheap materials: no transmission)
  const mg = new T.Group(); scene.add(mg);
  const mGlass = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x1a1b20, roughness: .12, metalness: .9, envMapIntensity: .9, side: T.DoubleSide })); mg.add(mGlass);
  const mScreen = new T.Mesh(screen.geometry, new T.MeshBasicMaterial({ map: tex, toneMapped: false, side: T.DoubleSide })); mScreen.position.z = zf + .003; mg.add(mScreen);
  const mDot = new T.Mesh(dot.geometry, new T.MeshBasicMaterial({ color: 0xE31737, side: T.DoubleSide })); mDot.position.copy(dot.position); mDot.scale.copy(dot.scale); mg.add(mDot);
  // contact shadow + the screen's light spilling on the floor
  const shadow = flat(w * 1.5, 1.5, new T.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,0.9)'], [0.45, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }), 7);
  const glow = flat(w * 2.4, 3.6, new T.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,0.5)'], [0.4, 'rgba(255,255,255,0.14)'], [1, 'rgba(255,255,255,0)']]), transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0x888888 }), 6);
  const S = { g, mg, glass, screen, gloss, dot, back, halo, haloPaint() { hx2.filter = 'blur(2px)'; hx2.drawImage(fc, -4, -4, hc.width + 8, hc.height + 8); htex.needsUpdate = true; }, mGlass, mScreen, shadow, glow, fc, fx, tex, w, h, m, zf, bright: 1,
    sync() {                                                  // mirror, shadow and glow follow the slab
      mg.visible = shadow.visible = glow.visible = g.visible; if (!g.visible) return;
      mg.position.set(g.position.x, 2 * FLOOR - g.position.y, g.position.z); mg.rotation.set(-g.rotation.x, g.rotation.y, -g.rotation.z); mg.scale.set(g.scale.x, -g.scale.y, g.scale.z);
      mScreen.position.z = INSIDE && Math.abs(screen.position.z) < .01 ? zf + .004 : screen.position.z; mScreen.visible = screen.visible; mGlass.position.z = glass.position.z;
      const lift = g.position.y - h * g.scale.y / 2 - FLOOR, k = 1 / (1 + Math.max(0, lift) * 1.6);
      shadow.position.set(g.position.x, FLOOR + .004, g.position.z); shadow.scale.set(g.scale.x * (1 + lift * .3), g.scale.y * (0.8 + lift * .5), 1); shadow.material.opacity = .95 * k; shadow.rotation.z = g.rotation.y;
      glow.position.set(g.position.x + Math.sin(g.rotation.y) * 1.2, FLOOR + .003, g.position.z + Math.cos(g.rotation.y) * 1.3); glow.scale.set(g.scale.x, g.scale.y, 1); glow.rotation.z = g.rotation.y;
      screen.material.color.setScalar(S.bright); halo.material.color.setScalar(S.bright * .62); mScreen.material.color.setScalar(S.bright * .9);
    },
    setGlow(r, gg, b, k) { glow.material.color.setRGB(r * k, gg * k, b * k); } };
  return S;
}
export function pane(w, h, texW, texH, rad = .17) {      // a transparent layer for the exploded view
  const c = cvs(texW, texH), x = c.getContext('2d'), tex = ctex(c);
  const mesh = new T.Mesh(face(w, h, rad), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false })); mesh.renderOrder = 9; return { mesh, c, x, tex };
}
export function project(v) { const p = v.clone().project(cam); return [(p.x * .5 + .5) * GW, (-p.y * .5 + .5) * GH]; }
export function render() { R.render(scene, cam); }
export { T };
