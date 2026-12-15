import type { LaunchScene, RenderSpec } from "./src/types.ts";

export type LaunchMove = { at: number; kind: "whoosh" | "impact" | "hit" | "pop" | "click" | "shimmer" | "glitch" | "riser"; pan?: number };
export function sceneMoves(scene: LaunchScene, fps: number): [string, number][];
export function launchMoves(spec: Pick<RenderSpec, "fps" | "duration" | "launch">): LaunchMove[];
