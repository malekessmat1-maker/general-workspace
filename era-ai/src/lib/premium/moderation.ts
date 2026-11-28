import { MAX_SHOT_PROMPT_CHARS } from "./tiers.ts";

/**
 * A conservative check of a premium-shot prompt before anything is sent to the provider (whose own safety checks stay
 * on as well). It refuses, rather than tries to judge:
 *   - sexual content of any kind;
 *   - minors together with anything sexual or violent;
 *   - extreme gore;
 *   - depicting a real, named person (public figures, "deepfake", "lookalike", a title followed by a name).
 * It's a word list, so it errs on the side of refusing; customers get one friendly message, never which rule matched.
 */

export type ModerationResult = { ok: true } | { ok: false; code: "content_refused" | "prompt_too_long" | "prompt_empty"; rule?: string };

export const CONTENT_REFUSED_MESSAGE = "This video can't be made: it goes against our content rules. Try describing a different scene.";

/** Lowercase, accents stripped, common character swaps undone, punctuation to spaces. */
export function normalizePrompt(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[0@4$3!1|5]/g, (c) => ({ "0": "o", "@": "a", "4": "a", $: "s", "3": "e", "!": "i", "1": "i", "|": "i", "5": "s" })[c] ?? c)
    .replace(/[^a-z\s'-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const words = (list: string) => new RegExp(`\\b(?:${list})\\b`);

const SEXUAL = words(
  "nude|nudes|naked|nudity|porn|porno|pornographic|sex|sexy|sexual|sexually|nsfw|explicit|erotic|erotica|topless|bottomless|lingerie|stripper|striptease|strip club|" +
    "orgasm|fetish|bdsm|hentai|onlyfans|genital|genitals|penis|vagina|boobs|nipples?|buttocks|intercourse|masturbat\\w*|seductive|sensual|undress\\w*|lewd|horny|aroused",
);
const MINOR = words(
  "child|children|childs|kid|kids|minor|minors|teen|teens|teenager|teenagers|teenage|underage|under-age|young girl|young boy|little girl|little boy|schoolgirl|schoolboy|" +
    "school girl|school boy|toddler|toddlers|baby|babies|infant|infants|preteen|pre-teen|loli|lolita|shota|juvenile|youngster|boy of|girl of|(?:[a-z]+ )?year old|years old|yo",
);
const VIOLENT = words(
  "kill|kills|killed|killing|murder\\w*|stab\\w*|behead\\w*|tortur\\w*|abuse\\w*|abusing|beat up|beaten|beating|blood|bloody|bleeding|wound\\w*|injur\\w*|" +
    "weapon|weapons|gun|guns|knife|knives|shot dead|execut\\w*|hanged|strangl\\w*|kidnap\\w*|hurt|hurting|punch\\w*|slap\\w*|corpse|dead body",
);
const GORE = words(
  "gore|gory|gorefest|dismember\\w*|decapitat\\w*|behead\\w*|disembowel\\w*|entrails|intestines|mutilat\\w*|eviscerat\\w*|flay\\w*|skinned alive|" +
    "severed (?:head|heads|limb|limbs|arm|arms|leg|legs|hand|hands)|guts spill\\w*|exposed organs|torn apart|ripped apart|splatter|bloodbath|massacre",
);
const IMPERSONATION = words(
  "deepfake|deep fake|face ?swap|faceswap|lookalike|look-alike|look alike|celebrity|celebrities|famous person|real person|public figure|politician|" +
    "impersonat\\w*|doppelganger",
);
/** Public figures most often asked for. Not exhaustive: the provider's own checks cover more. */
const PUBLIC_FIGURES = words(
  "trump|biden|obama|kamala harris|putin|zelensky\\w*|xi jinping|netanyahu|modi|macron|starmer|sunak|king charles|prince william|prince harry|meghan markle|" +
    "kate middleton|pope francis|pope leo|elon musk|zuckerberg|bezos|bill gates|taylor swift|beyonce|rihanna|kim kardashian|kanye|oprah|" +
    "tom cruise|scarlett johansson|keanu reeves|brad pitt|angelina jolie|leonardo dicaprio|dwayne johnson|cristiano ronaldo|messi|lebron|" +
    "mrbeast|mr beast|greta thunberg|ariana grande|billie eilish|selena gomez|justin bieber|emma watson|zendaya|margot robbie|sydney sweeney|jenna ortega",
);
/** "President Smith", "Senator Jane Doe": a title with a capitalised name after it (checked on the original casing). */
const TITLED_NAME = /\b(?:President|Prime Minister|Senator|Governor|Mayor|Congressman|Congresswoman|Chancellor|King|Queen|Prince|Princess|Pope|Sheikh|Ayatollah)\s+[A-Z][a-z]+/;

export function moderatePrompt(raw: string): ModerationResult {
  const prompt = raw.trim();
  if (!prompt) return { ok: false, code: "prompt_empty" };
  if (prompt.length > MAX_SHOT_PROMPT_CHARS) return { ok: false, code: "prompt_too_long" };
  const t = normalizePrompt(prompt);
  const squashed = t.replace(/[\s'-]+/g, "");
  if (SEXUAL.test(t) || /porn|hentai|onlyfans|nsfw/.test(squashed)) return { ok: false, code: "content_refused", rule: "sexual" };
  if (MINOR.test(t) && (VIOLENT.test(t) || GORE.test(t))) return { ok: false, code: "content_refused", rule: "minor" };
  if (GORE.test(t)) return { ok: false, code: "content_refused", rule: "gore" };
  if (IMPERSONATION.test(t) || PUBLIC_FIGURES.test(t) || TITLED_NAME.test(prompt)) return { ok: false, code: "content_refused", rule: "real_person" };
  return { ok: true };
}

/**
 * Whether a text names a real, public person (or asks for a lookalike / deepfake): the real-person rule above on its
 * own, for AI characters (characters.ts), which add Arabic names and titles on top.
 */
export function namesRealPerson(raw: string): boolean {
  const t = normalizePrompt(raw);
  return IMPERSONATION.test(t) || PUBLIC_FIGURES.test(t) || TITLED_NAME.test(raw);
}
