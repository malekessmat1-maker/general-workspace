// THE MUSEUM OF DEAD VIDEOS v2: white-cube gallery in Three.js with shadow-mapped light, planar floor reflections, light cones, acrylic labels,
// stylised visitors, depth of field. Every frame is a pure function of film time t (seconds).
import * as THREE from 'three';
import { Reflector } from './Reflector.js';
const W = 1920, H = 1080, RAD = Math.PI / 180;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, eo = u => 1 - Math.pow(1 - cl(u), 3);
const bump = u => (u <= 0 || u >= 1) ? 0 : Math.pow(Math.sin(Math.PI * u), 2);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const PM = new Path2D('M30 0h40a30 30 0 0 1 30 30v40a30 30 0 0 1-30 30H30A30 30 0 0 1 0 70V30A30 30 0 0 1 30 0Zm4 22-4 58h10l7-20h11c12 0 20-8 20-19s-8-19-20-19H34Z');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
let cocRT, cocBuf, cocC, cocX;
const NOCOC = [];          // light cones and glows: drawn in the picture, left out of the depth-of-field mask
let C, renderer, scene, camera, out, ox, GLc, SHc, shx, MK, mkx, BL, blx, bloomC, bx, grainC, gx2, cocMat, floor, screens = [], dyn = [], O = {}, L = {};
const CH = 3.8, ENDX = 22, WCX = ENDX + 6, WCZ = 3, AP = 5, SIDE = 2 * AP * Math.tan(22.5 * RAD), DS = 3.3, DW = 2.85;      // settle distances: hall, wing
function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function tex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
// ---------- camera ----------
const WPHI = [0, 45, 90, 135, 225];
function wingPose(t) {
  const A = C.A, g = [C.WG, C.WG, C.WG, C.PASS], rho = 1.1, s = [C.TW, A[0] + g[0], A[1] + g[1], A[2] + g[2], A[3] + g[3]], e = [A[0], A[1], A[2], A[3], C.D];
  const ph = k => k < 4 ? WPHI[k] + rho * (t - (s[k] + e[k]) / 2) : WPHI[4], rr = k => k < 4 ? AP - DW : AP - 3.25 + .25 * sm((t - s[4]) / (C.TICK - s[4]));
  let phi = ph(0), r = rr(0);
  for (let k = 0; k < 4; k++) { const u = sm((t - A[k]) / g[k]); phi = lerp(phi, ph(k + 1), u); r = lerp(r, rr(k + 1), u); r -= (k < 3 ? .55 : 1.1) * bump((t - A[k]) / g[k]); }
  return { x: WCX + r * Math.cos(phi * RAD), z: WCZ + r * Math.sin(phi * RAD), yaw: phi, pitch: 0, y: 1.55, focus: AP - r, range: 1.6 };
}
function cam(t) {
  if (t >= C.TW) return wingPose(t);
  const v = .1, J = 4 - v * C.P, X0 = -(v * (C.A0 + C.G + 1.2) + J); let x = X0 + v * Math.min(t, C.DOOR), z = DS, yaw = -90, pitch = -.5, b = 0;
  for (let i = 0; i < 5; i++) { const u = (t - (C.A0 + C.P * i)) / C.G; x += J * sm(u); b += bump(u); }
  const ti = 1 - sm((t - 1.2) / 1.5); z += 1.0 * b + .9 * ti; yaw += 17 * b + 9 * (1 - sm(t / 1.9)); pitch += -4 * b - 1.0 * ti;
  let focus = z, range = 1.5;
  if (t > C.DOOR) {                                           // turn to the door, hold on NEW WING, then go through
    const xh = ENDX - 5.4, a = sm((t - C.DOOR) / C.TURN), tp = C.DOOR + C.TURN + C.HOLD, e = wingPose(C.TW);
    const hold = (t - C.DOOR - C.TURN) / C.HOLD; let xx = lerp(x, xh, a) + .35 * cl(hold) ;
    if (t > tp) { const u = (t - tp) / (C.TC - tp), w = (t - C.TC) / (C.TW - C.TC); xx = t < C.TC ? lerp(xh + .35, ENDX + .5, u * u) : lerp(ENDX + .5, e.x, 1 - Math.pow(1 - cl(w), 2.2)); }
    x = xx; z = lerp(DS, 3.0, a); yaw = lerp(-90, t > C.TC ? lerp(0, e.yaw, sm((t - C.TC) / (C.TW - C.TC))) : 0, a); pitch = 3.2 * a * (1 - sm((t - tp) / .5)); focus = t > C.TC - .25 ? WCX + AP - x : Math.max(1.5, ENDX - x); range = t > C.TC - .25 ? 6 : 3;
  }
  return { x, z, yaw, pitch, y: 1.55, focus, range };
}
// ---------- baked wall paint (soft pools); real shadow maps are added on top by the renderer ----------
function panel(wm, hm, ppm) { const c = cv(wm * ppm, hm * ppm), g = c.getContext('2d'); return { c, g, ppm, w: wm, h: hm, X: u => (u + wm / 2) * ppm, Y: v => (hm - v) * ppm }; }
function paintWall(P, warm) {
  const g = P.g, w = P.c.width, h = P.c.height; g.fillStyle = warm ? '#b9a283' : '#9da1a8'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.36)'); gr.addColorStop(.3, 'rgba(0,0,0,.06)'); gr.addColorStop(.8, 'rgba(0,0,0,.0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, h - .012 * P.ppm, w, .012 * P.ppm);
}
function pool(P, u, v, ru, rv, a, warm) {
  const g = P.g; g.save(); g.globalCompositeOperation = 'screen'; g.translate(P.X(u), P.Y(v)); g.scale(ru * P.ppm, rv * P.ppm);
  const gr = g.createRadialGradient(0, -.25, 0, 0, 0, 1); const c = warm === 'r' ? '255,60,70' : warm ? '255,236,205' : '236,241,248'; gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.5, `rgba(${c},${a * .72})`); gr.addColorStop(.8, `rgba(${c},${a * .22})`); gr.addColorStop(1, `rgba(${c},0)`);
  g.fillStyle = gr; g.fillRect(-1.2, -1.2, 2.4, 2.4); g.restore();
}
function ao(P, u, v, w, h, a = .22) { const g = P.g; g.save(); g.filter = `blur(${.05 * P.ppm}px)`; g.fillStyle = `rgba(20,18,16,${a})`; g.fillRect(P.X(u - w / 2 - .01), P.Y(v + h / 2 + .01), (w + .02) * P.ppm, (h + .02) * P.ppm); g.restore(); }
function engrave(P, s, u, v, fs, font, ls = 0) {
  const g = P.g, x = P.X(u), y = P.Y(v), px = fs * P.ppm; g.font = font.replace('$', px.toFixed(1)); g.textAlign = 'center'; g.letterSpacing = (ls * px).toFixed(1) + 'px';
  const d = Math.max(1.2, px * .022); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(s, x + d, y + d); g.fillStyle = 'rgba(30,32,36,.55)'; g.fillText(s, x - d * .8, y - d * .8); g.fillStyle = '#6f7379'; g.fillText(s, x, y); g.letterSpacing = '0px';
}
const WALLM = map => new THREE.MeshStandardMaterial({ map, roughness: 1, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .42 });
function wallMesh(P, group, u = 0, alpha = false) { const m = new THREE.Mesh(new THREE.PlaneGeometry(P.w, P.h), WALLM(tex(P.c))); if (alpha) { m.material.alphaTest = .5; } m.position.set(u, P.h / 2, 0); m.receiveShadow = true; group.add(m); return m; }
function grp(x, z, rotY) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g); return g; }
const std = (color, rough = .8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
let FRAME_M, BRASS, STEEL, OAK;
function mesh(geo, mat, x, y, z, parent = scene) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
function frame(group, u, v, w, h, scr) {                       // a deep black frame with a thin brass lip around the screen
  mesh(new THREE.BoxGeometry(w + .12, h + .12, .09), FRAME_M, u, v, .045, group);
  mesh(new THREE.BoxGeometry(w + .024, h + .024, .012), BRASS, u, v, .092, group);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: scr.tex })); m.position.set(u, v, .0985); group.add(m); scr.mesh = m;
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: frame.sheen || (frame.sheen = sheenTex()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .5 })); sh.position.set(u, v, .0995); group.add(sh); return m;
}
function wrap(g, s, maxw) { const o = []; let line = ''; for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxw && line) { o.push(line); line = w; } else line = t; } o.push(line); return o; }
function labelCanvas(w, lines, ppm, warm, k = 1) {               // lines: [text, style] t(itle) m(edium) c(ause) s(tatus) b(ig sans)
  const mg = .08 * k, c0 = cv(10, 10).getContext('2d'), ST = { t: [.145 * k, 'italic 600 $px Corm', '#111'], m: [.1 * k, '500 $px Corm', '#5c5c5c'], c: [.104 * k, '600 $px Corm', '#15151a'], s: [.104 * k, '600 $px Corm', '#15151a'] };
  const rows = []; let hgt = mg + .03 * k;
  for (const [s, kk] of lines) { const [fs, font, col] = ST[kk]; c0.font = font.replace('$', (fs * ppm).toFixed(1)); const ls = wrap(c0, s, (w - 2 * mg) * ppm); if (kk === 'c' || kk === 's') hgt += .045 * k; for (const l of ls) { hgt += fs * 1.14; rows.push([l, fs, font, col, hgt, kk]); } if (kk === 't') hgt += .012 * k; }
  const h = hgt + mg * .8, c = cv(w * ppm, h * ppm), g = c.getContext('2d'); g.fillStyle = warm ? '#fffaf0' : '#f4f4f1'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = warm ? '#E31737' : '#111'; g.fillRect(mg * ppm, mg * .5 * ppm, .2 * k * ppm, .014 * k * ppm);
  for (const [l, fs, font, col, y, kk] of rows) { g.font = font.replace('$', (fs * ppm).toFixed(1)); g.textAlign = 'left';
    if (kk === 's' && l.startsWith('Status:')) { g.fillStyle = '#5c5c5c'; g.fillText('Status:', mg * ppm, y * ppm); const o = g.measureText('Status: ').width; g.fillStyle = '#c0102c'; g.fillText(l.slice(8), mg * ppm + o, y * ppm); }
    else { g.fillStyle = kk === 's' ? '#c0102c' : col; g.fillText(l, mg * ppm, y * ppm); } }
  return [c, h];
}
function label(group, u, v, w, lines, warm = false, k = 1) {     // printed panel behind a sheet of acrylic on four steel stand-offs, 3 cm off the wall
  const [c, h] = labelCanvas(w, lines, 640, warm, k);
  mesh(new THREE.BoxGeometry(w, h, .008), std(0xe9e8e3, .9), u, v, .03, group);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c) })); p.position.set(u, v, .0345); group.add(p);
  const a = new THREE.Mesh(new THREE.BoxGeometry(w + .05, h + .05, .012), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .05 })); a.position.set(u, v, .042); group.add(a);
  const e = new THREE.Mesh(new THREE.PlaneGeometry(w + .05, h + .05), new THREE.MeshBasicMaterial({ map: label.e || (label.e = edgeTex()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .28 })); e.position.set(u, v, .0485); group.add(e);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const s = mesh(new THREE.CylinderGeometry(.011, .011, .05, 12), STEEL, u + sx * (w / 2 - .03), v + sy * (h / 2 - .03), .025, group); s.rotation.x = Math.PI / 2; }
  return h;
}
function edgeTex() { const c = cv(256, 128), g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 253, 125); const gr = g.createLinearGradient(0, 0, 256, 128); gr.addColorStop(0, 'rgba(255,255,255,.3)'); gr.addColorStop(.25, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); return new THREE.CanvasTexture(c); }
function sheenTex() { const c = cv(256, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 256, 200); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(.3, 'rgba(255,255,255,.03)'); gr.addColorStop(.6, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
function haloTex(col = '255,235,215') { const c = cv(256, 256), g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, `rgba(${col},.9)`); gr.addColorStop(.4, `rgba(${col},.35)`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }
function plaque(group, u, v, w, lines, opt = {}) {              // a small printed sign: [text, px-height in m, font]
  const ppm = 640, mg = .05; let h = mg * 1.6; for (const l of lines) h += l[1] * 1.18; const c = cv(w * ppm, h * ppm), g = c.getContext('2d'); g.fillStyle = opt.bg || '#f4f4f1'; g.fillRect(0, 0, c.width, c.height);
  if (opt.border) { g.strokeStyle = opt.fg || '#111'; g.lineWidth = .012 * ppm; g.strokeRect(.02 * ppm, .02 * ppm, c.width - .04 * ppm, c.height - .04 * ppm); }
  let y = mg * .7; for (const [s, fs, font] of lines) { y += fs * 1.18; g.font = (font || '600 $px Corm').replace('$', (fs * ppm).toFixed(1)); g.textAlign = 'center'; g.fillStyle = opt.fg || '#15151a'; g.fillText(s, c.width / 2, (y - fs * .22) * ppm); }
  mesh(new THREE.BoxGeometry(w, h, .012), std(0xdddcd6, .9), u, v, (opt.z || 0) + .008, group);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex(c) })); p.position.set(u, v, (opt.z || 0) + .0145); group.add(p); return h;
}
// ---------- visitors: simple, faceless, human proportions ----------
const COATS = [0x8a6a44, 0x26324a, 0x4d5a3c, 0x6b2433, 0x55585e, 0xb9a98c, 0x2b2b2e, 0x7a4a2e], PANTS = [0x1c1e24, 0x2a2f3a, 0x3a3128, 0x15161a], SKIN = [0xc79a7b, 0x8d5f43, 0xe0b99b, 0x6b4630, 0xd7a886], HAIR = [0x1c1612, 0x3a2a1c, 0x77705f, 0x0f0f10, 0x5a3a22];
function person(x, z, ry, o = {}) {
  const i = o.i || 0, g = new THREE.Group(), s = o.s || 1, coat = std(COATS[i % 8], .85), pant = std(PANTS[i % 4], .8), skin = std(SKIN[i % 5], .7), hair = std(HAIR[i % 5], .9);
  const add = (geo, mat, px, py, pz, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
  const sit = o.pose === 'sit';
  if (sit) { for (const sx of [-.09, .09]) { add(new THREE.CylinderGeometry(.075, .07, .42, 12), pant, sx, .5, -.2, Math.PI / 2); add(new THREE.CylinderGeometry(.06, .055, .46, 12), pant, sx, .25, -.4); add(new THREE.BoxGeometry(.09, .06, .22), std(0x111111, .6), sx, .03, -.46); } }
  else for (const sx of [-.09, .09]) { add(new THREE.CylinderGeometry(.08, .06, .84, 12), pant, sx, .44, 0); add(new THREE.BoxGeometry(.09, .06, .24), std(0x111111, .6), sx, .03, -.04); }
  const T = new THREE.Group(); T.position.set(0, sit ? .5 : .84, 0); if (sit) { T.rotation.x = .28; T.rotation.z = .1; } g.add(T);                     // torso group: coat, shoulders, arms, head
  const ta = (geo, mat, px, py, pz, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); m.castShadow = true; T.add(m); return m; };
  const cm = ta(new THREE.CylinderGeometry(.165, sit ? .2 : .235, sit ? .58 : .74, 18), coat, 0, sit ? .3 : .2, 0); cm.scale.z = .62;
  const sh = ta(new THREE.SphereGeometry(.2, 18, 12), coat, 0, sit ? .58 : .56, 0); sh.scale.set(1.08, .42, .62);
  const sy = sit ? .56 : .54;
  if (o.pose === 'photo') { ta(new THREE.CapsuleGeometry(.05, .5, 4, 10), coat, -.235, sy - .27, 0, 0, -.08); const A2 = new THREE.Group(); A2.position.set(.215, sy, 0); A2.rotation.x = -1.35; T.add(A2); const up = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .3, 4, 10), coat); up.position.y = -.17; up.castShadow = true; A2.add(up);
    const fo = new THREE.Mesh(new THREE.CapsuleGeometry(.043, .26, 4, 10), coat); fo.position.set(-.06, -.36, -.12); fo.rotation.x = -.95; fo.rotation.z = -.3; fo.castShadow = true; A2.add(fo);
    const ph = new THREE.Group(); ph.position.set(.1, sy + .02, -.43); T.add(ph); const pb = new THREE.Mesh(new THREE.BoxGeometry(.085, .165, .012), std(0x0c0c0e, .4)); pb.castShadow = true; ph.add(pb);
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(.073, .15), new THREE.MeshBasicMaterial({ color: o.warm ? 0xffd9b8 : 0xb9c6d8 })); ps.position.z = .0065; ph.add(ps); const hd = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), skin); hd.position.set(.0, -.1, .0); ph.add(hd); }
  else for (const sx of [-1, 1]) ta(new THREE.CapsuleGeometry(.05, .5, 4, 10), coat, sx * .235, sy - .27, sit ? -.04 : 0, sit ? -.25 : 0, sx * .08);
  ta(new THREE.CylinderGeometry(.045, .05, .09, 10), skin, 0, sy + .1, 0);
  const HG = new THREE.Group(); HG.position.set(0, sy + .25, 0); if (sit) { HG.rotation.x = -.75; HG.rotation.z = .35; HG.position.set(.03, sy + .2, -.06); } else HG.rotation.x = o.pose === 'photo' ? -.08 : (o.look || 0); T.add(HG);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 16), skin); hm.scale.y = 1.14; hm.castShadow = true; HG.add(hm);
  const hr = new THREE.Mesh(new THREE.SphereGeometry(.112, 20, 14, 0, Math.PI * 2, 0, 1.75), hair); hr.position.set(0, .012, .014); hr.scale.y = 1.12; hr.castShadow = true; HG.add(hr);
  if (o.tote) { ta(new THREE.BoxGeometry(.3, .34, .07), std(0xd9cdb4, .95), -.33, -.12, 0); const st = ta(new THREE.BoxGeometry(.02, .62, .02), std(0xd9cdb4, .95), -.3, .33, 0, 0, .08); }
  g.scale.setScalar(s); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g;
}
// ---------- screens ----------
async function bmp(u) { const r = await fetch(u); if (!r.ok) throw new Error('img ' + u); return createImageBitmap(await r.blob()); }
function screen(w, h, t0, t1, draw) { const c = cv(w, h), s = { c, g: c.getContext('2d'), tex: tex(c), t0, t1, draw, w, h }; screens.push(s); return s; }
const pp = (i, n) => { i = ((i % (2 * n - 2)) + 2 * n - 2) % (2 * n - 2); return i < n ? i : 2 * n - 2 - i; };
async function seqDraw(s, name, n, i, loop) { const k = loop === 'pp' ? pp(i, n) : ((i % n) + n) % n; const b = await bmp(`frames/${name}/${String(k + 1).padStart(4, '0')}.jpg`); s.g.drawImage(b, 0, 0, s.w, s.h); b.close(); }
const stills = {};
function deadScreen(i, vert, t0, t1) {
  const w = vert ? 360 : 640, h = vert ? 640 : 360;
  const lab = (s, str, x, y, px, col = 'rgba(235,235,235,.9)', al = 'left', wt = 600) => { s.g.font = `${wt} ${px}px Mont`; s.g.textAlign = al; s.g.fillStyle = col; s.g.fillText(str, x, y); };
  const D = [
    (s, t) => { const g = s.g; g.drawImage(stills.d0, 0, 0, 640, 360); g.fillStyle = 'rgba(8,14,26,.5)'; g.fillRect(0, 0, 640, 360);                                       // buffering forever
      g.save(); g.translate(320, 168); g.rotate(t * 5.2); g.lineWidth = 11; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.arc(0, 0, 42, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, 42, 0, 1.5); g.stroke(); g.restore();
      lab(s, 'Buffering' + '.'.repeat(1 + Math.floor(t * 2) % 3), 320, 262, 30, '#fff', 'center'); lab(s, 'Final_v7.mov', 20, 340, 24, 'rgba(255,255,255,.7)'); },
    (s, t) => { const g = s.g, j = hash(Math.floor(t * 9)) > .78 ? 4 : 0; g.drawImage(stills.d1, -j, 0, 640, 360);                                                           // frozen mid "Hey guys"
      if (j) { g.drawImage(stills.d1, 0, 150, 640, 30, 14, 150, 640, 30); } g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 286, 640, 74); lab(s, 'Hey guys, so, um', 320, 322, 34, '#fff', 'center', 700);
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(24, 340, 592, 6); g.fillStyle = '#fff'; g.fillRect(24, 340, 16, 6); g.beginPath(); g.arc(40, 343, 8, 0, 7); g.fill(); lab(s, 'II', 40, 58, 44, 'rgba(255,255,255,.9)', 'center', 800); },
    (s, t) => { const g = s.g, gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, '#0c5d8c'); gr.addColorStop(.45, '#ff8a3c'); gr.addColorStop(.56, '#ffd27a'); gr.addColorStop(.57, '#0a5a66'); gr.addColorStop(1, '#042a3a'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360);   // over-filtered, gorgeous, static
      const rg = g.createRadialGradient(330, 196, 0, 330, 196, 190); rg.addColorStop(0, 'rgba(255,255,235,1)'); rg.addColorStop(.12, 'rgba(255,214,120,.85)'); rg.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = rg; g.fillRect(0, 0, 640, 360);
      g.globalCompositeOperation = 'lighter'; for (const [x, y, r, a] of [[210, 250, 26, .25], [150, 280, 44, .16], [450, 140, 16, .3], [520, 100, 34, .14]]) { g.fillStyle = `rgba(255,170,220,${a})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#000'; g.fillRect(0, 0, 640, 30); g.fillRect(0, 330, 640, 30); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(540, 44, 78, 40); lab(s, '4K', 579, 74, 26, '#fff', 'center', 800); },
    async (s, t) => { await seqDraw(s, 'd3', 51, Math.round(t * 10), 'pp'); const g = s.g; g.fillStyle = 'rgba(22,24,28,.22)'; g.fillRect(0, 0, 360, 640); g.fillStyle = 'rgba(0,0,0,.65)'; g.beginPath(); g.arc(180, 500, 60, 0, 7); g.fill(); g.fillStyle = '#eee';      // muted
      g.beginPath(); g.moveTo(148, 488); g.lineTo(164, 488); g.lineTo(186, 468); g.lineTo(186, 532); g.lineTo(164, 512); g.lineTo(148, 512); g.fill(); g.strokeStyle = '#E31737'; g.lineWidth = 7; g.beginPath(); g.moveTo(198, 484); g.lineTo(224, 516); g.moveTo(224, 484); g.lineTo(198, 516); g.stroke(); },
    (s, t) => { const g = s.g; g.fillStyle = '#2b2d31'; g.fillRect(0, 0, 640, 360); lab(s, 'CONTENT PLAN', 28, 44, 24, 'rgba(220,220,220,.75)'); for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) { const on = r === 0 && c === 2; g.fillStyle = on ? '#c9ccd2' : 'rgba(255,255,255,.07)'; g.fillRect(28 + c * 84, 64 + r * 70, 76, 62); if (on) { g.fillStyle = '#2b2d31'; g.beginPath(); g.moveTo(56 + c * 84, 80); g.lineTo(56 + c * 84, 110); g.lineTo(82 + c * 84, 95); g.fill(); } } }];
  return screen(w, h, t0, t1, D[i]);
}
function markScreen(s, t) {
  const g = s.g, d = t - C.LIT; g.fillStyle = '#0a0a0c'; g.fillRect(0, 0, 640, 360); const gr = g.createLinearGradient(0, 0, 640, 360); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.4, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360);
  if (d < 0) return; const fl = d < .35 ? [1, .2, .9, .4, 1, 1, .7, 1, 1, 1, 1][Math.floor(d * 30)] : 1, pulse = 1 + .03 * Math.exp(-((d % (2 * C.BEAT)) * 5));
  g.fillStyle = `rgba(227,23,55,${fl})`; g.fillRect(0, 0, 640, 360); const rg = g.createRadialGradient(320, 180, 20, 320, 180, 380); rg.addColorStop(0, 'rgba(255,90,110,.55)'); rg.addColorStop(1, 'rgba(120,0,20,.35)'); g.fillStyle = rg; g.globalAlpha = fl; g.fillRect(0, 0, 640, 360);
  g.save(); g.translate(320, 180); const sc = 2.1 * pulse * (0.8 + .2 * eo(d / .3)); g.scale(sc, sc); g.translate(-50, -50); g.fillStyle = '#fff'; g.fill(PM, 'evenodd'); g.fillStyle = '#0B0B0D'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); g.globalAlpha = 1;
}
function ticketCanvas() {                                      // ticket stub end card
  const c = cv(2200, 980), g = c.getContext('2d'), w = 2200, h = 980; g.clearRect(0, 0, w, h); g.fillStyle = '#f6efe0'; g.beginPath(); g.roundRect(0, 0, w, h, 46); g.fill();
  g.globalCompositeOperation = 'destination-out'; for (const y of [0, h]) { g.beginPath(); g.arc(470, y, 46, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
  g.setLineDash([22, 18]); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 5; g.beginPath(); g.moveTo(470, 60); g.lineTo(470, h - 60); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#111'; g.lineWidth = 6; g.beginPath(); g.roundRect(36, 36, w - 72, h - 72, 26); g.stroke();
  g.save(); g.translate(250, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillStyle = '#E31737'; g.font = '800 118px Mont'; g.letterSpacing = '6px'; g.fillText('ADMIT ONE', 0, 10); g.font = '600 56px Mont'; g.fillStyle = '#111'; g.letterSpacing = '6px'; g.fillText('No. 000001', 0, 120); g.restore(); g.letterSpacing = '0px';
  g.textAlign = 'left'; g.fillStyle = '#111'; g.font = '600 70px Corm'; g.letterSpacing = '10px'; g.fillText('THE NEW WING', 560, 150); g.letterSpacing = '0px';
  g.font = 'italic 600 200px Corm'; g.fillText('Your next video', 552, 370);
  g.fillStyle = '#E31737'; g.beginPath(); g.roundRect(552, 470, 1560, 250, 30); g.fill(); g.fillStyle = '#fff'; g.font = '800 122px Mont'; g.textAlign = 'center'; g.fillText('powerstudios.online', 1332, 640);
  g.fillStyle = '#111'; g.font = '600 92px Corm'; g.textAlign = 'left'; g.fillText('First edit in 24 hours.', 556, 860);
  g.save(); g.translate(1900, 80); g.scale(2.0, 2.0); g.fillStyle = '#111'; g.fill(PM, 'evenodd'); g.fillStyle = '#E31737'; g.beginPath(); g.arc(82, 82, 9, 0, 7); g.fill(); g.restore(); return c;
}
function cone(from, to, r, col, op) {                           // a track light's beam in the gallery haze
  const d = to.clone().sub(from), len = d.length(), geo = new THREE.ConeGeometry(r, len, 28, 1, true); geo.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, map: cone.t || (cone.t = (() => { const c = cv(4, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })()), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.copy(from); m.quaternion.setFromUnitVectors(V3(0, -1, 0), d.normalize()); scene.add(m); NOCOC.push(m);
  const can = mesh(new THREE.CylinderGeometry(.055, .075, .2, 16), FRAME_M, from.x, from.y, from.z); can.quaternion.copy(m.quaternion); can.castShadow = false; return m;
}
// ---------- build ----------
async function boot() {
  C = await (await fetch('cues.json')).json();
  await Promise.all(['600 20px Corm', 'italic 600 20px Corm', '500 20px Corm', 'italic 500 20px Corm', '800 20px Mont', '700 20px Mont', '600 20px Mont'].map(f => document.fonts.load(f)));
  out = document.getElementById('c'); ox = out.getContext('2d'); GLc = cv(W, H); SHc = cv(W, H); shx = SHc.getContext('2d'); MK = cv(W / 2, H / 2); mkx = MK.getContext('2d'); BL = cv(W / 2, H / 2); blx = BL.getContext('2d'); bloomC = cv(W / 4, H / 4); bx = bloomC.getContext('2d'); grainC = cv(640, 360); gx2 = grainC.getContext('2d');
  stills.d0 = await bmp('frames/d0/0001.jpg'); stills.d1 = await bmp('frames/d1/0001.jpg');
  renderer = new THREE.WebGLRenderer({ canvas: GLc, antialias: true, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: true }); renderer.setSize(W, H, false); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(40, W / H, .1, 120);
  FRAME_M = std(0x0d0d0f, .5, .15); BRASS = std(0xb08a45, .3, .85); STEEL = std(0xb8bcc0, .3, .8); OAK = std(0x2b241f, .6);
  // light: ambient + one shadow-casting key for the hall (track lights aimed at the wall) + one shadow-casting point for the wing
  L.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.15); scene.add(L.hemi);
  L.key = new THREE.DirectionalLight(0xf4f7ff, 1.5); L.key.position.set(8.6, 6.2, 4.4); L.key.target.position.set(7, 0, -.6); L.key.castShadow = true; L.key.shadow.mapSize.set(4096, 2048); { const s = L.key.shadow.camera; s.left = -16.5; s.right = 16.5; s.top = 5.5; s.bottom = -5.5; s.near = .5; s.far = 16; } L.key.shadow.bias = -.0008; L.key.shadow.normalBias = .02; L.key.shadow.radius = 6; scene.add(L.key); scene.add(L.key.target);
  L.wing = new THREE.PointLight(0xffe2bd, 9, 16, 1.6); L.wing.position.set(WCX, 3.45, WCZ); L.wing.castShadow = true; L.wing.shadow.mapSize.set(1024, 1024); L.wing.shadow.bias = -.002; L.wing.shadow.radius = 5; scene.add(L.wing);
  L.red = new THREE.PointLight(0xff2a3a, 0, 9, 1.5); L.red.position.set(ENDX + .2, 1.5, 3); scene.add(L.red);
  // ---- floor: polished concrete with a true planar reflection, plus a shadow catcher ----
  const FL = cv(2500, 600), fg = FL.getContext('2d'), fX = x => (x + 10) * 50, fZ = z => (z + 3) * 50; fg.fillStyle = '#5d6064'; fg.fillRect(0, 0, 2500, 600);
  const fpool = (x, z, r, a, c) => { const gr = fg.createRadialGradient(fX(x), fZ(z), 0, fX(x), fZ(z), r * 50); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); fg.globalCompositeOperation = 'screen'; fg.fillStyle = gr; fg.fillRect(fX(x - r), fZ(z - r), r * 100, r * 100); fg.globalCompositeOperation = 'source-over'; };
  for (let i = -1; i < 5; i++) fpool(4 * i - .2, 1.3, 2.3, .5, '225,232,242');
  fg.fillStyle = 'rgba(150,120,80,.25)'; fg.fillRect(fX(ENDX), 0, 2500, 600);
  for (let k = 0; k < 8; k++) fpool(WCX + 3.6 * Math.cos(k * 45 * RAD), WCZ + 3.6 * Math.sin(k * 45 * RAD), 2.6, .62, '255,226,180'); fpool(WCX, WCZ, 3, .35, '255,226,180');
  fg.strokeStyle = 'rgba(0,0,0,.22)'; fg.lineWidth = 1.5; for (let x = -10; x < 40; x += 3) { fg.beginPath(); fg.moveTo(fX(x), 0); fg.lineTo(fX(x), 600); fg.stroke(); } for (const z of [0, 3.5, 7]) { fg.beginPath(); fg.moveTo(0, fZ(z)); fg.lineTo(2500, fZ(z)); fg.stroke(); }
  const DT = cv(512, 512), dg = DT.getContext('2d'), id = dg.createImageData(512, 512); let sd = 7; for (let i = 0; i < id.data.length; i += 4) { sd = (sd * 16807) % 2147483647; const v = 150 + (sd % 90); id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } dg.putImageData(id, 0, 0); dg.filter = 'blur(6px)'; dg.globalAlpha = .55; dg.drawImage(DT, 0, 0); dg.filter = 'none'; dg.globalAlpha = 1;
  const dt = new THREE.CanvasTexture(DT); dt.wrapS = dt.wrapT = THREE.RepeatWrapping;
  const shader = { name: 'Floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tFloor: { value: null }, tDetail: { value: null }, red: { value: 0 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; void main(){ vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tFloor; uniform sampler2D tDetail; uniform float red; varying vec4 vUv; varying vec3 vW;
      void main(){ vec2 uv = vUv.xy / vUv.w; vec3 V = normalize(cameraPosition - vW); float fres = pow(1.0 - max(V.y, 0.0), 2.5);
        vec2 px = vec2(1.0 / 960.0, 1.0 / 540.0) * 1.7; vec3 r = vec3(0.0); float ws = 0.0;
        for (int i = -2; i <= 2; i++) for (int j = -1; j <= 1; j++) { float w = exp(-float(i * i + j * j) * 0.3); r += texture2D(tDiffuse, uv + vec2(float(i), float(j) * 2.2) * px).rgb * w; ws += w; }
        r /= ws; float d = texture2D(tDetail, vW.xz * 0.31).r; vec3 base = texture2D(tFloor, vec2((vW.x + 10.0) / 50.0, 1.0 - (vW.z + 3.0) / 12.0)).rgb * (0.72 + 0.5 * d);
        float dr = length(vW.xz - vec2(${(ENDX - .3).toFixed(1)}, 3.0)); base += red * vec3(0.55, 0.02, 0.04) * exp(-dr * dr / 7.0) * smoothstep(${(ENDX + 1.2).toFixed(1)}, ${(ENDX - .2).toFixed(1)}, vW.x);
        float k = mix(0.22, 0.75, fres) * (0.85 + 0.3 * d); gl_FragColor = vec4(base * (1.0 - 0.45 * k) + r * k, 1.0);
        #include <colorspace_fragment>
      }` };
  floor = new Reflector(new THREE.PlaneGeometry(60, 16), { textureWidth: 960, textureHeight: 540, shader, clipBias: .003 }); floor.rotation.x = -Math.PI / 2; floor.position.set(15, 0, 3); scene.add(floor);
  floor.material.uniforms.tFloor.value = tex(FL); floor.material.uniforms.tDetail.value = dt; O.refl = floor.onBeforeRender;
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(60, 16), new THREE.ShadowMaterial({ opacity: .42 })); sc.rotation.x = -Math.PI / 2; sc.position.set(15, .003, 3); sc.receiveShadow = true; scene.add(sc);
  // ---- the hall ----
  const EX = [
    [['Untitled (Final_v7)', 't'], ['b. Monday, d. Monday', 'm'], ['Never edited.', 'c']],
    [['The Long Intro', 't'], ['Forty seconds of hello.', 'c']],
    [['Beautiful, Empty', 't'], ['4K, colour, transitions.', 'm'], ['Said nothing.', 'c']],
    [['No Captions', 't'], ['Muted feed.', 'm'], ['Nobody heard a word.', 'c']],
    [['Posted Once', 't'], ['A single upload.', 'm'], ['No plan followed.', 'c']]];
  const S0 = i => C.A0 + C.G + C.P * i;
  for (let i = -2; i <= 5; i++) {
    const hi = i === -1, P = panel(4, CH, hi ? 512 : 256), G = grp(4 * i, 0, 0); paintWall(P, false);
    if (hi) { pool(P, 0, 2.0, 2.6, 1.9, .9); engrave(P, 'THE MUSEUM OF', 0, 2.2, .30, '600 $px Corm', .09); engrave(P, 'DEAD VIDEOS', 0, 1.7, .46, '600 $px Corm', .06); P.g.fillStyle = '#6f7379'; P.g.fillRect(P.X(-.35), P.Y(1.42), .7 * P.ppm, .008 * P.ppm); engrave(P, 'Permanent collection', 0, 1.08, .2, 'italic 500 $px Corm', .02);
      cone(V3(-4, CH - .12, 2.3), V3(-4, 1.9, 0), 1.5, 0xdfe8f5, .05);
      plaque(G, 1.5, .78, 1.0, [['Audio guide:', .13, '500 $px Corm'], ['silence.', .2, 'italic 600 $px Corm']], { border: true }); }
    if (i >= 0 && i < 5) { const vert = i === 3, fw = vert ? .66 : 1.3, fh = vert ? 1.17 : 1.3 * 9 / 16, fu = vert ? -1.2 : -.97, fv = 1.62;
      pool(P, fu + .5, 2.05, 2.0, 1.8, .85); ao(P, fu, fv, fw + .12, fh + .12); ao(P, .55, 1.6, 1.3, .6, .12);
      frame(G, fu, fv, fw, fh, deadScreen(i, vert, S0(i) - 5, S0(i) + 5.2)); label(G, .55, 1.6, 1.3, EX[i]);
      cone(V3(4 * i + fu + .3, CH - .12, 2.2), V3(4 * i + fu + .3, 1.75, 0), 1.25, 0xdfe8f5, .055); }
    wallMesh(P, G);
  }
  { const P = panel(36, CH, 64), G = grp(6, 7, Math.PI); paintWall(P, false); for (let x = -16; x <= 16; x += 4) pool(P, x, 2.2, 1.8, 1.8, .5); wallMesh(P, G); }
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(40, 7), new THREE.MeshBasicMaterial({ color: 0x6f7175 })); c.rotation.x = Math.PI / 2; c.position.set(6, CH, 3.5); scene.add(c); const tr = new THREE.Mesh(new THREE.BoxGeometry(34, .05, .06), FRAME_M); tr.position.set(5, CH - .05, 2.25); scene.add(tr); }
  // hall props (the jokes)
  { const G = grp(0, 0, 0);                                                                                      // an empty frame, still rendering
    mesh(new THREE.BoxGeometry(.62, .5, .07), FRAME_M, 1.6, 1.7, .035, G); const cvs = new THREE.Mesh(new THREE.PlaneGeometry(.52, .4), new THREE.MeshBasicMaterial({ color: 0xcfd0cc })); cvs.position.set(1.6, 1.7, .071); G.add(cvs);
    const g2 = new THREE.Group(); g2.position.set(1.6, 1.24, .0); g2.rotation.z = -.05; G.add(g2); plaque(g2, -.03, 0, .68, [['STILL', .11, '800 $px Mont'], ['RENDERING', .11, '800 $px Mont']], { bg: '#FFD400', fg: '#111', border: true, z: .01 }); }
  { mesh(new THREE.BoxGeometry(1.7, .07, .46), OAK, 3.2, .45, .95); for (const dx of [-.7, .7]) mesh(new THREE.BoxGeometry(.07, .42, .42), OAK, 3.2 + dx, .21, .95); person(3.1, 1.0, 0, { pose: 'sit', i: 4 }); }             // asleep in front of The Long Intro
  { const xs = [6.55, 7.95], z = .9; for (const x of xs) { mesh(new THREE.CylinderGeometry(.022, .022, 1.02, 14), BRASS, x, .51, z); mesh(new THREE.CylinderGeometry(.15, .17, .03, 24), BRASS, x, .015, z); mesh(new THREE.SphereGeometry(.04, 16, 12), BRASS, x, 1.04, z); }
    const pts = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(V3(lerp(xs[0], xs[1], u), 1.0 - .1 * Math.sin(Math.PI * u), z)); } mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .017, 8), std(0x7c1226, .7), 0, 0, 0);
    const G = grp(7.25, z + .03, 0); plaque(G, 0, .9, .62, [['Do not', .11, 'italic 600 $px Corm'], ['resuscitate', .11, 'italic 600 $px Corm']], { border: true });
    const ch = new THREE.Group(); ch.position.set(9.32, 0, .55); ch.rotation.y = -.45; scene.add(ch); const CW = std(0x7a5c3c, .6); mesh(new THREE.BoxGeometry(.42, .04, .42), CW, 0, .46, 0, ch); mesh(new THREE.BoxGeometry(.42, .14, .03), CW, 0, .93, -.19, ch); for (const x of [-.18, .18]) mesh(new THREE.BoxGeometry(.04, 1.0, .04), CW, x, .5, -.19, ch); for (const x of [-.18, .18]) mesh(new THREE.BoxGeometry(.04, .46, .04), CW, x, .23, .18, ch); }
  { const G = grp(12, 0, 0); mesh(new THREE.BoxGeometry(.5, .95, .4), std(0xe6e6e2, .9), 1.62, .475, .3, G); const ac = new THREE.Mesh(new THREE.BoxGeometry(.4, .34, .3), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .2 })); ac.position.set(1.62, 1.12, .3); G.add(ac);
    mesh(new THREE.BoxGeometry(.2, .012, .1), std(0x222222, .5), 1.62, 1.3, .3, G); plaque(G, 1.56, 2.02, .7, [['Suggested', .12, '500 $px Corm'], ['donation:', .12, '500 $px Corm'], ['one like.', .155, 'italic 600 $px Corm']], { border: true }); }
  { const G = grp(16, 0, 0), px2 = 1.5, pz = .45; mesh(new THREE.BoxGeometry(.6, .92, .5), std(0xe6e6e2, .9), px2, .46, pz, G);                    // vitrine: one dusty ring light
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.58, .56, .48), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .16 })); gl.position.set(px2, 1.2, pz); G.add(gl);
    const ge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.58, .56, .48)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5 })); ge.position.copy(gl.position); G.add(ge);
    const dust = std(0x8f8c84, 1); mesh(new THREE.TorusGeometry(.15, .022, 10, 40), dust, px2, 1.25, pz, G); mesh(new THREE.CylinderGeometry(.012, .012, .2, 8), dust, px2, 1.02, pz, G); mesh(new THREE.CylinderGeometry(.09, .1, .02, 16), dust, px2, .93, pz, G);
    plaque(G, 1.48, 2.3, .84, [["Artist's tools", .135, 'italic 600 $px Corm'], ['(unused strategy', .1, '500 $px Corm'], ['not pictured)', .1, '500 $px Corm']], { border: true }); }
  person(2.1, 1.0, .3, { i: 1, tote: true }); const wk = person(13.8, 1.25, Math.PI / 2, { i: 2 }); 
  // end wall: the door to the NEW WING
  { const P = panel(7, CH, 256), G = grp(ENDX, 3.5, -Math.PI / 2); paintWall(P, false); pool(P, -.5, 2.6, 2.6, 2.2, .6, true);
    P.g.fillStyle = '#1a1a1c'; P.g.fillRect(P.X(-1.47), P.Y(2.42), 1.94 * P.ppm, 2.42 * P.ppm); P.g.clearRect(P.X(-1.4), P.Y(2.35), 1.8 * P.ppm, 2.35 * P.ppm + 2);
    P.g.fillStyle = '#E31737'; P.g.beginPath(); P.g.arc(P.X(-.5), P.Y(3.3), .1 * P.ppm, 0, 7); P.g.fill();
    P.g.font = `600 ${.4 * P.ppm}px Corm`; P.g.textAlign = 'center'; P.g.letterSpacing = (.06 * P.ppm) + 'px'; P.g.fillStyle = '#17171a'; P.g.fillText('NEW WING', P.X(-.5) + .03 * P.ppm, P.Y(2.64)); P.g.letterSpacing = '0px';
    const wm = wallMesh(P, G, 0, true); wm.castShadow = true;
    plaque(G, 1.7, 1.75, 1.75, [['GIFT SHOP  →', .12, '700 $px Mont'], ['Exit through', .2, 'italic 600 $px Corm'], ['the comments.', .2, 'italic 600 $px Corm']], { border: true });
    const jm = new THREE.MeshStandardMaterial({ color: 0xb09a7c, roughness: 1 }); for (const z of [2.1, 3.9]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.35), jm); j.position.set(ENDX + .5, 1.175, z); j.rotation.y = z < 3 ? 0 : Math.PI; scene.add(j); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.8), jm); top.rotation.x = Math.PI / 2; top.position.set(ENDX + .5, 2.35, 3); scene.add(top);
    O.glow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.4), new THREE.MeshBasicMaterial({ map: haloTex('255,40,60'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); O.glow.position.set(-.5, 1.5, .02); G.add(O.glow);
    O.beam = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.35), new THREE.MeshBasicMaterial({ color: 0xff2238, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); O.beam.position.set(ENDX + .9, 1.175, 3); O.beam.rotation.y = -Math.PI / 2; scene.add(O.beam); NOCOC.push(O.glow, O.beam); }
  // ---- the POWER wing ----
  const WING = [
    { main: ['lc', 146, 0], second: ['lk', 360, 'v'], pl: [['Same footage.', 't'], ['Edited by POWER.', 'm'], ['Status: still being watched.', 's']] },
    { main: ['re', 360, 0], second: ['sb', 220, 'v'], pl: [['The First Line, Rewritten.', 't'], ['Status: nobody scrolled.', 's']] },
    { main: ['il', 57, 'pp'], second: null, pl: [['Captioned, Cut, Scored.', 't'], ['Status: alive.', 's']] },
    { main: ['bt', 196, 'pp'], second: null, pl: [['Unskippable.', 't'], ['POWER, 2026.', 'm'], ['On loan to your audience.', 'c']] }];
  for (let k = 0; k < 8; k++) {
    const a = k * 45 * RAD, G = grp(WCX + AP * Math.cos(a), WCZ + AP * Math.sin(a), Math.atan2(-Math.cos(a), -Math.sin(a))), hi = k === 5, P = panel(SIDE + .02, CH, 256); paintWall(P, true);
    const fromC = V3(WCX + 2.6 * Math.cos(a), CH - .12, WCZ + 2.6 * Math.sin(a)), toW = V3(WCX + AP * Math.cos(a), 1.8, WCZ + AP * Math.sin(a));
    if (k < 4) { const d = WING[k], two = !!d.second, mw = two ? 1.3 : 1.42, mu = two ? -1.06 : -.86, mh = mw * 9 / 16; pool(P, -.5, 2.1, 2.3, 1.9, .9, true); pool(P, 1.0, 1.9, 1.3, 1.3, .5, true); ao(P, mu, 1.62, mw + .12, mh + .12);
      const t0 = C.DOOR - .5, t1 = (k < 3 ? C.A[k + 1] : C.D) + 1.2;
      frame(G, mu, 1.62, mw, mh, screen(800, 450, t0, t1, async (s, t) => seqDraw(s, d.main[0], d.main[1], Math.round((t - C.DOOR + 1) * 30), d.main[2])));
      if (two) { ao(P, -.02, 1.62, .58, .94); frame(G, -.02, 1.62, .46, .46 * 16 / 9, screen(360, 640, t0, t1, async (s, t) => seqDraw(s, d.second[0], d.second[1], Math.round((t - C.DOOR + 1) * 30), d.second[0] === 'sb' ? 'pp' : 0))); }
      const pu = two ? 1.02 : .98; ao(P, pu, 1.6, 1.25, .6, .12); label(G, pu, 1.6, 1.22, d.pl, true, .86); cone(fromC, toW, 1.35, 0xffe6c4, .06); }
    else if (hi) { pool(P, 0, 2.0, 2.4, 2.0, .9, true); ao(P, -.62, 1.62, 1.42, 1.3 * 9 / 16 + .12);
      frame(G, -.62, 1.62, 1.3, 1.3 * 9 / 16, screen(640, 360, C.A[3], C.D + 1, (s, t) => markScreen(s, t))); label(G, .8, 1.62, 1.12, [['Your next video.', 't'], ['Reserved.', 's']], true, .86);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), new THREE.MeshBasicMaterial({ map: haloTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); halo.position.set(-.62, 1.62, .012); G.add(halo); NOCOC.push(halo);
      dyn.push(t => { halo.material.opacity = .5 * eo((t - C.LIT) / .5) * (1 + .12 * Math.sin((t - C.LIT) * 13.4)); }); cone(fromC, toW, 1.35, 0xffe6c4, .06); }
    else { pool(P, 0, 2.1, 2.0, 1.8, .7, true); }
    if (k === 4) { P.g.fillStyle = '#1a1a1c'; P.g.fillRect(P.X(-.97), P.Y(2.42), 1.94 * P.ppm, 2.42 * P.ppm); P.g.clearRect(P.X(-.9), P.Y(2.35), 1.8 * P.ppm, 2.35 * P.ppm + 2); }
    const wm = wallMesh(P, G, 0, k === 4); if (k === 4) wm.castShadow = true;
  }
  { const c = new THREE.Mesh(new THREE.CircleGeometry(5.6, 8), new THREE.MeshBasicMaterial({ color: 0x9c886c })); c.rotation.x = Math.PI / 2; c.rotation.z = 22.5 * RAD; c.position.set(WCX, CH, WCZ); scene.add(c); }
  // the crowd: gathered at the screens, phones up. [wall, u along the wall, distance from the wall, pose, tote]
  const CROWD = [[0, -2.0, 1.25, 'photo'], [0, 2.02, 1.1, ''], [0, -1.05, 2.05, 'photo'], [0, 1.6, 2.2, 'photo', 1], [1, -2.0, 1.2, ''], [1, 2.0, 1.3, 'photo'], [1, -1.0, 2.1, 'photo'], [1, 1.75, 2.15, '', 1],
    [2, -2.0, 1.25, 'photo'], [2, 2.0, 1.15, ''], [2, -.95, 2.1, 'photo'], [3, -2.0, 1.2, 'photo', 1], [3, 2.0, 1.3, ''], [3, -.98, 2.08, 'photo'], [5, -2.0, 1.3, ''], [5, -1.2, 2.3, 'photo'], [0, .2, 3.3, ''], [2, .5, 3.4, '', 1]];
  CROWD.forEach(([k, u, d, pose, tote], i) => { const a = k * 45 * RAD, nx = Math.cos(a), nz = Math.sin(a), rx = -Math.sin(a), rz = Math.cos(a); person(WCX + (AP - d) * nx + rx * u, WCZ + (AP - d) * nz + rz * u, Math.atan2(-nx, -nz) + (hash(i) - .5) * .5, { i: i + 3, pose, tote, warm: true, s: .94 + .1 * hash(i * 3.3) }); });
  // the ticket (end card): slides up in front of the lens
  const tc = ticketCanvas(); O.ticket = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1 * 980 / 2200), new THREE.MeshBasicMaterial({ map: tex(tc), transparent: true, alphaTest: .5, side: THREE.DoubleSide })); O.ticket.visible = false; scene.add(O.ticket);
  cocRT = new THREE.WebGLRenderTarget(W / 2, H / 2); cocBuf = new Uint8Array(W / 2 * H / 2 * 4); cocC = cv(W / 2, H / 2); cocX = cocC.getContext('2d');
  cocMat = new THREE.ShaderMaterial({ uniforms: { focus: { value: 1 }, range: { value: 1 } }, blending: THREE.NoBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vZ; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float focus; uniform float range; varying float vZ; void main(){ float a = clamp((abs(vZ - focus) - 0.1 * focus) / range, 0.0, 1.0); gl_FragColor = vec4(a, a, a, a); }' });
  return 1;
}
// ---------- one frame ----------
async function frame1(t, q) {
  await Promise.all(screens.filter(s => t >= s.t0 && t <= s.t1).map(async s => { await s.draw(s, t); s.tex.needsUpdate = true; }));
  for (const f of dyn) f(t);
  const p = cam(t), d = V3(Math.cos(p.yaw * RAD) * Math.cos(p.pitch * RAD), Math.sin(p.pitch * RAD), Math.sin(p.yaw * RAD) * Math.cos(p.pitch * RAD)), cp = V3(p.x, p.y, p.z);
  camera.position.copy(cp); camera.lookAt(cp.clone().add(d)); camera.updateMatrixWorld();
  // the door event: red light swells out of the new wing while the camera holds on the sign
  const hd = cl((t - C.DOOR - C.TURN * .5) / (C.HOLD + C.TURN * .5)), red = t < C.TC + .6 ? (.25 + .75 * hd * hd) * sm((t - C.DOOR) / .6) * (1 + .12 * Math.sin(t * 9)) * (1 - sm((t - C.TC + .15) / .3)) : 0;
  L.red.intensity = 26 * red; O.glow.material.opacity = .5 * red; O.beam.material.opacity = .32 * red; floor.material.uniforms.red.value = red;
  // ticket
  let focus = p.focus, range = p.range;
  if (t >= C.TICK - .05) { const u = eo((t - C.TICK) / .5), right = V3(-d.z, 0, d.x), pos = cp.clone().add(d.clone().multiplyScalar(1.02)).add(V3(0, lerp(-.95, -.02, u), 0)).add(right.multiplyScalar(lerp(.25, 0, u))); O.ticket.visible = true; O.ticket.position.copy(pos); O.ticket.lookAt(cp.clone().add(V3(0, -.02, 0))); O.ticket.rotateZ(lerp(-.5, -.035, u) + .008 * Math.sin(t * 2)); O.ticket.rotateX(lerp(-.6, 0, u)); focus = lerp(focus, 1.02, u); range = lerp(range, .9, u); } else O.ticket.visible = false;
  const gl = renderer.getContext();
  if (!O.shadowsDone) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true; O.shadowsDone = 1; }      // the scene is static: shadow maps are rendered once per page
  scene.overrideMaterial = null; floor.onBeforeRender = O.refl; renderer.setClearColor(0x0c0c0d, 1); renderer.render(scene, camera); gl.finish(); shx.globalCompositeOperation = 'copy'; shx.drawImage(GLc, 0, 0);
  cocMat.uniforms.focus.value = focus; cocMat.uniforms.range.value = range; for (const m of NOCOC) { m.userData.v = m.visible; m.visible = false; } scene.overrideMaterial = cocMat; floor.onBeforeRender = () => {}; renderer.setClearColor(0xffffff, 1); renderer.setRenderTarget(cocRT); renderer.render(scene, camera); renderer.readRenderTargetPixels(cocRT, 0, 0, W / 2, H / 2, cocBuf); renderer.setRenderTarget(null); scene.overrideMaterial = null; floor.onBeforeRender = O.refl; for (const m of NOCOC) m.visible = m.userData.v;
  cocX.putImageData(new ImageData(new Uint8ClampedArray(cocBuf.buffer), W / 2, H / 2), 0, 0); mkx.globalCompositeOperation = 'copy'; mkx.filter = 'blur(3px)'; mkx.setTransform(1, 0, 0, -1, 0, H / 2); mkx.drawImage(cocC, 0, 0); mkx.setTransform(1, 0, 0, 1, 0, 0); mkx.filter = 'none';
  blx.globalCompositeOperation = 'copy'; blx.filter = 'blur(6px)'; blx.drawImage(SHc, 0, 0, W / 2, H / 2); blx.filter = 'none'; blx.globalCompositeOperation = 'destination-in'; blx.drawImage(MK, 0, 0);
  // grade (the dead wing is drained, colour returns at the door) + bloom + grain
  const warm = sm((t - C.DOOR - .1) / 1.2), c = ox; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.filter = `saturate(${lerp(.62, 1.12, warm).toFixed(3)}) contrast(${lerp(1.05, 1.08, warm).toFixed(3)}) brightness(${lerp(.98, 1.03, warm).toFixed(3)})`; c.drawImage(SHc, 0, 0); c.drawImage(BL, 0, 0, W, H); c.filter = 'none';
  bx.filter = 'blur(10px) brightness(1.1)'; bx.drawImage(out, 0, 0, W / 4, H / 4); bx.filter = 'none'; c.globalCompositeOperation = 'screen'; c.globalAlpha = lerp(.12, .07, warm); c.drawImage(bloomC, 0, 0, W, H); c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over'; const vg = c.createRadialGradient(960, 540, 560, 960, 540, 1230); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(8,6,4,${lerp(.5, .36, warm)})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  if (t > C.TC - .12 && t < C.TC + .35) { const u = Math.abs(t - C.TC) / .35; c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,70,80,${.22 * (1 - u)})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  const id = gx2.createImageData(640, 360), dd = id.data; let s = (Math.round(t * 30) * 7919 + 13) % 2147483647; for (let i = 0; i < dd.length; i += 4) { s = (s * 48271) % 2147483647; const v = s & 255; dd[i] = dd[i + 1] = dd[i + 2] = v; dd[i + 3] = 255; } gx2.putImageData(id, 0, 0);
  c.globalCompositeOperation = 'overlay'; c.globalAlpha = .07; c.drawImage(grainC, 0, 0, W, H); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  const fi = t < .4 ? 1 - sm(t / .4) : t > C.D - .35 ? sm((t - (C.D - .35)) / .3) : 0; if (fi > 0) { c.fillStyle = `rgba(0,0,0,${fi})`; c.fillRect(0, 0, W, H); }
  return out.toDataURL('image/jpeg', q || .93);
}
window.boot = boot; window.frame = frame1;
