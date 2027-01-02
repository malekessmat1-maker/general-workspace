/**
 * The Pixi v8 fallback of PuppetEngine: Era's 2D rigs (rig.ts) as skinned MeshSimple parts, three views, mouth and
 * eye swaps. Browser-only: loaded with import() by puppet.ts. It draws only when renderFrame() is called.
 * `textureUrl` turns an asset id into its URL (the asset pack's, after the licence gate passed).
 */
import { Assets, Container, MeshSimple, Texture, autoDetectRenderer, type Renderer } from "pixi.js";
import { REST, cleanParams, type PuppetAsset, type PuppetEngine, type PuppetParams, type PuppetView } from "./puppet.ts";
import { boneAngles, boneMatrices, mouthShape, skin, viewFor, type PuppetRig, type RigView } from "./rig.ts";

export class PixiRigEngine implements PuppetEngine {
  readonly kind = "pixi" as const;
  private stage = new Container();
  private rig: PuppetRig | null = null;
  private meshes = new Map<string, MeshSimple>(); // `${view}/${part}`
  private textures = new Map<string, Texture>();
  private params: PuppetParams = { ...REST };
  private frame: PuppetView | null = null;

  private renderer: Renderer;
  private canvas: HTMLCanvasElement;
  private textureUrl: (id: string) => string;
  private constructor(renderer: Renderer, canvas: HTMLCanvasElement, textureUrl: (id: string) => string) {
    this.renderer = renderer;
    this.canvas = canvas;
    this.textureUrl = textureUrl;
  }

  static async create(canvas: HTMLCanvasElement, textureUrl: (id: string) => string = (id) => id): Promise<PixiRigEngine> {
    const renderer = await autoDetectRenderer({ canvas, width: canvas.width, height: canvas.height, backgroundAlpha: 0, antialias: true, preference: "webgl" });
    return new PixiRigEngine(renderer, canvas, textureUrl);
  }

  async load(asset: PuppetAsset) {
    if (asset.kind !== "rig") throw new Error("not a 2D rig");
    this.rig = asset.rig;
    const ids = [...new Set(Object.values(asset.rig.views).flatMap((v) => [...v.parts.map((p) => p.texture), ...Object.values(v.mouth?.shapes ?? {}), ...(v.eyes ? [...v.eyes.open, ...v.eyes.shut] : [])]))];
    const missing: string[] = [];
    await Promise.all(ids.map(async (id) => {
      try { this.textures.set(id, await Assets.load<Texture>(this.textureUrl(id))); } catch { missing.push(id); }
    }));
    this.stage.removeChildren();
    this.meshes.clear();
    for (const [view, def] of Object.entries(asset.rig.views) as [RigView, NonNullable<PuppetRig["views"][RigView]>][]) {
      const layer = new Container({ label: view, visible: false });
      for (const p of [...def.parts].sort((a, b) => a.z - b.z)) {
        const mesh = new MeshSimple({ texture: this.textures.get(p.texture) ?? Texture.EMPTY, vertices: new Float32Array(p.vertices), uvs: new Float32Array(p.uvs), indices: new Uint32Array(p.indices) });
        mesh.label = p.id;
        layer.addChild(mesh);
        this.meshes.set(`${view}/${p.id}`, mesh);
      }
      this.stage.addChild(layer);
    }
    return { missing };
  }

  set(params: Partial<PuppetParams>) { this.params = { ...this.params, ...cleanParams(params) }; }
  view(v: PuppetView | null) { this.frame = v; }

  renderFrame() {
    const rig = this.rig;
    if (!rig) return;
    const { view, mirror } = viewFor(rig, this.params.headYaw);
    const def = rig.views[view]!;
    for (const layer of this.stage.children) layer.visible = layer.label === view;
    const layer = this.stage.children.find((c) => c.label === view)!;
    const mats = boneMatrices(def.bones, boneAngles(this.params, view));
    for (const p of def.parts) {
      const mesh = this.meshes.get(`${view}/${p.id}`);
      if (!mesh) continue;
      mesh.vertices = skin(p, mats);
      if (def.mouth?.part === p.id) {
        const id = def.mouth.shapes[mouthShape(this.params.mouthOpen, this.params.mouthForm)] ?? def.mouth.shapes.X ?? p.texture;
        mesh.texture = this.textures.get(id) ?? mesh.texture;
      }
      const eye = def.eyes?.parts.indexOf(p.id) ?? -1;
      if (eye >= 0 && def.eyes) {
        const open = eye === 0 ? this.params.eyeOpenL : this.params.eyeOpenR;
        mesh.texture = this.textures.get(open < 0.35 ? def.eyes.shut[eye] : def.eyes.open[eye]) ?? mesh.texture;
      }
    }
    // Framing: the asked view of the model (model units = the view's pixels, +y up from its centre), else all of it.
    const W = this.canvas.width, H = this.canvas.height;
    const f = this.frame ?? { x: 0, y: 0, width: def.width, height: def.height };
    const k = Math.min(W / f.width, H / f.height);
    layer.scale.set(mirror ? -k : k, k);
    layer.position.set(W / 2 - (f.x + def.width / 2) * (mirror ? -k : k), H / 2 - (def.height / 2 - f.y) * k);
    this.renderer.render(this.stage);
  }

  destroy() {
    this.stage.destroy({ children: true });
    this.renderer.destroy();
  }
}
