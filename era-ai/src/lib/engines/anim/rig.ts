/**
 * Era's 2D rig format (the Pixi fallback of PuppetEngine) and its maths, pure so it is tested without a GPU.
 *
 * A rig has three views drawn from real art (front, three-quarter, side; the side and three-quarter are mirrored for
 * the other direction), each a set of parts. A part is a textured mesh: vertices in the view's pixels, uvs, triangles,
 * and per vertex up to two bone weights (linear blend skinning). Bones form a tree (root → body → neck → head, arms)
 * with rest positions; the puppet's parameters turn into bone rotations. The mouth is a part whose texture swaps
 * between the Rhubarb shapes A–H and X; the eyes swap between open and shut.
 * Every texture is an asset with a manifest entry (lib/engines/anim/license.ts): no art without a licence.
 */
import type { PuppetParams } from "./puppet.ts";

export type RigView = "front" | "threeQuarter" | "side";
export type Bone = { id: string; parent: string | null; x: number; y: number };
export type RigPart = {
  id: string;
  /** Asset id of the texture (manifest). */
  texture: string;
  z: number;
  vertices: number[]; // x0, y0, x1, y1 … in view pixels
  uvs: number[]; // u0, v0 … 0..1
  indices: number[];
  /** Per vertex: [[boneId, weight], …] (one or two). */
  weights: [string, number][][];
};
export type MouthShape = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "X";
export type RigViewDef = {
  width: number;
  height: number;
  bones: Bone[];
  parts: RigPart[];
  /** The mouth part's id and a texture (asset id) per shape. */
  mouth?: { part: string; shapes: Partial<Record<MouthShape, string>> };
  eyes?: { parts: string[]; open: string[]; shut: string[] };
};
export type PuppetRig = { id: string; views: Partial<Record<RigView, RigViewDef>> & { front: RigViewDef } };

/** Which view a head turn shows, and whether it is mirrored (a turn to the viewer's left). */
export function viewFor(rig: PuppetRig, yawDeg: number): { view: RigView; mirror: boolean } {
  const a = Math.abs(yawDeg);
  const want: RigView = a < 20 ? "front" : a < 55 ? "threeQuarter" : "side";
  const order: RigView[] = want === "side" ? ["side", "threeQuarter", "front"] : want === "threeQuarter" ? ["threeQuarter", "front"] : ["front"];
  const view = order.find((v) => rig.views[v]) ?? "front";
  return { view, mirror: view !== "front" && yawDeg < 0 };
}

/** The bone rotations (radians) for a set of parameters: what of the turn is left after the view swap goes to the head. */
export function boneAngles(p: PuppetParams, view: RigView): Record<string, number> {
  const rad = (d: number) => (d * Math.PI) / 180;
  const viewYaw = view === "front" ? 0 : view === "threeQuarter" ? 35 : 75;
  const residual = Math.sign(p.headYaw) * Math.max(0, Math.abs(p.headYaw) - viewYaw);
  return {
    body: rad(p.bodyRoll * 0.6 + p.bodyYaw * 0.15),
    neck: rad(p.headRoll * 0.4 + p.bodyLean * -0.3),
    head: rad(p.headRoll * 0.6 + residual * 0.1 + p.headPitch * 0.05),
    chest: rad(p.breath * 1.2),
  };
}

type Mat = [number, number, number, number, number, number]; // a b c d tx ty
const mul = (m: Mat, n: Mat): Mat => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const rotAbout = (x: number, y: number, r: number): Mat => { const c = Math.cos(r), s = Math.sin(r); return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y]; };
const I: Mat = [1, 0, 0, 1, 0, 0];

/** Each bone's world transform: its parents' rotations, then its own about its rest joint. */
export function boneMatrices(bones: Bone[], angles: Record<string, number>): Map<string, Mat> {
  const byId = new Map(bones.map((b) => [b.id, b]));
  const out = new Map<string, Mat>();
  const of = (id: string, depth = 0): Mat => {
    const hit = out.get(id);
    if (hit) return hit;
    const b = byId.get(id);
    if (!b || depth > 32) return I;
    const parent = b.parent ? of(b.parent, depth + 1) : I;
    const m = mul(parent, rotAbout(b.x, b.y, angles[b.id] ?? 0));
    out.set(id, m);
    return m;
  };
  for (const b of bones) of(b.id);
  return out;
}

/** A part's vertices after skinning (linear blend of its bones' transforms). */
export function skin(part: RigPart, mats: Map<string, Mat>): Float32Array {
  const out = new Float32Array(part.vertices.length);
  for (let i = 0; i < part.vertices.length / 2; i++) {
    const x = part.vertices[2 * i], y = part.vertices[2 * i + 1];
    let ox = 0, oy = 0, tw = 0;
    for (const [bone, w] of part.weights[i] ?? []) {
      const m = mats.get(bone) ?? I;
      ox += w * (m[0] * x + m[2] * y + m[4]);
      oy += w * (m[1] * x + m[3] * y + m[5]);
      tw += w;
    }
    out[2 * i] = tw > 0 ? ox / tw : x;
    out[2 * i + 1] = tw > 0 ? oy / tw : y;
  }
  return out;
}

/** The Rhubarb mouth shape for a mouth-open amount and form (the 2D stand-in for the ARKit weights). */
export function mouthShape(open: number, form: number): MouthShape {
  if (open < 0.05) return form < -0.3 ? "F" : "X";
  if (open < 0.18) return form > 0.3 ? "B" : form < -0.3 ? "F" : "A";
  if (open < 0.4) return form < -0.3 ? "E" : "C";
  if (open < 0.7) return form < -0.3 ? "E" : "D";
  return "D";
}

/** Problems with a rig before it is drawn: missing bones, weights that don't sum, mesh sizes that don't match. */
export function rigProblems(rig: PuppetRig): string[] {
  const out: string[] = [];
  for (const [name, v] of Object.entries(rig.views) as [RigView, RigViewDef][]) {
    const bones = new Set(v.bones.map((b) => b.id));
    for (const b of v.bones) if (b.parent && !bones.has(b.parent)) out.push(`${name}: bone ${b.id} has no parent ${b.parent}`);
    for (const p of v.parts) {
      const n = p.vertices.length / 2;
      if (p.uvs.length !== p.vertices.length) out.push(`${name}/${p.id}: uvs and vertices differ`);
      if (p.weights.length !== n) out.push(`${name}/${p.id}: ${p.weights.length} weights for ${n} vertices`);
      if (p.indices.some((i) => i >= n)) out.push(`${name}/${p.id}: a triangle points past the vertices`);
      p.weights.forEach((ws, i) => {
        const sum = ws.reduce((s, [, w]) => s + w, 0);
        if (Math.abs(sum - 1) > 1e-3) out.push(`${name}/${p.id}: vertex ${i} weights sum to ${sum.toFixed(3)}`);
        for (const [b] of ws) if (!bones.has(b)) out.push(`${name}/${p.id}: unknown bone ${b}`);
      });
    }
    if (v.mouth && !v.parts.some((p) => p.id === v.mouth!.part)) out.push(`${name}: mouth part ${v.mouth.part} is missing`);
  }
  return out;
}

/** Every texture a rig draws (for the licence gate). */
export const rigTextures = (rig: PuppetRig): string[] =>
  [...new Set(Object.values(rig.views).flatMap((v) => [...v.parts.map((p) => p.texture), ...Object.values(v.mouth?.shapes ?? {}), ...(v.eyes ? [...v.eyes.open, ...v.eyes.shut] : [])]))];
