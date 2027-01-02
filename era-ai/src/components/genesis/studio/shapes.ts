/** "A wide video for YouTube", written into the wish while the shape still stands on Tall: the shape that is meant. */

export type Shape = "9:16" | "1:1" | "16:9";

const WIDE = /(?<![\d:])16\s?[:x×/]\s?9(?!\d)|\b(?:horizontal(?:ly)?|landscape|wide ?screen|wide (?:video|film|clip|edit|format|shape|version|one))\b|(?:^|\s)(?:(?:ب|و|ال)?بال?عرض|(?:ال)?عرضي\S*|افقي\S*)(?=\s|$|[.,،!؟?])/g;
const TALL = /(?<![\d:])9\s?[:x×/]\s?16(?!\d)|\b(?:vertical(?:ly)?|portrait (?:mode|video|format|shape|orientation)|upright|tall (?:video|film|clip|edit|format|shape|version|one))\b|(?:^|\s)(?:(?:ب|و|ال)?بال?طول|طولي\S*|راسي\S*)(?=\s|$|[.,،!؟?])/g;
const SQUARE = /(?<![\d:])1\s?[:x×/]\s?1(?!\d)|\bsquare\b(?! (?:feet|foot|met(?:er|re)s?|miles?|inch\w*|root|one|up)\b)|(?:^|\s)و?(?:ال)?مربع(?=\s|$|[.,،!؟?])/g;
/** What an app shows best. "YouTube Shorts" is Shorts. */
const TALL_APPS = /\b(?:tik ?tok|reels?|shorts|(?:insta(?:gram)?|facebook|whats ?app|snap(?:chat)?) (?:story|stories|status))\b|تيك ?توك|ريلز|(?:^|\s)(?:ال)?ريل(?=\s|$|[.,،!؟?])|شورتس|ستوري/;
const WIDE_APPS = /\byou ?tube\b(?! (?:shorts?|reels?)\b)|يوتيوب(?! شورتس)/;
/** What they filmed is no wish: "I filmed it vertically", "my videos are horizontal", "صورت بالطول". */
const FILMED = /(?:\b(?:filmed|shot|recorded|captured|taken|is|are|was|were|it'?s|they'?re|came|uploaded)(?: (?:it|this|them|everything|all|both|the \w+|my \w+|in|on|already|partly|half|a))*|(?:^|\s)(?:ا?ت?صورت\S*|متصور\S*|مصور\S*|صورنا\S*|بصور\S*)(?: \S+){0,2})\s*$/;

/** The way the engine reads words: small letters, Arabic without vowel signs and with one kind of alef. */
const plain = (text: string) =>
  text.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

const wished = (said: string, rx: RegExp) => [...said.matchAll(rx)].some((m) => !FILMED.test(said.slice(0, m.index)));

/**
 * The shape somebody writes that they want, null when they name none or more than one. A shape by its name counts more than
 * an app, and YouTube shows both: what was filmed upright is not made wide because somebody writes "for YouTube".
 */
export function shapeIn(text: string, upright = false): Shape | null {
  const said = plain(text);
  const named = ([["16:9", WIDE], ["9:16", TALL], ["1:1", SQUARE]] as const).filter(([, rx]) => wished(said, rx)).map(([shape]) => shape);
  if (named.length) return named.length === 1 ? named[0] : null;
  const wide = WIDE_APPS.test(said);
  const tall = TALL_APPS.test(said);
  return wide === tall ? null : !wide ? "9:16" : upright ? null : "16:9";
}

const SAYS = { "16:9": ["Wide, as you wrote.", "بالعرض، زي ما كتبت."], "9:16": ["Tall, as you wrote.", "بالطول، زي ما كتبت."], "1:1": ["Square, as you wrote.", "مربع، زي ما كتبت."] };

/** What the page says under the shape it took from their words, in the language they write in. */
export const saysShape = (shape: Shape, text: string) => SAYS[shape][/[\u0600-\u06ff]/.test(text) ? 1 : 0];

/**
 * The shape as the engine is told it. `aspect_chosen` says that it is their own choice, pressed or written: without it the engine
 * takes 9:16 for the page's suggestion, and may make a long film wide.
 */
export function shapeAsked(aspect: string, pressed: boolean, words: string, upright = false): { aspect_ratio: string; aspect_chosen?: true } {
  const written = pressed ? null : shapeIn(words, upright);
  return { aspect_ratio: written ?? aspect, ...(pressed || written ? { aspect_chosen: true as const } : {}) };
}

/** Did they press the shape of a kept draft themselves? One that was kept before this was noted tells it by its words. */
export const wasPressed = (d: { aspect: string; pressed?: boolean; prompt: string }, upright = false) =>
  d.pressed ?? ![null, d.aspect].includes(shapeIn(d.prompt, upright));
