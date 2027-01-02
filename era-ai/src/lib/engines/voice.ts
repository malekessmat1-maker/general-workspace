/**
 * Rushes 7.3's VoiceActivationResolver (rushes/voice/resolver.js) over what Era knows of a project. It decides
 * whether Era may speak over a video:
 *
 *   auto_narrate      every shot is AI-made or animated (pure AI video), nobody speaks in the footage (under 3 % of
 *                     the time), or the archetype/template is made to be narrated
 *   original_speaker  a real person talks: their voice is kept unless the customer overrides it
 *
 * Pure: no React, no network. Epoch and its voices stay the engine that speaks; this only decides when.
 */
import * as resolver from "./rushes/voice/resolver.js";

export type VoiceClip = {
  /** Seconds of this clip the edit uses. */
  seconds: number;
  /** Made by AI (an AI clip, an AI image) or drawn by code. */
  ai?: boolean;
  /** The words heard in the clip as [start, end] seconds; null while it hasn't been transcribed. */
  words?: [number, number][] | null;
  hasAudio?: boolean;
  kind?: "video" | "image" | "audio";
};

export type VoiceGateInput = {
  clips: VoiceClip[];
  /** A 2D/3D animated scene project (02 AI Video): always narrated. */
  animated?: boolean;
  archetype?: string | null;
  template?: string | null;
  /** The customer asked for narration in so many words. */
  requiresVoiceover?: boolean;
  /** The customer's manual override (dub, clone-replace, narrate a silent stretch). */
  override?: string | null;
};

export type VoiceGate = {
  mode: "auto_narrate" | "original_speaker";
  reason: "audio_template" | "pure_ai" | "no_speaker" | "real_speaker" | "listening" | "empty";
  /** Where narration goes: over the whole video, only where nobody speaks, or nowhere. */
  placement: "whole" | "silent" | "none";
  override: string | null;
  facts: { spokenWordCount: number; speechCoverageRatio: number; seconds: number; isPureAiVideo: boolean };
};

const resolve = resolver.resolveVoiceActivation as unknown as (o: { project: unknown; tl: unknown }) => VoiceGate;

/** The decision for one project. */
export function voiceGate(input: VoiceGateInput): VoiceGate {
  const media = input.clips.map((c, i) => ({
    id: `m${i}`,
    kind: c.kind ?? "video",
    generated: Boolean(c.ai),
    hasAudio: c.hasAudio,
    ...(Array.isArray(c.words) ? { words: c.words, transcribed: true } : {}),
  }));
  const tl = {
    scenes: input.clips.map((c, i) => ({ len: Math.max(0, c.seconds), a: { media: `m${i}`, in: 0 } })),
    ...(input.archetype ? { archetype: input.archetype } : {}),
    ...(input.animated ? { isPureAiVideo: true } : {}),
    voice: { requiresVoiceover: input.requiresVoiceover === true, override: input.override ?? null },
  };
  const r = resolve({ project: { media, template: input.template ?? null }, tl });
  return { mode: r.mode, reason: r.reason, placement: r.placement, override: r.override ?? null, facts: r.facts };
}

/** May Era speak over this video without being asked again? */
export const mayNarrate = (g: VoiceGate): boolean => g.mode === "auto_narrate" || Boolean(g.override);
