/**
 * The film's timeline — computed from production/voiceover/vo-map.json (copied to src/data by `npm run vo:sync`).
 * Nothing is hardcoded to the placeholder voice: each beat lasts max(minimum picture time, its VO + breathing room).
 * When real WAVs land in production/voiceover/final/, `npm run vo:sync` re-measures and every scene re-times.
 */
import voMap from './data/vo-map.json';

export const FPS = 30;
const VO: Record<string, { duration: number; status: string; public: string; text: string }> = Object.fromEntries(
  (voMap as any).parts.map((p: any) => [p.id, p]),
);
export const voDur = (id: string) => VO[id]?.duration ?? 0;
export const voFile = (id: string) => VO[id]?.public;
export const voText = (id: string) => VO[id]?.text ?? '';
export const allVoFinal = (voMap as any).all_final as boolean;

/** A VO cue inside a beat: starts `at` seconds after the previous cue ends (or after beat start for the first). */
export type Cue = { id: string; gap: number };
export type BeatDef = { id: string; act: string; min: number; cues?: Cue[]; tail?: number };

// Appendix A, in order. min = minimum seconds on screen; gap = silence before the line; tail = air after the last line.
export const BEATS: BeatDef[] = [
  { id: 'OPEN', act: 'OPENING', min: 6.0 },
  { id: 'A1_garage', act: 'ACT1', min: 3.6, cues: [{ id: '01a', gap: 1.1 }], tail: 0.5 },
  { id: 'A1_office', act: 'ACT1', min: 3.5, cues: [{ id: '01b', gap: 0.6 }], tail: 0.4 },
  { id: 'A1_dorm', act: 'ACT1', min: 3.5, cues: [{ id: '01c', gap: 0.6 }], tail: 0.4 },
  { id: 'A1_warehouse', act: 'ACT1', min: 4.2, cues: [{ id: '01d', gap: 0.6 }], tail: 0.5 },
  { id: 'A1_none', act: 'ACT1', min: 2.4 },
  { id: 'A1_silence', act: 'ACT1', min: 0.9 },
  { id: 'A1_cairo', act: 'ACT1', min: 2.6 },
  { id: 'A2_child', act: 'ACT2', min: 5.0, cues: [{ id: '02a', gap: 0.8 }, { id: '02b', gap: 2.0 }], tail: 0.6 },
  { id: 'A2_cert', act: 'ACT2', min: 5.0, cues: [{ id: '02c', gap: 0.3 }], tail: 0.8 },
  { id: 'A2_clay', act: 'ACT2', min: 3.0, cues: [{ id: '02d', gap: 0.5 }, { id: '02e', gap: 0.6 }], tail: 0.7 },
  { id: 'A3_alone', act: 'ACT3', min: 7.5, cues: [{ id: '03a', gap: 0.9 }, { id: '03b', gap: 0.7 }], tail: 0.6 },
  { id: 'A3_forehand', act: 'ACT3', min: 2.0 },
  { id: 'A3_practice', act: 'ACT3', min: 3.6, cues: [{ id: '03c', gap: 0.2 }], tail: 0.4 },
  { id: 'A3_wipe', act: 'ACT3', min: 1.2 },
  { id: 'A4_tread', act: 'ACT4', min: 4.0, cues: [{ id: '04a', gap: 0.7 }], tail: 0.5 },
  { id: 'A4_keys', act: 'ACT4', min: 3.6, cues: [{ id: '04b', gap: 0.1 }], tail: 0.2 },
  { id: 'A4_notes', act: 'ACT4', min: 3.2, cues: [{ id: '04c', gap: 0.3 }], tail: 0.6 },
  { id: 'A4_gym', act: 'ACT4', min: 2.0 },
  { id: 'A5_redtie', act: 'ACT5', min: 2.2 },
  { id: 'A5_plaque', act: 'ACT5', min: 5.0, cues: [{ id: '05a', gap: 0.6 }, { id: '05b', gap: 0.5 }], tail: 0.6 },
  { id: 'A5_reflect', act: 'ACT5', min: 3.0, cues: [{ id: '05c', gap: 0.4 }], tail: 0.8 },
  { id: 'A6_scroll', act: 'ACT6', min: 3.6, cues: [{ id: '06a', gap: 0.8 }], tail: 0.5 },
  { id: 'A6_hover1', act: 'ACT6', min: 3.8, cues: [{ id: '06b', gap: 0.5 }], tail: 0.8 },
  { id: 'A6_tabs', act: 'ACT6', min: 3.6, cues: [{ id: '06c', gap: 0.5 }], tail: 0.5 },
  { id: 'A6_hover2', act: 'ACT6', min: 4.8, cues: [{ id: '06d', gap: 0.9 }], tail: 1.2 },
  { id: 'A6_close', act: 'ACT6', min: 4.6, cues: [{ id: '06e', gap: 0.4 }], tail: 0.6 },
  { id: 'A6_silence', act: 'ACT6', min: 2.0 },
  { id: 'A6_line', act: 'ACT6', min: 3.0, cues: [{ id: '06f', gap: 0.3 }], tail: 1.1 },
  { id: 'A7_butthis', act: 'ACT7', min: 2.6, cues: [{ id: '07a', gap: 0.9 }], tail: 0.7 },
  { id: 'A7_decide', act: 'ACT7', min: 2.4, cues: [{ id: '07b', gap: 0.4 }], tail: 0.5 },
  { id: 'A7_click', act: 'ACT7', min: 2.1, cues: [{ id: '07c', gap: 0.15 }], tail: 0.35 },
  { id: 'A7_shatter', act: 'ACT7', min: 2.8 },
  { id: 'A7_face', act: 'ACT7', min: 4.5, cues: [{ id: '08a', gap: 0.5 }, { id: '08b', gap: 0.4 }], tail: 0.4 },
  { id: 'A7_type', act: 'ACT7', min: 3.4, cues: [{ id: '08c', gap: 0.3 }], tail: 0.5 },
  { id: 'A7_ba', act: 'ACT7', min: 3.0 },
  { id: 'A7_services', act: 'ACT7', min: 2.4 },
  { id: 'A7_work', act: 'ACT7', min: 2.8 },
  { id: 'A7_logo', act: 'ACT7', min: 2.4, cues: [{ id: '08d', gap: 0.5 }], tail: 0.6 },
  { id: 'END_drop', act: 'END', min: 0.9 },
  { id: 'END_some', act: 'END', min: 2.1 },
  { id: 'END_will', act: 'END', min: 1.9 },
  { id: 'END_logo', act: 'END', min: 2.6 },
  { id: 'END_ours', act: 'END', min: 3.2 },
  { id: 'END_founded', act: 'END', min: 2.1 },
  { id: 'END_url', act: 'END', min: 2.6 },
  { id: 'END_slit', act: 'END', min: 2.8 },
];

export type Beat = BeatDef & { from: number; dur: number; vo: { id: string; at: number; dur: number }[] };

export const buildTimeline = () => {
  let from = 0;
  const beats: Beat[] = BEATS.map((b) => {
    let t = 0;
    const vo = (b.cues ?? []).map((c) => {
      t += c.gap;
      const at = t;
      t += voDur(c.id);
      return { id: c.id, at: Math.round(at * FPS), dur: Math.round(voDur(c.id) * FPS) };
    });
    const secs = Math.max(b.min, t + (b.tail ?? 0));
    const dur = Math.round(secs * FPS);
    const beat = { ...b, from, dur, vo };
    from += dur;
    return beat;
  });
  return { beats, total: from };
};

export const TIMELINE = buildTimeline();
export const beat = (id: string) => TIMELINE.beats.find((b) => b.id === id)!;
export const span = (a: string, b: string) => ({ from: beat(a).from, to: beat(b).from + beat(b).dur });
