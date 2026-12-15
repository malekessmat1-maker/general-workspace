import * as THREE from "three";
import { type ReelId, reelPoster, reelSrc } from "./reel";

const SPACING = 3.1;
const PANEL_W = 1.35;
const PANEL_H = 2.4;

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z -= p.x * p.x * 0.22; // a slight curve, like a screen wrapping the viewer
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D map;
  uniform float fade;
  uniform float glow;
  varying vec2 vUv;
  float box(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(${PANEL_W.toFixed(2)}, ${PANEL_H.toFixed(2)});
    float d = box(p, vec2(${(PANEL_W / 2).toFixed(3)}, ${(PANEL_H / 2).toFixed(3)}), 0.07);
    float aa = fwidth(d) + 0.001;
    float a = 1.0 - smoothstep(-aa, aa, d);
    vec3 c = texture2D(map, vUv).rgb;
    float rim = (1.0 - smoothstep(0.0, 0.018, abs(d))) * glow;
    gl_FragColor = vec4(c + vec3(1.0, 0.36, 0.12) * rim, a * fade);
    #include <colorspace_fragment>
  }
`;

type Panel = {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  id: ReelId;
  poster: THREE.Texture;
  isFinal: boolean;
};

export type Tunnel = {
  /** Draws one frame. `p` is scroll progress 0–1; `mx`/`my` are the pointer in −1…1. */
  render: (p: number, mx: number, my: number, time: number) => void;
  resize: (w: number, h: number) => void;
  pauseVideos: () => void;
  dispose: () => void;
};

/**
 * A corridor of real sample edits. The camera flies through it as the page scrolls and stops on one
 * final panel. Panels show a poster until they get close, then swap to a live video texture, and
 * only `maxVideos` play at once so phones keep up.
 */
export function createTunnel(canvas: HTMLCanvasElement, clips: ReelId[], opts: { mobile: boolean }): Tunnel {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !opts.mobile, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
  const maxVideos = opts.mobile ? 3 : 7;
  const count = Math.min(clips.length, opts.mobile ? 13 : clips.length);
  const loader = new THREE.TextureLoader();
  const geometry = new THREE.PlaneGeometry(PANEL_W, PANEL_H, 18, 1);
  const panels: Panel[] = [];
  const pathEnd = (count - 1) * SPACING;

  for (let i = 0; i < count; i++) {
    const id = clips[i];
    const poster = loader.load(reelPoster(id));
    poster.colorSpace = THREE.SRGBColorSpace;
    const isFinal = i === count - 1;
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { map: { value: poster }, fade: { value: 0 }, glow: { value: isFinal ? 1 : 0.35 } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    if (isFinal) {
      mesh.position.set(0, 0, -pathEnd);
    } else {
      const angle = i * 2.399963; // golden angle, so panels never line up
      // The first panels sit close together so they fill the wordmark
      const radius = ((opts.mobile ? 1.15 : 1.75) + (i % 3) * 0.28) * (i < 6 ? 0.62 : 1);
      const aspectX = opts.mobile ? 0.8 : 1.5;
      mesh.position.set(Math.cos(angle) * radius * aspectX, Math.sin(angle) * radius * 0.72, -i * SPACING);
      mesh.rotation.y = -mesh.position.x * 0.2;
      mesh.rotation.x = mesh.position.y * 0.08;
      mesh.rotation.z = Math.sin(i * 7.3) * 0.05;
    }
    scene.add(mesh);
    panels.push({ mesh, id, poster, isFinal });
  }

  // Dust in the projector beam
  const dustCount = opts.mobile ? 260 : 700;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const s = Math.sin(i * 12.9898) * 43758.5453;
    const t = Math.sin(i * 78.233) * 12543.1234;
    const u = Math.sin(i * 39.425) * 24634.6345;
    dustPos[i * 3] = (s - Math.floor(s) - 0.5) * 14;
    dustPos[i * 3 + 1] = (t - Math.floor(t) - 0.5) * 9;
    dustPos[i * 3 + 2] = 5 - (u - Math.floor(u)) * (pathEnd + 12);
  }
  const dustGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({ color: 0xffb08a, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  scene.add(new THREE.Points(dustGeo, dustMat));

  // Safe-area frames to fly through: the editor's own marks, drawn in Ember
  const gateMats: THREE.LineBasicMaterial[] = [];
  const gates: THREE.LineLoop[] = [];
  const gatePts = [[-1, -0.5625], [1, -0.5625], [1, 0.5625], [-1, 0.5625]].map(([x, y]) => new THREE.Vector3(x * 3.4, y * 3.4, 0));
  const gateGeo = new THREE.BufferGeometry().setFromPoints(gatePts);
  for (let z = SPACING * 2.5; z < pathEnd - SPACING; z += SPACING * 4) {
    const mat = new THREE.LineBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0 });
    const gate = new THREE.LineLoop(gateGeo, mat);
    gate.position.z = -z;
    scene.add(gate);
    gates.push(gate);
    gateMats.push(mat);
  }

  // Live video, created only when a panel first gets close
  const videos = new Map<ReelId, { el: HTMLVideoElement; tex: THREE.VideoTexture }>();
  const videoFor = (id: ReelId) => {
    let v = videos.get(id);
    if (!v) {
      const el = document.createElement("video");
      // Clips may come from the media host (NEXT_PUBLIC_MEDIA_BASE, R2): WebGL textures need a CORS-clean video.
      el.crossOrigin = "anonymous";
      el.src = reelSrc(id);
      el.muted = true;
      el.loop = true;
      el.playsInline = true;
      el.preload = "auto";
      const tex = new THREE.VideoTexture(el);
      tex.colorSpace = THREE.SRGBColorSpace;
      v = { el, tex };
      videos.set(id, v);
    }
    return v;
  };

  let finishDist = 2.7;
  const resize = (w: number, h: number) => {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Stop where the final panel fills the height (or the width, on very narrow screens)
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    finishDist = Math.max(PANEL_H / (2 * tan * 0.86), PANEL_W / (2 * tan * camera.aspect * 0.9));
  };

  const render: Tunnel["render"] = (p, mx, my, time) => {
    const eased = p * p * (3 - 2 * p) * 0.35 + p * 0.65;
    const camZ = THREE.MathUtils.lerp(3.2, -pathEnd + finishDist, eased);
    const settle = THREE.MathUtils.smoothstep(p, 0.82, 1);
    const drift = 1 - settle;
    camera.position.set(
      Math.sin(eased * 5) * 0.32 * drift + mx * 0.3 * drift,
      Math.cos(eased * 4) * 0.2 * drift - my * 0.2 * drift,
      camZ,
    );
    camera.lookAt(mx * 0.12 * drift, -my * 0.08 * drift, camZ - 6);
    camera.rotation.z = Math.sin(eased * 3) * 0.05 * drift;

    const near = panels
      .map((panel) => ({ panel, d: camZ - panel.mesh.position.z }))
      .filter(({ d }) => d > 0.2 && d < 17)
      .sort((a, b) => (a.panel.isFinal ? -1 : b.panel.isFinal ? 1 : a.d - b.d))
      .slice(0, maxVideos);
    const live = new Set(near.map(({ panel }) => panel.id));

    for (const panel of panels) {
      const d = camZ - panel.mesh.position.z;
      const far = 1 - THREE.MathUtils.smoothstep(d, 15, 27);
      const close = panel.isFinal ? 1 : THREE.MathUtils.smoothstep(d, 0.3, 1.6);
      const u = panel.mesh.material.uniforms;
      u.fade.value = far * close;
      panel.mesh.visible = u.fade.value > 0.003;
      if (live.has(panel.id)) {
        const v = videoFor(panel.id);
        if (v.el.paused) v.el.play().catch(() => {});
        if (v.el.readyState >= 2) u.map.value = v.tex;
      } else {
        u.map.value = panel.poster;
      }
    }
    for (const [id, v] of videos) if (!live.has(id) && !v.el.paused) v.el.pause();

    gates.forEach((g, i) => {
      const d = camZ - g.position.z;
      gateMats[i].opacity = d > 0 ? 0.5 * (1 - THREE.MathUtils.smoothstep(d, 4, 20)) * THREE.MathUtils.smoothstep(d, 0.2, 1.5) : 0;
    });
    dustMat.opacity = 0.55 * drift + 0.1;
    dustGeo.attributes.position.needsUpdate = false;
    scene.rotation.z = Math.sin(time * 0.00012) * 0.012 * drift;
    renderer.render(scene, camera);
  };

  return {
    render,
    resize,
    pauseVideos: () => videos.forEach((v) => v.el.pause()),
    dispose: () => {
      videos.forEach((v) => {
        v.el.pause();
        v.el.removeAttribute("src");
        v.el.load();
        v.tex.dispose();
      });
      panels.forEach((panel) => {
        panel.poster.dispose();
        panel.mesh.material.dispose();
      });
      geometry.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      gateGeo.dispose();
      gateMats.forEach((mat) => mat.dispose());
      renderer.dispose();
    },
  };
}
