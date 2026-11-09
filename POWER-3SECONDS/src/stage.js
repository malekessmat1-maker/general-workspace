// POWER "THREE SECONDS": the deterministic WebGL stage.
// Adapted from POWER-KINETIC-REEL's ThreeStage (src/components/PerspectiveGrid.js): every output frame is the
// average of N renders at sub-frame times across the shutter (real motion blur). Added here: a depth pass +
// gather depth of field, a 5-level bloom, lens dust, chromatic fringing, ACES + filmic grade, grain, vignette,
// anamorphic letterbox, and a planar mirror for the glossy floor. All post parameters are per-frame inputs.
import * as THREE from "three";

// shared uniforms for the custom glass (set per pass by the stage)
export const GLASS_U = { tScene: { value: null }, res: { value: new THREE.Vector2(1920, 1080) }, envRot: { value: 0 } };
export function glassMaterial({ refr = 0.03, tint = [0.97, 0.985, 1.0], envK = 1.0, rim = 0.6, side = THREE.FrontSide, body = [0, 0, 0] } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, GLASS_U, { refr: { value: refr }, tint: { value: new THREE.Vector3(...tint) }, envK: { value: envK }, rimK: { value: rim }, body: { value: new THREE.Vector3(...body) } }),
    side, depthWrite: false,
    vertexShader: `varying vec3 vN, vW, vNV;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vNV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tScene; uniform vec2 res; uniform float envRot, refr, envK, rimK; uniform vec3 tint, body; varying vec3 vN, vW, vNV;
      vec3 studio(vec3 R){
        vec3 c = mix(vec3(0.004), vec3(0.05, 0.052, 0.06), smoothstep(-0.2, 0.8, R.y));
        c += vec3(2.4) * smoothstep(0.93, 0.97, R.y) * smoothstep(0.6, 0.15, abs(R.x));                     // overhead strip
        vec3 d1 = normalize(vec3(-0.95, 0.15, 0.25)); float a1 = dot(R, d1);
        c += vec3(4.2, 3.9, 3.6) * smoothstep(0.93, 0.975, a1) * smoothstep(0.75, 0.1, abs(R.y - 0.12));  // left tall softbox
        vec3 d2 = normalize(vec3(0.8, 0.25, -0.55)); c += vec3(2.6, 2.8, 3.2) * smoothstep(0.95, 0.985, dot(R, d2)); // right rim strip
        vec3 d3 = normalize(vec3(-0.3, 0.05, -0.95)); c += vec3(2.2, 0.15, 0.3) * smoothstep(0.96, 0.99, dot(R, d3)); // red card
        return c; }
      void main(){
        vec3 N = normalize(vN); vec3 NV = normalize(vNV);
        if (!gl_FrontFacing) { N = -N; NV = -NV; }
        vec3 V = normalize(cameraPosition - vW);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float F = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
        vec2 uv = gl_FragCoord.xy / res - NV.xy * refr * (0.35 + 0.65 * (1.0 - ndv));
        vec3 tr;
        tr.r = texture2D(tScene, uv - NV.xy * refr * 0.08).r; tr.g = texture2D(tScene, uv).g; tr.b = texture2D(tScene, uv + NV.xy * refr * 0.08).b;
        tr *= tint * (1.0 - 0.35 * pow(1.0 - ndv, 2.0));
        vec3 R = reflect(-V, N); float cs = cos(envRot), sn = sin(envRot); R.xz = mat2(cs, -sn, sn, cs) * R.xz;
        vec3 col = tr * (1.0 - F) + studio(R) * envK * (0.03 + F) + vec3(0.9, 0.95, 1.0) * rimK * pow(1.0 - ndv, 4.0) * 0.35 + body * (0.35 + 0.65 * ndv);
        gl_FragColor = vec4(col, 1.0); }`,
  });
}

const FSQ_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export class Stage {
  constructor(canvas, W, H) {
    this.W = W; this.H = H;
    canvas.width = W; canvas.height = H;
    const FLX = window.P3_FLAGS || '';
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }));
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    r.autoClear = false;
    r.shadowMap.enabled = !(window.P3_FLAGS || '').includes('noshadow');
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NoToneMapping;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 300);
    this.camera.layers.enable(2);
    r.transmissionResolutionScale = 0.5;
    const hf = { type: THREE.HalfFloatType, depthBuffer: false };
    const FL = (this.FL = window.P3_FLAGS || '');
    this.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true, samples: FL.includes('nomsaa') ? 0 : 4 });
    this.acc = new THREE.WebGLRenderTarget(W, H, hf);
    this.dofRT = new THREE.WebGLRenderTarget(W >> 1, H >> 1, hf);
    this.depthRT = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { type: THREE.HalfFloatType, depthBuffer: true });
    this.mips = [];
    for (let i = 1; i <= 5; i++) {
      const w = Math.max(8, W >> i), h = Math.max(8, H >> i);
      this.mips.push({ a: new THREE.WebGLRenderTarget(w, h, hf), b: new THREE.WebGLRenderTarget(w, h, hf), w, h });
    }
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.qscene = new THREE.Scene();
    this.qscene.add(this.quad);
    const mk = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial(Object.assign({ uniforms, vertexShader: FSQ_VS, fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending }, extra));
    this.accMat = mk("uniform sampler2D tex; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb * k, k); }",
      { tex: { value: null }, k: { value: 1 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
    // depth of field: golden-angle gather, CoC from linear view depth (thin lens ~ |z-f|/z)
    this.dofMat = mk(`uniform sampler2D tCol, tDep; uniform vec2 px; uniform float focus, aper, maxR; varying vec2 vUv;
      float coc(float z){ return clamp(aper * abs(z - focus) / max(z, 0.01), 0.0, maxR); }
      void main(){
        float z0 = texture2D(tDep, vUv).r; float r0 = coc(z0);
        vec3 c0 = texture2D(tCol, vUv).rgb;
        if (r0 < 1.0) { gl_FragColor = vec4(c0, 1.0); return; }
        vec3 acc = c0; float wsum = 1.0;
        for (int i = 0; i < 16; i++) {
          float fi = float(i) + 0.5; float rr = sqrt(fi / 16.0) * r0; float an = fi * 2.39996;
          vec2 uv = vUv + vec2(cos(an), sin(an)) * rr * px;
          float zt = texture2D(tDep, uv).r; float rt = coc(zt);
          float w = smoothstep(rr - 2.0, rr + 0.5, max(rt, zt > z0 ? r0 : rt));
          vec3 ct = texture2D(tCol, uv).rgb;
          w *= 1.0 + 1.6 * smoothstep(1.2, 4.0, dot(ct, vec3(0.3, 0.5, 0.2)));
          acc += ct * w; wsum += w;
        }
        gl_FragColor = vec4(acc / wsum, 1.0); }`,
      { tCol: { value: null }, tDep: { value: null }, px: { value: new THREE.Vector2(1 / W, 1 / H) }, focus: { value: 5 }, aper: { value: 0 }, maxR: { value: 18 } });
    this.preMat = mk(`uniform sampler2D tex; uniform vec2 px; uniform float thr; varying vec2 vUv;
      void main(){ vec3 c = (texture2D(tex, vUv + px * vec2(-0.5,-0.5)).rgb + texture2D(tex, vUv + px * vec2(0.5,-0.5)).rgb + texture2D(tex, vUv + px * vec2(-0.5,0.5)).rgb + texture2D(tex, vUv + px * vec2(0.5,0.5)).rgb) * 0.25;
        float l = max(c.r, max(c.g, c.b)); float k = max(l - thr, 0.0); k = k * k / (k + 0.5 + 1e-4); gl_FragColor = vec4(c * k / max(l, 1e-4), 1.0); }`,
      { tex: { value: null }, px: { value: new THREE.Vector2() }, thr: { value: 1.0 } });
    this.downMat = mk(`uniform sampler2D tex; uniform vec2 px; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv + px * vec2(-1.0,-1.0)).rgb + texture2D(tex, vUv + px * vec2(1.0,-1.0)).rgb + texture2D(tex, vUv + px * vec2(-1.0,1.0)).rgb + texture2D(tex, vUv + px * vec2(1.0,1.0)).rgb;
        gl_FragColor = vec4(c * 0.25, 1.0); }`, { tex: { value: null }, px: { value: new THREE.Vector2() } });
    this.blurMat = mk(`uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tex, vUv).rgb * 0.2270270;
        c += (texture2D(tex, vUv + dir * 1.3846154).rgb + texture2D(tex, vUv - dir * 1.3846154).rgb) * 0.3162162;
        c += (texture2D(tex, vUv + dir * 3.2307692).rgb + texture2D(tex, vUv - dir * 3.2307692).rgb) * 0.0702703;
        gl_FragColor = vec4(c, 1.0); }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
    this.dustTex = makeDust();
    this.outMat = mk(`uniform sampler2D tex, b1, b2, b3, b4, b5, dust, tDof, tDep; uniform float useDof, focus, aper, maxR; uniform float bloom, dustAmt, expo, chroma, sat, vign, grain, seed, lbox, aspect, fade, flash, contrast;
      uniform vec3 tint, lift; varying vec2 vUv;
      vec3 aces(vec3 x){ x *= 0.6; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 toSRGB(vec3 c){ c = max(c, 0.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0/2.4)) - 0.055, step(0.0031308, c)); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
      void main(){
        vec2 q = vUv - 0.5; float r2 = dot(q * vec2(aspect, 1.0), q * vec2(aspect, 1.0));
        vec2 ca = q * chroma * (0.4 + r2);
        vec3 c; c.r = texture2D(tex, vUv - ca).r; c.g = texture2D(tex, vUv).g; c.b = texture2D(tex, vUv + ca).b;
        if (useDof > 0.5) { float z = texture2D(tDep, vUv).r; float cc = clamp(aper * abs(z - focus) / max(z, 0.01), 0.0, maxR);
          vec3 d; d.r = texture2D(tDof, vUv - ca).r; d.g = texture2D(tDof, vUv).g; d.b = texture2D(tDof, vUv + ca).b;
          c = mix(c, d, smoothstep(0.8, 2.6, cc)); }
        vec3 bl = texture2D(b1, vUv).rgb * 0.30 + texture2D(b2, vUv).rgb * 0.30 + texture2D(b3, vUv).rgb * 0.22 + texture2D(b4, vUv).rgb * 0.12 + texture2D(b5, vUv).rgb * 0.10;
        c += bl * bloom;
        vec3 big = texture2D(b4, vUv).rgb + texture2D(b5, vUv).rgb;
        c += texture2D(dust, vUv * vec2(aspect, 1.0) * 0.6).rgb * big * dustAmt;
        c *= expo * tint; c += flash;
        c = aces(c);
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, sat);
        c = clamp((c - 0.5) * contrast + 0.5, 0.0, 1.0);
        c = c + lift * (1.0 - c);
        c *= 1.0 - vign * smoothstep(0.15, 0.95, r2 * 1.6);
        vec3 s = toSRGB(c);
        s += (h(gl_FragCoord.xy) - 0.5) * grain + (h(gl_FragCoord.xy * 0.5 + 7.0) - 0.5) * grain * 0.5;
        float bar = step(0.5 - lbox * 0.5, abs(vUv.y - 0.5));
        s *= (1.0 - bar) * (1.0 - fade);
        gl_FragColor = vec4(clamp(s, 0.0, 1.0), 1.0); }`,
      { tex: { value: null }, tDof: { value: null }, tDep: { value: null }, useDof: { value: 0 }, focus: { value: 5 }, aper: { value: 0 }, maxR: { value: 16 }, b1: { value: null }, b2: { value: null }, b3: { value: null }, b4: { value: null }, b5: { value: null }, dust: { value: this.dustTex },
        bloom: { value: 0.6 }, dustAmt: { value: 0.0 }, expo: { value: 1 }, chroma: { value: 0.003 }, sat: { value: 1 }, vign: { value: 0.35 }, grain: { value: 0.035 }, seed: { value: 0 },
        lbox: { value: 0 }, aspect: { value: W / H }, fade: { value: 0 }, flash: { value: 0 }, contrast: { value: 1.06 }, tint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3(0.006, 0.008, 0.012) } });
    // linear view-space depth for the DOF (instancing-aware via the standard chunks)
    this.depthMat = new THREE.ShaderMaterial({
      vertexShader: `varying float vZ;
        void main(){
          #include <begin_vertex>
          #include <project_vertex>
          vZ = -mvPosition.z; }`,
      fragmentShader: "varying float vZ; void main(){ gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }",
      side: THREE.DoubleSide,
    });
    this.copyRT = new THREE.WebGLRenderTarget(W, H, hf);
    this.copyMat = mk("uniform sampler2D tex; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tex, vUv).rgb, 1.0); }", { tex: { value: null } });
    this.glassCount = () => { let c = 0; this.scene.traverseVisible((o) => { if (o.layers.mask === 4) c++; }); return c; };
    this.mirrors = [];
    this.post = {};
  }
  fsq(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.qscene, this.quadCam);
  }
  // pose(t) poses the scene for a (sub-frame) time t in seconds; samples across `shutter` seconds
  draw(pose, t, samples, shutter, post) {
    const r = this.renderer, FL = this.FL;
    const n = Math.max(1, Math.round(samples));
    if (FL.includes('cheap')) this.scene.traverse((o) => { if (o.material && o.material.transmission) { o.material.dispersion = 0; o.material.iridescence = 0; o.material.side = THREE.FrontSide; } });
    if (FL.includes('notrans')) this.scene.traverse((o) => { if (o.material && o.material.transmission) { o.material.transmission = 0; o.material.transparent = true; o.material.opacity = 0.2; } });
    r.setRenderTarget(this.acc);
    r.setClearColor(0x000000, 0);
    r.clear(true, true, true);
    for (let i = 0; i < n; i++) {
      const ts = n === 1 ? t : t - shutter / 2 + (shutter * (i + 0.5)) / n;
      pose(ts);
      this.camera.updateMatrixWorld();
      const sync = (lab) => { if (window.P3_DBGX) { const gl = r.getContext(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const n = performance.now(); console.log('T', lab, (n - (this._tt || n)).toFixed(0)); this._tt = n; } };
      sync('pose');
      if (FL.includes('nomirror')) this.mirrors.forEach((m) => (m.mesh.visible = false));
      for (const m of this.mirrors) if (m.mesh.visible) m.update(r, this.scene, this.camera);
      sync('mirror');
      r.setRenderTarget(this.rt);
      r.setClearColor(this.scene.userData.clear || 0x000000, 1);
      r.clear(true, true, true);
      // pass 1: everything but glass (layer 2)
      const mask = this.camera.layers.mask;
      this.camera.layers.disable(2);
      r.render(this.scene, this.camera);
      this.camera.layers.mask = mask;
      // pass 2: custom glass samples a copy of pass 1 (refraction) + analytic studio reflections
      GLASS_U.envRot.value = this.scene.environmentRotation.y;
      if (this.glassCount()) {
        this.copyMat.uniforms.tex.value = this.rt.texture;
        this.fsq(this.copyMat, this.copyRT);
        GLASS_U.tScene.value = this.copyRT.texture;
        GLASS_U.res.value.set(this.W, this.H);
        r.setRenderTarget(this.rt);
        this.camera.layers.set(2);
        const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
        r.render(this.scene, this.camera);
        r.shadowMap.autoUpdate = sm;
        this.camera.layers.mask = mask;
      }
      this.accMat.uniforms.tex.value = this.rt.texture;
      this.accMat.uniforms.k.value = 1 / n;
      this.fsq(this.accMat, this.acc);
      sync('scene');
    }
    const sync = (lab) => { if (window.P3_DBGX) { const gl = r.getContext(); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const n = performance.now(); console.log('T', lab, (n - (this._tt || n)).toFixed(0)); this._tt = n; } };
    if (n > 1) { pose(t); this.camera.updateMatrixWorld(); }
    const P = post;
    let src = this.acc, useDof = false;
    if (P.aper > 0.05 && !FL.includes('nodof')) {
      // depth pass (glass on layer 2 excluded so things seen through glass keep their own depth)
      const ov = this.scene.overrideMaterial, bg = this.scene.background;
      this.scene.overrideMaterial = this.depthMat;
      this.camera.layers.disable(2);
      const vis = [];
      this.scene.traverse((o) => { if (o.userData.noDepth && o.visible) { vis.push(o); o.visible = false; } });
      r.setRenderTarget(this.depthRT);
      r.setClearColor(0xffffff, 1);
      r.clear(true, true, true);
      r.setClearColor(new THREE.Color(1000, 0, 0), 1);
      r.clear(true, false, false);
      const sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      if (!FL.includes('nodepth')) r.render(this.scene, this.camera);
      r.shadowMap.autoUpdate = sm;
      vis.forEach((o) => (o.visible = true));
      this.camera.layers.enable(2);
      this.scene.overrideMaterial = ov; this.scene.background = bg;
      const u = this.dofMat.uniforms;
      u.tCol.value = this.acc.texture; u.tDep.value = this.depthRT.texture;
      u.focus.value = P.focus; u.aper.value = P.aper; u.maxR.value = P.maxR || 16;
      sync('depth');
      if (!FL.includes('nogather')) this.fsq(this.dofMat, this.dofRT);
      sync('dof');
      useDof = true;
    }
    // bloom chain
    const m0 = this.mips[0];
    this.preMat.uniforms.tex.value = src.texture;
    this.preMat.uniforms.px.value.set(1 / this.W, 1 / this.H);
    this.preMat.uniforms.thr.value = P.thr !== undefined ? P.thr : 1.0;
    this.fsq(this.preMat, m0.a);
    for (let i = 0; i < this.mips.length; i++) {
      const m = this.mips[i];
      if (i > 0) {
        const p = this.mips[i - 1];
        this.downMat.uniforms.tex.value = p.a.texture;
        this.downMat.uniforms.px.value.set(0.5 / p.w, 0.5 / p.h);
        this.fsq(this.downMat, m.a);
      }
      this.blurMat.uniforms.tex.value = m.a.texture; this.blurMat.uniforms.dir.value.set(1 / m.w, 0); this.fsq(this.blurMat, m.b);
      this.blurMat.uniforms.tex.value = m.b.texture; this.blurMat.uniforms.dir.value.set(0, 1 / m.h); this.fsq(this.blurMat, m.a);
    }
    sync('bloom');
    const u = this.outMat.uniforms;
    u.tex.value = src.texture;
    u.useDof.value = useDof && !FL.includes('nouse') ? 1 : 0; u.tDof.value = this.dofRT.texture; u.tDep.value = this.depthRT.texture;
    u.focus.value = P.focus; u.aper.value = P.aper; u.maxR.value = P.maxR || 16;
    ["b1", "b2", "b3", "b4", "b5"].forEach((k, i) => (u[k].value = this.mips[i].a.texture));
    u.bloom.value = P.bloom !== undefined ? P.bloom : 0.6;
    u.dustAmt.value = P.dust !== undefined ? P.dust : 0.25;
    u.expo.value = P.expo !== undefined ? P.expo : 1;
    u.chroma.value = P.chroma !== undefined ? P.chroma : 0.004;
    u.sat.value = P.sat !== undefined ? P.sat : 1;
    u.vign.value = P.vign !== undefined ? P.vign : 0.4;
    u.grain.value = P.grain !== undefined ? P.grain : 0.03;
    u.lbox.value = P.lbox || 0;
    u.fade.value = P.fade || 0;
    u.flash.value = P.flash || 0;
    u.contrast.value = P.contrast || 1.06;
    u.tint.value.set(...(P.tint || [1, 1, 1]));
    u.seed.value = (Math.floor(t * 30) % 97) * 1.37;
    this.fsq(this.outMat, null);
    sync('out');
    if (false) { const gl = r.getContext(); const px = new Uint8Array(4); gl.readPixels(this.W >> 1, this.H >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const f = new Float32Array(4); r.readRenderTargetPixels(this.acc, this.W >> 1, this.H >> 1, 1, 1, f); console.log('dbg center', px.join(','), 'acc', Array.from(f).map((x) => x.toFixed(3)).join(','), 'calls', r.info.render.calls, 'err', gl.getError()); }
  }
}

// planar mirror (after three's Reflector): renders the scene from the mirrored camera into a small RT;
// the floor shader blurs it (glossy), fades it with fresnel and adds a subtle polished-stone base.
export class Mirror {
  constructor(size, res, { color = 0x050506, strength = 0.55, blur = 2.0 } = {}) {
    this.rt = new THREE.WebGLRenderTarget(res[0], res[1], { type: THREE.HalfFloatType, depthBuffer: true, samples: 0 });
    this.texMat = new THREE.Matrix4();
    this.vcam = new THREE.PerspectiveCamera();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tRefl: { value: this.rt.texture }, texMat: { value: this.texMat }, base: { value: new THREE.Color(color) }, strength: { value: strength },
        px: { value: new THREE.Vector2(blur / res[0], blur / res[1]) }, glow: { value: new THREE.Color(0, 0, 0) }, glowPos: { value: new THREE.Vector3() }, glowR: { value: 3 } },
      vertexShader: `uniform mat4 texMat; varying vec4 vUv; varying vec3 vW;
        void main(){ vUv = texMat * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tRefl; uniform vec3 base, glow, glowPos; uniform float strength, glowR; uniform vec2 px; varying vec4 vUv; varying vec3 vW;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        void main(){
          vec2 uv = vUv.xy / vUv.w;
          vec3 r = texture2D(tRefl, uv).rgb * 0.2;
          r += (texture2D(tRefl, uv + px * vec2(1.0, 0.3)).rgb + texture2D(tRefl, uv - px * vec2(1.0, 0.3)).rgb + texture2D(tRefl, uv + px * vec2(-0.3, 1.0)).rgb + texture2D(tRefl, uv - px * vec2(-0.3, 1.0)).rgb) * 0.14;
          r += (texture2D(tRefl, uv + px * vec2(2.2, 1.5)).rgb + texture2D(tRefl, uv - px * vec2(2.2, 1.5)).rgb + texture2D(tRefl, uv + px * vec2(-1.5, 2.2)).rgb + texture2D(tRefl, uv - px * vec2(-1.5, 2.2)).rgb) * 0.06;
          vec3 V = normalize(cameraPosition - vW); float fres = 0.18 + 0.82 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
          float n = vn(vW.xz * 1.3) * 0.6 + vn(vW.xz * 5.0) * 0.4;
          vec3 c = base * (0.75 + 0.5 * n) + r * strength * fres * (0.8 + 0.4 * n);
          float d = length(vW.xz - glowPos.xz); c += glow * exp(-d * d / (glowR * glowR));
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), this.mat);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.userData.mirror = true;
  }
  update(renderer, scene, camera) {
    const m = this.mesh, vc = this.vcam;
    m.updateMatrixWorld();
    const rp = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld);
    const cp = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const rot = new THREE.Matrix4().extractRotation(m.matrixWorld);
    const normal = new THREE.Vector3(0, 0, 1).applyMatrix4(rot);
    const view = rp.clone().sub(cp);
    if (view.dot(normal) > 0) return;
    view.reflect(normal).negate().add(rp);
    rot.extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(cp);
    const target = rp.clone().sub(look).reflect(normal).negate().add(rp);
    vc.position.copy(view);
    vc.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
    vc.lookAt(target);
    vc.far = camera.far; vc.near = camera.near;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    this.texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.texMat.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse).multiply(m.matrixWorld);
    // oblique near plane = mirror plane
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, rp).applyMatrix4(vc.matrixWorldInverse);
    const cl = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = vc.projectionMatrix, q = new THREE.Vector4();
    q.x = (Math.sign(cl.x) + pm.elements[8]) / pm.elements[0];
    q.y = (Math.sign(cl.y) + pm.elements[9]) / pm.elements[5];
    q.z = -1.0; q.w = (1.0 + pm.elements[10]) / pm.elements[14];
    cl.multiplyScalar(2.0 / cl.dot(q));
    pm.elements[2] = cl.x; pm.elements[6] = cl.y; pm.elements[10] = cl.z + 1.0; pm.elements[14] = cl.w;
    m.visible = false;
    vc.layers.mask = camera.layers.mask;
    vc.layers.disable(4); // layer 4: things that must not reflect
    vc.layers.disable(2); // custom glass samples the main view; not valid in the mirror
    const sm = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, true, true);
    renderer.render(scene, vc);
    renderer.shadowMap.autoUpdate = sm;
    m.visible = true;
  }
}

// procedural lens dust: soft specks and a couple of smudges (seeded), tiled
function makeDust() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 512, 512);
  let a = 1234567;
  const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 2 + rnd() * rnd() * 22, o = 0.15 + rnd() * 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${o})`); gr.addColorStop(0.7, `rgba(255,255,255,${o * 0.6})`); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 4; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 60 + rnd() * 90;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.10)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// procedural studio environment -> PMREM: dark gradient dome + softbox strips (gives glass and chrome their lines)
export function makeEnv(renderer, { warm = 1 } = {}) {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
      vec3 c = mix(vec3(0.006, 0.006, 0.007), vec3(0.06, 0.062, 0.07), smoothstep(-0.3, 0.9, y));
      c += vec3(0.35, 0.02, 0.05) * 0.10 * exp(-pow((vP.x + 0.8) * 2.0, 2.0)) * smoothstep(-0.2, 0.3, y);
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  s.add(dome);
  const box = (w, h, pos, look, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); s.add(m);
  };
  box(34, 7, [0, 22, -10], [0, 0, 0], 0xffffff, 3.5);           // overhead strip
  box(7, 30, [-24, 6, 6], [0, 0, 0], 0xfff2e6, 2.8 * warm);      // left tall softbox
  box(5, 26, [22, 8, -14], [0, 0, 0], 0xe8eeff, 2.4);            // right rim strip
  box(16, 2.5, [6, 3, 26], [0, 0, 0], 0xffffff, 1.4);            // front low strip
  box(6, 6, [-8, 2, -28], [0, 0, 0], 0xff2a40, 1.6);             // red accent card
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return env;
}
