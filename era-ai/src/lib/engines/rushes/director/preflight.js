// 5.0: the Director's pre-flight check. Before a video is built from what a person wrote, this looks at their
// words, their footage and the style they picked, and decides one thing: is anything they did not say going to
// change the result so much that it is worth one tap to ask? If not, nothing is asked and the build starts. If so,
// it asks, three questions at the very most, each with the answers to tap, the likeliest first.
//   What it may ask about, in the order of how much a wrong guess costs:
//     subject   words were asked for BEHIND the person at a moment where no person is found in the picture
//     format    the footage is one shape and the video another, and nothing written says which is wanted
//     length    there is far more footage than the video is set to run, and nothing written says how long
//     conflict  the words ask for one feel (calm) and the style picked is built for the other (fast)
//     broll     someone talks through the whole of it, and nothing says whether pictures may be laid over them
//   What settles a question without asking: the person's own words ("for TikTok", "30 seconds", "no b-roll"), a
// choice they made in the window (a format picked by hand), an answer they gave before on this video, and, for
// B-roll, the answer they gave on an earlier video and asked to be remembered.
// No Node, no browser: plain functions over plain data, so every decision can be tested.

export const PREFLIGHT_MAX = 3;
const FORMAT_NAMES = { vertical: 'Vertical 9:16', landscape: 'Wide 16:9', square: 'Square 1:1', portrait: 'Portrait 4:5' };
const shapeOfFormat = (f) => (f === 'landscape' ? 'wide' : f === 'square' ? 'square' : 'tall');

/** What a person's own words already settle. Each field is there only when the words say it. */
export function readIntent(text) {
  const t = ` ${String(text || '').toLowerCase().replace(/[“”"]/g, ' ')} `;
  const out = {};
  if (/\b(youtube shorts?|tiktoks?|tik tok|reels?|shorts|vertical|9\s?[:x/]\s?16|stor(?:y|ies)|snapchat)\b/.test(t)) out.format = 'vertical';
  else if (/\b(youtube|landscape|16\s?[:x/]\s?9|widescreen|horizontal|wide(?:screen)?|desktop|linkedin video|tv)\b/.test(t)) out.format = 'landscape';
  else if (/\b(square|1\s?[:x/]\s?1)\b/.test(t)) out.format = 'square';
  else if (/\b(4\s?[:x/]\s?5|portrait post|feed post)\b/.test(t)) out.format = 'portrait';
  // A length: "a 30 second video", "under 45 seconds", "2 minutes". Not a moment ("at 12 seconds") and not how long
  // one thing is held ("for 3 seconds").
  const re = /(\d+(?:\.\d+)?)\s*-?\s*(min|mins|minutes?|s|sec|secs|seconds?)\b/g;
  let m;
  while ((m = re.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 14), m.index), after = t.slice(m.index + m[0].length, m.index + m[0].length + 14);
    if (/(?:\bat|@|\bfrom|\buntil|\btill|\bafter|\bfor|\bto|\band|[-–—:])\s*$/.test(before) && !/\b(?:cut (?:it )?down to|down to|trim (?:it )?to|keep it to)\s*$/.test(t.slice(Math.max(0, m.index - 22), m.index))) continue;
    if (/^\s*(?:mark|in\b|into|of the)/.test(after) || /^\s*[-–—]/.test(after)) continue;
    const n = parseFloat(m[1]) * (/^min/.test(m[2]) ? 60 : 1);
    if (n >= 3 && n <= 3600) { out.seconds = Math.round(n); break; }
  }
  if (/\b(full length|whole thing|keep (?:it )?all|everything i said|do not shorten|don'?t shorten|uncut|as long as it (?:needs|takes))\b/.test(t)) out.seconds = 0;
  if (/\b(no|without|zero|skip the|don'?t (?:add|use)|do not (?:add|use))\s+(?:any\s+)?(?:b[- ]?roll|stock|cutaways?|overlays?)\b|\bjust me\b|\bkeep it on me\b|\bonly me\b|\bstay on me\b/.test(t)) out.broll = 'none';
  else if (/\b(b[- ]?roll|cutaways?|stock (?:footage|clips?|video)|overlay (?:clips?|footage))\b/.test(t)) out.broll = 'some';
  if (/\b(no|without|skip the|don'?t (?:add|use))\s+(?:any\s+)?(?:captions?|subtitles?)\b/.test(t)) out.captions = false;
  const up = (t.match(/\b(fast|quick|energetic|hype|viral|punchy|loud|exciting|intense|snappy|high[- ]energy)\b/g) || []).length;
  const down = (t.match(/\b(calm|slow|relax\w*|gentle|quiet|soft|cozy|cosy|cinematic|elegant|peaceful|minimal|serene|chill)\b/g) || []).length;
  if (up > down) out.energy = 'fast'; else if (down > up) out.energy = 'calm';
  return out;
}

/**
 * The check.
 *   text       everything the person wrote for this video (the brief and what they said in the Director chat)
 *   orders     their timestamped instructions (director/directives.js parseOrders)
 *   footage    what was measured ({ clips, seconds, talk, faces, shape: tall|wide|square }), null with no footage
 *   format     the video's format id (vertical | landscape | square | portrait); formatChosen: the person picked it by hand
 *   seconds    the length the video is set to (0: as long as it needs); secondsChosen: they picked it by hand
 *   style      { id, name, pace: [min, max], auto } of the style picked (auto: none was picked)
 *   people     (order) => how many people are in the picture at that order's moment, or null when nobody has looked
 *   stock      B-roll may be looked for in the stock libraries on this computer
 *   answers    { questionId: optionId } already given for this video
 *   remembered { broll: 'some' | 'none' } from an earlier video
 * Resolves { clear, questions: [{ id, ask, why, options: [{ id, label, hint, patch }], recommended }], settled: { id: why } }.
 */
export function preflight({ text = '', orders = [], footage = null, format = 'vertical', formatChosen = false, seconds = 0, secondsChosen = false, style = null, people = null, stock = true, answers = {}, remembered = {} } = {}) {
  const intent = readIntent(text);
  const asked = [], settled = {};
  const done = (id) => answers && answers[id] != null;
  const a = footage && footage.clips ? footage : null;

  // 1. Words behind someone who is not there.
  const behind = (orders || []).filter((o) => (o.add || []).some((x) => x.behind));
  if (behind.length && typeof people === 'function') {
    const empty = behind.filter((o) => people(o) === 0);
    if (empty.length && !done('subject')) {
      const at = empty[0].t != null ? empty[0].t : empty[0].from;
      const when = `${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}`;
      asked.push({ id: 'subject', weight: 100, ask: `At ${when} you asked for words behind you, but nobody is found in the picture there. What should happen?`, why: 'Words can only go behind a person Rushes can see: it cuts them out of the picture by where their face is.',
        recommended: 'front', options: [
          { id: 'front', label: 'Put the words in front', hint: 'Same words, same moment, drawn over the picture', patch: { behindOff: empty.map((o) => o.id) } },
          { id: 'drop', label: 'Leave those words out', hint: 'Everything else is built as written', patch: { dropOrders: empty.map((o) => o.id) } },
          { id: 'try', label: 'Try anyway', hint: 'If a face is found when it is drawn, the words go behind it', patch: {} },
        ] });
    } else if (empty.length) settled.subject = 'answered';
  }

  // 2. The shape of the video.
  if (a && a.shape && shapeOfFormat(format) !== a.shape) {
    if (intent.format) settled.format = `the words say ${FORMAT_NAMES[intent.format]}`;
    else if (formatChosen) settled.format = 'picked by hand';
    else if (done('format')) settled.format = 'answered';
    else {
      const footageIs = a.shape === 'wide' ? 'wide (16:9)' : a.shape === 'tall' ? 'vertical (9:16)' : 'square';
      const same = a.shape === 'wide' ? 'landscape' : a.shape === 'tall' ? 'vertical' : 'square';
      const opts = [
        { id: format, label: FORMAT_NAMES[format] || format, hint: a.faces ? 'Cropped to follow the speaker' : 'Cropped to the middle of the picture', patch: { format } },
        { id: same, label: `${FORMAT_NAMES[same]} (as filmed)`, hint: 'The whole picture, no crop', patch: { format: same } },
        ...(format !== 'square' && same !== 'square' ? [{ id: 'square', label: FORMAT_NAMES.square, hint: 'A lighter crop, for a feed', patch: { format: 'square' } }] : []),
      ];
      asked.push({ id: 'format', weight: 80, ask: `Your footage is ${footageIs} and this video is set to ${(FORMAT_NAMES[format] || format).toLowerCase()}. Which shape do you want?`, why: 'The shape decides the crop of every shot, where captions sit and where the video can be posted.', recommended: format, options: opts });
    }
  }

  // 3. How long.
  if (a && a.talk > 0) {
    const target = seconds > 0 ? seconds : 0;
    // No length set at all, minutes of talk and a vertical video: a short or the whole thing is too big a guess.
    const open = target === 0 && a.talk >= 120 && shapeOfFormat(format) === 'tall';
    const much = (target > 0 && a.talk >= Math.max(60, target * 3)) || open;
    if (much) {
      if (intent.seconds != null) settled.length = 'the words say how long';
      else if (secondsChosen) settled.length = 'picked by hand';
      else if (done('length')) settled.length = 'answered';
      else {
        const mins = a.talk >= 90 ? `${Math.round(a.talk / 6) / 10} minutes` : `${Math.round(a.talk)} seconds`;
        const first = open ? 30 : target;
        let mid = a.talk >= 240 ? 90 : 60;
        if (mid <= first) mid = first * 2;
        asked.push({ id: 'length', weight: 60, ask: open ? `There is about ${mins} of talking in your footage and no length is set. How long should the edit be?` : `There is about ${mins} of talking in your footage, and this video is set to ${target} seconds. How long should the edit be?`, why: 'The length decides how much is cut: a short keeps only the strongest lines.', recommended: String(open ? mid : target),
          options: [
            { id: String(first), label: `About ${first} seconds`, hint: 'Only the strongest lines', patch: { seconds: first } },
            { id: String(mid), label: `About ${mid} seconds`, hint: 'Room for the argument', patch: { seconds: mid } },
            { id: '0', label: 'Keep it all, tightened', hint: 'Pauses and false starts out, nothing else', patch: { seconds: 0 } },
          ] });
      }
    }
  }

  // 4. The words pull one way and the style picked pulls the other.
  if (style && !style.auto && Array.isArray(style.pace) && intent.energy) {
    const fastStyle = style.pace[0] < 1.25, slowStyle = style.pace[0] >= 2.4;
    if ((intent.energy === 'calm' && fastStyle) || (intent.energy === 'fast' && slowStyle)) {
      if (done('conflict')) settled.conflict = 'answered';
      else asked.push({ id: 'conflict', weight: 50, ask: `You asked for something ${intent.energy === 'calm' ? 'calm' : 'fast'}, and the ${style.name} style cuts ${fastStyle ? `fast (a change of picture every ${style.pace[0]} to ${style.pace[1]} s)` : `slowly (shots of ${style.pace[0]} to ${style.pace[1]} s)`}. Which should win?`, why: 'A style sets the rhythm of the whole edit; your words and the style cannot both have it.', recommended: 'words',
        options: [
          { id: 'words', label: 'My words', hint: 'Rushes directs the rhythm itself and keeps what it can of the style', patch: { style: 'auto' } },
          { id: 'style', label: `The ${style.name} style`, hint: 'Cut the way the style cuts', patch: {} },
        ] });
    }
  }

  // 5. Pictures over someone who talks all the way through.
  if (a && stock && a.clips === 1 && a.talk >= 20 && a.seconds > 0 && a.talk / a.seconds >= 0.6) {
    if (intent.broll) settled.broll = 'the words say';
    else if (remembered && (remembered.broll === 'some' || remembered.broll === 'none')) settled.broll = 'as on your last video';
    else if (done('broll')) settled.broll = 'answered';
    else asked.push({ id: 'broll', weight: 30, ask: 'You are talking through the whole clip. May Rushes lay B-roll from the stock libraries over parts of it?', why: 'It changes the video more than anything else: pictures of what you talk about, or you on screen throughout. Your answer is remembered for the next video.', recommended: 'some',
      options: [
        { id: 'some', label: 'Yes, where it fits', hint: 'Free stock pictures, on the words that name them', patch: { broll: 'some', remember: { broll: 'some' } } },
        { id: 'none', label: 'No, keep it on me', hint: 'Zooms and words on screen keep it moving', patch: { broll: 'none', remember: { broll: 'none' } } },
      ] });
  }

  const questions = asked.sort((x, y) => y.weight - x.weight).slice(0, PREFLIGHT_MAX).map(({ weight: _w, ...q }) => q);
  return { clear: questions.length === 0, questions, settled, intent };
}

/** The patch an answer stands for ({} when the question or the option is not one of them). */
export function answerPatch(questions, questionId, optionId) {
  const q = (questions || []).find((x) => x.id === questionId);
  const o = q && q.options.find((x) => x.id === optionId);
  return o ? { ...o.patch } : {};
}

/** What was assumed where nothing was asked (a hands-off run asks nothing): a line for the log, or ''. */
export function assumedLine(result, { format = 'vertical' } = {}) {
  if (!result || !result.questions.length) return '';
  const bits = result.questions.map((q) => {
    const rec = q.options.find((o) => o.id === q.recommended) || q.options[0];
    return q.id === 'format' ? `kept ${(FORMAT_NAMES[format] || format).toLowerCase()} though the footage is another shape` : q.id === 'length' ? `kept the length it was set to (${rec.label.toLowerCase()})` : q.id === 'broll' ? 'B-roll may be laid over the talking' : q.id === 'conflict' ? 'your words decide the rhythm, not the style' : q.id === 'subject' ? 'words asked for behind you where nobody is found go in front' : rec.label;
  });
  return `Not asked, so assumed: ${bits.join('; ')}. Say otherwise in the Director chat and it is changed.`;
}
