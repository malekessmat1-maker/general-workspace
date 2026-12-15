import { test } from "node:test";
import assert from "node:assert/strict";
import { IKI_PARAMS, REST, cleanParams, createPuppetEngine, paramsFromMouth, type PuppetAsset, type PuppetEngine } from "../src/lib/engines/anim/puppet.ts";
import { boneAngles, boneMatrices, mouthShape, rigProblems, rigTextures, skin, viewFor, type PuppetRig, type RigViewDef } from "../src/lib/engines/anim/rig.ts";

const view = (w = 200, h = 400): RigViewDef => ({
  width: w, height: h,
  bones: [{ id: "root", parent: null, x: 100, y: 380 }, { id: "body", parent: "root", x: 100, y: 300 }, { id: "neck", parent: "body", x: 100, y: 160 }, { id: "head", parent: "neck", x: 100, y: 140 }],
  parts: [
    { id: "torso", texture: "t-torso", z: 0, vertices: [60, 160, 140, 160, 140, 300, 60, 300], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3], weights: [[["neck", 1]], [["neck", 1]], [["body", 1]], [["body", 1]]] },
    { id: "head", texture: "t-head", z: 1, vertices: [70, 60, 130, 60, 130, 150, 70, 150], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3], weights: [[["head", 1]], [["head", 1]], [["head", 0.5], ["neck", 0.5]], [["head", 0.5], ["neck", 0.5]]] },
    { id: "mouth", texture: "m-X", z: 2, vertices: [90, 120, 110, 120, 110, 130, 90, 130], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3], weights: [[["head", 1]], [["head", 1]], [["head", 1]], [["head", 1]]] },
  ],
  mouth: { part: "mouth", shapes: { X: "m-X", A: "m-A", D: "m-D" } },
});
const rig: PuppetRig = { id: "test", views: { front: view(), threeQuarter: view(), side: view() } };

test("rig: a well-made rig has no problems; a broken one says what", () => {
  assert.deepEqual(rigProblems(rig), []);
  const bad: PuppetRig = { id: "bad", views: { front: { ...view(), parts: [{ ...view().parts[0], weights: [[["neck", 0.5]], [["ghost", 1]], [], []] }] } } };
  const p = rigProblems(bad);
  assert.ok(p.some((x) => /sum to 0.500/.test(x)) && p.some((x) => /unknown bone ghost/.test(x)) && p.some((x) => /mouth part/.test(x)));
  assert.deepEqual(rigTextures(rig).sort(), ["m-A", "m-D", "m-X", "t-head", "t-torso"]);
});

test("rig: views swap with the head turn and mirror for the other side; a rig without them stays on front", () => {
  assert.deepEqual(viewFor(rig, 5), { view: "front", mirror: false });
  assert.deepEqual(viewFor(rig, 35), { view: "threeQuarter", mirror: false });
  assert.deepEqual(viewFor(rig, -70), { view: "side", mirror: true });
  assert.deepEqual(viewFor({ id: "f", views: { front: view() } }, -70), { view: "front", mirror: false });
});

test("rig: skinning follows the bones; at rest nothing moves; a shared vertex blends", () => {
  const head = view().parts[1];
  const rest = skin(head, boneMatrices(view().bones, boneAngles(REST, "front")));
  assert.deepEqual([...rest], head.vertices);
  const tilted = skin(head, boneMatrices(view().bones, boneAngles({ ...REST, headRoll: 30 }, "front")));
  assert.notDeepEqual([...tilted], head.vertices);
  // the top of the head moves more than the jaw (weights 1 vs 0.5)
  const d = (i: number) => Math.hypot(tilted[2 * i] - head.vertices[2 * i], tilted[2 * i + 1] - head.vertices[2 * i + 1]);
  assert.ok(d(0) > d(3));
});

test("mouth: ARKit weights to puppet parameters to a Rhubarb shape", () => {
  assert.deepEqual(paramsFromMouth({}), { mouthOpen: 0, mouthForm: 0 });
  const open = paramsFromMouth({ jawOpen: 0.8 });
  assert.equal(mouthShape(open.mouthOpen, open.mouthForm), "D");
  const oo = paramsFromMouth({ jawOpen: 0.3, mouthFunnel: 0.7 });
  assert.equal(mouthShape(oo.mouthOpen, oo.mouthForm), "E");
  assert.equal(mouthShape(0, 0), "X");
  assert.deepEqual(cleanParams({ headYaw: 400, mouthOpen: Number.NaN }), { headYaw: 60, mouthOpen: 0 });
  assert.equal(Object.keys(IKI_PARAMS).length, Object.keys(REST).length);
});

class FakeEngine implements PuppetEngine {
  readonly kind: "iki" | "pixi";
  loaded: PuppetAsset[] = [];
  constructor(kind: "iki" | "pixi") { this.kind = kind; }
  async load(a: PuppetAsset) { this.loaded.push(a); return { missing: [] }; }
  set() {}
  view() {}
  renderFrame() {}
  destroy() {}
}
const canvas = {} as HTMLCanvasElement;
const rigAsset: PuppetAsset = { kind: "rig", id: "r", rig };
const ikiAsset: PuppetAsset = { kind: "iki", id: "i", model: "{}" };

test("engine choice: iki when it loads, the Pixi rig when it doesn't, Pixi for rigs", async () => {
  const pixi = async () => ({ PixiRigEngine: { create: async () => new FakeEngine("pixi") } }) as never;
  const ikiFails = async () => { throw new Error("offline"); };
  const a = await createPuppetEngine(canvas, ikiAsset, { fallback: rigAsset, loaders: { iki: ikiFails, pixi } });
  assert.equal(a.engine.kind, "pixi");
  assert.equal(a.asset, rigAsset);
  assert.equal(a.reason, "pixi fallback");
  await assert.rejects(createPuppetEngine(canvas, ikiAsset, { loaders: { iki: ikiFails, pixi } }), /puppet runtime/);
  const b = await createPuppetEngine(canvas, rigAsset, { loaders: { iki: ikiFails, pixi } });
  assert.equal(b.engine.kind, "pixi");
  // iki loads: its player gets the model and Era's parameters under iki's names
  const set: [string, number][] = [];
  class IkiPlayer { async load() { return { failedTextures: [] }; } setParameter(id: string, v: number) { set.push([id, v]); } setView() {} renderFrame() {} destroy() {} }
  const iki = async () => ({ engine: { IkiPlayer }, format: { loadIkiModel: (s: string) => JSON.parse(s) } }) as never;
  const c = await createPuppetEngine(canvas, ikiAsset, { loaders: { iki, pixi } });
  assert.equal(c.engine.kind, "iki");
  c.engine.set({ mouthOpen: 0.5, headYaw: 10 });
  assert.deepEqual(set, [["ParamMouthOpenY", 0.5], ["ParamAngleX", 10]]);
});

test("vrm: puppet parameters become VRM vowels and blinks", async () => {
  const { expressionsOf } = await import("../src/lib/engines/anim/vrm-stage.ts");
  const { REST } = await import("../src/lib/engines/anim/puppet.ts");
  const rest = expressionsOf(REST);
  assert.equal(rest.aa, 0);
  assert.equal(rest.blinkLeft, 0);
  const open = expressionsOf({ ...REST, mouthOpen: 1, mouthForm: 0 });
  assert.equal(open.aa, 1);
  const round = expressionsOf({ ...REST, mouthOpen: 0.8, mouthForm: -1 });
  assert.ok(round.ou > 0.7 && round.aa < 0.5);
  assert.equal(expressionsOf({ ...REST, eyeOpenL: 0, eyeOpenR: 0.5 }).blinkRight, 0.5);
});
