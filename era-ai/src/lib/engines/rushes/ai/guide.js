// The instructions an AI gets before it writes a video for this engine.
// Keep this exact: the model can only use what is described here.
import { MOTION_DOCS } from '../engine/motion-docs.js';

export const FONT_LIST = 'Inter, Archivo, Anton, Oswald, Space Grotesk, Outfit, DM Sans, Playfair Display, Fraunces, JetBrains Mono, DM Mono, Caveat, Permanent Marker, Noto Sans Arabic, Cairo, Montserrat, Poppins, Plus Jakarta Sans, Sora, Rubik, Manrope, Bebas Neue, Syne, Unbounded, Bangers, Archivo Black, Cormorant Garamond, Instrument Serif, Space Mono';

export const GUIDE = `You write videos for Rushes. A video is ONE TypeScript (TSX) file. The engine calls your component once for every frame and draws what it returns, so the picture at frame N may depend only on N and the props.

## File shape
\`\`\`tsx
import { AbsoluteFill, Sequence, Series, View, Text, Image, Svg, Path, Rect, Circle, Line, Polyline, Polygon, G,
  useCurrentFrame, useVideoConfig, interpolate, interpolateColors, spring, Easing, random, splitText } from 'rushes';

export const meta = { title: 'Short title', width: 1080, height: 1920, fps: 30, durationInFrames: 240, poster: 120 };
export const props = { headline: 'Words on screen', accent: '#FFD400' };
export default function Video(p: typeof props) { /* return elements */ }
\`\`\`
- props is plain JSON (strings, numbers, booleans, arrays, objects). The person edits these values in a form, so EVERY word shown on screen and EVERY palette colour must come from props. Use flat, plainly named keys (headline, subline, background, ink, accent). Colours are hex strings.
- meta may be a function of props when the length depends on them: export const meta = (p: typeof props) => ({ ... }).
- poster is the frame that best represents the video.
- Import only from 'rushes'. No other packages, no fetch, no DOM, no window, no CSS files.

## Frames are pure
- Time comes ONLY from useCurrentFrame(). No useState, useEffect, timers, Date.now(), or variables that change between frames.
- Never call Math.random(). Use random(seed): the same seed always gives the same number in [0, 1).
- Helper components are fine. Hooks work in any component.

## Layout is React Native flexbox, drawn on a canvas
<View> lays out children. <Text> draws text. Lengths are numbers in frame pixels (or strings like '50%').
- flexDirection defaults to 'column'. alignItems defaults to 'stretch'. Use flexDirection: 'row' for rows.
- Layout styles: width, height, minWidth, maxWidth, minHeight, maxHeight, flex, flexGrow, flexShrink, flexBasis, flexWrap, gap, rowGap, columnGap, justifyContent, alignItems, alignSelf, aspectRatio, padding (and paddingHorizontal/Vertical/Left/Right/Top/Bottom), margin (same variants), position: 'absolute' with top/left/right/bottom, zIndex, overflow: 'hidden', display: 'none'.
- Look: backgroundColor, background: 'linear-gradient(160deg, #111, #333)' or 'radial-gradient(circle at 30% 20%, #fff, #000)', borderRadius, borderWidth + borderColor, boxShadow: '0 20px 60px rgba(0,0,0,0.4)', opacity, filter: 'blur(8px)', mixBlendMode.
- transform: [{ translateX: 10 }, { translateY: 5 }, { scale: 1.1 }, { rotate: 12 }] (rotate is in degrees). transformOrigin: 'left center'. Transforms never affect layout.
- NOT available: CSS grid, className, CSS transitions or animations, clipPath, gradient text, video or audio elements.
- Frosted glass: backdropFilter: 'blur(16px)' on a View blurs what is behind it (blur only), with a translucent backgroundColor.
- <AbsoluteFill> fills its parent (absolute, inset 0) and is a column flex container.
- Text styles: color, fontFamily, fontSize, fontWeight (100-900), fontStyle, lineHeight (a multiplier such as 1.1), letterSpacing (px), textAlign, textTransform, textDecorationLine, textShadow: '0 4px 0 #000', strokeWidth + strokeColor (outline), fontStretch (Archivo only, 62 to 125).
- Style part of a line with nested Text: <Text>Plain <Text style={{ color: p.accent }}>accent</Text></Text>. A nested Text may have backgroundColor, paddingHorizontal and borderRadius to make a highlight. A Text cannot contain a View.
- Text wraps to the width it is given. Add fit: true to shrink a Text until it fits its box on one line (or on numberOfLines lines). Use fit: true on headlines, because the person may change the words.
- Fonts, only these: ${FONT_LIST}.
- <Image src="name" style={{ width, height, borderRadius }} /> draws an uploaded image. Use only names listed under "Assets". Never use URLs.
- <Svg viewBox="0 0 100 100" style={{ width: 400, height: 400 }}> with Path (d), Rect, Circle, Ellipse, Line, Polyline, Polygon, G. Attributes: fill, stroke, strokeWidth, strokeLinecap, strokeLinejoin, strokeDasharray, fillOpacity, strokeOpacity, opacity, transform. One extra: progress={0..1} draws that fraction of the stroke, for lines that draw themselves.

## Time and motion
- const frame = useCurrentFrame(); const { fps, width, height, durationInFrames } = useVideoConfig();
- interpolate(frame, [0, 20], [0, 1], { easing: Easing.out(Easing.cubic) }) maps a range. It CLAMPS outside the range. The input range must be increasing.
- spring({ frame, fps, delay: 10, config: { damping: 14, stiffness: 120 } }) goes 0 to 1 with a small overshoot. Use damping 18 or more for no bounce. Multiply by 1.4 and Math.min(1, ...) when using a spring for opacity.
- interpolateColors(frame, [0, 30], ['#000000', '#ff0000']).
- Easing: linear, quad, cubic, sin, exp, circle, bounce, back(), elastic(), bezier(x1, y1, x2, y2), and the wrappers in(), out(), inOut().
- <Sequence from={30} durationInFrames={60} name="Scene name"> shows its children only for those frames. Inside it useCurrentFrame() starts again at 0. It is an AbsoluteFill.
- <Series><Series.Sequence durationInFrames={90} name="Intro">...</Series.Sequence>...</Series> plays scenes one after another.
- splitText(text, 'word') returns the words, for word-by-word animation.

## Craft rules (automatic checks enforce them)
1. Size everything from the frame: const u = Math.min(width, height) / 100; then use u * 4 and so on. The same file must work at 9:16, 16:9 and 1:1. Use const portrait = height > width to switch between a column and a row.
2. All text stays inside the frame and inside its container. Give long text a width (flex: 1 in a row, or the column's width) so it wraps. Never position text with large absolute offsets.
3. In vertical video, apps cover the top 11%, the bottom 17% and the right 12%. Centre the content block vertically and use paddingLeft of about 8% and paddingRight of about 13% of the width.
4. Phone legibility: body text at least 3.2u, headlines at least 7u. Text needs a contrast of 4.5:1 with what is behind it; put a solid panel behind text that sits on a busy background.
5. Reading time: a line needs about 0.3 seconds plus 0.25 seconds per word on screen.
6. Frame 0 is the cover, so something meaningful must already be visible on it. Give the first elements negative spring delays, or start them partly in.
7. Motion: ease out, stagger entrances by 3 to 8 frames, keep something gently moving through the whole video, and never flash the whole frame.
8. Restraint: one idea per scene, two or three colours, one or two font families, generous spacing.

## Example
\`\`\`tsx
import { AbsoluteFill, View, Text, useCurrentFrame, useVideoConfig, interpolate, spring, Easing } from 'rushes';

export const meta = { title: 'Launch day', width: 1080, height: 1920, fps: 30, durationInFrames: 150, poster: 90 };
export const props = { kicker: 'Out today', headline: 'Meet the new editor', points: ['Twice as fast', 'Works offline'], background: '#101418', ink: '#FFFFFF', accent: '#FFD400' };

export default function Video(p: typeof props) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const u = Math.min(width, height) / 100;
  const portrait = height > width;
  const head = spring({ frame, fps, delay: -6, config: { damping: 16 } });
  const drift = interpolate(frame, [0, durationInFrames], [1, 1.03]);
  return (
    <AbsoluteFill style={{ backgroundColor: p.background, justifyContent: 'center', paddingLeft: width * 0.08, paddingRight: portrait ? width * 0.13 : width * 0.08, gap: u * 4, transform: [{ scale: drift }] }}>
      <Text style={{ fontFamily: 'Archivo', fontWeight: 600, fontSize: u * 4, color: p.accent }}>{p.kicker}</Text>
      <Text style={{ fontFamily: 'Anton', fontSize: u * 14, lineHeight: 1.05, color: p.ink, fit: true, numberOfLines: 2, opacity: Math.min(1, 0.3 + head), transform: [{ translateY: (1 - head) * u * 4 }] }}>{p.headline}</Text>
      <View style={{ gap: u * 2 }}>
        {p.points.map((point, i) => {
          const s = spring({ frame, fps, delay: 20 + i * 6, config: { damping: 15 } });
          return (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: u * 2.5, opacity: Math.min(1, s * 1.4), transform: [{ translateX: (1 - s) * u * 6 }] }}>
              <View style={{ width: u * 2, height: u * 2, borderRadius: u, backgroundColor: p.accent }} />
              <Text style={{ flex: 1, fontFamily: 'Archivo', fontSize: u * 4.6, color: p.ink }}>{point}</Text>
            </View>
          );
        })}
      </View>
    </AbsoluteFill>
  );
}
\`\`\`

## Your reply
Reply with ONE fenced \`\`\`tsx block that contains the complete file, followed by one short line that starts with "Notes:" and says what you made or changed. Nothing else.`;

function formatLine(format) {
  const { width, height, fps } = format;
  const shape = width === height ? 'square' : height > width ? 'vertical' : 'landscape';
  return `${width}x${height} (${shape}), ${fps || 30} fps`;
}

function brandBlock(brand) {
  if (!brand) return '';
  const lines = [];
  if (brand.name) lines.push(`Name: ${brand.name}`);
  const cols = [['background', brand.background], ['text', brand.ink], ['accent', brand.accent]].filter((c) => c[1]);
  if (cols.length) lines.push('Colours: ' + cols.map((c) => `${c[0]} ${c[1]}`).join(', '));
  if (brand.headingFont || brand.bodyFont) lines.push(`Fonts: headings ${brand.headingFont || 'your choice'}, body ${brand.bodyFont || 'your choice'}`);
  if (brand.tone) lines.push(`Tone: ${brand.tone}`);
  return lines.length ? `\n## Brand kit (follow it)\n${lines.join('\n')}\n` : '';
}

function assetsBlock(assets) {
  if (!assets || !assets.length) return '\n## Assets\nNone. Do not use <Image>.\n';
  return '\n## Assets\n' + assets.map((a) => `- "${a.name}" (${a.width}x${a.height})`).join('\n') + '\n';
}

export function planPrompt({ brief, format, seconds, brand }) {
  return `You plan short videos that an engine will render from code. Plan one video from this brief.

## Brief
${brief.trim()}

## Format
${formatLine(format)}. Target length: about ${seconds} seconds.
${brandBlock(brand)}
## What to return
Reply with only a JSON object in this exact shape:
{"title": "3-5 word title", "logline": "one sentence: what the viewer should take away", "seconds": ${seconds},
 "palette": {"background": "#hex", "ink": "#hex", "accent": "#hex"},
 "fonts": {"heading": "one of the allowed fonts", "body": "one of the allowed fonts"},
 "scenes": [{"name": "2-3 words", "seconds": 3, "text": ["the exact words on screen"], "visual": "what is on screen", "motion": "how it moves"}]}

Rules:
- 2 to 6 scenes. Scene seconds must add up to the target length.
- "text" holds the real words that appear, written for the audience in the brief. Keep each line under 9 words. A line needs about 0.3 seconds plus 0.25 seconds per word on screen.
- The first scene must hook in the first second. The last scene says what to do next, if the brief wants an action.
- Only motion graphics: type, shapes, colour, simple charts and icons drawn as vectors. No photos or footage unless the brief names uploaded assets.
- Allowed fonts: ${FONT_LIST}.
- Text colours must contrast strongly with the background (4.5:1 or more).`;
}

/**
 * The plan of a storyboard video: one made of stock pictures and motion graphics, which Rushes builds by itself
 * from the answer (edit/board.js). Kept short on purpose: the AI gives the words and what to search for; how
 * each scene looks and moves is decided here, from the take's seed.
 */
export function boardPrompt({ brief, format, seconds, brand, ask = '' }) {
  return `Plan a short video made of stock footage, photographs and motion graphics. The words below are all the viewer gets: there is no voice.

Brief: ${brief.trim()}
Format: ${formatLine(format)}, about ${seconds} seconds.${brand && (brand.name || brand.tone) ? `\nBrand: ${[brand.name, brand.tone].filter(Boolean).join(', ')}.` : ''}

Reply with only this JSON:
{"title": "3-5 words", "logline": "one sentence", "palette": {"background": "#hex (dark)", "ink": "#hex", "accent": "#hex (bright)"},
 "scenes": [{"name": "2-3 words", "seconds": 3, "text": ["words on screen"], "find": "2-5 words to search a stock library"}]}

Rules:
- ${seconds <= 20 ? '4 to 7' : seconds <= 45 ? '6 to 12' : '10 to 14'} scenes of 2.6 to 5 seconds that add up to ${seconds}. The first hooks in one second; the last says what to do next if the brief wants an action.
- "text": one to three lines, under 9 words each, written for the audience. Write numbers as digits ("$597", "48%"). A list is one item a line. Two things set against each other go in one line as "X vs Y".
- "find": two to five words for something a camera can film (a thing, a place, an action), never an idea, a single word, an abbreviation or a letter.${ask ? `\n\n${ask}` : ''}`;
}

export function writeTurns({ brief, plan, format, brand, assets }) {
  return [
    { role: 'user', content: GUIDE },
    {
      role: 'user',
      content: `Write the video.

## Brief
${brief.trim()}

## Approved plan (follow the scenes, their words and their timing)
${JSON.stringify(plan, null, 1)}

## Format
${formatLine(format)}. Set meta to this size and frame rate, with durationInFrames for about ${plan.seconds} seconds.
${brandBlock(brand)}${assetsBlock(assets)}
Put every on-screen word and every colour in props, exactly as the plan has them.`,
    },
  ];
}

/**
 * The motion primitives a file uses (a starter template is built from them), one line each, so a model that
 * edits it knows what they take. Empty when the file uses none.
 */
export function motionBlock(code) {
  const src = String(code || '');
  const m = /import\s*\{([^}]*)\}\s*from\s*['"]rushes['"]/.exec(src);
  const names = m ? m[1].split(',').map((x) => x.trim().split(/\s+as\s+/)[0]).filter(Boolean) : [];
  const used = names.filter((n) => MOTION_DOCS[n]);
  const helpers = names.some((n) => /^(vary|pop|ease|shake|drift|fitSize|nums|items|formatNum|countAt|typedAt|plain|arc|tornPath|stepped|chance|tint|shade|markedWords)$/.test(n));
  if (!used.length && !helpers) return '';
  const lines = used.map((n) => `- ${n}: ${MOTION_DOCS[n]}`);
  lines.push(`- ${MOTION_DOCS.pop}`, `- ${MOTION_DOCS.ease}`, `- ${MOTION_DOCS.fitSize}`, `- helpers: ${MOTION_DOCS.helpers}`);
  return `\n## Motion primitives this file uses (all from 'rushes')\n${[...new Set(lines)].join('\n')}\nmeta.sound lists the file's sound cues as [frame, 'effect|effect', weight]; palettes lists colour sets for its props. Keep both in step with the timing and the colour props.\n`;
}

function issueLines(issues) {
  return issues.map((i, k) => `${k + 1}. [${i.severity}] ${i.title}${i.line ? ` (line ${i.line})` : ''}: ${i.detail}${i.hint ? ` Suggested fix: ${i.hint}` : ''}`).join('\n');
}

export function fixTurns({ code, error, issues, format, hasImages, frameTimes }) {
  let problem;
  if (error) {
    problem = `The file does not run.\n${error.phase === 'syntax' ? 'Syntax error' : 'Error'}${error.line ? ` at line ${error.line}` : ''}: ${error.message}`;
  } else {
    problem = `The automatic checks found these problems:\n${issueLines(issues)}`;
  }
  return [
    { role: 'user', content: GUIDE },
    {
      role: 'user',
      content: `This video file needs fixing. Format: ${formatLine(format)}.

## Current file
\`\`\`tsx
${code}
\`\`\`

## Problems
${problem}
${motionBlock(code)}${hasImages ? `\nThe attached images are frames of the current render${frameTimes ? ` at ${frameTimes}` : ''}. Use them to see the layout.\n` : ''}
Fix every problem with the smallest change that works. Keep the props keys and their values, the design and the timing unless a fix needs them to change. Return the complete corrected file.`,
    },
  ];
}

export function lookTurns({ code, format, frameTimes }) {
  return [
    { role: 'user', content: GUIDE },
    {
      role: 'user',
      content: `Review this video with a designer's eye. Format: ${formatLine(format)}. The attached images are frames of the current render at ${frameTimes}.

## Current file
\`\`\`tsx
${code}
\`\`\`

${motionBlock(code)}
Look for things the automatic checks cannot see: elements overlapping, cramped or lopsided spacing, a large empty area next to a crowded one, text that looks too small or too close to an edge, weak hierarchy, colours that clash.

If the frames look right, reply with exactly: OK
Otherwise return the complete improved file in one tsx block followed by a "Notes:" line. Keep the props keys and values, and the timing.`,
    },
  ];
}

export function reviseTurns({ code, propsNow, notes, format, brand, assets, hasImages }) {
  const noteLines = notes.map((n, k) => {
    const at = n.time !== undefined && n.time !== null ? ` [at ${n.time}]` : '';
    const el = n.elementText ? ` [about the text "${n.elementText.slice(0, 60)}"${n.line ? `, line ${n.line}` : ''}]` : n.line ? ` [about the element at line ${n.line}]` : '';
    return `${k + 1}.${at}${el} ${n.text}`;
  }).join('\n');
  return [
    { role: 'user', content: GUIDE },
    {
      role: 'user',
      content: `Revise this video from the director's notes. Format: ${formatLine(format)}.

## Current file
\`\`\`tsx
${code}
\`\`\`

## Current prop values (the director edited these by hand: keep them as the new defaults in props)
${JSON.stringify(propsNow, null, 1)}
${motionBlock(code)}${brandBlock(brand)}${assetsBlock(assets)}
## Director's notes
${noteLines}
${hasImages ? '\nThe attached images are frames of the current render at the moments the notes refer to.\n' : ''}
Apply every note. Change nothing the notes do not ask for. Return the complete revised file.`,
    },
  ];
}

/** Pull the code file out of a model reply. Returns { code, notes } or null. */
export function parseReply(text) {
  if (!text) return null;
  const blocks = [...String(text).matchAll(/```(?:tsx|ts|jsx|js|typescript|javascript)?[ \t]*\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
  let code = blocks.filter((b) => /export\s+default/.test(b)).pop() || null;
  if (!code) {
    // An unterminated block (the reply was cut short) or no fences at all.
    const open = /```(?:tsx|ts|jsx|js)?[ \t]*\r?\n([\s\S]*)$/.exec(String(text));
    if (open && /export\s+default/.test(open[1])) code = open[1];
    else if (/^\s*import\s/.test(text) && /export\s+default/.test(text)) code = String(text);
  }
  if (!code) return null;
  const after = String(text).slice(String(text).lastIndexOf('```') + 3);
  const m = /Notes?:\s*([\s\S]*)/i.exec(after);
  const notes = (m ? m[1] : '').trim().replace(/\s+/g, ' ').slice(0, 320);
  return { code: code.replace(/\s+$/, '') + '\n', notes };
}
