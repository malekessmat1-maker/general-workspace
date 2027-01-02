// Types for the generated rushes-kit.js (scripts/build-rushes-kit.mjs).
export type KitMeta = { title: string; width: number; height: number; fps: number; durationInFrames: number; poster: number };
export type KitLayer = { canvas: HTMLCanvasElement | OffscreenCanvas; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D };
export type KitLint = { code: string; message: string; line: number };
export declare const KIT_IDS: string[];
export declare function kitDefaults(id: string): Record<string, unknown> | null;
export declare function kitMeta(id: string, props?: Record<string, unknown>): KitMeta | null;
export declare function kitPalettes(id: string): Record<string, string>[];
export declare function drawKitFrame(
  ctx: CanvasRenderingContext2D,
  id: string,
  props: Record<string, unknown> | undefined,
  frame: number,
  config: { width: number; height: number; fps: number; durationInFrames: number },
  scale: number,
  layer: (i: number) => KitLayer,
): KitLint[];
