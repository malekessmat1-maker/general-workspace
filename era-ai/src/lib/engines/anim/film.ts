/**
 * An animated scene's film logic (Phase 3), pure and deterministic: the scene document, the hard duration lock,
 * the shot list (Rushes 7.3 cinema/director.js: establishing wide, shot / reverse-shot on one side of the 180° line,
 * over-the-shoulder, reactions in monologues, the 30° rule, nothing under 1.2 s) with Era's extra rule that no shot
 * is a static frontal mugshot, and the mouth of every line (Rushes lipsync: Cohen-Massaro coarticulation + JALI)
 * checked to ±15 ms.
 *
 * The renderers (lib/engines/anim/puppet.ts: @ikijs/engine or Pixi v8 in 2D, three + VRM in 3D) only draw what this
 * decides, frame by frame, so a scene drawn twice is the same film.
 */
import { z } from "zod";
import { directScene } from "../rushes/cinema/director.js";
import { estimateWords, segmentsOf, syncError } from "../rushes/lipsync/timing.js";
import { mouthTrack } from "../rushes/lipsync/coarticulation.js";

export const DURATION_LOCK_S = 2;
export const LIP_SYNC_MS = 15;
export const MIN_SHOT_S = 1.2;

export const animSceneSchema = z.object({
  id: z.string().min(1).max(64),
  look: z.enum(["2d", "3d"]),
  aspect: z.enum(["9:16", "16:9", "1:1", "4:5"]).default("9:16"),
  fps: z.number().int().min(12).max(60).default(30),
  /** The length the customer asked for (seconds): the film ends within ±2 s of it. */
  seconds: z.number().min(3).max(180),
  envId: z.string().max(64).default("studio"),
  outdoor: z.boolean().default(false),
  actors: z.array(z.object({
    actorId: z.string().min(1).max(40),
    /** The asset (manifest id) drawn for this actor. */
    assetId: z.string().min(1).max(120),
    /** Where they stand on the floor (metres) and which way they face (degrees, 0 = toward the camera side). */
    x: z.number().min(-10).max(10).default(0),
    z: z.number().min(-10).max(10).default(0),
    yawDeg: z.number().min(-180).max(180).default(0),
    heightM: z.number().min(0.5).max(2.5).default(1.75),
    seated: z.boolean().default(false),
  })).min(1).max(6),
  lines: z.array(z.object({
    lineId: z.string().min(1).max(40),
    actorId: z.string().min(1).max(40),
    targetActorId: z.string().max(40).optional(),
    text: z.string().min(1).max(600),
    /** Times (s) when the voice is already made; else the plan estimates them. */
    start: z.number().min(0).optional(),
    end: z.number().min(0).optional(),
    words: z.array(z.object({ word: z.string(), t0: z.number(), t1: z.number() })).optional(),
  })).max(60),
});
export type AnimScene = z.infer<typeof animSceneSchema>;
export type TimedLine = AnimScene["lines"][number] & { start: number; end: number; words: { word: string; t0: number; t1: number }[] };

const ASPECT: Record<AnimScene["aspect"], number> = { "9:16": 9 / 16, "16:9": 16 / 9, "1:1": 1, "4:5": 4 / 5 };
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;

/**
 * Lines with times, the whole film within ±2 s of the asked length. Lines without times are laid one after another
 * at a speaking rate (2.6 words a second, 0.35 s between lines, from 0.4 s); when they run long the rate goes up (to
 * 3.4) and the gaps down, and what still doesn't fit is cut at the last whole line. When they run short the film
 * holds on its last shot. Answers the lines, the film's length, and lines dropped.
 */
export function lockDuration(scene: AnimScene): { lines: TimedLine[]; seconds: number; dropped: string[] } {
  const target = scene.seconds;
  const timed = scene.lines.every((l) => l.start != null && l.end != null);
  let lines: TimedLine[];
  if (timed) {
    lines = scene.lines.map((l) => ({ ...l, start: l.start!, end: Math.max(l.start!, l.end!), words: l.words ?? estimateWords(l.text, l.start!, l.end!) }));
  } else {
    const need = (rate: number, gap: number) => 0.4 + scene.lines.reduce((s, l) => s + words(l.text) / rate + gap, 0);
    let rate = 2.6, gap = 0.35;
    while (need(rate, gap) > target + DURATION_LOCK_S - 0.5 && rate < 3.4) { rate = Math.min(3.4, rate + 0.1); gap = Math.max(0.15, gap - 0.03); }
    let t = 0.4;
    lines = scene.lines.map((l) => {
      const len = Math.max(0.6, words(l.text) / rate);
      const out = { ...l, start: r3(t), end: r3(t + len), words: estimateWords(l.text, t, t + len) };
      t += len + gap;
      return out;
    });
  }
  const dropped: string[] = [];
  while (lines.length && lines[lines.length - 1].end > target + DURATION_LOCK_S - 0.3) dropped.unshift(lines.pop()!.lineId);
  const lastEnd = lines.length ? lines[lines.length - 1].end : 0;
  // Ends half a second after the last line at least, and never outside the lock.
  const seconds = r3(Math.min(target + DURATION_LOCK_S, Math.max(target - DURATION_LOCK_S, lastEnd + 0.5, Math.min(target, lastEnd + 2))));
  return { lines, seconds, dropped };
}

export type Shot = {
  shotId: string; kind: string; shotSize: string; startFrame: number; durationFrames: number; focalLengthMm: number;
  moveType: string; focusTarget: string; subjects: string[]; camera: { position: number[]; target: number[] }; lineId: string | null;
};

/** The shot list for a scene with timed lines (frames at the scene's fps). */
export function shotsFor(scene: AnimScene, lines: TimedLine[], seconds: number): Shot[] {
  const shots = directScene({
    sceneId: scene.id, envId: scene.envId, start: 0, duration: seconds, aspect: ASPECT[scene.aspect], fps: scene.fps, outdoor: scene.outdoor,
    actors: scene.actors.map((a) => ({ actorId: a.actorId, heightM: a.heightM, mark: { pos: [a.x, 0, a.z], yawDeg: a.yawDeg, posture: a.seated ? "seated" : "standing" } })),
    lines: lines.map((l) => ({ lineId: l.lineId, actorId: l.actorId, targetActorId: l.targetActorId, start: l.start, end: l.end })),
  }, { seed: scene.id }) as Shot[];
  return shots.map((s) => (isFrontalStatic(s, scene) ? { ...s, moveType: "subtle_handheld_drift", camera: turn(s, scene, 30) } : s));
}

const deg = (r: number) => (r * 180) / Math.PI;
/** The angle (degrees) between where the subject faces and the camera, seen from above. 0 = straight on. */
export function cameraAngleOff(shot: Shot, scene: AnimScene): number | null {
  const a = scene.actors.find((x) => x.actorId === shot.subjects[0]);
  if (!a || shot.subjects.length !== 1) return null;
  const yaw = (a.yawDeg * Math.PI) / 180;
  const face = [Math.sin(yaw), Math.cos(yaw)];
  const to = [shot.camera.position[0] - a.x, shot.camera.position[2] - a.z];
  const n = Math.hypot(to[0], to[1]) || 1;
  return Math.abs(deg(Math.acos(Math.max(-1, Math.min(1, (face[0] * to[0] + face[1] * to[1]) / n)))));
}
/** A single on one actor, from within 15° of straight on, with a locked-off camera: the mugshot Era never shoots. */
export function isFrontalStatic(shot: Shot, scene: AnimScene): boolean {
  const off = cameraAngleOff(shot, scene);
  return off != null && off < 15 && /static/.test(shot.moveType);
}
/** The same shot with the camera swung `by` degrees around its subject. */
function turn(shot: Shot, scene: AnimScene, by: number) {
  const a = scene.actors.find((x) => x.actorId === shot.subjects[0])!;
  const [px, py, pz] = shot.camera.position;
  const dx = px - a.x, dz = pz - a.z, r = (by * Math.PI) / 180;
  const position = [r3(a.x + dx * Math.cos(r) + dz * Math.sin(r)), py, r3(a.z - dx * Math.sin(r) + dz * Math.cos(r))];
  return { position, target: shot.camera.target };
}

/** A line's mouth: blendshape weights at any time, and the picture/sound lock (worst bilabial error, ms). */
export function mouthFor(line: TimedLine, opts: { lead?: number } = {}) {
  const track = mouthTrack(segmentsOf(line.words), { lead: opts.lead ?? 0.05, actorId: line.actorId });
  const sync = syncError(track, opts.lead ?? 0.05);
  return { track, worstMs: Math.round(sync.worstMs * 10) / 10, ok: sync.worstMs <= LIP_SYNC_MS };
}

/** The whole plan of a scene: validated document, timed lines, length, shots, and the checks that failed. */
export function planScene(raw: unknown) {
  const scene = animSceneSchema.parse(raw);
  const { lines, seconds, dropped } = lockDuration(scene);
  const shots = shotsFor(scene, lines, seconds);
  const problems: string[] = [];
  if (Math.abs(seconds - scene.seconds) > DURATION_LOCK_S + 1e-9) problems.push(`length ${seconds} s is outside ${scene.seconds} ± ${DURATION_LOCK_S} s`);
  for (const s of shots) {
    if (s.durationFrames / scene.fps < MIN_SHOT_S - 1e-9 && shots.length > 1) problems.push(`${s.shotId} is shorter than ${MIN_SHOT_S} s`);
    if (isFrontalStatic(s, scene)) problems.push(`${s.shotId} is a static frontal shot`);
  }
  const mouths = Object.fromEntries(lines.map((l) => [l.lineId, mouthFor(l)]));
  for (const [id, m] of Object.entries(mouths)) if (!m.ok) problems.push(`${id}: lip sync off by ${m.worstMs} ms`);
  return { scene, lines, seconds, dropped, shots, mouths, problems };
}

/** A line's voice as the voiceover route answers it: its length and word times from 0 (seconds). */
export type LineVoice = { duration: number; words: { word: string; start: number; end: number }[] };

/**
 * The scene with every voiced line given real times: lines one after another in order (from 0.4 s, `gap` between
 * them), each as long as its voice, and its word times moved to where the line starts. Lines without a voice keep
 * the estimate (the plan times them all again). Answers the scene to plan and where each line's audio starts.
 */
export function withVoices(scene: AnimScene, voices: Record<string, LineVoice>, gap = 0.35): { scene: AnimScene; starts: Record<string, number> } {
  if (!scene.lines.every((l) => voices[l.lineId])) return { scene, starts: {} };
  let t = 0.4;
  const starts: Record<string, number> = {};
  const lines = scene.lines.map((l) => {
    const v = voices[l.lineId];
    const start = r3(t);
    starts[l.lineId] = start;
    const ws = v.words.length ? v.words.map((w) => ({ word: w.word, t0: r3(start + w.start), t1: r3(start + Math.max(w.start, w.end)) })) : undefined;
    t = start + Math.max(0.3, v.duration) + gap;
    return { ...l, start, end: r3(start + Math.max(0.3, v.duration)), ...(ws ? { words: ws } : {}) };
  });
  return { scene: { ...scene, lines }, starts };
}
