/**
 * Era's sound-effect library (several hundred real CC0 recordings plus Era's own designed sounds, built and stored
 * by Epoch: epoch/src/epoch/library/sfx). `sfx-library.ts` is the catalogue (generated from Epoch's manifest) (id, category, energy, length, where
 * the sound's moment is); the files are served by Epoch's `GET /v1/library/sfx/<category>/<id>.ogg`.
 *
 * `pickCue` turns a moment in an edit (a cut, a title, a card) into a real sound for the selected SFX pack: the
 * pack's families for that kind of moment, never the same file twice in a row, recent files avoided, and the same
 * choices for the same edit (seeded by the plan). The sound's `at` is set so its moment (a whoosh's peak, a hit's
 * transient, a riser's end) lands on the cut. The renderer falls back to its synthesized whoosh/hit/pop if a file
 * can't be fetched, so an edit never fails for want of a sound.
 */
import { SFX_ROWS } from "./sfx-library.ts";

export type SfxEnergy = "low" | "mid" | "high";
export type SfxSound = { id: string; category: string; energy: SfxEnergy; durationMs: number; anchorMs: number };
export type Moment = "cover" | "text" | "card" | "money" | "cta" | "build";
export type SfxPackId = "whoosh_hit" | "ui_pops" | "cinematic_risers" | "glitch_sfx";

export const SFX_SOUNDS: SfxSound[] = SFX_ROWS.map(([id, category, energy, durationMs, anchorMs]) => ({ id, category, energy, durationMs, anchorMs }));
const BY_CATEGORY = new Map<string, SfxSound[]>();
for (const s of SFX_SOUNDS) {
  const list = BY_CATEGORY.get(s.category) ?? [];
  list.push(s);
  BY_CATEGORY.set(s.category, list);
}

/** Which library families each pack uses for each kind of moment, and the energy it prefers. */
export const PACKS: Record<SfxPackId, { energy: SfxEnergy } & Record<Moment, string[]>> = {
  whoosh_hit: {
    energy: "high", cover: ["whoosh", "whoosh_fast"], text: ["hit", "impact"], card: ["pop"], money: ["cash_register", "coin"],
    cta: ["notification"], build: ["riser", "reverse_swell"],
  },
  ui_pops: {
    energy: "mid", cover: ["whoosh_fast"], text: ["pop", "click"], card: ["pop", "click"], money: ["coin"], cta: ["notification"],
    build: ["reverse_swell"],
  },
  cinematic_risers: {
    energy: "high", cover: ["whoosh_slow", "transition"], text: ["boom", "braam", "sub_drop"], card: ["whoosh_fast"],
    money: ["cash_register"], cta: ["notification"], build: ["riser"],
  },
  glitch_sfx: {
    energy: "mid", cover: ["glitch"], text: ["digital", "glitch"], card: ["click", "digital"], money: ["coin"], cta: ["digital"],
    build: ["rewind", "riser"],
  },
};

/** The renderer's synthesized fallback for each family (what plays if the file can't be fetched). */
export function fallbackSound(category: string): "whoosh" | "hit" | "pop" {
  if (/whoosh|transition|riser|swell|rewind|glitch/.test(category)) return "whoosh";
  if (/hit|impact|boom|drop|braam/.test(category)) return "hit";
  return "pop";
}

/** Small, fast, seedable PRNG (mulberry32) so an edit's sounds don't change between renders. */
export function seeded(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
  let a = (h << 13) | (h >>> 19);
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SfxPicker {
  private recent = new Map<string, string[]>();
  private rand: () => number;
  readonly energy: SfxEnergy;
  constructor(seed: string, energy: SfxEnergy = "mid") {
    this.rand = seeded(seed);
    this.energy = energy;
  }

  /** A variant from `categories`: the preferred energy, not one of the last few used, its lead-in under `maxLeadMs`. */
  pick(categories: string[], maxLeadMs?: number): SfxSound | null {
    let pool = categories.flatMap((c) => BY_CATEGORY.get(c) ?? []);
    if (maxLeadMs !== undefined) pool = pool.filter((s) => s.anchorMs <= maxLeadMs);
    if (!pool.length) return null;
    const recent = categories.flatMap((c) => this.recent.get(c) ?? []);
    const fresh = pool.filter((s) => !recent.includes(s.id));
    if (fresh.length) pool = fresh;
    const rank = { low: 0, mid: 1, high: 2 } as const;
    const best = Math.min(...pool.map((s) => Math.abs(rank[s.energy] - rank[this.energy])));
    pool = pool.filter((s) => Math.abs(rank[s.energy] - rank[this.energy]) === best).sort((x, y) => (x.id < y.id ? -1 : 1));
    const choice = pool[Math.floor(this.rand() * pool.length)];
    const mem = this.recent.get(choice.category) ?? [];
    mem.push(choice.id);
    const keep = Math.max(1, Math.min(4, (BY_CATEGORY.get(choice.category)?.length ?? 1) - 1));
    this.recent.set(choice.category, mem.slice(-keep));
    return choice;
  }
}

/** Where a library sound is served (Epoch redirects to the stored file). */
export function sfxUrl(base: string, s: SfxSound): string {
  return `${base.replace(/\/+$/, "")}/v1/library/sfx/${s.category}/${s.id}.ogg`;
}

export function isPack(id: string | undefined): id is SfxPackId {
  return Boolean(id && id in PACKS);
}

/** A scene's own `sfx` ask ("cash register", "record_scratch", "riser"…) as library categories, if it names one. */
export function askedCategories(ask: string | undefined): string[] | null {
  if (!ask) return null;
  const key = ask.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, "");
  if (BY_CATEGORY.has(key)) return [key];
  const alias: Record<string, string> = {
    ka_ching: "cash_register", kaching: "cash_register", cash: "cash_register", money: "cash_register", ding: "notification",
    chime: "notification", scratch: "record_scratch", boom: "boom", swoosh: "whoosh", whoosh: "whoosh", hit: "hit",
    shutter: "camera_shutter", camera: "camera_shutter", vibrate: "phone_vibrate", buzz: "phone_vibrate", applause: "applause",
    laugh: "laugh", typing: "typing", keyboard: "typing", glitch: "glitch", riser: "riser", drop: "bass_drop", bass_drop: "bass_drop",
    pop: "pop", click: "click", tick: "ui_tick", boing: "meme", rewind: "rewind", braam: "braam",
  };
  for (const [word, cat] of Object.entries(alias)) if (key.includes(word) && BY_CATEGORY.has(cat)) return [cat];
  return null;
}

// ── what the customer's words say about sound effects ───────────────────────

const words = (s: string) => new Set(s.split(" "));
const NOT = words("dont don't never not doesnt doesn't didnt didn't cant can't wont won't shouldnt shouldn't wouldnt wouldn't");
const NONE = words("no without zero none");
const REMOVE = words("remove removing mute muting skip drop cut kill delete disable lose ditch avoid stop hate exclude enough");
/** Words that ask for something: "add sfx", "with sfx", "just sfx". */
const ASK = words("want wanted need add adding use using put putting include including keep with make give just only then more lots plenty some bring try enable restore love like ask asked play have having yes");
/** "you added sfx", "why did you use sfx": what an edit did, not a wish. */
const DID = words("removed muted cut skipped dropped deleted added used put included kept gave made");
/** Words that may stand between "no" and the thing: "no extra sfx", "dont want you to add any", "no need for". */
const FILLER = words("any all the those these your my more extra added additional other kind sort type of kinds types you to me for really even please ever again it a this video edit clip reel from");
const JOIN = words("/ & and or nor");
const CAN = words("can could would will please should to");
/** After "sfx": gone ("the sfx removed", "should be off"). */
const GONE = words("off out gone away removed muted deleted disabled none");
const LINK = words("be are is should must all to go turned taken completely fully");
/** After "no sfx": the refusal is about a part ("no sfx on the captions", "in the intro"), unless that part is the lot. */
const PART = words("from to on in at during when for over under behind that while until before after so too louder");
const LOT = words("video edit clip reel short one it any anything anywhere now please thanks");

/** "dont forget to add sfx", "dont hesitate to use sfx": asks for them. */
const URGE = words("forget afraid hesitate mind scared shy");
/** "it's boring without sfx": what is wrong with it, not a refusal. */
const LACKS = words("boring empty flat dull feels feel looks sounds seems it's");

/** Arabic, as customers write it, in the English words above: "مش عايزك تحط مؤثرات" reads as "not want add sfx". */
const ARABIC: readonly [RegExp, string][] = [
  [/^(?:بدون|بلا|بلاش|دون|غير)$/u, "no"],
  [/^(?:مش|مو|ما|لا|مب|موش|ماني|لم|لن)$/u, "not"],
  [/^(?:عايز|عاوز|ابغا|ابغي|ابي|بدي|بدنا|بدك|اريد|نريد|نبغي|محتاج|احتاج)(?:ك|ه|ة|ين|كم)?$/u, "want"],
  [/^[تيناف]?(?:ا?ضيف|ا?ضف|زود|زيد|حط|ضع|ا?ستخدم|ا?ستعمل|رجع|ا?عيد|ا?عد|ا?رجع|شغل)(?:ي|وا|و|لي|لنا)?$/u, "add"],
  [/^[تين]?(?:ا?حذف|ا?زل|ا?زيل|شيل|شل|الغي?|لغي|ا?مسح|ا?كتم|وقف|طفي)(?:ي|وا|و|لي|لنا)?$/u, "remove"],
  [/^مع$/u, "with"], [/^او$/u, "or"], [/^ولا$/u, "not"], [/^خلي$/u, "keep"], [/^من$/u, "from"], [/^(?:ا?زال[هة])$/u, "remove"], [/^(?:تنسي|تنسا|تنسو|تنسوا)$/u, "forget"], [/^(?:ممل|فاضي|ناقص)$/u, "boring"], [/^(?:ليه|ليش|لماذا)$/u, "why"], [/^(?:لكن|بس)$/u, "but"],
  [/^(?:في|علي)$/u, "in"], [/^(?:ال)?فيديو$/u, "video"], [/^(?:اي|كل|ان|لو|سمحت)$/u, "any"], [/^تاني$|^ثاني$/u, "again"],
];
const ARABIC_SFX = /^(?:ال|بال|لل|ب)?(?:مؤ|مو)ثر(?:ات)?$/u;

function arabicWord(w: string): string[] {
  if (ARABIC_SFX.test(w)) return ["sfx"];
  const known = (x: string) => ARABIC.find(([re]) => re.test(x))?.[1];
  const plain = known(w);
  if (plain) return [plain];
  const joinedNot = /^م(?:ا)?((?:ت|ا?ب).+?)(?:ش)?$/u.exec(w); // "متحطش", "مابغى", "مبغاش"
  if (joinedNot) {
    const verb = known(joinedNot[1]) ?? known(`ا${joinedNot[1]}`);
    if (verb) return ["not", verb];
  }
  if (/(?:ها|هم)$/u.test(w)) {
    const verb = known(w.slice(0, -2));
    if (verb === "add" || verb === "remove") return [verb, "them"];
  }
  if (w.startsWith("و") && w.length > 2) {
    const rest = arabicWord(w.slice(1));
    if (rest[0] !== w.slice(1)) return ["and", ...rest];
  }
  return [w];
}

/** The words of a line, with the many ways to say the same thing made one ("sound effects", "whooshes" → "sfx"). */
function wordsOf(line: string): string[] {
  const plain = line.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/\s+/g, " ").replace(/’/g, "'")
    .replace(/\bsound[ -]?(?:effects?|fx|design)\b|\bsfxs\b|\bwhoosh(?:es)?\b/g, "sfx")
    .replace(/\b(?:turn|switch|put) (?:the |my |all |all the )?sfx (?:back )?on\b(?= ?(?:$|[.,!?;]|please|again))/g, "add sfx")
    .replace(/\b(?:turn|turning|switch|switching|take) (?:off|out)\b|\bget rid of\b|\bleave out\b/g, "remove")
    .replace(/\b(?:turn|turning|switch|switching) (?:back )?on\b|\bunmute\b|\bre-?add\b/g, "add");
  const out: string[] = [];
  for (const w of plain.match(/[\p{L}\p{N}'_-]+|[,،/&.!?;؟]/gu) ?? []) {
    if (w === "،") out.push(",");
    else if (w === "؟") out.push("?");
    else if (!/\p{Script=Arabic}/u.test(w)) out.push(w);
    else if (/^(?:ال)?بصري[ةه]$/u.test(w) && out.at(-1) === "sfx") out[out.length - 1] = "visuals"; // "مؤثرات بصرية"
    else if (/^(?:ال)?صوتي[ةه]$/u.test(w) && out.at(-1) === "sfx") continue;
    else out.push(...arabicWord(w));
  }
  return out;
}

type Wish = "none" | "some" | null;

/** One stretch of words between commas and full stops. `listed`: it goes on with a refused list ("no music, zooms or sfx"). */
function clauseWish(t: string[], listed: boolean): Wish {
  let wish: Wish = null;
  let state: "ask" | "no" | "dont" | "said" | null = null; // "said": tells what there is ("why are there sfx?")
  let not = 0;        // words left in which "not" waits for its verb
  let other = 0;      // words of the thing being named that aren't fillers
  let joined = false; // past an "and" or "or" since the refusal
  let wanted = false;
  let can = false;
  let you = false;
  const set = (s: typeof state) => {
    state = s;
    other = 0;
    joined = false;
    not = 0;
  };
  for (let i = 0; i < t.length; i++) {
    const w = t[i];
    const next = t[i + 1] ?? "";
    if (w === "sfx") {
      let g = i + 1;
      while (g < t.length && g < i + 5 && LINK.has(t[g])) g++;
      const keeps = t[i + 1] === "not" || t[g - 1] === "not";
      const last = t[g + 1] ?? "";
      const gone = GONE.has(t[g] ?? "") && (last === "" || last === "please" || last === "now" || last === "completely" || (last === "of" && t.slice(g + 2).some((x) => LOT.has(x))));
      const unwanted = next !== "" && /^(?:is |are |should )?not (?:be )?(?:needed|used|wanted|necessary|required)$/.test(t.slice(i + 1, i + 6).join(" "));
      let p = i + 2;
      while (p < t.length && (t[p] === "the" || t[p] === "this" || t[p] === "my" || t[p] === "whole" || t[p] === "entire" || t[p] === "all")) p++;
      const partly = PART.has(next) && t[i + 2] !== undefined && p < t.length && !LOT.has(t[p]);
      if (unwanted || (not > 0 && state === "ask" && !partly)) wish = "none"; // "keep the music not the sfx"
      else if (gone && !keeps && state !== "said") wish = state === "dont" || t.slice(0, i).some((x) => NOT.has(x)) ? "some" : "none";
      else if (state === "no" || state === "dont") {
        if (other === 0 && !partly) wish = "none";
      } else if (state === "ask") wish = "some";
      else if (state === null) {
        if (listed) wish = partly ? wish : "none";
        else if (next === "back" || next === "only" || next === "yes" || next === "everywhere" || next === "needed") wish = "some";
        else if (i === 0 && (next === "on" || next === "at" || next === "for" || next === "when") && t.length > 2 && !t.includes("is") && !t.includes("are")) wish = "some";
      }
      continue;
    }
    if (w === "you") you = true;
    if (CAN.has(w)) can = true;
    if (w === "there" && (t[i - 1] === "sure" || next === "should")) continue;
    if (w === "how" || w === "different" || LACKS.has(w)) {
      set("said");
      continue;
    }
    if (w === "why" || w === "there" || w === "there's" || w === "theres") {
      set("said");
      continue;
    }
    if (state === "said") continue;
    if (NOT.has(w)) {
      const who = t[i - 1] ?? "i";
      if (next === "sfx") set("no"); // "لا مؤثرات"
      else if (next === "you" || next === "i") { // "cant you add sfx", "didnt i ask for sfx"
        set("ask");
        i++;
      } else if (/^(?:did|does)n'?t$/.test(w) && who !== "i") set("said"); // "you didnt add sfx"
      else not = 4;
      continue;
    }
    if (not > 0) {
      not--;
      if (URGE.has(w) || w === "without") set("ask");
      else if (w === "anything" || (!ASK.has(w) && !REMOVE.has(w) && !FILLER.has(w) && !CAN.has(w))) not = 0;
      else if (ASK.has(w)) set("dont");
      else if (REMOVE.has(w)) set("ask"); // "dont skip the sfx" keeps them
      continue;
    }
    if (state === "dont" && w === "without") set("ask"); // "dont want it without sfx"
    else if (w === "instead") set("no"); // "music instead of sfx"
    else if (NONE.has(w)) {
      const before = t[i - 1] ?? "";
      set((before === "has" || before === "have" || before === "had" || before === "got") && !wanted && !can ? "said" : "no");
    } else if (state === null && you && !can && (DID.has(w) || ASK.has(w) || REMOVE.has(w))) set("said");
    else if (REMOVE.has(w)) set(state === "dont" ? "said" : "no"); // "i didnt ask you to remove the sfx"
    else if ((state === "no" && w === "some") || (state === "dont" && w === "more" && /^add/.test(t[i - 1] ?? ""))) other++;
    else if (state === "no" && w === "need") set("dont");
    else if (w === "with" && t[i - 1] === "enough") continue;
    else if ((state === "no" || state === "dont") && JOIN.has(w)) {
      joined = true;
      other = 0;
    } else if (state !== "ask" && state !== null && FILLER.has(w)) continue;
    else if (ASK.has(w)) {
      wanted = true;
      // "dont want you to add sfx" and "no need for sfx" are still the refusal; "no music and add sfx" ends it.
      if ((state === "dont" || (state === "no" && (w === "need" || w === "adding" || w === "using" || w === "putting"))) && !joined && other === 0) continue;
      set(w === "keep" && next.endsWith("ing") ? "said" : "ask");
    } else if ((state === "no" || state === "dont") && ++other > 3) set(null);
  }
  return wish;
}

/** "add some", "bring them back", "remove them", right after the sound effects were mentioned. */
function aboutThem(t: string[]): Wish {
  const k = t.findIndex((w) => w === "them" || w === "some" || w === "it");
  if (k < 1 || k > 5 || !t.slice(k + 1).every((w) => w === "back" || w === "please" || w === "again" || w === "in" || w === "now" || w === "on" || GONE.has(w))) return null;
  if (/^(?:turn|switch|put)$/.test(t[k - 1]) && t[k + 1] === "on") return "some";
  const said = [...t.slice(0, k), "sfx", ...t.slice(k + 1)];
  return clauseWish(said, false);
}

/** The customer's own words in a message: without the lines the chat adds from its menus, and without the DNA profile,
 * whose standing "Sound design: whooshes on cuts…" would otherwise answer "no sfx" in every message. */
function ownWords(prompt: string): string {
  // The hand editor's list of the timeline names its sounds and quotes the captions.
  const added = prompt.search(/^(?:--- CREATOR ERA DNA PROFILE ---|ERA DNA — “|Current timeline \(edited by hand\)|Reference Video Edit Structure:)/m);
  return (added < 0 ? prompt : prompt.slice(0, added)).split("\n").filter((line) => !/^ {0,3}(?:SFX slot|Requested SFX pack|Attached prompt photos|Additional prompt footage clips attached|Website sample style|Motion graphic style) ?:/i.test(line)
    && !/^CREATOR (?:AI CLIPPING|REFERENCE EDIT) MODE:|^Deliver a complete, fully edited multi-clip sequence/.test(line)).join("\n");
}

/**
 * What the customer's own words say about sound effects: "none" ("i dont want any sfx", "no music, zooms or sfx"),
 * "some" ("add sfx on the cuts"), or null when they say neither ("why are there still sfx?", "no sfx on the captions").
 * The last thing said counts. Read word by word in one pass: a customer's text can be thousands of words long, and a
 * single pattern for all of this could take minutes on one.
 */
export function sfxWish(text: string): Wish {
  let wish: Wish = null;
  for (const line of ownWords(text).split("\n")) {
    let clause: string[] = [];
    let refused = false; // the sentence's list began with a refusal of something else: "no music, …"
    let about = false;   // the clause before was about the sound effects
    const end = (stop: string) => {
      const list = refused && clause.every((w) => !ASK.has(w) && !REMOVE.has(w) && !NONE.has(w) && !NOT.has(w)) && clause.some((w) => w === "or" || w === "nor");
      const has = clause.includes("sfx");
      const said = has ? clauseWish(clause, list) : about ? aboutThem(clause) : null;
      if (said) wish = said;
      if (clause.length) about = has;
      if (stop !== ",") refused = false;
      else if (clause.some((w) => NONE.has(w) || NOT.has(w) || REMOVE.has(w))) refused = true;
      clause = [];
    };
    for (const w of wordsOf(line)) {
      if (w === "," || w === "but" || /^[.!?;]$/.test(w)) end(w);
      else clause.push(w);
    }
    end(".");
  }
  return wish;
}

/**
 * Whether an edit goes without sound effects, from its messages in order (the export's, then each change asked for).
 * The chat sends its menu's sound pack with every message, so "no sfx" in the customer's words wins over it, until a
 * later message asks for sounds or arrives with another pack picked in the menu.
 */
export function withoutSfx(messages: readonly { prompt: string; sfxPack?: string }[]): boolean {
  let none = false;
  let pack: string | undefined;
  for (const m of messages) {
    if (pack !== undefined && m.sfxPack !== undefined && m.sfxPack !== pack) none = false;
    pack = m.sfxPack ?? pack;
    const wish = sfxWish(m.prompt);
    if (wish) none = wish === "none";
  }
  return none || pack === "none";
}
