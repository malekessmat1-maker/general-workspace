export type StageBFacts = { activeRatio: number; blacks: { start: number; end: number; seconds: number }[]; freezes: { start: number; seconds: number | null }[]; leadingSilenceMs: number; lufs: number | null; lra: number | null; truePeak: number | null };
export type StageBViolation = { ruleId: string; stage: "B"; severity: "error" | "warning"; message: string; at: number | null };
export declare const STAGE_B: Record<string, number>;
export declare function measureArgs(file: string): string[];
export declare function parseMeasure(stderr: string, size: { width: number; height: number }): StageBFacts;
export declare function stageB(facts: StageBFacts, opts?: { target?: number; held?: number[] }): StageBViolation[];
export declare function measure(ffmpeg: string, file: string): Promise<{ code: number; stderr: string }>;
export declare function checkExport(opts: { ffmpeg: string; file: string; width: number; height: number; target?: number; held?: number[] }): Promise<{ facts: StageBFacts; violations: StageBViolation[] } | null>;
