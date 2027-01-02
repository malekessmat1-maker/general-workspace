/**
 * PuppetEngine: one interface for the 2D characters of an animated scene, whatever draws them.
 *
 *   iki   @ikijs/engine + @ikijs/format (MIT, github.com/zeikar/iki): WebGL2 .iki puppets with blink, gaze, head turn
 *         and hair physics. Used when the package loads (installed, network reachable) and the asset is a .iki model.
 *   pixi  Era's own fallback: Pixi v8 skinned 2D rigs (MeshSimple, three views: front, three-quarter, side), for
 *         rig assets, or whenever iki cannot load.
 *
 * The film (lib/engines/anim/film.ts) decides every frame; an engine only takes parameters and draws one frame on
 * request (renderFrame), never on its own clock, so a scene drawn twice is the same film. Browser-only libraries are
 * loaded with import() here and nowhere else, so neither reaches the Worker bundle.
 */
import type { PuppetRig } from "./rig.ts";

/** The parameters a puppet takes, in Era's units. Angles in degrees; the rest 0..1 or -1..1 as noted. */
export type PuppetParams = {
  mouthOpen: number; // 0..1
  mouthForm: number; // -1 (pucker / frown) .. 1 (smile)
  eyeOpenL: number; // 0..1
  eyeOpenR: number; // 0..1
  eyeX: number; // -1..1
  eyeY: number; // -1..1
  headYaw: number; // -60..60 (turns the view in the rig fallback past ±20)
  headPitch: number; // -30..30
  headRoll: number; // -30..30
  bodyYaw: number; // -10..10
  bodyLean: number; // -10..10
  bodyRoll: number; // -10..10
  breath: number; // 0..1
};
export const REST: PuppetParams = { mouthOpen: 0, mouthForm: 0, eyeOpenL: 1, eyeOpenR: 1, eyeX: 0, eyeY: 0, headYaw: 0, headPitch: 0, headRoll: 0, bodyYaw: 0, bodyLean: 0, bodyRoll: 0, breath: 0 };

export type PuppetView = { x: number; y: number; width: number; height: number };
export type PuppetAsset = { kind: "iki"; id: string; /** The .iki file's JSON text. */ model: string } | { kind: "rig"; id: string; rig: PuppetRig };

export interface PuppetEngine {
  readonly kind: "iki" | "pixi";
  /** Loads the asset; `missing` lists textures that did not load (the rest still draws). */
  load(asset: PuppetAsset): Promise<{ missing: string[] }>;
  set(params: Partial<PuppetParams>): void;
  /** What part of the model the frame shows (model units, +y up); null: the whole model. */
  view(v: PuppetView | null): void;
  /** Draws one frame with the parameters as they are now. */
  renderFrame(): void;
  destroy(): void;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : 0));

/** Clamps every parameter to its range (a puppet never gets a value it cannot draw). */
export function cleanParams(p: Partial<PuppetParams>): Partial<PuppetParams> {
  const r: Record<keyof PuppetParams, [number, number]> = {
    mouthOpen: [0, 1], mouthForm: [-1, 1], eyeOpenL: [0, 1], eyeOpenR: [0, 1], eyeX: [-1, 1], eyeY: [-1, 1],
    headYaw: [-60, 60], headPitch: [-30, 30], headRoll: [-30, 30], bodyYaw: [-10, 10], bodyLean: [-10, 10], bodyRoll: [-10, 10], breath: [0, 1],
  };
  const out: Partial<PuppetParams> = {};
  for (const k of Object.keys(p) as (keyof PuppetParams)[]) if (r[k] && p[k] != null) out[k] = clamp(p[k]!, r[k][0], r[k][1]);
  return out;
}

/** The lip-sync track's ARKit weights (film.ts mouthFor) as puppet parameters. */
export function paramsFromMouth(w: Record<string, number>): Pick<PuppetParams, "mouthOpen" | "mouthForm"> {
  const g = (k: string) => Number(w[k]) || 0;
  const open = Math.max(g("jawOpen"), (g("mouthLowerDownLeft") + g("mouthLowerDownRight")) / 2 * 0.6);
  const smile = (g("mouthSmileLeft") + g("mouthSmileRight")) / 2 + (g("mouthStretchLeft") + g("mouthStretchRight")) / 4;
  const round = Math.max(g("mouthFunnel"), g("mouthPucker"));
  return { mouthOpen: clamp(open, 0, 1), mouthForm: clamp(smile - round, -1, 1) };
}

/** iki's parameter ids for Era's (StandardParameter in @ikijs/format). */
export const IKI_PARAMS: Record<keyof PuppetParams, string> = {
  mouthOpen: "ParamMouthOpenY", mouthForm: "ParamMouthForm", eyeOpenL: "ParamEyeLOpen", eyeOpenR: "ParamEyeROpen",
  eyeX: "ParamEyeBallX", eyeY: "ParamEyeBallY", headYaw: "ParamAngleX", headPitch: "ParamAngleY", headRoll: "ParamAngleZ",
  bodyYaw: "ParamBodyAngleX", bodyLean: "ParamBodyAngleY", bodyRoll: "ParamBodyAngleZ", breath: "ParamBreath",
};

type Loaders = {
  iki?: () => Promise<{ engine: typeof import("@ikijs/engine"); format: typeof import("@ikijs/format") }>;
  pixi?: () => Promise<typeof import("./pixi-engine.ts")>;
};
const defaultLoaders: Required<Loaders> = {
  iki: async () => ({ engine: await import("@ikijs/engine"), format: await import("@ikijs/format") }),
  pixi: () => import("./pixi-engine.ts"),
};

/**
 * The engine for an asset: iki for a .iki model when it loads, else the Pixi rig engine. A .iki model with no iki
 * runtime cannot be drawn by Pixi: then the scene's rig version of the character is used (`fallback`), or it fails.
 * Answers the engine and why it was chosen.
 */
export async function createPuppetEngine(
  canvas: HTMLCanvasElement,
  asset: PuppetAsset,
  opts: { prefer?: "iki" | "pixi"; fallback?: PuppetAsset; loaders?: Loaders; /** A rig texture id to its URL (default: the id is the URL). */ textureUrl?: (id: string) => string } = {},
): Promise<{ engine: PuppetEngine; asset: PuppetAsset; reason: string }> {
  const loaders = { ...defaultLoaders, ...opts.loaders };
  if (asset.kind === "iki" && opts.prefer !== "pixi") {
    try {
      const { engine, format } = await loaders.iki();
      const e = new IkiAdapter(canvas, engine, format);
      await e.load(asset);
      return { engine: e, asset, reason: "iki runtime loaded" };
    } catch (err) {
      if (!opts.fallback) throw new Error(`This character needs the puppet runtime, which did not load (${(err as Error).message}).`);
      asset = opts.fallback;
    }
  }
  if (asset.kind !== "rig") throw new Error("No 2D rig for this character.");
  const { PixiRigEngine } = await loaders.pixi();
  const e = await PixiRigEngine.create(canvas, opts.textureUrl);
  await e.load(asset);
  return { engine: e, asset, reason: opts.prefer === "pixi" ? "pixi asked for" : "pixi fallback" };
}

/** @ikijs/engine behind the interface. */
export class IkiAdapter implements PuppetEngine {
  readonly kind = "iki" as const;
  private player: InstanceType<typeof import("@ikijs/engine").IkiPlayer>;
  private format: typeof import("@ikijs/format");
  constructor(canvas: HTMLCanvasElement, engine: typeof import("@ikijs/engine"), format: typeof import("@ikijs/format")) {
    this.player = new engine.IkiPlayer(canvas);
    this.format = format;
  }
  async load(asset: PuppetAsset) {
    if (asset.kind !== "iki") throw new Error("not a .iki model");
    const model = this.format.loadIkiModel(asset.model);
    const r = await this.player.load(model);
    return { missing: (r.failedTextures ?? []).map(String) };
  }
  set(params: Partial<PuppetParams>) {
    const p = cleanParams(params);
    for (const k of Object.keys(p) as (keyof PuppetParams)[]) this.player.setParameter(IKI_PARAMS[k], p[k]!);
  }
  view(v: PuppetView | null) { this.player.setView(v ?? undefined); }
  renderFrame() { this.player.renderFrame(); }
  destroy() { this.player.destroy(); }
}
