// 6.0: the eight transcript intents (spec section 7) and what each asks of the edit. Pure.
//   Hook, Statistic, Story, List, Comparison, Emotional Peak, Punchline, CTA/Loop.
// classifyIntent() reads one sentence (with its place in the video); intentsOf() reads a timeline's scenes against
// the words of their footage; treatmentFor() says what the edit does with that intent on that kind of footage: the
// interrupt level (edit/hook.js LADDER), a graphic, a camera move, a sound, and for a punchline the 200-500 ms of
// silence before it.

export const INTENTS = ['hook', 'statistic', 'story', 'list', 'comparison', 'emotional_peak', 'punchline', 'cta_loop'];
export const INTENT_LABELS = { hook: 'Hook', statistic: 'Statistic', story: 'Story', list: 'List', comparison: 'Comparison', emotional_peak: 'Emotional peak', punchline: 'Punchline', cta_loop: 'CTA / loop' };
/** The footage types the treatment table knows (schema: visualDirective.primaryFootageType). */
export const FOOTAGE_TYPES = ['talking_head', 'screen_capture', 'b_roll', 'product', 'archival', 'graphic_only'];
/** The silence before a punchline: 200 to 500 ms (spec 5, micro-silence pockets). */
export const PUNCH_BREATH = [0.2, 0.5];

const RX = {
  statistic: /(\d[\d,.]*\s*(%|percent|x\b|×|times|k\b|m\b|million|billion|thousand|hundred|dollars?|\$|€|£))|(\$|€|£)\s*\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|hundred) (percent|times|out of)\b|\bout of (\d+|ten|a hundred)\b/i,
  list: /\b(first(ly)?|second(ly)?|third(ly)?|number (one|two|three|\d)|step (one|two|three|\d)|\d+ (ways|things|steps|reasons|tips|mistakes|rules)|here are|the (three|four|five|top) )\b/i,
  comparison: /\b(vs\.?|versus|compared (to|with)|instead of|rather than|better than|worse than|more than|less than|unlike|on the other hand|the difference between|before and after|old way|new way)\b/i,
  story: /\b(when i was|i remember|one day|years ago|last (year|week|month)|back in|so i|i was|we were|it was|there was a time|growing up|the day)\b/i,
  emotional: /\b(never forget|changed (my|everything)|i cried|broke (my|down)|terrified|heartbreaking|the hardest|i almost (quit|gave up)|life[- ]changing|proud|grateful|devastat|scared|alone|finally)\b|!{1,}/i,
  punchline: /\b(and that('?s| is) (why|how|when)|that('?s| is) (why|how) |turns out|plot twist|the catch|but here'?s the (thing|kicker|twist)|guess what|spoiler|that'?s the secret|the real reason|which means)\b/i,
  cta: /\b(follow|subscribe|like and|comment|link in (the )?bio|check out|sign up|download|click|share this|save this|watch (this|the next|until)|part (two|2)|let me know|dm me|try it|grab|join)\b/i,
  hook: /\b(stop|wait|here'?s|you('re| are) (doing|making)|nobody (tells|talks)|the (secret|truth|reason)|what if|did you know|this is (why|how)|i (tried|spent|tested)|don'?t|never|why (you|your|most))\b|\?$/i,
};

/**
 * The intent of one sentence. `index` and `count` place it in the video (the first sentences lean to Hook, the
 * last to CTA/Loop); `prev` is the sentence before (a short line after a set-up reads as a punchline).
 */
export function classifyIntent(text, { index = 0, count = 1, start = 0, total = 0, prev = '' } = {}) {
  const t = String(text || '').trim();
  const scores = Object.fromEntries(INTENTS.map((k) => [k, 0]));
  if (!t) return { intent: 'story', scores };
  const words = t.split(/\s+/).length;
  if (RX.statistic.test(t)) scores.statistic += 3;
  if (RX.list.test(t)) scores.list += 3;
  if (RX.comparison.test(t)) scores.comparison += 3;
  if (RX.story.test(t)) scores.story += 2;
  if (RX.emotional.test(t)) scores.emotional_peak += 2.5;
  if (RX.punchline.test(t)) scores.punchline += 3;
  if (RX.cta.test(t)) scores.cta_loop += 3;
  if (RX.hook.test(t)) scores.hook += 1.5;
  // Where it sits: the opening (first sentence, or within 3 s) leans to a hook; the closing to a CTA or a loop.
  if (index === 0 || (total && start < 3)) scores.hook += 2.5;
  if (index === count - 1 && count > 1) { scores.cta_loop += 1.5; if (!RX.cta.test(t)) scores.punchline += 1; }
  // A short line straight after a long set-up lands as a punchline.
  if (words <= 7 && String(prev).split(/\s+/).length >= 12) scores.punchline += 1.5;
  if (scores.statistic + scores.list + scores.comparison + scores.emotional_peak + scores.punchline + scores.cta_loop + scores.hook === 0) scores.story += 1;
  let best = 'story', top = -1;
  for (const k of INTENTS) if (scores[k] > top) { top = scores[k]; best = k; }
  return { intent: best, scores };
}

/** The sentences of a run of timed words ([[start, end, word], ...]), cut at . ! ? and at pauses of 0.7 s or more. */
export function sentencesOf(words) {
  const out = [];
  let cur = [];
  const flush = () => { if (cur.length) { out.push({ text: cur.map((w) => w[2]).join(' '), start: cur[0][0], end: cur[cur.length - 1][1] }); cur = []; } };
  (words || []).forEach((w, i) => {
    if (cur.length && w[0] - cur[cur.length - 1][1] >= 0.7) flush();
    cur.push(w);
    if (/[.!?]["')\]]?$/.test(String(w[2])) || i === words.length - 1) flush();
  });
  return out;
}

/** The footage type of a scene's main shot (schema primaryFootageType). */
export function footageTypeOf(scene, media) {
  const a = scene && scene.a;
  const m = a && media ? media.get ? media.get(a.media) : media[a.media] : null;
  if (!a) return 'graphic_only';
  if (m && (m.screen || /screen|record|capture/i.test(String(m.name || '')))) return 'screen_capture';
  if (m && (m.asset === 'product' || a.asset === 'product')) return 'product';
  if (m && m.stock) return a.mute ? 'b_roll' : 'archival';
  if (a.mute || (m && !m.hasAudio)) return 'b_roll';
  return 'talking_head';
}

/** What the edit does with an intent on a kind of footage (the type-to-treatment table). */
export function treatmentFor(intent, footage = 'talking_head') {
  const T = {
    hook: { interruptLevel: 1, camera: 'punch_in_cut', graphic: 'title', banner: true, sfx: 'land' },
    statistic: { interruptLevel: 4, camera: footage === 'talking_head' ? 'punch_in_cut' : 'hold', graphic: 'stat', scrim: { alpha: 0.6, blurPx: 12 }, sfx: 'ding' },
    story: { interruptLevel: 3, camera: 'hold', graphic: null, broll: true, sfx: null },
    list: { interruptLevel: 2, camera: 'hold', graphic: 'list', sfx: 'click' },
    comparison: { interruptLevel: 2, camera: 'hold', graphic: 'compare', alt: 'bento', sfx: 'whoosh' },
    emotional_peak: { interruptLevel: 1, camera: 'slow_push', graphic: null, music: 'swell', sfx: null },
    punchline: { interruptLevel: 5, camera: 'punch_in_cut', graphic: null, breath: PUNCH_BREATH, sfx: 'impact' },
    cta_loop: { interruptLevel: 2, camera: 'hold', graphic: 'end-card', exit: 'abrupt', sfx: null },
  };
  const t = { ...(T[intent] || T.story) };
  if (footage === 'screen_capture') { t.camera = intent === 'statistic' || intent === 'hook' ? 'zoom_callout' : 'hold'; t.callout = true; }
  if (footage === 'b_roll' || footage === 'archival') t.camera = intent === 'emotional_peak' ? 'slow_push' : 'ken_burns';
  if (footage === 'product') t.camera = 'orbit_push';
  return t;
}

/**
 * The scene beats of a timeline (schema sceneBeats): each scene's sentences with their intent, phase (edit/hook.js
 * PHASES) and treatment. `media` maps a media id to its record (with words: [[start, end, word], ...]).
 */
export function intentsOf(tl, media, { phaseAt, heard = null } = {}) {
  const beats = [];
  if (!tl || !Array.isArray(tl.scenes)) return beats;
  const all = [];
  let t = 0;
  tl.scenes.forEach((s, i) => {
    const a = s.a, m = a ? (media.get ? media.get(a.media) : media[a.media]) : null;
    const sp = (a && a.speed) || 1, inn = (a && a.in) || 0, len = Number(s.len) || 0;
    // (6.1: `heard(s, i, m)` gives the words heard in a scene: its own, or the narration over it, in its footage's time.)
    const src = heard ? heard(s, i, m) : (m && Array.isArray(m.words) ? m.words : []);
    const words = src.filter((w) => w[0] >= inn - 0.05 && w[1] <= inn + len * sp + 0.05);
    for (const sen of sentencesOf(words)) all.push({ scene: s.id, i, text: sen.text, start: t + (sen.start - inn) / sp, end: t + (sen.end - inn) / sp, footage: footageTypeOf(s, media) });
    t += len;
  });
  all.forEach((x, k) => {
    const c = classifyIntent(x.text, { index: k, count: all.length, start: x.start, total: t, prev: k ? all[k - 1].text : '' });
    beats.push({ beatId: `b${k + 1}`, sceneId: x.scene, transcriptIntent: c.intent, narrativePhase: phaseAt ? phaseAt(x.start, t) : '', text: x.text, start: Math.round(x.start * 1000) / 1000, end: Math.round(x.end * 1000) / 1000, primaryFootageType: x.footage, treatment: treatmentFor(c.intent, x.footage) });
  });
  return beats;
}
