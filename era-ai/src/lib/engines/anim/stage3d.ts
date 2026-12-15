/**
 * The 3D stage of an animated scene: the same plan and faces as the 2D stage (stage2d.ts), with the camera taken
 * from the shot list as planned in metres (Rushes cinema/director.js framing) and moved by the shot's move (Rushes
 * cinema/moves.js: dolly, truck, arc, crane, whip, handheld drift). Pure and seeded.
 */
import { cameraAt as cameraAtJs, movePath as movePathJs } from "../rushes/cinema/moves.js";
import { stage2d, type ScenePlan, type StageFrame } from "./stage2d.ts";

type V3 = [number, number, number];
type Path = { pos: V3[]; tgt: V3[] };
const movePath = movePathJs as unknown as (type: string, base: { position: number[]; target: number[] }) => Path;
const cameraAt = cameraAtJs as unknown as (path: Path, u: number, o: { handheld?: boolean; seed?: number; t?: number }) => { position: V3; target: V3 };

export type Camera3D = { position: V3; target: V3; /** vertical field of view, degrees */ fovDeg: number };
export type Stage3DFrame = StageFrame & { camera: Camera3D };

/** A lens (mm, full-frame 24 mm tall) as a vertical field of view. */
export const fovOf = (focalMm: number) => (2 * Math.atan(24 / (2 * Math.max(10, focalMm))) * 180) / Math.PI;
const seedOf = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 100; };

export function stage3d(plan: ScenePlan) {
  const flat = stage2d(plan);
  const paths = plan.shots.map((s) => movePath(s.moveType, s.camera));
  const wide: Camera3D = (() => {
    const xs = plan.scene.actors.map((a) => a.x);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    return { position: [mid, 1.4, 4.5], target: [mid, 1.1, 0], fovDeg: fovOf(28) };
  })();
  function at(i: number): Stage3DFrame {
    const f = flat.at(i);
    const si = plan.shots.findIndex((s) => s.shotId === f.shotId);
    if (si < 0) return { ...f, camera: wide };
    const s = plan.shots[si];
    const u = (f.i - s.startFrame) / Math.max(1, s.durationFrames - 1);
    const c = cameraAt(paths[si], u, { handheld: /handheld|over_the_shoulder|tracking/.test(s.moveType), seed: seedOf(s.shotId), t: f.t });
    return { ...f, camera: { position: c.position, target: c.target, fovDeg: fovOf(s.focalLengthMm) } };
  }
  return { ...flat, at };
}
