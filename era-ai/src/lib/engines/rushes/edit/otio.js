// 6.0: the canonical timeline as OpenTimelineIO (spec section 7, schema 1.0.0), for "Export .otio Timeline".
// Pure: takes the timeline as Rushes keeps it and the flat tracks the engine draws (engine/timeline.js flatten), so
// the .otio says exactly what the preview and the export show. Every time is a RationalTime.1 at the timeline's
// rate; each track is a run of Clip.1 / Gap.1 / Transition.1 in time order (OTIO tracks are sequences); what OTIO
// has no schema for rides in metadata.ai_engine: keyframe tracks with their easing, the caption token stream, the
// SFX triggers with their peak alignment (t_clip_start = t_visual_event - t_peak), the scene beats and the QA rules.
import { presetSchema, archetypeOf } from './archetypes.js';
import { qaRulesSchema } from './qa6.js';
import { BEZIERS } from '../engine/motionmath.js';
import { BUS_IDS, busOfSfx } from '../audio/buses.js';
import { voiceOf } from '../voice/track.js';

export const OTIO_SCHEMA_VERSION = '1.0.0';
const RT = (value, rate) => ({ OTIO_SCHEMA: 'RationalTime.1', rate, value: Math.round(value * 1000) / 1000 });
const TR = (start, duration, rate) => ({ OTIO_SCHEMA: 'TimeRange.1', start_time: RT(start, rate), duration: RT(duration, rate) });
const gap = (frames, rate) => ({ OTIO_SCHEMA: 'Gap.1', name: '', source_range: TR(0, frames, rate), effects: [], markers: [], enabled: true, metadata: {} });
const ext = (url) => ({ OTIO_SCHEMA: 'ExternalReference.1', target_url: url, available_range: null, metadata: {} });
const gen = (kind, params) => ({ OTIO_SCHEMA: 'GeneratorReference.1', generator_kind: kind, parameters: params || {}, available_range: null, metadata: {} });
const missing = () => ({ OTIO_SCHEMA: 'MissingReference.1', available_range: null, metadata: {} });

/** A file path as a URL OTIO readers take (file:///C:/... on Windows, file:///... elsewhere). */
export function fileUrl(p) {
  const s = String(p || '');
  if (!s) return '';
  if (/^[a-z]+:\/\//i.test(s)) return s;
  const fwd = s.replace(/\\/g, '/');
  return 'file://' + (fwd.startsWith('/') ? '' : '/') + encodeURI(fwd);
}

/** A track from items [{ from, dur (frames), item }] laid end to end with gaps, transitions placed before their clip. */
function track(name, kind, items, rate, metadata = {}) {
  const children = [];
  let at = 0;
  for (const it of items.slice().sort((a, b) => a.from - b.from)) {
    if (it.from > at) children.push(gap(it.from - at, rate));
    const from = Math.max(at, it.from);
    const dur = Math.max(1, it.dur - (from - it.from));
    if (it.transition && children.length && children[children.length - 1].OTIO_SCHEMA === 'Clip.1') children.push(it.transition);
    children.push({ ...it.item, source_range: { ...it.item.source_range, duration: RT(dur, rate) } });
    at = from + dur;
  }
  return { OTIO_SCHEMA: 'Track.1', name, kind, children, effects: [], markers: [], enabled: true, source_range: null, metadata };
}

/** The easing of a zoom as the schema writes it. */
function easingOf(z) {
  if (z.snap) return { type: 'hold' };
  if (z.ease === 'drift') return { type: 'cubic-bezier', points: BEZIERS.easeInOutCubic.points.slice() };
  return { type: 'cubic-bezier', points: BEZIERS.emphasizedDecelerate.points.slice() };
}

/**
 * The OTIO document for a timeline. opts: { flat (engine/timeline.js flatten of it), media: [{ id, name, path }],
 * peaks: { [sfxId]: ms } (where each effect's loudest moment is), projectId, title }.
 */
export function toOtio(tl, { flat, media = [], peaks = {}, projectId = '', title = '' } = {}) {
  if (!tl || !flat) throw new Error('toOtio needs the timeline and its flat tracks.');
  const rate = flat.fps || 30;
  const byId = new Map(media.map((m) => [m.id, m]));
  const ref = (id) => { const m = byId.get(id); return m && (m.path || m.url) ? ext(fileUrl(m.path || m.url)) : m ? ext(`media://${encodeURIComponent(m.name || id)}`) : missing(); };
  const clip = (c, name, extra = {}) => ({
    OTIO_SCHEMA: 'Clip.1', name: name || c.id, source_range: TR(Math.round((Number(c.in) || 0) * rate), c.dur, rate), media_reference: c.media ? ref(c.media) : missing(),
    effects: [], markers: [], enabled: true, metadata: { ai_engine: { clipId: c.id, scene: c.scene || '', ...extra } },
  });
  const transition = (c) => (c.tIn ? { OTIO_SCHEMA: 'Transition.1', name: c.tIn.type, transition_type: `custom_${String(c.tIn.type).replace(/-/g, '_')}`, in_offset: RT(0, rate), out_offset: RT(Math.max(1, Math.round(c.tIn.dur * rate)), rate), metadata: { ai_engine: { type: c.tIn.type, durationSec: c.tIn.dur, ...(String(c.tIn.type).startsWith('whip') ? { blurAngleDeg: 90, peakBlurLengthPx: 120, easing: { type: 'cubic-bezier', points: BEZIERS.easeInOutExpo.points.slice() } } : {}) } } } : null);
  // V1: the A-roll, with its zooms as keyframe tracks.
  const v1 = flat.V1.map((c) => ({
    from: c.from, dur: c.dur, transition: transition(c),
    item: clip(c, c.id, {
      layout: c.layout, motion: c.motion,
      keyframeTracks: (c.zooms || []).length ? [{ property: 'transform.scale', keyframes: c.zooms.flatMap((z) => { const f0 = Math.round((Number(z.at) || 0) * rate), f1 = Math.round(((Number(z.at) || 0) + (Number(z.len) || 1)) * rate); return [{ frame: f0, value: 1, easing: easingOf(z) }, { frame: Math.min(f1, f0 + Math.round(0.4 * rate)), value: Number(z.scale) || 1, easing: { type: 'hold' } }, { frame: f1, value: 1, easing: easingOf(z) }]; }) }] : [],
    }),
  }));
  const v2 = flat.V2.map((c) => ({ from: c.from, dur: c.dur, transition: null, item: clip(c, c.id, { layout: c.layout, motion: c.motion, tIn: c.tIn || null, tOut: c.tOut || null }) }));
  // V3: words. Captions carry their token stream; every other graphic is a generator with its props.
  const caps = flat.V3.filter((c) => c.kind === 'caption');
  const gfx = flat.V3.filter((c) => c.kind !== 'caption');
  const stream = caps.map((c) => {
    const p = c.props || {};
    const words = Array.isArray(p.words) ? p.words : [];
    return { groupId: c.id, anchorRegion: { xCenterPx: Math.round(flat.width / 2), yTopPx: Math.round(flat.height * (Number(tl.look && tl.look.captionY) || 0.7)), verifiedFaceClear: !(c.facesBy === 'guess') }, tokens: words.map((w) => ({ word: String(w.w ?? ''), startMs: Math.round((c.from / rate + (Number(w.t) || 0)) * 1000), endMs: Math.round((c.from / rate + (Number(w.t) || 0) + (Number(w.d) || 0.25)) * 1000), speakerId: 'S1', emphasis: !!w.e, animRef: 'captionPopSpring' })) };
  });
  const v3 = caps.map((c) => ({ from: c.from, dur: c.dur, item: { OTIO_SCHEMA: 'Clip.1', name: c.id, source_range: TR(0, c.dur, rate), media_reference: gen('rushes.kit.caption', { text: (c.props && c.props.text) || '' }), effects: [], markers: [], enabled: true, metadata: { ai_engine: { clipId: c.id } } } }));
  const v4 = gfx.map((c) => ({ from: c.from, dur: c.dur, item: { OTIO_SCHEMA: 'Clip.1', name: `${c.kind}:${c.id}`, source_range: TR(0, c.dur, rate), media_reference: gen(`rushes.kit.${c.kind}`, c.props || {}), effects: [], markers: [], enabled: true, metadata: { ai_engine: { clipId: c.id, kind: c.kind } } } }));
  // Audio: dialogue, music, room tone; effects split onto their buses, each with its trigger.
  const a1 = flat.A1.filter((c) => !c.narration).map((c) => ({ from: c.from, dur: c.dur, item: clip(c, c.id, { bus: 'A1_dialogue', gain: c.gain || 0 }) }));
  // 6.1: the narration has its own audio track (OTIO tracks are sequences, and a line over a pause in the speaker
  // overlaps the speaker's clip); it is mixed on the same bus, A1_dialogue, with its voice and its words.
  const vo = voiceOf(tl);
  const lineOf = new Map(vo.lines.map((l) => [l.id, l]));
  const narr = flat.A1.filter((c) => c.narration).map((c) => { const l = lineOf.get(String(c.id).replace(/^vo:/, '')) || {}; const tk = l.take || {}; return { from: c.from, dur: c.dur, item: clip(c, c.id, { bus: 'A1_dialogue', narration: true, gain: c.gain || 0, text: l.text || '', voice: l.voice || vo.voice, style: l.style || vo.style, engine: tk.engine || '', model: tk.model || '', timedBy: tk.timedBy || '', words: (tk.words || []).map((w) => ({ word: w[2], startMs: Math.round((c.from / rate + w[0]) * 1000), endMs: Math.round((c.from / rate + w[1]) * 1000) })) }) }; });
  const tone = flat.A2.filter((c) => c.kind === 'tone').map((c) => ({ from: c.from, dur: c.dur, item: { OTIO_SCHEMA: 'Clip.1', name: c.id || 'room-tone', source_range: TR(0, c.dur, rate), media_reference: gen('rushes.roomTone', { targetDbFS: -38 }), effects: [], markers: [], enabled: true, metadata: { ai_engine: { bus: 'A3_roomTone' } } } }));
  const nat = flat.A2.filter((c) => c.kind !== 'tone').map((c) => ({ from: c.from, dur: c.dur, item: clip(c, c.id, { bus: 'A1_dialogue', natural: true }) }));
  const music = flat.A3.map((c) => ({ from: c.from || 0, dur: c.dur || flat.duration, item: { OTIO_SCHEMA: 'Clip.1', name: 'music', source_range: TR(Math.round((Number(c.in) || 0) * rate), c.dur || flat.duration, rate), media_reference: String(c.src || '').startsWith('media:') ? ref(String(c.src).slice(6)) : gen('rushes.musicBed', { id: String(c.src || '').replace(/^bed:/, ''), variant: c.variant || 0 }), effects: [], markers: [], enabled: true, metadata: { ai_engine: { bus: 'A2_music', loop: 'sample-time loop in the mixer (FFmpeg never reads the music file)' } } } }));
  const triggers = { A4_risers: [], A5_whooshes: [], A6_impacts: [] };
  for (const c of flat.A4) {
    const id = String(c.s || '');
    const bus = c.bus || busOfSfx(id.replace(/^media:/, ''));
    const peak = Number(peaks[id]) || 0;
    const visual = Math.round((c.from / rate) * 1000);
    (triggers[bus] || triggers.A6_impacts).push({ triggerId: c.id, category: bus.split('_')[1], assetId: id, bus, visualTargetMs: visual, assetPeakOffsetMs: Math.round(peak), computedStartMs: visual - Math.round(peak), preImpactMicroSilenceMs: bus === 'A6_impacts' ? Math.round((3 / rate) * 1000) : 0, gainDb: Number(c.gain) || 0, stereoPanCurve: null });
  }
  const sfxItems = (bus) => triggers[bus].map((t) => ({ from: Math.max(0, Math.round((t.computedStartMs / 1000) * rate)), dur: Math.max(1, Math.round(0.6 * rate)), item: { OTIO_SCHEMA: 'Clip.1', name: t.assetId, source_range: TR(0, Math.max(1, Math.round(0.6 * rate)), rate), media_reference: t.assetId.startsWith('media:') ? ref(t.assetId.slice(6)) : gen('rushes.sfx', { id: t.assetId }), effects: [], markers: [], enabled: true, metadata: { ai_engine: t } } }));
  const a = archetypeOf(tl.archetype);
  const tracks = [
    track('V1_A_Roll', 'Video', v1, rate),
    track('V2_B_Roll', 'Video', v2, rate),
    track('V3_Captions_Dynamic', 'Video', v3, rate, { ai_engine: { captionTokenStream: stream } }),
    track('V4_Graphics', 'Video', v4, rate),
    track('A1_dialogue', 'Audio', [...a1, ...nat], rate),
    ...(narr.length ? [track('A1_dialogue_voiceover', 'Audio', narr, rate, { ai_engine: { bus: 'A1_dialogue', voice: { voice: vo.voice, style: vo.style, speed: vo.speed, pitch: vo.pitch, emotion: vo.emotion, stability: vo.stability, language: vo.language, override: vo.override, sampleRate: 48000, codec: 'pcm_s24le' } } })] : []),
    track('A2_music', 'Audio', music, rate),
    track('A3_roomTone', 'Audio', tone, rate),
    track('A4_risers', 'Audio', sfxItems('A4_risers'), rate, { ai_engine: { sfxTriggers: triggers.A4_risers } }),
    track('A5_A6_SFX_Events', 'Audio', [...sfxItems('A5_whooshes'), ...sfxItems('A6_impacts')], rate, { ai_engine: { sfxTriggers: [...triggers.A5_whooshes, ...triggers.A6_impacts] } }),
  ];
  void BUS_IDS;
  return {
    OTIO_SCHEMA: 'Timeline.1',
    name: title || tl.title || 'Rushes timeline',
    global_start_time: RT(0, rate),
    tracks: { OTIO_SCHEMA: 'Stack.1', name: 'tracks', children: tracks, effects: [], markers: [], enabled: true, source_range: null, metadata: {} },
    metadata: {
      ai_engine: {
        schemaVersion: OTIO_SCHEMA_VERSION, projectId: projectId || '', generator: 'Rushes 6.1',
        globalStylePreset: presetSchema(a ? a.id : 'hormozi', { width: flat.width, height: flat.height, fps: rate, safeZone: tl.safeZone || '' }),
        archetype: a ? a.id : null,
        sceneBeats: (tl.beats || []).map((b) => ({ beatId: b.beatId, narrativePhase: b.narrativePhase, transcriptIntent: b.transcriptIntent, sourceTimeRange: { startSec: b.start, endSec: b.end }, outputFrameRange: { startFrame: Math.round(b.start * rate), durationFrames: Math.max(1, Math.round((b.end - b.start) * rate)) }, interruptLevel: b.treatment && b.treatment.interruptLevel, visualDirective: { primaryFootageType: b.primaryFootageType, camera: b.treatment && b.treatment.camera, graphic: b.treatment && b.treatment.graphic } })),
        qaValidationRules: qaRulesSchema(),
      },
    },
  };
}

/** A structural check of an OTIO document as this exporter writes it (used by the tests): [] when sound. */
export function validateOtio(doc) {
  const bad = [];
  const rt = (x, where) => { if (!x || x.OTIO_SCHEMA !== 'RationalTime.1' || !(x.rate > 0) || !Number.isFinite(x.value)) bad.push(`${where}: not a RationalTime.1`); };
  if (!doc || doc.OTIO_SCHEMA !== 'Timeline.1') return ['not a Timeline.1'];
  rt(doc.global_start_time, 'global_start_time');
  if (!doc.tracks || doc.tracks.OTIO_SCHEMA !== 'Stack.1' || !Array.isArray(doc.tracks.children)) return [...bad, 'tracks is not a Stack.1'];
  const rate = doc.global_start_time.rate;
  for (const t of doc.tracks.children) {
    if (t.OTIO_SCHEMA !== 'Track.1' || !['Video', 'Audio'].includes(t.kind)) { bad.push(`${t.name}: not a Video or Audio Track.1`); continue; }
    let prev = null;
    for (const c of t.children) {
      if (!['Clip.1', 'Gap.1', 'Transition.1'].includes(c.OTIO_SCHEMA)) bad.push(`${t.name}: ${c.OTIO_SCHEMA} in a track`);
      if (c.OTIO_SCHEMA === 'Transition.1') { rt(c.in_offset, `${t.name} transition in`); rt(c.out_offset, `${t.name} transition out`); if (!prev || prev.OTIO_SCHEMA !== 'Clip.1') bad.push(`${t.name}: a transition not after a clip`); }
      else {
        if (!c.source_range || c.source_range.OTIO_SCHEMA !== 'TimeRange.1') bad.push(`${t.name}: ${c.name} has no TimeRange.1`);
        else { rt(c.source_range.start_time, `${t.name} ${c.name} start`); rt(c.source_range.duration, `${t.name} ${c.name} duration`); if (!(c.source_range.duration.value > 0)) bad.push(`${t.name}: ${c.name} is empty`); if (c.source_range.duration.rate !== rate) bad.push(`${t.name}: ${c.name} at another rate`); }
        if (c.OTIO_SCHEMA === 'Clip.1' && (!c.media_reference || !/^(ExternalReference|GeneratorReference|MissingReference)\.1$/.test(c.media_reference.OTIO_SCHEMA))) bad.push(`${t.name}: ${c.name} has no media reference`);
      }
      prev = c;
    }
  }
  const ai = doc.metadata && doc.metadata.ai_engine;
  if (!ai || ai.schemaVersion !== OTIO_SCHEMA_VERSION || !ai.globalStylePreset || !ai.qaValidationRules) bad.push('metadata.ai_engine lacks schemaVersion 1.0.0, the style preset or the QA rules');
  return bad;
}
/** How long a track runs, in frames (its clips and gaps; transitions overlap and add nothing). */
export function trackFrames(t) {
  return t.children.filter((c) => c.OTIO_SCHEMA !== 'Transition.1').reduce((a, c) => a + c.source_range.duration.value, 0);
}
