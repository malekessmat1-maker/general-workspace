// POWER "THREE SECONDS": the film. One Three.js scene, shots selected by time; every pose is a pure function of t.
import * as THREE from "three";
import { Stage, Mirror, makeEnv } from "./stage.js";
import { hourglass, hgRadius, frameInstances, phone, display, textGeo, font, shapePoints, pmark, chromeMat, blackMat, screenMat } from "./models.js";
import { SeqTex, imgTex } from "./media.js";

const P3 = window.P3;
const { clamp, lerp, prog, smooth, smoother, E, track } = P3;
const V = P3.V;
const cue = P3.cue;
const D2R = Math.PI / 180;

export async function buildFilm(canvas, media) {
  const st = new Stage(canvas, P3.W, P3.H);
  const { scene, camera, renderer } = st;
  const env = makeEnv(renderer);
  scene.environment = env;
  scene.environmentIntensity = 1;
  scene.userData.clear = 0x000000;

  // ---------- cues ----------
  const T = {
    vo: cue("vo_start"), three: cue("three_hook"), thats: cue("thats"), scroll: cue("scroll"),
    one: cue("one"), two: cue("two"), threeC: cue("three_count"), gone: cue("gone"), unless: cue("unless"),
    its: cue("its"), hold: cue("hold"), at: cue("at_power"), editing: cue("editing"), hooks: cue("hooks"), motion: cue("motion"),
    moves: cue("moves"), growth: cue("growth"), compounds: cue("compounds"), for: cue("for"), creators: cue("creators"),
    streamers: cue("streamers"), brands: cue("brands"), stop: cue("stop"), power: cue("power_end"), now: cue("now"),
    domain: cue("domain"), dur: cue("duration"),
  };
  T.asm = T.its + 0.17;            // frames rush together
  T.shat = T.at - 0.3;             // P shatters into the montage
  T.c2 = T.streamers - 0.07;
  T.c3 = T.brands - 0.06;
  T.back = T.stop - 0.13;          // cut back to the hourglass
  T.end = T.power - 0.31;          // end card
  P3.T = T;

  // ---------- lights ----------
  const key = new THREE.SpotLight(0xfff1e2, 60, 0, 0.42, 0.65, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.shadow.camera.near = 1; key.shadow.camera.far = 60;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 3.0);
  scene.add(rim, rim.target);
  const redL = new THREE.PointLight(P3.RED, 0, 14, 1.2);
  scene.add(redL);
  const fill = new THREE.HemisphereLight(0x1a1d24, 0x000000, 0.4);
  scene.add(fill);
  [key, rim, redL, fill].forEach((l) => l.layers.enableAll());

  // ---------- floor (planar mirror) + shadow catcher ----------
  const mir = new Mirror(400, V ? [540, 960] : [960, 540], { color: 0x060607, strength: 0.6, blur: 1.6 });
  scene.add(mir.mesh);
  st.mirrors.push(mir);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.55 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.receiveShadow = true;
  shadow.layers.enable(4);
  scene.add(shadow);

  // ---------- atlas + hourglass + sand ----------
  const atlas = imgTex(media.atlas);
  atlas.generateMipmaps = true;
  const HG = hourglass(null);
  scene.add(HG.group);
  const NS = 3000;
  const sand = frameInstances(NS, atlas, { w: 0.058, h: 0.033, glow: 1.35 });
  HG.group.add(sand);
  const rs = P3.rng(11);
  const sampleIn = (y0, y1, m) => { for (;;) { const y = lerp(y0, y1, rs()); const R = hgRadius(y) - m; const r = R * Math.sqrt(rs()), a = rs() * Math.PI * 2; if (R > 0.02) return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); } };
  let topP = [], botP = [];
  for (let i = 0; i < NS; i++) { topP.push(sampleIn(0.12, 1.12, 0.07)); botP.push(sampleIn(-1.46, -0.3, 0.07)); }
  topP.sort((a, b) => a.y + 1.15 * Math.hypot(a.x, a.z) - (b.y + 1.15 * Math.hypot(b.x, b.z)));
  botP.sort((a, b) => a.y + 0.95 * Math.hypot(a.x, a.z) - (b.y + 0.95 * Math.hypot(b.x, b.z)));
  const S0 = -3.2, S1 = T.threeC + 0.3, G = 5.5, V0 = 0.5, SLIDE = 0.4;
  const sp = [];
  for (let i = 0; i < NS; i++) {
    const tau = S0 + (S1 - S0) * Math.pow(i / NS, 0.8);
    const b = botP[i];
    const h = 0.02 - b.y; // fall height
    const tf = (-V0 + Math.sqrt(V0 * V0 + 2 * G * h)) / G;
    // slump target after the flip (sand re-settles on the neck side of the now-top bulb)
    const sy = -(-1.5 - b.y) - 0.12;
    const sr = Math.min(Math.hypot(b.x, b.z), Math.max(0.01, hgRadius(sy) - 0.08));
    const sa = Math.atan2(b.z, b.x);
    sp.push({ tau, tf, j: new THREE.Vector3((rs() - 0.5) * 0.04, 0, (rs() - 0.5) * 0.04), e: new THREE.Euler(rs() * 6.3, rs() * 6.3, rs() * 6.3),
      spin: new THREE.Vector3((rs() - 0.5) * 9, (rs() - 0.5) * 9, (rs() - 0.5) * 9), slump: new THREE.Vector3(Math.cos(sa) * sr, sy, Math.sin(sa) * sr), d2: rs() });
  }
  // phase-2 order: the slumped grains nearest the neck go first
  const ord2 = sp.map((s, i) => i).sort((a, b) => sp[b].slump.y - sp[a].slump.y);
  ord2.forEach((i, k) => (sp[i].tau2 = T.back + 1.85 + k * 0.0045));
  {
    const tl = sand.geometry.attributes.aTile, gl = sand.geometry.attributes.aGlow;
    for (let i = 0; i < NS; i++) { tl.setX(i, Math.floor(rs() * 64)); gl.setX(i, 0.55 + rs() * 0.9); }
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler();
  const NECK_IN = new THREE.Vector3(0, 0.07, 0);
  function sandPose(t, flipped) {
    for (let i = 0; i < NS; i++) {
      const p = sp[i];
      let tt = p.tau, s = t - tt, rotS = 0;
      if (!flipped || t < T.back) {
        if (s < -SLIDE) { v3.copy(topP[i]); rotS = 0; }
        else if (s < 0) { const u = (s + SLIDE) / SLIDE; v3.lerpVectors(topP[i], NECK_IN.clone().add(p.j), u * u); rotS = u * 0.4; }
        else if (s < p.tf) {
          const y = 0.02 - V0 * s - 0.5 * G * s * s, b = botP[i];
          const w = smooth(prog(y, b.y + 0.45, b.y));
          v3.set(lerp(p.j.x * (1 + 4 * s), b.x, w), y, lerp(p.j.z * (1 + 4 * s), b.z, w));
          rotS = 0.4 + s;
        } else { v3.copy(botP[i]); rotS = 0.4 + p.tf; }
      } else {
        // after the cut back: everything has landed; slump during the flip, then drain again (local +y is down)
        const sl = smooth(prog(t, T.back + 1.0 + p.d2 * 0.3, T.back + 1.6 + p.d2 * 0.3));
        const s2 = t - p.tau2;
        rotS = 0.4 + p.tf;
        if (s2 < -SLIDE) v3.lerpVectors(botP[i], p.slump, sl);
        else if (s2 < 0) { const u = (s2 + SLIDE) / SLIDE; v3.lerpVectors(p.slump, new THREE.Vector3(p.j.x, -0.07, p.j.z), u * u); rotS += u * 0.4; }
        else { const y = -0.02 + V0 * s2 + 0.5 * G * s2 * s2; const ty = -p.slump.y; const w = smooth(prog(y, ty - 0.45, ty));
          v3.set(lerp(p.j.x * (1 + 4 * s2), p.slump.x, w), Math.min(y, ty), lerp(p.j.z * (1 + 4 * s2), p.slump.z, w)); rotS += 0.4 + s2; }
      }
      eu.set(p.e.x + p.spin.x * rotS, p.e.y + p.spin.y * rotS, p.e.z + p.spin.z * rotS);
      q4.setFromEuler(eu);
      m4.compose(v3, q4, s3);
      sand.setMatrixAt(i, m4);
    }
    sand.instanceMatrix.needsUpdate = true;
  }

  // ---------- swarm: frames drifting in the light, forming the "3" on "three" ----------
  const NW = 1100;
  const swarm = frameInstances(NW, atlas, { w: 0.075, h: 0.042, glow: 2.0 });
  scene.add(swarm);
  const three = font().generateShapes("3", 2.5);
  const threePts = shapePoints(three, NW, 5);
  { const bb = new THREE.Box2(); threePts.forEach((p) => bb.expandByPoint(p)); const c = bb.getCenter(new THREE.Vector2()); threePts.forEach((p) => p.sub(c)); }
  const rw = P3.rng(23);
  const sw = [];
  for (let i = 0; i < NW; i++) {
    const a = rw() * Math.PI * 2, r = 1.4 + rw() * 3.8;
    sw.push({ base: new THREE.Vector3(Math.cos(a) * r, -1.2 + rw() * 4.2, Math.sin(a) * r), ph: rw() * 100, d: rw() * 0.3, e: new THREE.Euler(rw() * 6, rw() * 6, rw() * 6),
      sc: 0.55 + rw() * 0.6, spin: (rw() - 0.5) * 1.5 });
    swarm.geometry.attributes.aTile.setX(i, Math.floor(rw() * 64));
    swarm.geometry.attributes.aGlow.setX(i, 0.5 + rw() * 0.8);
  }
  const HG_POS = new THREE.Vector3(0, 1.9, -1.75);
  // hook camera (continuous: macro -> pull back to reveal the phone)
  const hk = {
    az: track([[0, -0.62], [T.thats, -0.12, "linear"], [T.one, 0.32, "cine"]]),
    el: track([[0, 0.03], [T.three + 0.4, 0.1], [T.thats + 0.1, 0.12, "linear"], [T.one, 0.78, "cine"]]),
    dist: track([[0, 2.9], [T.vo + 0.35, 2.15, "sine"], [T.three + 0.25, V ? 7.2 : 4.5, "cine"], [T.thats + 0.1, 5.1, "linear"], [T.one, V ? 13.2 : 11.0, "cine"]]),
    ty: track([[0, 1.9], [T.three + 0.3, V ? 2.85 : 1.95], [T.thats, V ? 2.7 : 1.85, "linear"], [T.one, 0.7, "cine"]]),
    tz: track([[0, -1.75], [T.thats, -1.75], [T.one, -0.4, "cine"]]),
    tx: track([[0, 0], [T.three + 0.3, V ? 0.0 : 0.7], [T.thats + 0.4, V ? 0 : 0.6], [T.one, 0, "cine"]]),
  };
  const orbitPos = (tx, ty, tz, az, el, d) => new THREE.Vector3(tx + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.cos(az) * Math.cos(el) * d);
  // the "3": placed beside the hourglass, facing the camera as it is when the 3 is held
  const t3 = T.three + 0.5;
  const camAt3 = orbitPos(hk.tx(t3), hk.ty(t3), hk.tz(t3), hk.az(t3), hk.el(t3), hk.dist(t3));
  const look3 = new THREE.Vector3(hk.tx(t3), hk.ty(t3), hk.tz(t3));
  const fwd3 = look3.clone().sub(camAt3).normalize();
  const right3 = new THREE.Vector3().crossVectors(fwd3, new THREE.Vector3(0, 1, 0)).normalize();
  const THREE_POS = V ? HG_POS.clone().addScaledVector(fwd3, 0.4).add(new THREE.Vector3(0, 2.75, 0)) : HG_POS.clone().addScaledVector(right3, 1.75).addScaledVector(fwd3, 0.5).add(new THREE.Vector3(0, 0.05, 0));
  const threeQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(camAt3, THREE_POS, new THREE.Vector3(0, 1, 0)));
  const threeScale = V ? 0.78 : 1;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function swarmPose(t) {
    for (let i = 0; i < NW; i++) {
      const w = sw[i];
      const k = smooth(prog(t, T.three - 0.25 + w.d, T.three + 0.4 + w.d)) * (1 - smooth(prog(t, T.three + 1.75 + w.d * 0.6, T.three + 2.5 + w.d * 0.6)));
      const tt = t * 0.22 + w.ph;
      v3.set(w.base.x + P3.noise(tt, 1) * 0.35, w.base.y + P3.noise(tt, 2) * 0.25 - Math.max(0, t - T.three - 2) * 0.12, w.base.z + P3.noise(tt, 3) * 0.35).add(HG_POS);
      const g = threePts[i];
      const tgt = new THREE.Vector3(g.x * threeScale, g.y * threeScale, (P3.noise(i * 0.37, 9)) * 0.04).applyQuaternion(threeQ).add(THREE_POS);
      v3.lerp(tgt, k);
      eu.set(w.e.x + t * w.spin, w.e.y + t * w.spin * 0.7, w.e.z);
      qa.setFromEuler(eu);
      qb.copy(threeQ);
      q4.slerpQuaternions(qa, qb, k);
      const sc = lerp(w.sc, 1.25, k);
      m4.compose(v3, q4, s3.set(sc, sc, sc));
      swarm.setMatrixAt(i, m4);
    }
    s3.set(1, 1, 1);
    swarm.instanceMatrix.needsUpdate = true;
  }

  // ---------- phone + feed ----------
  const fc = document.createElement("canvas");
  fc.width = 520; fc.height = 1104;
  const fx = fc.getContext("2d");
  const feedTex = new THREE.CanvasTexture(fc);
  feedTex.colorSpace = THREE.SRGBColorSpace;
  feedTex.anisotropy = 8;
  const PH = phone(null, feedTex);
  scene.add(PH.group);
  const feedNames = ["feedA", "feedB", "feedC", "feedD", "feedE", "feedF"];
  const feedImgs = feedNames.map((n) => media[n]);
  const scrollK = [[0, 0], [T.scroll - 0.06, 0], [T.scroll + 0.26, 1, "inOut"], [T.one - 0.04, 1], [T.one + 0.14, 2, "inOut"], [T.two - 0.04, 2], [T.two + 0.12, 3, "inOut"],
    [T.threeC - 0.04, 3], [T.threeC + 0.1, 4, "inOut"], [T.threeC + 0.46, 4], [T.threeC + 0.55, 5, "inOut"], [T.gone - 0.03, 5], [T.gone + 0.14, 6.6, "in2"]];
  const scroll = track(scrollK);
  const itemStart = [-1, T.scroll - 0.2, T.one - 0.2, T.two - 0.2, T.threeC - 0.2, T.threeC + 0.35];
  function drawFeed(t) {
    const W = fc.width, H = fc.height, s = scroll(t);
    fx.fillStyle = "#000"; fx.fillRect(0, 0, W, H);
    for (let k = 0; k < 6; k++) {
      const y = (k - s) * H;
      if (y > H || y < -H) continue;
      const imgs = feedImgs[k];
      const idx = Math.min(imgs.length - 1, Math.max(0, Math.floor((t - itemStart[k]) * 30)));
      const im = imgs[idx];
      const sc = Math.max(W / im.width, H / im.height), iw = im.width * sc, ih = im.height * sc;
      fx.drawImage(im, (W - iw) / 2, y + (H - ih) / 2, iw, ih);
      // generic feed UI (no platform marks): side actions, caption bars, progress
      fx.fillStyle = "rgba(0,0,0,0.25)"; fx.fillRect(0, y + H - 250, W, 250);
      fx.fillStyle = "rgba(255,255,255,0.92)";
      for (let j = 0; j < 4; j++) { fx.beginPath(); fx.arc(W - 46, y + H - 520 + j * 92, 19, 0, Math.PI * 2); fx.fill(); }
      fx.fillStyle = "#E31737"; fx.beginPath(); fx.arc(W - 46, y + H - 520, 19, 0, Math.PI * 2); fx.fill();
      fx.fillStyle = "rgba(255,255,255,0.9)"; fx.fillRect(28, y + H - 170, 190, 18);
      fx.fillStyle = "rgba(255,255,255,0.55)"; fx.fillRect(28, y + H - 138, 330, 14); fx.fillRect(28, y + H - 114, 260, 14);
      const pr = clamp((t - itemStart[k]) / 1.6);
      fx.fillStyle = "rgba(255,255,255,0.25)"; fx.fillRect(0, y + H - 8, W, 4);
      fx.fillStyle = "#fff"; fx.fillRect(0, y + H - 8, W * pr, 4);
    }
    // status bar + island
    fx.fillStyle = "#000"; fx.beginPath(); fx.roundRect(W / 2 - 70, 22, 140, 40, 20); fx.fill();
    fx.fillStyle = "#fff"; fx.font = "600 26px Montserrat"; fx.fillText("9:41", 44, 52);
    fx.fillRect(W - 92, 34, 46, 20);
    feedTex.needsUpdate = true;
  }

  // ---------- numerals (3D extruded, chrome faces / black-chrome sides) ----------
  const numFace = chromeMat(null, { color: 0xe8e8ec, metalness: 0.75, roughness: 0.26, envMapIntensity: 2.4 });
  const numSide = chromeMat(null, { color: 0x3a3a40, roughness: 0.25, envMapIntensity: 2.0 });
  const nums = ["1", "2", "3"].map((c) => {
    const g = textGeo(c, { size: 3.4, depth: 0.95, bevel: 0.09, curve: 14 });
    const m = new THREE.Mesh(g, [numFace, numSide]);
    m.castShadow = true;
    const h = g.boundingBox.max.y;
    scene.add(m);
    return { m, h };
  });
  const COUNT = [
    { t: T.one, pos: new THREE.Vector3(V ? -0.3 : -0.9, 0, 5.0), cam: () => ({ p: new THREE.Vector3(V ? 0.6 : 2.6, 1.15, V ? 12.5 : 11.6), l: new THREE.Vector3(V ? 0 : 0.2, V ? 2.4 : 1.9, 1.0), fov: 38, roll: 0 }) },
    { t: T.two, pos: new THREE.Vector3(-4.4, 0, V ? 0.6 : 1.9), cam: () => ({ p: new THREE.Vector3(-10.5, 2.3, V ? 1.0 : 4.6), l: new THREE.Vector3(0, V ? 2.6 : 1.7, 0.4), fov: 36, roll: -6 * D2R }) },
    { t: T.threeC, pos: new THREE.Vector3(V ? 0.2 : 3.3, 0, V ? 5.0 : 1.2), cam: () => ({ p: new THREE.Vector3(V ? 0.5 : 0.6, 6.4, V ? 13.5 : 12.4), l: new THREE.Vector3(0.2, V ? 1.8 : 1.7, 0.6), fov: 40, roll: 3 * D2R }) },
  ];
  COUNT.forEach((c, i) => { const cp = c.cam().p; nums[i].m.rotation.y = Math.atan2(cp.x - c.pos.x, cp.z - c.pos.z); });
  // shockwave ring + floor glow + debris frames
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 128), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.userData.noDepth = true;
  scene.add(ring);
  const ring2 = ring.clone(); ring2.material = ring.material.clone(); scene.add(ring2);
  const ND = 220;
  const debris = frameInstances(ND, atlas, { w: 0.11, h: 0.062, glow: 2.6 });
  scene.add(debris);
  const rd = P3.rng(5);
  const deb = Array.from({ length: ND }, () => ({ a: rd() * Math.PI * 2, v: 2.5 + rd() * 6, up: 2 + rd() * 6, e: new THREE.Euler(rd() * 6, rd() * 6, rd() * 6), sp: (rd() - 0.5) * 20 }));
  function impact(t) { let last = null; for (const c of COUNT) if (t >= c.t) last = c; return last; }
  function countPose(t) {
    nums.forEach((n, i) => {
      const c = COUNT[i];
      const next = COUNT[i + 1] ? COUNT[i + 1].t : T.gone;
      const vis = t >= c.t - 0.26 && t < next;
      n.m.visible = vis;
      if (!vis) return;
      const s = t - c.t;
      let y, sq = 1;
      if (s < 0) { const u = (s + 0.26) / 0.26; y = 10 * (1 - u * u); }
      else { y = 0.18 * Math.abs(Math.sin(s * 13)) * Math.exp(-s * 10); sq = 1 - 0.16 * Math.exp(-s * 16) * Math.cos(s * 38); }
      n.m.position.set(c.pos.x, y + n.h * sq, c.pos.z);
      n.m.scale.set(1 + (1 - sq) * 0.6, sq, 1 + (1 - sq) * 0.6);
    });
    const c = impact(t);
    const s = c ? t - c.t : 99;
    const on = c && s < 0.9 && t < T.gone;
    ring.visible = ring2.visible = debris.visible = !!on;
    if (on) {
      const r = lerp(0.6, 11, E.out3(clamp(s / 0.7)));
      ring.position.set(c.pos.x, 0.02, c.pos.z); ring.scale.setScalar(r);
      ring.material.color.setRGB(1.0, 0.25, 0.32).multiplyScalar(4 * Math.pow(1 - clamp(s / 0.7), 2));
      const r2 = lerp(0.3, 6, E.out3(clamp(s / 0.45)));
      ring2.position.set(c.pos.x, 0.03, c.pos.z); ring2.scale.set(r2, r2, r2);
      ring2.material.color.setRGB(1, 0.9, 0.85).multiplyScalar(3 * Math.pow(1 - clamp(s / 0.45), 3));
      for (let i = 0; i < ND; i++) {
        const d = deb[i];
        const ss = Math.max(0, s);
        v3.set(c.pos.x + Math.cos(d.a) * (0.8 + d.v * ss * 0.8), Math.max(0.03, 0.2 + d.up * ss - 0.5 * 14 * ss * ss), c.pos.z + Math.sin(d.a) * (0.8 + d.v * ss * 0.8));
        eu.set(d.e.x + d.sp * ss, d.e.y + d.sp * ss * 0.5, d.e.z);
        q4.setFromEuler(eu);
        const sc = s < 0 ? 0 : 1 - clamp((s - 0.5) / 0.4);
        m4.compose(v3, q4, s3.set(sc, sc, sc));
        debris.setMatrixAt(i, m4);
      }
      s3.set(1, 1, 1);
      debris.instanceMatrix.needsUpdate = true;
      mir.mat.uniforms.glow.value.setRGB(0.9, 0.06, 0.12).multiplyScalar(0.5 * Math.exp(-s * 6));
      mir.mat.uniforms.glowPos.value.copy(c.pos);
      mir.mat.uniforms.glowR.value = 1.2 + s * 3;
    } else mir.mat.uniforms.glow.value.setRGB(0, 0, 0);
    return c ? s : 99;
  }

  // ---------- suspended frames (24 different POWER edits) ----------
  const NF = 28;
  const rf = P3.rng(77);
  const stills = media.still.map((im) => imgTex(im));
  const frameBack = new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.3, metalness: 0.5 });
  const FR = [];
  const cloudC = new THREE.Vector3(0, 5.0, -0.3);
  for (let i = 0; i < NF; i++) {
    const tex = stills[i % 24];
    const port = tex.image.height > tex.image.width;
    const w = port ? 0.62 : 1.1, h = port ? 1.1 : 0.62;
    const g = new THREE.Group();
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat(null, tex, { emissiveIntensity: 1.5, side: THREE.FrontSide }));
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.04, h + 0.04), frameBack);
    b.position.z = -0.006; b.rotation.y = 0;
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat(null, tex, { emissiveIntensity: 1.3 })); bb.rotation.y = Math.PI; bb.position.z = -0.012; // both faces carry the edit
    g.add(f, b, bb);
    f.castShadow = b.castShadow = true;
    scene.add(g);
    // freeze position: shell around the cloud centre
    let p;
    for (let k = 0; k < 60; k++) {
      p = new THREE.Vector3((rf() - 0.5) * 4.6, (rf() - 0.5) * 2.4, (rf() - 0.5) * 4.4).add(cloudC);
      if (FR.every((o) => o.fp.distanceTo(p) > 0.95)) break;
    }
    const spawn = new THREE.Vector3((rf() - 0.5) * 2.6, 0.3, (rf() - 0.5) * 6.2);
    const e0 = new THREE.Euler(-Math.PI / 2, 0, rf() * 6.28), e1 = new THREE.Euler((rf() - 0.5) * 1.6 - 0.35, (rf() - 0.5) * 2.4, (rf() - 0.5) * 0.9);
    FR.push({ g, fp: p, spawn, e0, e1, d: rf() * 0.22, mos: null });
  }
  // the P-mark (glass body, chrome sides, red dot) + mosaic frames that build it
  const PM = pmark(null, 2.7);
  scene.add(PM.group);
  const NMo = 900;
  const mosaic = frameInstances(NMo, atlas, { w: 0.085, h: 0.048, glow: 1.9 });
  scene.add(mosaic);
  const pPts = shapePoints([PM.shape], NMo, 31);
  const rmo = P3.rng(99);
  const mo = pPts.map((p, i) => ({ p, src: i % NF, off: new THREE.Vector3((rmo() - 0.5) * 0.8, (rmo() - 0.5) * 0.5, (rmo() - 0.5) * 0.3), d: rmo() * 0.25, e: new THREE.Euler(rmo() * 6, rmo() * 6, rmo() * 6),
    burst: new THREE.Vector3((rmo() - 0.5) * 2, (rmo() - 0.5) * 2, 0.8 + rmo() * 2.0).normalize().multiplyScalar(4 + rmo() * 9) }));
  for (let i = 0; i < NMo; i++) mosaic.geometry.attributes.aTile.setX(i, Math.floor(rmo() * 64));
  // bullet-time camera around the cloud
  const bt = {
    az: track([[T.unless, 0], [T.asm + 0.2, V ? -2.0 : -2.2, "inOut"], [T.shat, V ? -2.45 : -2.62, "cine"]]),
    el: track([[T.unless, 1.0], [T.asm + 0.2, 0.22, "inOut"], [T.shat, 0.1, "cine"]]),
    dist: track([[T.unless, 7.4], [T.asm + 0.2, V ? 9.0 : 7.2, "inOut"], [T.shat, V ? 8.6 : 6.0, "cine"]]),
  };
  const P_POS = cloudC.clone().add(new THREE.Vector3(0, -0.2, 0));
  const camEndBT = orbitPos(P_POS.x, P_POS.y, P_POS.z, bt.az(T.shat), bt.el(T.shat), bt.dist(T.shat));
  const pQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(camEndBT, P_POS, new THREE.Vector3(0, 1, 0)));
  function freezePose(t) {
    const tf = Math.min(t, T.unless);      // time stops at "Unless"
    const drift = Math.max(0, t - T.unless);
    const asm = t >= T.asm;
    FR.forEach((F, i) => {
      const u = clamp((tf - (T.unless - 0.95 + F.d)) / (0.95 - F.d));
      const k = Math.pow(u, 2.3);
      F.g.visible = t >= T.unless - 0.95 + F.d && t < T.asm + 0.75;
      if (!F.g.visible) return;
      v3.lerpVectors(F.spawn, F.fp, k);
      F.g.position.copy(v3);
      eu.set(lerp(F.e0.x, F.e1.x, k) + drift * 0.03, lerp(F.e0.y, F.e1.y, k) + drift * 0.05, lerp(F.e0.z, F.e1.z, k));
      F.g.quaternion.setFromEuler(eu);
      let sc = 1;
      if (asm) {
        const a = E.in2(clamp((t - T.asm - F.d * 0.5) / 0.55));
        F.g.position.lerp(P_POS, a);
        sc = 1 - a * 0.92;
        F.g.quaternion.slerp(pQ, a);
      }
      F.g.scale.setScalar(Math.max(0.001, sc));
    });
    // mosaic: born at its parent frame's position, flies onto the P face; bursts toward camera on the shatter
    const mv = t >= T.asm;
    mosaic.visible = mv && t < T.at + 0.5;
    if (mosaic.visible) {
      for (let i = 0; i < NMo; i++) {
        const M = mo[i], F = FR[M.src];
        const a = E.out3(clamp((t - T.asm - 0.15 - M.d) / 0.6));
        const tgt = new THREE.Vector3(M.p.x, M.p.y, 0.02).applyQuaternion(pQ).add(P_POS);
        v3.copy(F.fp).add(M.off).lerp(tgt, a);
        let sc = a < 0.02 ? 0 : 1;
        if (t > T.shat) { const b = t - T.shat; v3.add(M.burst.clone().applyQuaternion(pQ).multiplyScalar(b + b * b * 2)); }
        eu.set(M.e.x * (1 - a), M.e.y * (1 - a), M.e.z * (1 - a));
        q4.setFromEuler(eu).premultiply(pQ);
        if (t <= T.shat) q4.slerpQuaternions(new THREE.Quaternion().setFromEuler(M.e), pQ, a);
        m4.compose(v3, q4, s3.set(sc, sc, sc));
        mosaic.setMatrixAt(i, m4);
      }
      s3.set(1, 1, 1);
      mosaic.instanceMatrix.needsUpdate = true;
    }
    // glass P grows out of the mosaic, holds, shatters
    const g = smooth(prog(t, T.asm + 0.55, T.asm + 0.95));
    PM.group.visible = t >= T.asm + 0.5 && t < T.shat + 0.02;
    PM.group.position.copy(P_POS);
    PM.group.quaternion.copy(pQ);
    PM.body.scale.set(1, 1, Math.max(0.02, g));
    const dp = clamp((t - (T.asm + 0.95)) / 0.35);
    PM.dot.scale.setScalar(Math.max(0.001, dp < 1 ? E.out(dp) * (1 + 0.25 * Math.sin(dp * 9) * (1 - dp)) : 1));
  }

  // ---------- montage: floating displays ----------
  const seq = {};
  for (const n of ["m1", "m2", "m3", "m4", "c1", "c2", "c3", "b1", "b2", "b3", "b4", "b5", "b6"]) seq[n] = new SeqTex(media[n], n[0] === "b" ? 15 : 30);
  const port = (n) => seq[n].h > seq[n].w;
  const mkDisp = (n, s) => { const w = port(n) ? s * 0.5625 : s, h = port(n) ? s : s * 0.5625; const d = display(null, w, h, seq[n].tex); scene.add(d); return d; };
  const H = { m1: mkDisp("m1", 7.2), m2: mkDisp("m2", 3.7), m3: mkDisp("m3", 4.6), m4: mkDisp("m4", 4.2), c1: mkDisp("c1", 3.7), c2: mkDisp("c2", 3.7), c3: mkDisp("c3", 4.6) };
  const BG = [];
  const bgNames = ["b1", "b2", "b3", "b4", "b5", "b6"];
  for (let i = 0; i < 16; i++) { const n = bgNames[i % 6]; BG.push({ d: mkDisp(n, port(n) ? 2.4 : 3.2), n }); }
  const allDisp = [...Object.values(H), ...BG.map((b) => b.d)];
  const rb = P3.rng(41);
  const corr = BG.map((b, i) => ({ side: i % 2 ? 1 : -1, z: 2 - i * 2.6, y: 1.6 + rb() * 1.0, x: 3.0 + rb() * 0.8, ry: 0.55 + rb() * 0.25, ph: rb() * 10 }));
  const scat = BG.map(() => ({ x: (rb() - 0.5) * 22, y: 0.8 + rb() * 4.2, z: -4 - rb() * 14, ry: (rb() - 0.5) * 0.9, ph: rb() * 10 }));
  // keyword type
  const kwFace = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f4, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.18 });
  const kwSide = new THREE.MeshPhysicalMaterial({ color: P3.RED, roughness: 0.25, metalness: 0.3, clearcoat: 1, emissive: P3.RED, emissiveIntensity: 0.35 });
  const word = (str, size) => {
    const g = new THREE.Group();
    const letters = [];
    const f = font();
    let x = 0;
    const sc = size / f.data.resolution;
    const adv = [...str].map((ch) => f.data.glyphs[ch].ha * sc + size * 0.03);
    const tot = adv.reduce((a, b) => a + b, 0) - size * 0.03;
    for (let i = 0; i < str.length; i++) {
      const geo = textGeo(str[i], { size, depth: size * 0.32, bevel: size * 0.025, curve: 10 });
      const m = new THREE.Mesh(geo, [kwFace, kwSide]);
      m.castShadow = true;
      const gw = geo.boundingBox.max.x - geo.boundingBox.min.x;
      m.userData.x = x + adv[i] / 2 - tot / 2 + 0 * gw;
      g.add(m); letters.push(m);
      x += adv[i];
    }
    g.userData.letters = letters;
    scene.add(g);
    return g;
  };
  const KW = { hooks: word("HOOKS", V ? 0.4 : 0.62), moves: word("MOVES", V ? 0.4 : 0.72), compounds: word("COMPOUNDS", V ? 0.32 : 0.56) };
  const lettersPose = (g, t, t0, mode) => {
    g.visible = t >= t0 - 0.3;
    g.userData.letters.forEach((m, i) => {
      const d = i * (mode === "rise" ? 0.06 : 0.035);
      const u = clamp((t - t0 - d) / 0.5);
      const e = E.out(u);
      m.position.set(m.userData.x, 0, 0);
      m.rotation.set(0, 0, 0);
      if (mode === "fly") { m.position.z = lerp(9, 0, e); m.position.x += lerp(3.5 + i, 0, e); m.rotation.y = lerp(-1.4, 0, e); m.position.y = lerp(1.5, 0, e); }
      if (mode === "sweep") { m.position.x += lerp(V ? -6 - i * 0.8 : -12 - i * 1.6, 0, E.out3(u)); m.rotation.y = lerp(0.9, 0, e); m.rotation.z = lerp(0.25, 0, e); }
      if (mode === "rise") { m.position.y = lerp(-1.6, 0, e); m.rotation.x = lerp(-1.4, 0, e); }
      m.visible = u > 0;
    });
  };

  // ---------- end card backdrop (red ink glow for the glass to bend; after POWER-LAUNCH-FILM v8 glass.js inkBg) ----------
  const ink = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 } }, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float t, k; varying vec2 vUv;
      void main(){ vec2 uv = vUv; vec3 c = vec3(0.004);
        vec2 b1 = vec2(0.47 + 0.02 * sin(t * 0.7), 0.50 + 0.02 * cos(t * 0.5)), b2 = vec2(0.55 + 0.02 * cos(t * 0.6), 0.47 + 0.02 * sin(t * 0.8));
        c += vec3(0.89, 0.09, 0.22) * 0.55 * exp(-dot(uv - b1, uv - b1) / 0.004);
        c += vec3(1.0, 0.25, 0.2) * 0.30 * exp(-dot(uv - b2, uv - b2) / 0.003);
        c += 0.02 * vec3(1.0, 0.7, 0.7) * smoothstep(0.3, 1.0, sin((uv.x * 1.7 + uv.y) * 40.0 + t * 1.2));
        gl_FragColor = vec4(c * k, 1.0); }`,
  }));
  ink.userData.noDepth = true;
  ink.layers.enable(4);
  scene.add(ink);
  const PE = pmark(null, 2.6, { body: [0.16, 0.16, 0.175] });
  scene.add(PE.group);

  // ---------- shot list ----------
  const KV = 1.75;
  const shake = new THREE.Vector3();
  function setCam(p, l, fov, roll = 0, vk = KV) {
    camera.position.copy(p).add(shake);
    camera.up.set(0, 1, 0);
    camera.lookAt(l);
    if (roll) camera.rotateZ(roll);
    camera.fov = V ? 2 * Math.atan(Math.tan((fov * D2R) / 2) * vk) / D2R : fov;
    camera.updateProjectionMatrix();
  }
  const hide = (...objs) => objs.forEach((o) => (o.visible = false));
  const hideAll = () => { hide(HG.group, swarm, PH.group, ring, ring2, debris, mosaic, PM.group, PE.group, ink, KW.hooks, KW.moves, KW.compounds); nums.forEach((n) => (n.m.visible = false)); FR.forEach((F) => (F.g.visible = false)); allDisp.forEach((d) => (d.visible = false)); };
  function lightRig(kp, kt, ki, rp, ri, red = 0, redP = null) {
    key.position.copy(kp); key.target.position.copy(kt); key.intensity = ki; key.target.updateMatrixWorld();
    rim.position.copy(rp); rim.target.position.set(0, 1, 0); rim.intensity = ri; rim.target.updateMatrixWorld();
    redL.intensity = red; if (redP) redL.position.copy(redP);
  }
  const placeDisp = (d, x, y, z, ry, rx = 0) => { d.visible = true; d.position.set(x, y, z); d.rotation.set(rx, ry, 0); };

  const LB = 0.256; // 2.39:1 inside 16:9
  let post = {};
  // returns motion-blur samples for the frame; poses everything for time t
  function pose(t) {
    hideAll();
    shake.set(0, 0, 0);
    mir.mesh.visible = true; shadow.visible = true; mir.mat.uniforms.strength.value = 0.6;
    scene.environmentIntensity = 1;
    scene.environmentRotation.set(0, 0, 0);
    const P = (post = { bloom: 0.55, dust: 0.25, expo: 1, chroma: 0.004, sat: 0.95, vign: 0.45, grain: 0.032, lbox: V ? 0 : LB, aper: 0, focus: 5, maxR: 16, thr: 1.0 });
    // ---- hook -> reveal -> counts -> gone -> unless (hourglass on the phone) ----
    if (t < T.unless) {
      HG.group.visible = true; HG.group.position.copy(HG_POS); HG.group.rotation.set(0, 0.4, 0);
      PH.group.visible = true; PH.group.position.set(0, 0, 0);
      sandPose(t, false);
      if (t < T.one + 0.1) { swarm.visible = t < T.three + 3.2; if (swarm.visible) swarmPose(t); }
      // feed: glow fades to black on "Gone"
      const scr = PH.screen.material;
      scr.emissiveIntensity = 1.25 * (1 - smooth(prog(t, T.gone + 0.12, T.gone + 0.2)));
      if (t < T.gone + 0.25) drawFeed(t);
      const lightOn = smooth(prog(t, 0.12, 1.0));
      if (t < T.one) {
        const tx = hk.tx(t), ty = hk.ty(t), tz = hk.tz(t), d = hk.dist(t);
        const p = orbitPos(tx, ty, tz, hk.az(t), hk.el(t), d);
        setCam(p, new THREE.Vector3(tx, ty, tz), t < T.thats ? 30 : lerp(30, 34, smooth(prog(t, T.thats, T.one))), 0.02 * Math.sin(t * 0.7), V ? 1.55 : KV);
        lightRig(new THREE.Vector3(-4, 9, 3), HG_POS, 70 * lightOn, new THREE.Vector3(3, 5, -8), 3.2 * smooth(prog(t, 0.05, 0.5)), 6 * lightOn, new THREE.Vector3(2.5, 0.6, -4));
        P.aper = t < T.thats ? lerp(14, 7, smooth(prog(t, 0, T.three + 0.3))) : lerp(7, 2.5, smooth(prog(t, T.thats, T.one)));
        P.focus = d * (t < T.three + 0.3 ? 1 : 1.0);
        P.expo = lerp(0.0, 1, smooth(prog(t, 0.0, 0.9)));
        P.dust = 0.4;
        return 1;
      }
      const sinceImp = countPose(t);
      if (t < T.gone) {
        const c = impact(t);
        const k = COUNT.indexOf(c);
        const cc = c.cam();
        const s = t - c.t;
        const amp = 0.28 * Math.exp(-Math.max(0, s) * 9);
        shake.set(P3.noise(t * 40, 1) * amp, P3.noise(t * 40, 2) * amp, P3.noise(t * 40, 3) * amp * 0.5);
        const push = smooth(prog(t, c.t, c.t + 0.9)) * 0.06;
        setCam(cc.p.clone().lerp(cc.l, push), cc.l, cc.fov, cc.roll);
        lightRig(new THREE.Vector3(-5, 11, 6), new THREE.Vector3(0, 0.5, 1), 80, new THREE.Vector3(4, 6, -9), 3.5, 10, new THREE.Vector3(c.pos.x, 0.4, c.pos.z + 1.5));
        P.flash = 0.22 * Math.exp(-Math.max(0, s) * 22) * (s >= 0 ? 1 : 0);
        P.chroma = 0.004 + 0.02 * Math.exp(-Math.max(0, s) * 14) * (s >= 0 ? 1 : 0);
        P.aper = 2.0; P.focus = cc.p.distanceTo(c.pos);
        return Math.abs(s) < 0.22 || (s < 0 && s > -0.27) ? 5 : 1;
      }
      // Gone: top-down, screen to black, the room dims, silence
      const pu = prog(t, T.gone, T.unless);
      scene.environmentIntensity = lerp(1, 0.2, smooth(prog(t, T.gone + 0.1, T.gone + 0.5)));
      setCam(new THREE.Vector3(0.0, lerp(10.8, 9.7, E.sine(pu)), lerp(4.6, 4.1, pu)), new THREE.Vector3(0, 0, -0.5), V ? 40 : 36, 0, V ? 1.55 : KV);
      const dim = 1 - 0.75 * smooth(prog(t, T.gone + 0.2, T.gone + 0.7));
      lightRig(new THREE.Vector3(-5, 11, 6), new THREE.Vector3(0, 0.5, 0), 80 * dim, new THREE.Vector3(4, 6, -9), 3.5 * (0.5 + 0.5 * dim), 4 * dim, new THREE.Vector3(2, 0.5, -3));
      // reverse swell: the frames erupt from the black screen toward the lens
      freezePose(t);
      const er = prog(t, T.unless - 0.95, T.unless);
      P.expo = lerp(1, 0.7, smooth(prog(t, T.gone + 0.2, T.gone + 0.8))) + 0.4 * er * er;
      P.aper = 1.5; P.focus = 9.5;
      return er > 0.45 ? 4 : 1;
    }
    // ---- Unless: time freezes; bullet-time orbit; frames assemble the P; it shatters ----
    if (t < T.at) {
      HG.group.visible = true; HG.group.position.copy(HG_POS); HG.group.rotation.set(0, 0.4, 0);
      PH.group.visible = true;
      sandPose(T.unless, false);
      PH.screen.material.emissiveIntensity = 0;
      freezePose(t);
      const p = orbitPos(cloudC.x, cloudC.y - 0.2, cloudC.z, bt.az(t), bt.el(t), bt.dist(t));
      const sh = t > T.shat ? (t - T.shat) : 0;
      const pp = p.clone().lerp(P_POS, E.in2(clamp(sh / 0.3)) * 0.75);
      setCam(pp, P_POS, 34);
      lightRig(new THREE.Vector3(-5, 11, 6), cloudC, 70, new THREE.Vector3(4, 7, -9), 3.5, 6, new THREE.Vector3(0, 2, 2));
      const fz = t - T.unless;
      P.sat = lerp(0.55, 0.95, smooth(fz / 1.6));
      P.tint = [lerp(0.86, 1, smooth(fz / 1.4)), lerp(0.95, 1, smooth(fz / 1.4)), lerp(1.12, 1, smooth(fz / 1.4))];
      P.chroma = 0.004 + 0.025 * Math.exp(-fz * 12) + (sh > 0 ? 0.02 * sh / 0.3 : 0);
      P.flash = 0.35 * Math.exp(-fz * 16) + (sh > 0 ? 0.12 * Math.pow(clamp(sh / 0.28), 3) : 0);
      P.aper = 2.6; P.focus = pp.distanceTo(P_POS); P.dust = 0.45;
      // light sweep over the glass P (environment rotation)
      scene.environmentRotation.set(0, lerp(-0.8, 0.9, smooth(prog(t, T.asm + 0.9, T.shat))), 0);
      if (t > T.asm + 0.85 && t < T.shat) { const sw = prog(t, T.asm + 0.9, T.shat); key.position.copy(P_POS).add(new THREE.Vector3(lerp(-6, 6, sw), 4, 3).applyQuaternion(pQ)); key.target.position.copy(P_POS); key.target.updateMatrixWorld(); key.intensity = 90; }
      const fast = t > T.asm && t < T.asm + 0.8;
      return sh > 0 ? 6 : fz < 0.08 ? 1 : fast ? 3 : 1;
    }
    // ---- montage ----
    if (t < T.back) {
      scene.environmentIntensity = 0.8;
      const lt = (t0) => t - t0;
      P.lbox = V ? 0 : LB * (1 - E.out(prog(t, T.at, T.at + 0.55)));
      P.dust = 0.3; P.bloom = 0.5;
      if (t < T.editing) { // M1 corridor
        BG.forEach((b, i) => { const c = corr[i]; placeDisp(b.d, c.side * (V ? c.x * 0.62 : c.x), c.y + 0.05 * Math.sin(t * 1.3 + c.ph), c.z, -c.side * c.ry); seq[b.n].set(t - T.at + c.ph, true); });
        placeDisp(H.m1, 0, 2.5, -24, 0); seq.m1.set(lt(T.at - 0.1));
        const u = prog(t, T.at, T.editing);
        const z = lerp(14, -7, E.out(u) * 0.55 + u * 0.45);
        setCam(new THREE.Vector3(0.4 * Math.sin(t * 0.9), 1.75, z), new THREE.Vector3(0, 2.05, z - 12), 38, 0.02 * Math.sin(t * 0.8));
        lightRig(new THREE.Vector3(0, 9, z - 6), new THREE.Vector3(0, 0, z - 12), 40, new THREE.Vector3(0, 5, -40), 2.5, 0);
        P.aper = 3; P.focus = 12;
        return t < T.at + 0.45 ? 5 : 1;
      }
      const scatter = (n, z0 = 0) => BG.slice(0, n).forEach((b, i) => { const c = scat[i]; placeDisp(b.d, c.x * (V ? 0.55 : 1), c.y + 0.06 * Math.sin(t + c.ph), c.z + z0, c.ry); seq[b.n].set(t + c.ph, true); });
      if (t < T.motion) { // M2: editing that HOOKS
        placeDisp(H.m2, 0, 2.15, 0, 0); seq.m2.set(lt(T.editing - 0.05));
        scatter(9);
        const u = prog(t, T.editing, T.motion);
        setCam(new THREE.Vector3(lerp(-2.8, -1.0, E.sine(u)) * (V ? 0.6 : 1), 1.85, V ? 7.0 : 5.4), new THREE.Vector3(V ? 0 : 0.35, V ? 1.7 : 2.0, 0), 36);
        lightRig(new THREE.Vector3(-4, 8, 6), new THREE.Vector3(0, 1.5, 0), 55, new THREE.Vector3(5, 6, -8), 3, 4, new THREE.Vector3(2.5, 0.8, 2));
        const g = KW.hooks;
        lettersPose(g, t, T.hooks - 0.12, "fly");
        if (V) g.position.set(0, 1.15, 2.2); else g.position.set(0.1, 1.45, 2.0);
        g.rotation.set(0, V ? 0.15 : -0.3, 0);
        P.aper = 3.2; P.focus = V ? 7.0 : 5.6;
        return t > T.hooks - 0.15 && t < T.hooks + 0.3 ? 3 : 1;
      }
      if (t < T.growth) { // M3: motion that MOVES
        placeDisp(H.m3, 0, 2.2, 0, 0); seq.m3.set(lt(T.motion - 0.05));
        scatter(10);
        const u = prog(t, T.motion, T.growth);
        const az = lerp(-0.7, 0.35, E.inOut(u));
        setCam(orbitPos(0, 2.0, 0, az, 0.08, V ? 8.6 : 6.2), new THREE.Vector3(0, V ? 1.7 : 1.8, 0), 34);
        lightRig(new THREE.Vector3(4, 8, 6), new THREE.Vector3(0, 1.5, 0), 55, new THREE.Vector3(-5, 6, -8), 3, 4, new THREE.Vector3(-2.5, 0.8, 2));
        const g = KW.moves;
        lettersPose(g, t, T.moves - 0.14, "sweep");
        g.position.set(0, V ? 1.2 : 1.25, V ? 2.6 : 2.2);
        g.rotation.set(0, az, 0);
        P.aper = 3; P.focus = V ? 8.6 : 6.2;
        return (t > T.moves - 0.2 && t < T.moves + 0.35) ? 4 : 2;
      }
      if (t < T.for) { // M4: growth that COMPOUNDS (screens multiply 1 -> 2 -> 4 -> 8 -> 16)
        placeDisp(H.m4, 0, 2.4, 0, 0); seq.m4.set(lt(T.growth - 0.05));
        const steps = [T.growth + 0.25, T.growth + 0.5, T.growth + 0.72, T.compounds + 0.05];
        let n = 0; steps.forEach((s, i) => { if (t >= s) n = [2, 4, 8, 16][i]; });
        const cols = V ? 4 : 6;
        BG.forEach((b, i) => {
          if (i >= n) return;
          const born = steps[[0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3][i]];
          const a = E.out(clamp((t - born) / 0.35));
          const gx = (i % cols) - (cols - 1) / 2, gy = Math.floor(i / cols);
          const wide = V ? 2.0 : 3.0;
          placeDisp(b.d, gx * wide * (i % 2 ? 1 : 1), 1.0 + gy * 1.85 + (V ? 2.2 : 0.7) * (gy > 0 ? 1 : 0), -2.6 - gy * 0.8, -gx * 0.12);
          b.d.position.y = lerp(2.4, b.d.position.y, a); b.d.position.x = lerp(0, b.d.position.x, a);
          b.d.scale.setScalar(Math.max(0.01, a * 0.8));
          seq[b.n].set(t + i, true);
        });
        const u = prog(t, T.growth, T.for);
        setCam(new THREE.Vector3(0, lerp(1.3, 3.0, E.inOut(u)), lerp(V ? 8.5 : 5.2, V ? 14.5 : 10.5, E.inOut(u))), new THREE.Vector3(0, lerp(2.2, V ? 2.6 : 2.4, u), 0), 36);
        lightRig(new THREE.Vector3(0, 9, 7), new THREE.Vector3(0, 1.5, 0), 60, new THREE.Vector3(3, 6, -10), 3, 5, new THREE.Vector3(0, 0.6, 3));
        const g = KW.compounds;
        lettersPose(g, t, T.compounds - 0.1, "rise");
        g.position.set(0, V ? 1.0 : 1.05, V ? 3.6 : 3.0);
        g.rotation.set(-0.15, 0, 0);
        P.aper = 2.4; P.focus = V ? 11 : 8;
        return 1;
      }
      // C1 / C2 / C3: creators, streamers, brands
      const C = t < T.c2 ? ["c1", T.for, 0.25, 0] : t < T.c3 ? ["c2", T.c2, -0.3, 5 * D2R] : ["c3", T.c3, 0.15, 0];
      const [n, t0, az0, roll] = C;
      const u = prog(t, t0, t < T.c2 ? T.c2 : t < T.c3 ? T.c3 : T.back);
      placeDisp(H[n], 0, 2.1, 0, 0); seq[n].set(t - t0 + 0.05);
      scatter(12, -2);
      const dist = lerp(V ? 9.5 : 6.6, V ? 7.4 : 4.9, E.out(u));
      setCam(orbitPos(0, 2.05, 0, az0 * (1 - u * 0.5), 0.06, dist), new THREE.Vector3(0, 2.05, 0), 36, roll);
      lightRig(new THREE.Vector3(-3, 8, 6), new THREE.Vector3(0, 1.5, 0), 55, new THREE.Vector3(4, 6, -8), 3, 5, new THREE.Vector3(2, 0.6, 2));
      P.aper = 3.5; P.focus = dist;
      return u < 0.12 ? 3 : 1;
    }
    // ---- back to the hourglass: it flips (time restarts) ----
    if (t < T.end) {
      HG.group.visible = true;
      const lift = smooth(prog(t, T.back + 0.35, T.back + 0.75)) * (1 - smooth(prog(t, T.back + 1.55, T.back + 1.85)));
      const fl = E.inOut(prog(t, T.back + 0.5, T.back + 1.65));
      HG.group.position.set(0, 1.64 + 0.55 * lift, 0);
      HG.group.rotation.set(0, 0.4, fl * Math.PI);
      sandPose(t, true);
      const u = prog(t, T.back, T.end);
      setCam(new THREE.Vector3(lerp(3.0, 2.1, u), lerp(1.45, 1.75, u), lerp(6.6, 5.2, E.sine(u))), new THREE.Vector3(0, 1.85, 0), 30, 0, V ? 1.6 : KV);
      lightRig(new THREE.Vector3(-4, 8, 3), new THREE.Vector3(0, 1.6, 0), 70, new THREE.Vector3(3, 5, -8), 3.5, 5, new THREE.Vector3(2.5, 0.5, -3));
      P.aper = 6; P.focus = 5.8; P.dust = 0.4;
      return fl > 0.05 && fl < 0.95 ? 2 : 1;
    }
    // ---- end card ----
    {
      PE.group.visible = true; ink.visible = true;
      const u = clamp((t - T.end) / 0.95);
      PE.group.position.set(0, (V ? 1.55 : 1.3) + 0.04 * Math.sin((t - T.end) * 1.4), 0);
      PE.group.scale.setScalar(V ? 0.62 : 0.8);
      PE.group.rotation.set(0, lerp(-1.45, 0, E.out(u)) + 0.04 * Math.sin((t - T.end) * 0.9), 0);
      ink.position.set(0, V ? 1.6 : 1.4, -9);
      ink.material.uniforms.t.value = t;
      PE.dot.scale.setScalar(1);
      scene.environmentRotation.set(0, lerp(-1.1, 1.3, smooth(prog(t, T.end + 0.7, T.end + 2.1))), 0);
      const camZ = lerp(V ? 14.0 : 10.4, V ? 13.2 : 9.7, smooth(prog(t, T.end, T.dur)));
      setCam(new THREE.Vector3(0, V ? 0.6 : 1.0, camZ), new THREE.Vector3(0, V ? 0.0 : 0.3, 0), 30, 0, 1.0);
      mir.mat.uniforms.strength.value = 0.05;
      const sw = prog(t, T.end + 0.8, T.end + 2.0);
      lightRig(new THREE.Vector3(lerp(-7, 7, sw), 6, 5), new THREE.Vector3(0, 1.5, 0), 70 * (sw > 0 && sw < 1 ? 1 : 0.4), new THREE.Vector3(0, 5, -8), 3.2, 3, new THREE.Vector3(0, 0.3, 2));
      P.lbox = 0; P.dust = 0.3; P.bloom = 0.6;
      P.fade = smooth(prog(t, T.dur - 0.45, T.dur - 0.02));
      P.expo = lerp(0.4, 1, smooth(prog(t, T.end, T.end + 0.35)));
      return u < 0.7 ? 3 : 1;
    }
  }

  function frame(t) {
    const n = pose(t);
    const p0 = post;
    st.draw((ts) => pose(ts), t, n, 0.6 / 30, p0);
  }
  return { frame, stage: st, T };
}
