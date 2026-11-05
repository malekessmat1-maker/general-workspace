// PerspectiveGrid + ThreeStage (ES module).
// ThreeStage: one deterministic WebGL layer with real sub-frame accumulation motion blur:
//   each output frame = average of N renders at sub-frame times across a 216° shutter.
// PerspectiveGrid: anti-aliased procedural wireframe grid planes (floor / ceiling / wall) with
//   distance fade to the vanishing point; camera z travel is driven by the caller.
import * as THREE from "three";

const W = 1080, H = 1920;

export class ThreeStage {
  constructor(canvas, { fov = 50, near = 0.05, far = 400, transparent = false, clear = 0x080808, msaa = 4 } = {}) {
    this.canvas = canvas;
    canvas.width = W;
    canvas.height = H;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.renderer.autoClear = false;
    this.transparent = transparent;
    this.clearColor = new THREE.Color(clear);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(fov, W / H, near, far);
    const opt = { type: THREE.HalfFloatType, depthBuffer: true };
    this.rt = new THREE.WebGLRenderTarget(W, H, Object.assign({ samples: msaa }, opt));
    this.acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(2, 2);
    this.accMat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: null }, k: { value: 1 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform sampler2D tex; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tex, vUv) * k; }",
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
      depthTest: false, depthWrite: false,
    });
    // final: linear premultiplied -> sRGB premultiplied, plus optional grade (vignette, grain)
    this.outMat = new THREE.ShaderMaterial({
      uniforms: { tex: { value: null }, vign: { value: 0.0 }, grain: { value: 0.0 }, seed: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: `uniform sampler2D tex; uniform float vign, grain, seed; varying vec2 vUv;
        vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
        void main(){ vec4 c = texture2D(tex, vUv); float a = clamp(c.a, 0.0, 1.0);
          vec3 rgb = a > 0.0001 ? c.rgb / a : vec3(0.0); rgb = toSRGB(rgb);
          vec2 q = vUv - 0.5; rgb *= 1.0 - vign * dot(q * vec2(1.6, 1.0), q * vec2(1.6, 1.0)) * 2.2;
          rgb += (h(gl_FragCoord.xy) - 0.5) * grain;
          gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * a, a); }`,
      blending: THREE.NoBlending, depthTest: false, depthWrite: false,
    });
    this.quad = new THREE.Mesh(geo, this.accMat);
    this.qscene = new THREE.Scene();
    this.qscene.add(this.quad);
    this.lastKey = null;
  }
  // draw(fn, f, samples, shutterFrames): fn(fSub) poses the scene for sub-frame time fSub
  draw(fn, f, samples = 1, shutter = 0.6) {
    const r = this.renderer;
    const n = Math.max(1, Math.round(samples));
    r.setRenderTarget(this.acc);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
    for (let i = 0; i < n; i++) {
      const fs = n === 1 ? f : f - shutter / 2 + (shutter * (i + 0.5)) / n;
      fn(fs);
      r.setRenderTarget(this.rt);
      if (this.transparent) r.setClearColor(0x000000, 0);
      else r.setClearColor(this.clearColor, 1);
      r.clear(true, true, true);
      r.render(this.scene, this.camera);
      this.quad.material = this.accMat;
      this.accMat.uniforms.tex.value = this.rt.texture;
      this.accMat.uniforms.k.value = 1 / n;
      r.setRenderTarget(this.acc);
      r.render(this.qscene, this.quadCam);
    }
    fn(f); // leave the scene posed at the exact frame time
    this.quad.material = this.outMat;
    this.outMat.uniforms.tex.value = this.acc.texture;
    this.outMat.uniforms.seed.value = (Math.floor(f) % 97) * 1.37;
    r.setRenderTarget(null);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
    r.render(this.qscene, this.quadCam);
  }
}

// procedural grid shader: lines every `cell` world units, accent lines every `major` cells,
// fwidth anti-aliasing, exponential distance fade to black (or to fadeColor)
export function gridMaterial({ cell = 1, major = 5, line = 0x2a2a2a, accent = 0xff1a2a, fade = 0.035, base = 0x080808, lineW = 1.2, accentW = 1.6, opacity = 1, accentAmt = 1, axis = 0 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      cell: { value: cell }, major: { value: major }, lineC: { value: new THREE.Color(line) }, accC: { value: new THREE.Color(accent) },
      baseC: { value: new THREE.Color(base) }, fade: { value: fade }, lw: { value: lineW }, aw: { value: accentW }, op: { value: opacity },
      accAmt: { value: accentAmt }, scroll: { value: new THREE.Vector2(0, 0) }, glow: { value: 0 }, glowZ: { value: 0 }, axis: { value: axis },
    },
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
      vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float cell, major, fade, lw, aw, op, accAmt, glow, glowZ, axis; uniform vec3 lineC, accC, baseC; uniform vec2 scroll;
      varying vec3 vW; varying float vD;
      float gridLine(vec2 p, float w){ vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(g.x, g.y) / w, 1.0); }
      void main(){
        vec2 p = (axis < 0.5 ? vW.xz : (axis < 1.5 ? vW.xy : vW.zy)) + scroll;
        float l = gridLine(p / cell, lw);
        float m = gridLine(p / (cell * major), aw);
        float f = exp(-vD * fade);
        vec3 c = mix(baseC, lineC, l);
        c = mix(c, accC, m * accAmt);
        c += accC * glow * exp(-abs(vW.z - glowZ) * 0.35) * 0.6;
        float a = max(l, m * accAmt) * f;
        gl_FragColor = vec4(c, a * op);
      }`,
  });
}

// a receding tunnel: floor + ceiling (+ optional walls) of grid
export class PerspectiveGrid {
  constructor(scene, { width = 14, height = 9, length = 300, walls = false, ...mat } = {}) {
    this.group = new THREE.Group();
    this.mats = [];
    const mk = (w, h, rotX, rotY, pos, axis) => {
      const m = gridMaterial(Object.assign({}, mat, { axis }));
      this.mats.push(m);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), m);
      mesh.rotation.x = rotX;
      mesh.rotation.y = rotY;
      mesh.position.set(...pos);
      this.group.add(mesh);
      return mesh;
    };
    this.floor = mk(width * 4, length, -Math.PI / 2, 0, [0, -height / 2, -length / 2 + 20], 0);
    this.ceil = mk(width * 4, length, Math.PI / 2, 0, [0, height / 2, -length / 2 + 20], 0);
    if (walls) {
      this.wl = mk(length, height, 0, Math.PI / 2, [-width / 2, 0, -length / 2 + 20], 2);
      this.wr = mk(length, height, 0, -Math.PI / 2, [width / 2, 0, -length / 2 + 20], 2);
    }
    scene.add(this.group);
  }
  set(key, v) {
    this.mats.forEach((m) => { if (m.uniforms[key].value && m.uniforms[key].value.set && typeof v === "object") m.uniforms[key].value.copy(v); else m.uniforms[key].value = v; });
  }
}

// canvas-text texture helper (sRGB, mipmapped)
export function textTexture(text, { font = "Anton", size = 300, color = "#F4F4F6", pad = 40, blur = 0, tracking = 0, glow = null, w = null, h = null } = {}) {
  const c = document.createElement("canvas");
  const ctx = c.getContext("2d");
  ctx.font = `${size}px '${font}'`;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const tw = widths.reduce((a, b) => a + b, 0) + tracking * size * (chars.length - 1);
  c.width = w || Math.ceil(tw + pad * 2 + blur * 4);
  c.height = h || Math.ceil(size * 1.25 + pad * 2 + blur * 4);
  ctx.font = `${size}px '${font}'`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  if (blur > 0) ctx.filter = `blur(${blur}px)`;
  if (glow) { ctx.shadowColor = glow.color; ctx.shadowBlur = glow.blur; }
  let x = (c.width - tw) / 2;
  chars.forEach((ch, i) => { ctx.fillText(ch, x, c.height / 2 + size * 0.04); x += widths[i] + tracking * size; });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return { tex: t, w: c.width, h: c.height, canvas: c };
}
