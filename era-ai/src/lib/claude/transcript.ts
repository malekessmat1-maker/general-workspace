import { z } from "zod";
import { MAX_MAIN_CLIPS, clipLines } from "./clips.ts";

/**
 * Transcripts made in the job's sandbox by sandbox/transcribe/transcribe.py (faster-whisper):
 * "small" with automatic language detection, "medium" when the language is Arabic, word timestamps.
 * The JSON is stored on the job; transcriptText() is what goes into the Claude edit prompt.
 */

/** Footage longer than this is refused in the sandbox (and bounds the cost reserved before the call). With several main clips it is their total. */
export const MAX_FOOTAGE_SECONDS = 30 * 60;
/** Up to ~4 words a second at ~24 characters each in transcriptText(), ~2 characters a token. */
export const TRANSCRIPT_TOKENS_PER_SECOND = 48;
/** What a job with footage reserves for its transcript; transcriptText() never exceeds it. */
export const TRANSCRIPT_TOKEN_BUDGET = MAX_FOOTAGE_SECONDS * TRANSCRIPT_TOKENS_PER_SECOND;
const MAX_CHARS = TRANSCRIPT_TOKEN_BUDGET * 2;

const time = z.number().finite().min(0).max(MAX_FOOTAGE_SECONDS + 60);
const word = z.object({ start: time, end: time, word: z.string().max(200), probability: z.number().min(0).max(1) });
const segment = z.object({ id: z.number().int().min(0), start: time, end: time, text: z.string().max(5_000), words: z.array(word).max(2_000) });

export const transcriptSchema = z.object({
  version: z.literal(1),
  engine: z.literal("faster-whisper"),
  model: z.enum(["small", "medium"]),
  language: z.string().regex(/^[a-z]{2,3}$/),
  language_probability: z.number().min(0).max(1),
  duration: time,
  segments: z.array(segment).max(20_000),
  scenes: z.array(z.object({ start: time, end: time })).max(2_000).optional(),
  /** Several main clips (lib/claude/clips.ts): where each one sits on the joined timeline, in order. */
  clips: z.array(z.object({ start: time, end: time, name: z.string().max(255).optional() })).min(2).max(MAX_MAIN_CLIPS).optional(),
  elapsed_seconds: z.number().min(0).optional(),
});
export type Transcript = z.infer<typeof transcriptSchema>;

/** What the sandbox posts back. */
/** A preview still from the sandbox: its time in seconds and a small JPEG (base64). */
export const thumbnailSchema = z.object({ t: time, jpeg: z.string().regex(/^[A-Za-z0-9+/]+={0,2}$/).max(200_000) });
export type Thumbnail = z.infer<typeof thumbnailSchema>;
export const MAX_THUMBNAILS = 12;

export const callbackSchema = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), transcript: transcriptSchema, thumbnails: z.array(thumbnailSchema).max(MAX_THUMBNAILS).optional() }),
  z.object({ ok: z.literal(false), error: z.string().trim().min(1).max(500) }),
]);

const t = (n: number) => n.toFixed(2);

/**
 * One line per segment with its span, and each word with its start time, e.g.
 *   [0.00–4.60] This@0.00 is@0.52 what@1.20 …
 * Claude cuts on these times and times captions to the word. It always fits the reserved budget:
 * past it, words lose their own times (segment spans stay), and past that the end is cut off.
 */
export function transcriptText(tr: Transcript, maxChars = MAX_CHARS): string {
  const sceneSummary = tr.scenes?.length
    ? `\nVisual scene boundaries (PySceneDetect): ${tr.scenes.slice(0, 60).map((sc) => `${t(sc.start)}–${t(sc.end)}s`).join(", ")}`
    : "";
  const clips = tr.clips?.length ? `\n${clipLines(tr.clips).join("\n")}` : "";
  const head = `Language: ${tr.language} (detected, ${Math.round(tr.language_probability * 100)}%) · duration ${t(tr.duration)} s · faster-whisper ${tr.model}${clips}${sceneSummary}`;
  if (!tr.segments.length) return `${head}\nNo speech was detected in the footage.`;
  const span = (s: Transcript["segments"][number]) => `[${t(s.start)}–${t(s.end)}]`;
  const timed = [head, ...tr.segments.map((s) => `${span(s)} ${s.words.length ? s.words.map((w) => `${w.word}@${t(w.start)}`).join(" ") : s.text}`)].join("\n");
  if (timed.length <= maxChars) return timed;
  const compact = [`${head} · word times omitted (long transcript)`, ...tr.segments.map((s) => `${span(s)} ${s.text}`)].join("\n");
  if (compact.length <= maxChars) return compact;
  const note = "\n[The transcript continues past this point but was cut to fit.]";
  return compact.slice(0, compact.lastIndexOf("\n", maxChars - note.length)) + note;
}
