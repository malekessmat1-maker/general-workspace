import { plans } from "../content/plans.ts";
import { formatUsd, priority } from "../content/pricing.ts";
import { CREDIT_TENTHS, FREE_REVISIONS_PER_EXPORT, displayCredits, displayCreditsFromStored } from "./claude/credits.ts";
import { MAX_FILES_PER_PROJECT } from "./storage/config.ts";

/**
 * VIVI as an assistant inside Era: answers questions about Era (plans, credits, styles, uploads,
 * exports, privacy, Arabic) for free, and recognises when a message is an edit request so the chat
 * can plan it. Answers come only from Era's own content (plans, FAQ, credit rules), so they never
 * contradict the pricing page. Runs on the server and in tests; no model call, no credits.
 */

export type Intent = "answer" | "edit" | "revise";
export type AssistantReply = { intent: Intent; text: string; topics: string[]; suggestions: string[] };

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
    answer: "Each plan comes with a storyboard. Nothing is rendered until you approve it, and it renders once, exactly as approved. Download within 7 days; the file is deleted 24 hours after your first download.",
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
    answer: "Your footage is only used to make your edit. Source footage is deleted after your video is rendered, and exports are deleted 24 hours after your first download (7 days at most). See the privacy policy for details.",
  },
  { topic: "priority", keys: ["priority", "faster", "queue", "wait", "أولوية", "استنى"], answer: `${priority.detail} It costs ${formatUsd(priority.priceCents)}, once, and applies to every project on your account.` },
];

const QUESTION = /[?؟]\s*$|^(how|what|why|when|where|which|who|do|does|is|are|should|will|ازاي|إزاي|ليه|ايه|إيه|امتى|فين|هل|مين|كام|بكام)\b/i;
const POLITE_REQUEST = /^(can|could|would) you\b|^(please|pls)\b|^ممكن (ت|ن)/i;
const EDIT = /\b(edits?|cut|trim|captions?|subtitles?|make (it|this|the|a|me)|turn (it|this)|add|remove|zooms?|reels?|tiktok|hook|music|transitions?|faster|slower|shorter|longer|bigger|smaller|colou?rs?|yellow|red|blue|green|white|pauses?|silence|intro|outro|professional|cinematic|hype|viral|generate|voice[- ]?overs?|narrat\w*|ai (?:clips?|shots?|videos?|footage|b-?roll))\b|عدل|اقطع|قص|كابشن|اعمل|اعملي|ضيف|شيل|زووم|ريلز|اسرع|أسرع|أكبر|اكبر|أصفر|احمر|أحمر|بروفيشنال/i;
const GREETING = /^(hi|hey|hello|yo|salam|thanks|thank you|ok|okay|السلام|سلام|اهلا|أهلا|مرحبا|شكرا|تمام)\b[!. ]*$/i;

export function classify(message: string, hasProject: boolean): Intent {
  const m = message.trim();
  if (GREETING.test(m)) return "answer";
  const asks = QUESTION.test(m) && !POLITE_REQUEST.test(m);
  if (asks && !(hasProject && /^(can|could) you\b/i.test(m))) return "answer";
  if (EDIT.test(m) || m.length > 160) return hasProject ? "revise" : "edit";
  return "answer";
}

const DEFAULT_SUGGESTIONS = ["How do credits work?", "Make this professional for LinkedIn", "What can I upload?"];

export function answer(message: string, hasProject = false): AssistantReply {
  const intent = classify(message, hasProject);
  if (intent !== "answer") return { intent, text: intent === "edit" ? "On it — planning that edit now." : "Updating your edit.", topics: [], suggestions: [] };
  const text = message.toLowerCase();
  if (GREETING.test(message.trim())) {
    return {
      intent,
      text: "Hey! I'm VIVI. Attach a video and tell me the edit you want, or ask me anything about Era — plans, credits, styles, uploads or exports.",
      topics: [],
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }
  const scored = KNOWLEDGE.map((e) => ({ e, hits: e.keys.filter((k) => text.includes(k)).length })).filter((x) => x.hits > 0);
  scored.sort((a, b) => b.hits - a.hits);
  if (!scored.length) {
    return {
      intent,
      text: "I can edit your videos and answer questions about Era — plans, credits, styles, uploads and exports. Tell me what you're making, or attach footage and describe the edit.",
      topics: [],
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }
  const top = scored.slice(0, 2).map((x) => x.e);
  return { intent, text: top.map((e) => e.answer).join(" "), topics: top.map((e) => e.topic), suggestions: [] };
}
