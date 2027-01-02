// The VoiceActivationResolver (6.1): whether Rushes narrates a video by itself, decided the same way every time.
//
// A real person speaking in the footage keeps their own voice. Rushes narrates on its own only when one of three
// things is true:
//   1. audio_template  the video's format is made for a voiceover (an archetype or a template marked
//                      requiresVoiceover: the faceless video essay, kinetic typography, the quote and story templates);
//   2. pure_ai         every picture in it was made by AI (prompt-to-video, generated shots) and none was recorded;
//   3. no_speaker      the footage has been listened to and nobody speaks in it: no word heard
//                      (spokenWordCount 0), or speech covers less than 3 % of the video (speechCoverageRatio < 0.03).
// Otherwise (hasSpokenDialogue) the mode is original_speaker: the Voice Studio stays open but quiet, and narration
// comes only from the person's own override (narrate a silent stretch, or clone and replace the voice).
//
// Readings taken (README): when the format asks for a voiceover but a real person also speaks, the narration goes
// only where nobody speaks (placement "silent"), never over them. Footage not yet listened to counts as unknown:
// the mode stays original_speaker ("listening") until its words are in, so a slow transcription never puts a voice
// over somebody. Every input is in the result (`facts`), so the decision can be checked.
import { ARCHETYPES } from '../edit/archetypes.js';

export const SPEECH_COVERAGE_MIN = 0.03;

/** Formats made for a voiceover. Archetypes: the faceless video essay and kinetic typography. */
export const VOICEOVER_ARCHETYPES = new Set(Object.entries(ARCHETYPES).filter(([, a]) => a.requiresVoiceover).map(([id]) => id));
/** Whole-video templates made for a voiceover (a project started from one): quote and story formats. */
export const VOICEOVER_TEMPLATES = new Set(['quote', 'pullquote', 'serifquote', 'wordslam', 'manifesto', 'history', 'essay', 'whiteboard', 'threethings', 'mistakes', 'mythfact']);

export const BADGES = {
  audio_template: 'Auto-Active: Audio Template',
  pure_ai: 'Auto-Active: Pure AI Video',
  no_speaker: 'Auto-Active: Silent Footage',
  real_speaker: 'Standby: Real Speaker Detected',
  listening: 'Standby: Listening to the footage',
  empty: 'Standby: No footage yet',
};
export const STANDBY_BANNER = 'Real speaker detected — preserving original voice. Use Manual Override to dub, clone-replace, or narrate a silent section.';

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
/**
 * 7.3: a 2D/3D code-animated project (Create Animated Video) is pure AI video by construction: every frame is drawn
 * from code, nobody was filmed, so its multi-character narration auto-activates and the real-speaker standby lock
 * never applies. The flag is set on the timeline when the animated project is made (tl.anim.isPureAiVideo); a
 * character cast into ordinary uploaded footage does not set it, so talking-head footage keeps today's behaviour.
 */
export const isCodeAnimated = (tl) => !!tl && (tl.isPureAiVideo === true || !!(tl.anim && tl.anim.isPureAiVideo === true));
const isAi = (m) => !!m && (m.generated === true || m.ai === true || !!(m.made && (m.made.generated || m.made.ai)) || m.origin === 'ai');

/**
 * What the footage says about speech: the words heard inside the stretches the cut uses, and how much of the
 * video they cover. `media` is the project's media list; `tl` the take's timeline.
 */
export function speechFacts(tl, media) {
  const byId = new Map((media || []).map((m) => [m.id, m]));
  const scenes = (tl && tl.scenes) || [];
  let words = 0, spoken = 0, total = 0, unknown = 0, used = 0, ai = 0, recorded = 0, faces = 0, mouths = 0;
  for (const s of scenes) {
    const len = Math.max(0, num(s.len));
    total += len;
    for (const clip of [s.a, ...((s.b || []).filter((b) => b && b.media && !b.miss))]) {
      if (!clip || !clip.media) continue;
      const m = byId.get(clip.media);
      if (!m) continue;
      used++;
      if (isAi(m)) ai++; else if (m.kind !== 'image' && m.kind !== 'logo' && m.kind !== 'music' && m.kind !== 'audio') recorded++;
      if (m.faces && m.faces.length) faces++;
      if (m.mouth === true) mouths++;
    }
    const a = s.a;
    const m = a && byId.get(a.media);
    if (!a || !m || a.mute || isAi(m) || m.kind === 'image' || m.hasAudio === false) continue;
    if (!Array.isArray(m.words)) { if (m.transcribed !== true && !m.tx && m.hasAudio !== false) unknown++; continue; }
    const speed = num(a.speed, 1) || 1;
    const from = num(a.in), to = from + len * speed;
    for (const w of m.words) {
      const ws = num(w[0]), we = num(w[1]);
      if (we <= from || ws >= to) continue;
      words++;
      spoken += (Math.min(to, we) - Math.max(from, ws)) / speed;
    }
  }
  return {
    spokenWordCount: words,
    speechCoverageRatio: total > 0 ? Math.round((spoken / total) * 1000) / 1000 : 0,
    seconds: Math.round(total * 100) / 100,
    unknown, used, ai, recorded,
    isPureAiVideo: isCodeAnimated(tl) || (used > 0 && ai === used),
    codeAnimated: isCodeAnimated(tl),
    facesSeen: faces, mouthsMoving: mouths,
  };
}

/**
 * The decision. `project`: { template, media }; `tl`: the take's timeline (its archetype, its voice settings).
 * Returns { mode, reason, badge, placement, override, facts }.
 */
export function resolveVoiceActivation({ project = null, tl = null } = {}) {
  const media = (project && project.media) || [];
  const f = speechFacts(tl, media);
  const arch = tl && tl.archetype;
  const tpl = project && project.template;
  const asked = !!(tl && tl.voice && tl.voice.requiresVoiceover === true);
  const template = asked || (arch && VOICEOVER_ARCHETYPES.has(arch)) || (tpl && VOICEOVER_TEMPLATES.has(tpl));
  const hasSpokenDialogue = f.spokenWordCount > 0 && f.speechCoverageRatio >= SPEECH_COVERAGE_MIN;
  const facts = { ...f, requiresVoiceover: !!template, archetype: arch || null, template: tpl || null, hasSpokenDialogue };
  const override = (tl && tl.voice && tl.voice.override) || null;
  const out = (mode, reason, placement) => ({ mode, reason, badge: BADGES[reason], placement, override, facts, banner: mode === 'original_speaker' && reason === 'real_speaker' ? STANDBY_BANNER : '' });
  if (template) return out('auto_narrate', 'audio_template', hasSpokenDialogue ? 'silent' : 'whole');
  if (f.isPureAiVideo) return out('auto_narrate', 'pure_ai', 'whole');
  if (!f.used) return out('original_speaker', 'empty', 'none');
  if (f.unknown > 0) return out('original_speaker', 'listening', 'none');
  if (f.spokenWordCount === 0 || f.speechCoverageRatio < SPEECH_COVERAGE_MIN) return out('auto_narrate', 'no_speaker', 'whole');
  return out('original_speaker', 'real_speaker', 'none');
}

/** May Rushes speak in this take? Auto narration, or the person's own override. */
export const voiceEnabled = (r) => !!r && (r.mode === 'auto_narrate' || !!r.override);
