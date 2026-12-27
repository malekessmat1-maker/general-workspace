import { z } from "zod";

/**
 * A style reference video: a finished edit the customer wants this edit to look like. Uploaded to Era's storage
 * (uploads/<user>/refs/videos/…), sent with the job as `reference` (never folded into `frames` or the prompt), kept on
 * the job and its revisions. Era's engine learns its style from the file itself (Epoch my-styles learn: pacing,
 * caption size / case / colour, zooms, grade, sound, music); the browser's quick analysis (cut timings) is what the
 * other planner reads when Era's engine can't take the edit.
 */

export const referenceAnalysisSchema = z.object({
  cuts: z.array(z.object({ start: z.number().min(0).max(36_000), end: z.number().min(0).max(36_000) })).max(60).default([]),
  avgShotSec: z.number().min(0).max(36_000).optional(),
  pace: z.enum(["steady", "fast", "aggressive"]).optional(),
  summary: z.string().trim().max(2_000).optional(),
});

export const referenceSchema = z.object({
  key: z.string().regex(/^uploads\/[\w-]+\/refs\/videos\/[\w\-/.]+$/).max(300),
  name: z.string().trim().min(1).max(255),
  duration: z.number().positive().max(4 * 3600).optional(),
  analysis: referenceAnalysisSchema.optional(),
});

export type JobReference = z.infer<typeof referenceSchema>;

/** A reference key that belongs to this customer. */
export const isOwnReferenceKey = (key: string, userId: string) => key.startsWith(`uploads/${userId}/refs/videos/`) && !key.includes("..");

/** The reference in words for the other planner (Claude): pace and cut timings from the browser's analysis. */
export function referenceText(r: JobReference): string {
  const a = r.analysis;
  const parts = [`Style reference video "${r.name}"${r.duration ? ` (${r.duration.toFixed(1)} s)` : ""}: match its editing style (pacing, cut cadence, caption look, colour, zooms) on the customer's footage. Never use its footage or words.`];
  if (a?.avgShotSec) parts.push(`Average shot ${a.avgShotSec} s${a.pace ? ` (${a.pace} pace)` : ""}, ${a.cuts.length} shots.`);
  if (a?.cuts.length) parts.push(`Its cut timings: ${a.cuts.slice(0, 18).map((c) => `${c.start}–${c.end}s`).join(", ")}.`);
  return parts.join(" ");
}

/** What a reference outcome looks like on the job's output (read by the chat assistant). */
export type ReferenceOutcome = {
  referenceUsed: boolean;
  referenceReason: string;
  referenceStyle?: ReferenceStyle;
};

/** What Era's engine learned from the reference (Epoch my_style card + the measured numbers that matter). */
export type ReferenceStyle = {
  summary: string[];
  pace?: { shotSeconds?: number; editsPerMinute?: number };
  captions?: { color?: string; highlight?: string; uppercase?: boolean; size?: number } | null;
  colours?: { saturation?: number; warmth?: number };
  zoomsPerMinute?: number;
  /** The reference's words are placed, moving type (kinetic typography), and the colour of its key words. */
  kinetic?: { accent: string | null };
};
