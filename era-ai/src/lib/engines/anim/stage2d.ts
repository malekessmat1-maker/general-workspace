/**
 * The 2D stage of an animated scene: for any frame of a planned scene (film.ts planScene), what the camera sees
 * and how every actor holds their face and body. Pure and seeded: the same plan gives the same frames, so the
 * preview and the export are the same film.
 *
 * World units are metres, +y up, the floor at y = 0, actors standing at their mark's x (z only orders them: nearer
 * is drawn later). The camera is a window onto that world sized by the shot (Rushes cinema/framing.js SHOT_SIZES:
 * the frame's height in metres for a 1.75 m subject), moved by the shot's move (dolly in, truck, crane, drift).
 *
 * Faces: the mouth from the line's lip-sync track (Cohen-Massaro + JALI, ±15 ms), the eyes from a seeded gaze plan
 * (Rushes motion/gaze.js: fixations, saccades, blinks every 2.5–5.5 s, the head recruited past 15°) aimed at whoever
 * they talk to, and breath.
 */
import { SHOT_SIZES } from "../rushes/cinema/framing.js";
import { easingOf } from "../rushes/cinema/moves.js";
import { planGaze as planGazeJs } from "../rushes/motion/gaze.js";
import { breath } from "../rushes/motion/springs.js";
import type { planScene } from "./film.ts";
import { REST, cleanParams, paramsFromMouth, type PuppetParams } from "./puppet.ts";
import { handsAt, NO_GESTURE, planGestures, type HandWeights } from "./gesture.ts";

type Gaze = { at(t: number): { yaw: number; pitch: number; headYaw: number; headPitch: number; blink: number } };
const planGaze = planGazeJs as unknown as (seconds: number, o: { seed: string; speaking: [number, number][]; listener: { yaw: number; pitch: number } }) => Gaze;

export type ScenePlan = ReturnType<typeof planScene>;
/** The camera's window onto the world: centre and size in metres. */
export type View2D = { cx: number; cy: number; w: number; h: number };
export type ActorFrame = { actorId: string; assetId: string; x: number; z: number; heightM: number; seated: boolean; speaking: boolean; params: PuppetParams; /** Hand gestures with the speech (3D arms). */ hands: HandWeights };
export type StageFrame = { i: number; t: number; shotId: string | null; view: View2D; actors: ActorFrame[] };

const ASPECT = { "9:16": 9 / 16, "16:9": 16 / 9, "1:1": 1, "4:5": 4 / 5 } as const;
/** How far (degrees) an actor turns toward the person they talk to. */
const TURN = 25;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };

const headTop = (a: { heightM: number; seated: boolean }) => a.heightM * (a.seated ? 0.72 : 1);

/** The view a shot opens on: its subjects framed at the shot's size, eyes a third from the top. */
export function shotView(plan: ScenePlan, shot: ScenePlan["shots"][number] | null): View2D {
  const { scene } = plan;
  const aspect = ASPECT[scene.aspect];
  const ids = shot?.subjects?.length ? shot.subjects : scene.actors.map((a) => a.actorId);
  const subs = scene.actors.filter((a) => ids.includes(a.actorId));
  const all = subs.length ? subs : scene.actors;
  const size = SHOT_SIZES[(shot?.shotSize ?? "WS") as keyof typeof SHOT_SIZES] ?? SHOT_SIZES.MS;
  const k = all.reduce((s, a) => s + a.heightM, 0) / all.length / 1.75;
  let h = size.H * k;
  // Everyone in the shot fits across it, with a margin.
  const xs = all.map((a) => a.x);
  const spread = Math.max(...xs) - Math.min(...xs) + 0.9 * k;
  if (spread > h * aspect) h = spread / aspect;
  const focus = all.find((a) => a.actorId === shot?.focusTarget) ?? all[0];
  const mid = (Math.max(...xs) + Math.min(...xs)) / 2;
  // Over-the-shoulder and singles favour the one in focus; two-shots sit between them.
  const cx = all.length > 1 && /ots|over|single/i.test(shot?.kind ?? "") ? mid * 0.35 + focus.x * 0.65 : mid;
  const top = Math.max(...all.map(headTop));
  const eye = top - 0.07 * k;
  // Eyes a third from the top; a wide shot keeps the feet in (the floor never rises above the frame's bottom).
  const cy = h >= 2 * k ? Math.min(eye + h / 3 - h / 2, h / 2 - 0.1 * k) : eye + h / 3 - h / 2;
  return { cx, cy, w: h * aspect, h };
}

/** The view at progress u (0..1) through a shot with the given move. */
export function moveView(base: View2D, moveType: string, u: number, seed: string, t: number): View2D {
  const e = easingOf("easeInOutCubic")(clamp(u, 0, 1));
  const v = { ...base };
  switch (moveType) {
    case "slow_dolly_in": v.h *= 1 - 0.1 * e; v.w *= 1 - 0.1 * e; break;
    case "truck_lateral": v.cx += (e - 0.5) * 0.12 * v.w; break;
    case "arc_orbit": v.cx += (e - 0.5) * 0.08 * v.w; v.h *= 1 - 0.04 * e; v.w *= 1 - 0.04 * e; break;
    case "crane_establish": v.cy += (1 - e) * 0.18 * v.h; break;
    case "tracking_follow": v.cx += (e - 0.5) * 0.06 * v.w; break;
    default: break;
  }
  if (moveType === "subtle_handheld_drift" || moveType === "tracking_follow" || moveType === "over_the_shoulder") {
    // A slow, seeded drift: under 1% of the frame, never a shake.
    const p = hash(seed) * Math.PI * 2;
    v.cx += Math.sin(t * 0.7 + p) * 0.006 * v.w + Math.sin(t * 1.9 + p * 2) * 0.002 * v.w;
    v.cy += Math.sin(t * 0.55 + p * 3) * 0.005 * v.h;
  }
  return v;
}

/** Everything needed to draw a planned scene in 2D, frame by frame. */
export function stage2d(plan: ScenePlan) {
  const { scene, lines, seconds, shots, mouths } = plan;
  const fps = scene.fps;
  const frames = Math.max(1, Math.round(seconds * fps));
  const byId = new Map(scene.actors.map((a) => [a.actorId, a]));
  // Who each actor talks to: their own lines' target, else whoever speaks to them, else the nearest other actor.
  const partner = new Map<string, string | null>();
  for (const a of scene.actors) {
    const own = lines.find((l) => l.actorId === a.actorId && l.targetActorId && byId.has(l.targetActorId));
    const to = lines.find((l) => l.targetActorId === a.actorId);
    const near = scene.actors.filter((b) => b.actorId !== a.actorId).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
    partner.set(a.actorId, own?.targetActorId ?? to?.actorId ?? near?.actorId ?? null);
  }
  const side = (id: string) => {
    const a = byId.get(id)!, p = partner.get(id);
    const b = p ? byId.get(p) : undefined;
    return b ? Math.sign(b.x - a.x) || 1 : 0;
  };
  const gazes = new Map(scene.actors.map((a) => [a.actorId, planGaze(seconds, {
    seed: `${scene.id}:${a.actorId}`,
    speaking: lines.filter((l) => l.actorId === a.actorId).map((l): [number, number] => [l.start, l.end]),
    listener: { yaw: side(a.actorId) * TURN, pitch: 0 },
  })]));
  // Each line's gestures, seeded by the scene, actor and line so a take always moves the same way.
  const gestures = new Map(lines.map((l) => [l.lineId, planGestures(l.words, { seed: Math.floor(hash(`${scene.id}:${l.lineId}`) * 1000) + 1 })]));
  const views = shots.map((s) => shotView(plan, s));
  const wide = shotView(plan, null);

  function at(i: number): StageFrame {
    const f = clamp(Math.round(i), 0, frames - 1);
    const t = f / fps;
    const si = shots.findIndex((s) => f >= s.startFrame && f < s.startFrame + s.durationFrames);
    const shot = si >= 0 ? shots[si] : shots.length && f >= shots[shots.length - 1].startFrame ? shots[shots.length - 1] : null;
    const base = shot ? views[shots.indexOf(shot)] : wide;
    const u = shot ? (f - shot.startFrame) / Math.max(1, shot.durationFrames - 1) : 0;
    const view = shot ? moveView(base, shot.moveType, u, `${scene.id}:${shot.shotId}`, t) : wide;
    const actors = [...scene.actors].sort((p, q) => p.z - q.z).map((a) => {
      const line = lines.find((l) => l.actorId === a.actorId && t >= l.start - 0.15 && t <= l.end + 0.2);
      const speaking = !!line && t >= line.start && t <= line.end;
      const mouth = line ? paramsFromMouth(mouths[line.lineId].track.weightsAt(t) as unknown as Record<string, number>) : { mouthOpen: 0, mouthForm: 0 };
      const g = gazes.get(a.actorId)!.at(t);
      const s = side(a.actorId);
      const lean = speaking ? Math.sin(t * 2.1 + hash(a.actorId) * 6) * 1.5 : 0;
      const params = {
        ...REST,
        ...cleanParams({
          ...mouth,
          mouthForm: mouth.mouthForm + 0.15,
          eyeOpenL: 1 - g.blink, eyeOpenR: 1 - g.blink,
          eyeX: (g.yaw - s * TURN * 0.7) / 30, eyeY: g.pitch / 25,
          headYaw: g.headYaw + s * TURN * 0.7,
          headPitch: g.headPitch + (speaking ? Math.sin(t * 3.3 + hash(a.actorId) * 9) * 2 : 0),
          headRoll: speaking ? Math.sin(t * 1.3 + hash(a.actorId) * 4) * 2.5 : 0,
          bodyYaw: s * 6, bodyLean: lean, bodyRoll: 0,
          breath: breath(t + hash(a.actorId) * 4),
        }),
      } as PuppetParams;
      const hands = line ? handsAt(gestures.get(line.lineId) ?? [], t) : NO_GESTURE;
      return { actorId: a.actorId, assetId: a.assetId, x: a.x, z: a.z, heightM: a.heightM, seated: a.seated, speaking, params, hands };
    });
    return { i: f, t, shotId: shot?.shotId ?? null, view, actors };
  }
  return { fps, frames, seconds, at };
}

/** World (metres) to pixels on a W × H frame seen through `view`. */
export function toScreen(view: View2D, W: number, H: number, x: number, y: number): [number, number] {
  return [((x - (view.cx - view.w / 2)) / view.w) * W, ((view.cy + view.h / 2 - y) / view.h) * H];
}
