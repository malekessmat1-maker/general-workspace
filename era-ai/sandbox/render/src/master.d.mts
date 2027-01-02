export type R128 = { lufs: number | null; lra: number | null; truePeak: number | null };
export type CueInput = { index: number; preGainDb?: number; cues: { at: number; gain?: number; bus?: string; sound?: string }[]; bus?: string };
export function busOfCue(cue: { sound?: string; id?: string; name?: string; group?: string }): string;
export function sixBusInputs(o: { base: string; music?: number | null; cueInputs?: CueInput[]; duration: number; bed?: number; fadeIn?: number; musicVolume?: number; preLevelVoice?: boolean }): string[];
export function sixBusGraph(inputs: string[], stage: "measure" | "final", master: Record<string, unknown>): string;
export function parseR128(stderr: string): R128;
export function masterSixBus(o: {
  ffmpeg: string;
  run: (cmd: string, args: string[]) => Promise<{ code: number; stderr: string }>;
  file: string;
  inputArgs: string[];
  parts: string[];
  target?: number;
  meta?: string[];
}): Promise<{ tmp: string; got: R128; attempt: number; ceilingDb: number; gainDb: number } | null>;
