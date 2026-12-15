/**
 * The 3D renderer of an animated scene: the customer's own VRM characters (VRM 1.0 or 0.x, loaded with
 * @pixiv/three-vrm, MIT) on a simple set, drawn one frame at a time from the 3D stage (stage3d.ts). Each model's own
 * licence is read when it loads, and one that does not allow commercial use is refused (license.ts vrmMetaAllows).
 *
 * Faces use the VRM expressions (aa / ih / ou / ee / oh, blink), heads and bodies the humanoid bones, hair and
 * clothes the model's own spring bones, stepped at the film's frame rate so an export is the same every time.
 * Browser-only: three and three-vrm are loaded with import() by the caller, never on the server.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MToonMaterialLoaderPlugin, VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { createVRMAnimationClip, VRMAnimationLoaderPlugin, type VRMAnimation } from "@pixiv/three-vrm-animation";
import { vrmMetaAllows } from "./license.ts";
import type { PuppetParams } from "./puppet.ts";
import type { Stage3DFrame } from "./stage3d.ts";
import { armPose, NO_GESTURE, type HandWeights } from "./gesture.ts";
import { hdriLook, hdriUrl } from "./hdri.ts";

/**
 * How bright a 360° HDR photograph is: its mean light (the sun counts) and its median (the sun doesn't). Photographs
 * range from a dim room to a midday sky thousands of times brighter, so the stage evens them out with these.
 */
export function brightnessOf(data: ArrayLike<number>, width: number, height: number, step = 4): { mean: number; median: number } {
  const lum: number[] = [];
  let sum = 0, total = 0;
  for (let y = 0; y < height; y += step) {
    const cl = Math.cos((0.5 - (y + 0.5) / height) * Math.PI);
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const l = 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!;
      lum.push(l);
      sum += l * cl;
      total += cl;
    }
  }
  lum.sort((a, b) => a - b);
  return { mean: total ? sum / total : 0, median: lum[lum.length >> 1] ?? 0 };
}

/**
 * The light a 360° HDR photograph casts, as three's 9 spherical-harmonic coefficients (RGB each), so the characters'
 * toon material is lit by it through a LightProbe (MToon reads light probes, not environment maps). `data` is the
 * equirect image as RGBA floats, row 0 at the top (straight up); `step` samples every n-th pixel.
 */
export function shFromEquirect(data: ArrayLike<number>, width: number, height: number, step = 4): THREE.SphericalHarmonics3 {
  const sh = new THREE.SphericalHarmonics3();
  const basis = new Array<number>(9).fill(0);
  const dir = new THREE.Vector3();
  let total = 0;
  for (let y = 0; y < height; y += step) {
    const lat = (0.5 - (y + 0.5) / height) * Math.PI;
    const cl = Math.cos(lat);
    for (let x = 0; x < width; x += step) {
      const lon = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      dir.set(cl * Math.cos(lon), Math.sin(lat), cl * Math.sin(lon));
      THREE.SphericalHarmonics3.getBasisAt(dir, basis as unknown as number[]);
      const i = (y * width + x) * 4;
      const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
      for (let k = 0; k < 9; k++) {
        const w = basis[k]! * cl;
        sh.coefficients[k]!.x += r * w;
        sh.coefficients[k]!.y += g * w;
        sh.coefficients[k]!.z += b * w;
      }
      total += cl;
    }
  }
  const norm = (4 * Math.PI) / total;
  for (const c of sh.coefficients) c.multiplyScalar(norm);
  return sh;
}

/** Both arms for this moment's gesture weights (rest when there is none). */
function poseArms(vrm: VRM, hands: HandWeights) {
  for (const side of ["left", "right"] as const) {
    const p = armPose(side, hands.kind, side === "left" ? hands.left : hands.right);
    vrm.humanoid?.getNormalizedBoneNode(`${side}UpperArm`)?.rotation.set(rad(p.upper[0]), rad(p.upper[1]), rad(p.upper[2]));
    vrm.humanoid?.getNormalizedBoneNode(`${side}LowerArm`)?.rotation.set(rad(p.lower[0]), rad(p.lower[1]), rad(p.lower[2]));
  }
}

export type VrmActor = {
  actorId: string; x: number; z: number; yawDeg: number; heightM: number; file: ArrayBuffer; name: string;
  /** The customer's own body motion for this character (.vrma, looped under the face, gaze and lip sync). */
  motion?: { file: ArrayBuffer; name: string };
};
type Motion = { mixer: THREE.AnimationMixer; seconds: number };

const rad = (d: number) => (d * Math.PI) / 180;

/** Era's puppet parameters as VRM expression weights (the five vowels and the blinks). */
export function expressionsOf(p: PuppetParams): Record<string, number> {
  const open = p.mouthOpen, form = p.mouthForm;
  return {
    aa: open * (1 - Math.abs(form) * 0.5),
    ih: open * Math.max(0, form) * 0.6,
    ee: Math.max(0, form) * 0.35 * (0.4 + open),
    ou: open * Math.max(0, -form),
    oh: open * Math.max(0, -form) * 0.5,
    happy: Math.max(0, form - 0.1) * 0.25,
    blinkLeft: 1 - p.eyeOpenL,
    blinkRight: 1 - p.eyeOpenR,
  };
}

/** A .vrma body motion retargeted onto this character (the humanoid bones; its face and look-at tracks are left out). */
async function loadMotion(m: { file: ArrayBuffer; name: string }, vrm: VRM): Promise<Motion> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  const gltf = await new Promise<{ userData: Record<string, unknown> } | null>((res) => loader.parse(m.file, "", (g) => res(g as never), () => res(null)));
  const anim = (gltf?.userData?.vrmAnimations as VRMAnimation[] | undefined)?.[0];
  if (!anim || !anim.humanoidTracks.rotation.size) throw new Error(`${m.name} isn’t a body motion Era can read (.vrma).`);
  // Faces and gaze come from the scene (lip sync, blinks, looking at the other speaker), not from the clip.
  anim.expressionTracks.preset.clear();
  anim.expressionTracks.custom.clear();
  anim.lookAtTrack = null;
  const clip = createVRMAnimationClip(anim, vrm);
  const mixer = new THREE.AnimationMixer(vrm.scene);
  mixer.clipAction(clip).play();
  return { mixer, seconds: clip.duration };
}

/** What VrmStage needs of a renderer: WebGL's, or WebGPU's (three/webgpu, which falls back to WebGL 2 by itself). */
type Renderer = { setSize(w: number, h: number, style?: boolean): void; render(scene: THREE.Object3D, camera: THREE.Camera): unknown; dispose(): void; outputColorSpace: string };

export class VrmStage {
  readonly canvas: HTMLCanvasElement;
  private renderer: Renderer | null = null;
  private webgpu: boolean;
  private nodeMaterial: typeof THREE.Material | null = null;
  private scene = new THREE.Scene();
  private hemi = new THREE.HemisphereLight("#fff7ec", "#8a8174", 1.4);
  private key = new THREE.DirectionalLight("#ffffff", 1.6);
  private probe: THREE.LightProbe | null = null;
  private envMap: THREE.Texture | null = null;
  private camera = new THREE.PerspectiveCamera(30, 9 / 16, 0.05, 100);
  private actors = new Map<string, VRM>();
  private motions = new Map<string, Motion>();
  private lastFrame = -1;
  private fps = 30;

  /**
   * `webgpu`: draw with three's WebGPURenderer and VRM's MToon node material (Rushes 8.0's 3D pipeline), loaded only
   * then. Where the browser has no WebGPU, three draws the same scene through its WebGL 2 backend. Off: WebGL, as before.
   */
  constructor(width: number, height: number, { webgpu = false }: { webgpu?: boolean } = {}) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = width;
    this.canvas.height = height;
    this.webgpu = webgpu;
    if (!webgpu) this.renderer = this.ready(new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: true }));
    this.camera.aspect = width / height;
    this.scene.background = new THREE.Color("#d9d2c5");
    this.scene.add(this.hemi);
    this.key.position.set(1.5, 3, 2.5);
    this.scene.add(this.key);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshStandardMaterial({ color: "#b8ab98", roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
  }

  private ready<R extends Renderer>(r: R): R {
    r.setSize(this.canvas.width, this.canvas.height, false);
    r.outputColorSpace = THREE.SRGBColorSpace;
    return r;
  }

  /** The WebGPU renderer and MToon's node material, made once (three/webgpu shares three's core, so the scene is the same). */
  private async startWebGpu() {
    if (this.renderer) return;
    const [{ WebGPURenderer }, { MToonNodeMaterial }] = await Promise.all([import("three/webgpu"), import("@pixiv/three-vrm/nodes")]);
    const r = new WebGPURenderer({ canvas: this.canvas, antialias: true });
    await r.init();
    this.renderer = this.ready(r as unknown as Renderer);
    this.nodeMaterial = MToonNodeMaterial as unknown as typeof THREE.Material;
  }

  /** Whether frames are drawn through WebGPU itself (false: WebGL, or WebGPU's WebGL 2 fallback). */
  get onWebGpu(): boolean {
    const b = (this.renderer as { backend?: { isWebGPUBackend?: boolean } } | null)?.backend;
    return !!b?.isWebGPUBackend;
  }

  /**
   * The scene's light: one of the lighting looks (hdri.ts), or the built-in set lights for "studio" / unknown ids.
   * The photograph lights the characters (a light probe made from it, plus a softer key light) and shows, blurred,
   * behind them. Throws when the light's file can't be read, leaving the set lights as they were.
   */
  async setLight(id: string | null | undefined) {
    const look = hdriLook(id);
    if (!look) return;
    const { HDRLoader } = await import("three/addons/loaders/HDRLoader.js");
    const tex = await new HDRLoader().setDataType(THREE.FloatType).loadAsync(hdriUrl(look));
    const img = tex.image as { data: Float32Array; width: number; height: number };
    tex.mapping = THREE.EquirectangularReflectionMapping;
    this.envMap = tex;
    // Evened out: the characters get about as much light as on the studio set, the backdrop sits at mid-grey.
    const { mean, median } = brightnessOf(img.data, img.width, img.height);
    this.probe = new THREE.LightProbe(shFromEquirect(img.data, img.width, img.height), (look.intensity * 1.1) / Math.max(mean, 1e-4));
    this.scene.add(this.probe);
    this.scene.environment = tex;
    this.scene.environmentIntensity = look.intensity / Math.max(mean, 1e-4);
    this.scene.background = tex;
    this.scene.backgroundIntensity = Math.min(4, 0.35 / Math.max(median, 1e-4));
    this.scene.backgroundBlurriness = 0.3;
    this.hemi.intensity = 0.25;
    this.key.intensity = 0.9;
  }

  /** Loads every actor. Throws with the model's name when one cannot be read or its licence refuses this use. */
  async load(actors: VrmActor[], fps: number) {
    this.fps = fps;
    if (this.webgpu) await this.startWebGpu();
    const loader = new GLTFLoader();
    const materialType = this.nodeMaterial;
    loader.register((parser) => (materialType ? new VRMLoaderPlugin(parser, { mtoonMaterialPlugin: new MToonMaterialLoaderPlugin(parser, { materialType }) }) : new VRMLoaderPlugin(parser)));
    for (const a of actors) {
      const gltf = await loader.parseAsync(a.file.slice(0), "").catch(() => null);
      const vrm = gltf?.userData?.vrm as VRM | undefined;
      if (!gltf || !vrm) throw new Error(`${a.name} isn’t a VRM character Era can read.`);
      const allowed = vrmMetaAllows(vrm.meta as unknown as Record<string, unknown>);
      if (!allowed.ok) throw new Error(`${a.name}: ${allowed.reason}.`);
      VRMUtils.rotateVRM0(vrm);
      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      // Stand the model at the actor's height, on their mark, facing their way.
      const box = new THREE.Box3().setFromObject(vrm.scene);
      const h = Math.max(0.3, box.max.y - box.min.y);
      vrm.scene.scale.setScalar(a.heightM / h);
      vrm.scene.position.set(a.x, -box.min.y * (a.heightM / h), a.z);
      vrm.scene.rotation.y = rad(a.yawDeg);
      // Arms down from the T-pose.
      poseArms(vrm, NO_GESTURE);
      this.scene.add(vrm.scene);
      this.actors.set(a.actorId, vrm);
      if (a.motion) this.motions.set(a.actorId, await loadMotion(a.motion, vrm));
    }
  }

  /** Poses everyone and the camera for a frame and draws it onto `canvas`. */
  render(frame: Stage3DFrame) {
    // Spring bones step at the film's rate; a jump back (or forward) starts them from rest.
    const step = frame.i === this.lastFrame + 1 ? 1 / this.fps : 0;
    if (step === 0) for (const vrm of this.actors.values()) vrm.springBoneManager?.reset();
    this.lastFrame = frame.i;
    for (const a of frame.actors) {
      const vrm = this.actors.get(a.actorId);
      if (!vrm) continue;
      const p = a.params;
      const ex = expressionsOf(p);
      for (const [k, v] of Object.entries(ex)) vrm.expressionManager?.setValue(k, Math.min(1, Math.max(0, v)));
      const bone = (n: Parameters<NonNullable<VRM["humanoid"]>["getNormalizedBoneNode"]>[0]) => vrm.humanoid?.getNormalizedBoneNode(n);
      const motion = this.motions.get(a.actorId);
      // A body motion plays first, on the film's clock (looped), so an export is the same every time.
      if (motion) motion.mixer.setTime(motion.seconds > 0 ? frame.t % motion.seconds : 0);
      bone("head")?.rotation.set(rad(-p.headPitch * 0.6), rad(p.headYaw * 0.6), rad(-p.headRoll * 0.6));
      bone("neck")?.rotation.set(rad(-p.headPitch * 0.4), rad(p.headYaw * 0.4), rad(-p.headRoll * 0.4));
      if (!motion) {
        bone("spine")?.rotation.set(rad(p.bodyLean), rad(p.bodyYaw), rad(-p.bodyRoll));
        bone("chest")?.rotation.set(rad(-p.breath * 1.5), 0, 0);
      }
      bone("leftEye")?.rotation.set(rad(-p.eyeY * 10), rad(p.eyeX * 12), 0);
      bone("rightEye")?.rotation.set(rad(-p.eyeY * 10), rad(p.eyeX * 12), 0);
      // The arms gesture only when no body motion drives them.
      if (!motion) poseArms(vrm, a.hands ?? NO_GESTURE);
      vrm.update(step);
    }
    const c = frame.camera;
    this.camera.fov = c.fovDeg;
    this.camera.position.set(...c.position);
    this.camera.lookAt(new THREE.Vector3(...c.target));
    this.camera.updateProjectionMatrix();
    this.renderer?.render(this.scene, this.camera);
  }

  destroy() {
    for (const m of this.motions.values()) m.mixer.stopAllAction();
    this.motions.clear();
    for (const vrm of this.actors.values()) VRMUtils.deepDispose(vrm.scene);
    this.actors.clear();
    this.envMap?.dispose();
    this.renderer?.dispose();
  }
}
