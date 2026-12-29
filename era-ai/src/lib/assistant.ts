import { plans } from "../content/plans.ts";
import { formatUsd, priority } from "../content/pricing.ts";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, displayCredits, displayCreditsFromStored } from "./claude/credits.ts";
import { MAX_FILES_PER_PROJECT } from "./storage/config.ts";

/**
 * VIVI as an assistant inside Era: answers questions about Era (plans, credits, styles, uploads,
 * exports, privacy, Arabic) and about the customer's own edit (lib/assistant/facts.ts) for free, and
 * recognises when a message is a clear edit request so the chat can plan it. A question is never an
 * edit: anything that asks (a "?" anywhere, or a question word in English, Arabic or Franco-Arabic) is
 * answered, and an unclear message is answered with an "Apply this as a change" button instead of
 * being charged. Answers come only from Era's own content and the job's facts. No model call, no credits.
 */

export type Intent = "answer" | "edit" | "revise";
/** A button under an answer: "Apply this as a change" sends the message as an edit, only when the customer presses it. */
export type AssistantAction = { type: "apply"; label: string; message: string };
export type AssistantReply = { intent: Intent; text: string; topics: string[]; suggestions: string[]; action?: AssistantAction };

const usd = (cents: number | null) => (cents === null ? "" : `$${(cents / 100).toLocaleString("en-US")}`);
const planLine = plans
  .filter((p) => p.priceCents !== null && p.credits !== null)
  .map((p) => `${p.name} ${usd(p.priceCents)}/month (${displayCreditsFromStored(p.credits!).toLocaleString("en-US")} credits)`)
  .join(", ");

type Entry = { topic: string; keys: readonly string[]; answer: string };

/** Knowledge base. Keys are lowercase; Arabic keys cover Egyptian phrasing. */
export const KNOWLEDGE: readonly Entry[] = [
  {
    topic: "plans",
    keys: ["price", "pricing", "plan", "plans", "cost", "how much", "subscription", "subscribe", "monthly", "سعر", "الأسعار", "اسعار", "باقة", "الباقات", "بكام", "اشتراك"],
    answer: `Era has five monthly plans: ${planLine}. Credits are the only limit, and you can cancel any time from Settings.`,
  },
  {
    topic: "credits",
    keys: ["credit", "credits", "رصيد", "كريدت", "كريديت", "نقاط"],
    answer: `Each video you export costs ${displayCredits(CREDIT_TENTHS.export)} credits, or ${displayCredits(CREDIT_TENTHS.opusExport)} for hybrid and full motion over 30 seconds. The first ${FREE_REVISIONS_PER_EXPORT} changes to each video are free, then ${displayCredits(CREDIT_TENTHS.revision)} credits a change. Questions like this one are free, and a video that fails is refunded.`,
  },
  {
    topic: "revisions",
    keys: ["revision", "revisions", "change", "changes", "edit again", "redo", "تعديل", "تعديلات", "غير", "عدل"],
    answer: `Just tell me what to change — for example “make the captions yellow” or “cut the pause at 0:12”. The first ${FREE_REVISIONS_PER_EXPORT} changes to each video are free, then ${displayCredits(CREDIT_TENTHS.revision)} credits a change. You can also cut it yourself in the editor next to this chat.`,
  },
  {
    topic: "styles",
    keys: ["style", "styles", "look", "looks", "dynamic", "popup", "pop-up", "hybrid", "full motion", "captions only", "ستايل", "شكل"],
    answer: "There’s no mode to pick: describe what you want and attach your footage if you have some. With footage I edit it — captions, cuts, motion graphics like lower thirds and animated stats; without it I make a fully animated piece. Ask for AI clips or a voiceover in the same message and I’ll make those too. Not sure what you like? The style test plays a live example of each look.",
  },
  {
    topic: "professional",
    keys: ["professional", "linkedin", "corporate", "clean", "business", "بروفيشنال", "احترافي", "رسمي"],
    answer: "For a professional look I use clean captions in white or your brand colour, a steady pace, no emoji, name titles for speakers and subtle punch-ins only on key lines. Attach your footage and say “make it professional” — I'll edit it that way and tell you how I read your brief.",
  },
  {
    topic: "shorts",
    keys: ["shorts", "short", "reels", "tiktok", "podcast", "long video", "repurpose", "clips", "شورتس", "ريلز", "بودكاست", "مقاطع"],
    answer: "Attach the video and tell me what you want — e.g. “a 30-second short with the strongest moment, hook first”. I find the best part, cut the dead air, open on the hook and caption it word by word.",
  },
  { topic: "upload", keys: ["upload", "file", "files", "format", "mp4", "mov", "size", "footage", "رفع", "ارفع", "فيديو", "ملف"], answer: `MP4, MOV, WebM and MKV files, up to ${MAX_FILES_PER_PROJECT} files per project. Upload the highest quality you have — we export at the resolution you supply.` },
  {
    topic: "editor",
    keys: ["editor", "timeline", "cut myself", "trim", "split", "manual", "by hand", "capcut", "المحرر", "تايملاين", "اقص", "بنفسي"],
    answer: "The editor sits next to this chat. Open your footage there to split, trim, reorder, delete and add text by hand, with undo. Press “Send cut to VIVI” to turn your cut into a change, or export it from your browser for free.",
  },
  {
    topic: "export",
    keys: ["export", "download", "render", "resolution", "4k", "1080", "quality", "approve", "storyboard", "تحميل", "نزل", "تصدير"],
    answer: "Each plan comes with a storyboard. Nothing is rendered until you approve it, and it renders once, exactly as approved. Download it within 24 hours of the render finishing: the file is deleted after that, and you can render the same edit again at no extra cost.",
  },
  {
    topic: "arabic",
    keys: ["arabic", "عربي", "مصري", "بالعربي", "rtl", "language", "لغة"],
    answer: "Yes — write to me in Arabic or English. Captions keep the language spoken in your video, and Arabic captions read right to left.",
  },
  { topic: "brand", keys: ["brand", "colour", "color", "colours", "colors", "hex", "font", "ألوان", "الوان", "براند", "خط"], answer: "Yes. Tell me your hex colours (e.g. “captions in #FF5A1F”) and I'll use them; the style test also lets you set four brand colours and preview them." },
  { topic: "billing", keys: ["cancel", "refund", "billing", "card", "invoice", "الغي", "إلغاء", "استرجاع", "فلوسي"], answer: "Plans are billed monthly and each paid month adds your plan's credits, and monthly credits reset at renewal (rolling unused Studio credits over for a month is coming soon). Cancel any time from Settings — your plan stays active until the end of the month you've paid for. See the refund policy for money-back details." },
  {
    topic: "privacy",
    keys: ["private", "privacy", "delete", "data", "safe", "secure", "خصوصية", "امسح", "احذف", "أمان"],
    answer: "Your footage, transcripts and plans stay private to your account until you delete the chat or project, or close your account. Rendered videos are deleted automatically 24 hours after the render finishes. See the privacy policy for how your edits are used.",
  },
  { topic: "priority", keys: ["priority", "faster", "queue", "wait", "أولوية", "استنى"], answer: `${priority.detail} It costs ${formatUsd(priority.priceCents)}, once, and applies to every project on your account.` },
];

// ── Intent ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A question mark anywhere (Latin or Arabic). */
const QMARK = /[?؟]/;
/** English question openers (did/have/was/can/could/would included: "can you cut the pause?" is still asked, not ordered). */
const Q_START_EN =
  /^(how|what|whats|why|when|where|which|who|whom|whose|do|does|did|is|are|am|was|were|have|has|had|should|shall|will|would|can|could|may|might|any|isn'?t|aren'?t|didn'?t|doesn'?t|don'?t|won'?t|wasn'?t|weren'?t|haven'?t|hasn'?t|can'?t|couldn'?t|wouldn'?t|shouldn'?t|tell me|explain|is there|are there)\b/i;
/** Question words anywhere in the message: English, Franco-Arabic (eh, leh, ezay, emta, fen, hal, 3amalt, enta…) and Arabic. */
const Q_ANYWHERE_EN =
  /\b(why|how come|what (is|was|were|are|did|does|do|happened|went)|did (you|u|ya|it|era|vivi|the|my|this|that)|have (you|u)|was (it|this|that|the)|or not|do (you|u) (know|think|have|use|support)|can (i|u|you|we)|could (i|you|u)|would (it|you|u)|is it (possible|free|normal)|wh?ich one)\b/i;
const Q_FRANCO = /(^|\s)(eh|eih|ehh|leh|leih|lih|ezay|ezzay|izay|izzay|emta|imta|fen|fein|feen|hal|mein|meen|kam|bkam|be?kam|3amalt|3amalto|3malt|enta|enty|enti|mesh 3aref|ma3lesh leh)(\s|$|[.!,])/i;
const Q_ARABIC = /(^|[^\u0600-\u06FF])(هل|ليه|لية|ليش|لماذا|ازاي|إزاي|ازّاي|كيف|ايه|إيه|ايش|شو|فين|وين|أين|اين|امتى|إمتى|متى|مين|كام|بكام|ماذا|عملت|مستخدمتش|ماستخدمتش|استخدمت|انت|إنت|انتي|ممكن اعرف)([^\u0600-\u06FF]|$)/;

export function isQuestion(message: string): boolean {
  const m = message.trim();
  return QMARK.test(m) || Q_START_EN.test(m) || Q_ANYWHERE_EN.test(m) || Q_FRANCO.test(` ${m} `) || Q_ARABIC.test(m);
}

const EDIT = /\b(edits?|cut|trim|captions?|subtitles?|make (it|this|the|a|me)|turn (it|this)|add|remove|zooms?|reels?|tiktok|hook|music|transitions?|faster|slower|shorter|longer|bigger|smaller|colou?rs?|yellow|red|blue|green|white|pauses?|silence|intro|outro|professional|cinematic|hype|viral|generate|voice[- ]?overs?|narrat\w*|ai (?:clips?|shots?|videos?|footage|b-?roll)|b-?roll|graphics?|titles?|font|sfx|shorts?|podcast|trailer|vertical|horizontal)\b|عدل|اقطع|قص|كابشن|اعمل|اعملي|ضيف|شيل|زووم|ريلز|اسرع|أسرع|أكبر|اكبر|أصفر|احمر|أحمر|بروفيشنال|غير|خلي|حط/i;
/** A clear order: starts with an imperative (after "please", "ok", "now", "also"…), or says what the customer wants. */
const IMPERATIVE =
  /^(?:(?:please|pls|plz|ok|okay|now|also|and|just|then|vivi|era)[,!.]?\s+)*(make|add|remove|cut|trim|turn|change|put|use|give|speed|slow|zoom|caption|edit|delete|replace|move|shorten|extend|swap|set|apply|crop|colou?r|mute|fix|tighten|insert|include|drop|keep|try|redo|create|generate|do|bring|lower|raise|increase|decrease|center|centre|highlight|translate|reframe|resize|split|join|merge|reorder|start|end|open|close|show|hide|get rid|lose|switch|go|undo|revert)\b|\b(i want|i'?d like|i need|i wanna|let'?s|lets)\b|^(?:(?:لو سمحت|من فضلك|يلا)\s+)?(اعمل|اعملي|اعملها|ضيف|ضيفي|شيل|شيلي|غير|غيري|عدل|عدلي|اقطع|قص|قصي|خلي|خليه|خليها|حط|حطي|زود|قلل|كبر|صغر|سرع|بطأ|ترجم|استخدم)|^(e3mel|e3mly|e3mli|7ot|7otly|sheel|sheely|ghayar|ghayyar|3adel|zawed|kabar|sa3'?ar|khaly|khalli|khalih|esta5dem)\b|\b(3ayez|3ayz|3awz|3ayza|عايز|عاوز|عايزة|محتاج)\b/i;
const GREETING = /^(hi|hey|hello|yo|salam|thanks|thank you|thx|ok|okay|cool|nice|great|السلام|سلام|اهلا|أهلا|مرحبا|شكرا|تمام|ماشي)\b[!. ]*$/i;

/** "I'm only asking, don't change anything": whatever else it names, nothing is changed and no change is offered. */
const HANDS_OFF =
  /\b(?:just|only) asking\b|\b(?:don'?t|do not) (?:change|touch|edit) (?:anything|a thing|it|(?:the|my) (?:edit|video))\b(?! else| except| but )|(?:^|[^\u0600-\u06FF])(?:بسأل|بسال)(?:[^\u0600-\u06FF]|$)|(?:متغيرش|ماتغيرش|متعدلش|ما تغيرش)\s+(?:اي |أي )?(?:حاجة|حاجه)(?!\s*تان)|\bbas2a?l\b|\bmat?\s?(?:8|gh)ay+[ae]r(?:sh|ash|ush)\s+(?:ay )?7a?ga\b(?!\s*tan)/i;
const handsOff = (m: string) => HANDS_OFF.test(m) && !IMPERATIVE.test(m);

/** An order with no verb: "larger gold captions only", "no music". */
const WANTED =
  /^(?:(?:please|pls|ok|okay|now|also|and|just|then|a bit|a little|much)[,!.]?\s+)*(?:(?:larger|bigger|smaller|shorter|longer|faster|slower|bolder|brighter|darker|louder|quieter|softer|thicker|thinner|fewer|less|more)\s+(?!about\b|info|of\b|than\b)(?:[\w-]+\s+){0,3}?|(?:no|without)\s+(?:more\s+|extra\s+|any\s+)?)(?:captions?|subtitles?|titles?|text|words?|fonts?|music|sounds?|sfx|zooms?|cuts?|transitions?|graphics?|colou?rs?|intro|outro|pauses?|animations?|b-?roll|emojis?)\b/i;

/** "undo", "go back to the version before": nothing here can take a version away, so it is told where the earlier one is. */
const UNDO =
  /^(?:(?:please|pls|ok|can you|no)[,]?\s+)*(?:(?:undo|revert)(?:\s+(?:that|it|this|(?:the|my)?\s*last\s+(?:change|edit|one)))?|go back(?:\s+to\s+(?:the\s+)?(?:previous|last|first|original|earlier|old)\b.*|\s+to\s+version\s+\d+)?)[\s.!?]*$|^(?:رجع|ارجع)(?:ها|ه|لي|لى)?\s*(?:(?:لل|ل|ال)?(?:نسخة|نسخه)?\s*(?:اللي|الي|الى)\s*(?:قبل|فات).*|زي الاول|زي الأول)?[\s.!؟]*$|^(?:raga+3|erga3|rag+a3)(?:ha|o|ly)?(?:\s+(?:l\s*)?(?:el+y|elli|elle|el)\s+.*)?[\s.!?]*$/i;

export function classify(message: string, hasProject: boolean): Intent {
  const m = message.trim();
  if (!m || GREETING.test(m) || isQuestion(m) || handsOff(m) || (hasProject && UNDO.test(m))) return "answer";
  const ordered = IMPERATIVE.test(m) || WANTED.test(m);
  // A new edit: an order, or a brief that names what to make ("30s TikTok with yellow captions").
  if (!hasProject) return ordered || EDIT.test(m) ? "edit" : "answer";
  // A change to an existing edit costs a revision after the free ones: only a clear order counts.
  return ordered ? "revise" : "answer";
}

/** Asks what happened or why: no change is meant. "What if you cut the intro" and "is it possible to" may still be one. */
const INFORMATION =
  /^(?:(?:so|and|but|ok|hey|wait)[, ]+)*(?:why(?! (?:not|don'?t you)\b)|how come|did (?:you|u|it|the|my)|have (?:you|u)|which|who|when|where|what (?:did|was|were|is|are|does|font|colou?r|music)|(?:is|was) (?:it|this|the \w+) (?:done|finished|ready))\b|^(?:هو )?(?:ليه|لية|فين|امتى|إمتى|مين)(?:[^\u0600-\u06FF]|$)|^(?:leh|leih|fen|fein|emta|meen)\b/i;

/** The orders in a message that also asks: "Did you use my reference? Make the captions bigger." → "Make the captions bigger." */
function ordersIn(message: string, hasProject: boolean): string {
  const parts = message.trim().split(/(?<=[.!?؟])\s+|,\s+(?=(?:and |but |also )?(?:did|do|why|what|how|is|are|was|have)\s)/i);
  const orders = parts.filter((p) => classify(p, hasProject) !== "answer");
  return orders.length && orders.length < parts.length ? orders.join(" ") : "";
}

/** True when a message answered as a question still reads like a change the customer may want ("can you cut the pause?"). */
export function looksLikeChange(message: string): boolean {
  const m = message.trim();
  if (handsOff(m) || INFORMATION.test(m)) return false;
  return !GREETING.test(m) && (EDIT.test(m) || IMPERATIVE.test(m.replace(/^(can|could|would|will) (you|u)( please)?\s+/i, "")));
}

// ── FAQ ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ARABIC = /[\u0600-\u06FF]/;
/** Whole-word key matchers: "plan" matches "plans" but not "explain"; Arabic keys allow و/ب/ال/لل in front. */
const KEY_RE = new Map<string, RegExp>();
function keyRe(k: string): RegExp {
  let re = KEY_RE.get(k);
  if (!re) {
    re = ARABIC.test(k)
      ? new RegExp(`(^|[^\\u0600-\\u06FF])(?:و|ب|ف|ال|لل|بال|وال)?${esc(k)}([^\\u0600-\\u06FF]|$)`)
      : new RegExp(`(^|[^a-z0-9])${esc(k)}(s|es)?([^a-z0-9]|$)`, "i");
    KEY_RE.set(k, re);
  }
  return re;
}

export function faqMatches(message: string): Entry[] {
  const text = message.toLowerCase();
  const scored = KNOWLEDGE.map((e) => ({ e, hits: e.keys.filter((k) => keyRe(k).test(text)).length })).filter((x) => x.hits > 0);
  scored.sort((a, b) => b.hits - a.hits);
  return scored.slice(0, 2).map((x) => x.e);
}

const DEFAULT_SUGGESTIONS = ["How do credits work?", "Make this professional for LinkedIn", "What can I upload?"];
export const FALLBACK_TEXT =
  "I can edit your videos and answer questions about Era — plans, credits, styles, uploads and exports — and about your edit: what it used, what it contains and what it cost. Tell me what you're making, or attach footage and describe the edit.";
export const APPLY_LABEL = "Apply this as a change";
export const MAKE_LABEL = "Make this edit";

/**
 * VIVI's free answer from Era's own content. `grounded` is an answer about the customer's edit from its fact sheet
 * (lib/assistant/facts.ts answerFromFacts), which wins over the FAQ. Never charges: an edit intent only tells the
 * chat to plan it.
 */
export function answer(message: string, hasProject = false, grounded: string | null = null, opts: { hasFootage?: boolean } = {}): AssistantReply {
  const intent = classify(message, hasProject);
  if (intent !== "answer") return { intent, text: intent === "edit" ? "On it — planning that edit now." : "Updating your edit.", topics: [], suggestions: [] };
  const m = message.trim();
  const arabic = ARABIC.test(m);
  const franco = !arabic && /\d[a-z]|[a-z]\d|\b(?:bas|elly|elli)\b/i.test(m);
  if (hasProject && UNDO.test(m)) {
    return {
      intent,
      text: arabic || franco ? "مغيرتش حاجة. النسخة اللي قبل آخر تعديل لسه موجودة هنا: اطلع فوق في الشات وافتحها. ولو عايز ترجع حاجة معينة قولي هي إيه." : "Nothing was changed. The version from before your last change is still here: scroll up in this chat to open it. If you want one thing put back in the newest version, tell me which.",
      topics: ["undo"],
      suggestions: [],
    };
  }
  if (!grounded && handsOff(m) && !faqMatches(m.replace(HANDS_OFF, " ")).length) {
    return { intent, text: arabic || franco ? "تمام، مغيرتش حاجة. اسألني أي سؤال عن الفيديو، والأسئلة مش بتخصم رصيد." : "OK, nothing was changed. Ask me anything about your video: questions are free.", topics: ["hands-off"], suggestions: [] };
  }
  // Footage attached and no edit yet: a message that isn't a question may be the brief, so offer to make it.
  const orders = ordersIn(m, hasProject);
  const offer = Boolean(orders) || looksLikeChange(message) || (Boolean(opts.hasFootage) && !hasProject && !isQuestion(message) && !handsOff(m));
  const action: AssistantAction | undefined = offer ? { type: "apply", label: hasProject ? APPLY_LABEL : MAKE_LABEL, message: orders || m } : undefined;
  const withAction = (r: AssistantReply): AssistantReply => (action ? { ...r, action } : r);
  if (GREETING.test(message.trim())) {
    return {
      intent,
      text: "Hey! I'm VIVI. Attach a video and tell me the edit you want, or ask me anything about Era or your edit — plans, credits, styles, uploads, exports, or what I did and why.",
      topics: [],
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }
  if (grounded) return withAction({ intent, text: grounded, topics: ["job"], suggestions: [] });
  const top = faqMatches(message);
  if (!top.length && action) {
    const text = `If you want me to do that, press “${action.label}” — or tell me exactly what to do (for example “make the intro faster”). Nothing changes and nothing is charged unless you press it.`;
    return withAction({ intent, text, topics: [], suggestions: [] });
  }
  if (!top.length) return { intent, text: FALLBACK_TEXT, topics: [], suggestions: DEFAULT_SUGGESTIONS };
  return withAction({ intent, text: top.map((e) => e.answer).join(" "), topics: top.map((e) => e.topic), suggestions: [] });
}
