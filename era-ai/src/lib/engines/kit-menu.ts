/**
 * The motion templates the planner may draw (engines flag "kit"): a short menu of the 76, the ones that fit this
 * brief and speech first, each with the props it fills. The planner answers with an overlay carrying
 * "template": {"id", "props"}; lib/render/spec.ts checks it (lib/engines/kit.ts cleanTemplate) and draws it full frame.
 * Colours are left to the template's own sets. Arabic speech gets no menu: the templates' type is Latin-only.
 * Pure: no server-only import.
 */
import { KIT_CATALOG, type KitEntry } from "./kit-catalog.ts";

/** Words that point at a template, beyond its own name. */
const CUES: Record<string, string> = {
  bignumber: "percent % million billion number stat statistic grew growth times x",
  linechart: "trend chart grew growth over time rose fell",
  revenue: "revenue mrr arr sales income profit grew",
  barrace: "ranking race compare biggest top",
  donut: "breakdown split share percent pie",
  splitbar: "percent % of people survey majority",
  kpi: "metrics kpi dashboard numbers conversion",
  stock: "stock price shares market ticker",
  roi: "roi return investment save hours cost",
  threethings: "three things 3 tips reasons ways steps",
  mistakes: "mistake mistakes wrong avoid don't",
  checklist: "steps checklist how to process first second",
  flowchart: "process flow then system pipeline",
  whiteboard: "explain idea how it works first second third",
  history: "history years timeline since founded",
  beforeafter: "before after used to now changed",
  vsbattle: "versus vs compared better than battle",
  mythfact: "myth fact actually truth believe",
  scale: "pros cons weigh worth trade-off",
  tierlist: "tier ranking best worst rank",
  podium: "top three best winner first second third",
  pullquote: "said quote told me",
  quote: "quote said wisdom",
  serifquote: "quote said",
  punchline: "punchline truth secret the real",
  wordslam: "never always stop start",
  stopslam: "stop doing instead",
  manifesto: "believe we mission why",
  countdown: "countdown reveal finally announce",
  launch: "launch new announcing available today",
  flashsale: "sale discount off deal",
  priceslash: "price was now cheaper save",
  waitlist: "waitlist sign up join early access",
  trust: "trusted customers clients brands used by",
  reviews: "reviews stars rating customers say",
  chat: "texted message dm conversation",
  notifs: "notification notifications phone messages",
  comment: "comment asked question someone asked",
  breaking: "breaking news just announced",
  podcast: "podcast episode guest host",
  audiogram: "podcast episode quote",
  specs: "specs unboxing features battery",
  showcase: "product specs price",
  bento: "features everything includes",
  cursordemo: "app click demo software tool",
  phonefloat: "app phone features",
  redpen: "wrong fix correct grammar",
  highlighter: "remember key important note",
  glitch: "but wait however plot twist",
  torn: "but actually reveal truth",
};

/** The text props a planner fills (colour props, whose defaults are colours, are left to the template). */
export function contentKeys(e: KitEntry): string[] {
  return Object.entries(e.props).filter(([, v]) => !(typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v))).map(([k]) => k);
}

const DEFAULTS = ["bignumber", "threethings", "punchline", "beforeafter", "checklist", "pullquote", "wordslam", "vsbattle"];
const ARABIC = /[؀-ۿ]/g;

/** True when most letters of this text are Arabic. */
export const mostlyArabic = (text: string): boolean => {
  const letters = text.replace(/[^\p{L}]/gu, "");
  return letters.length > 0 && (letters.match(ARABIC)?.length ?? 0) / letters.length > 0.4;
};

/** The templates that fit this brief and speech best (the defaults fill the rest), at most `max`. */
export function kitChoices(text: string, max = 12): KitEntry[] {
  const t = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}%']+/gu, " ")} `;
  const score = (e: KitEntry): number => {
    const words = `${e.title.toLowerCase()} ${CUES[e.id] ?? ""}`.split(/\s+/).filter((w) => w.length > 1 || w === "%" || w === "x");
    return words.reduce((n, w) => n + (t.includes(` ${w} `) ? 1 : 0), 0);
  };
  const ranked = KIT_CATALOG.map((e) => ({ e, s: score(e) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.e.id.localeCompare(b.e.id)).map((x) => x.e);
  const out: KitEntry[] = [];
  for (const e of [...ranked, ...DEFAULTS.map((id) => KIT_CATALOG.find((x) => x.id === id)!).filter(Boolean)]) {
    if (out.length >= max) break;
    if (!out.includes(e)) out.push(e);
  }
  return out;
}

/** The menu as the planner reads it, or null when there should be none. At most `cap` characters. */
export function kitMenu(prompt: string, transcript = "", cap = 1_400): string | null {
  if (mostlyArabic(`${prompt} ${transcript}`)) return null;
  const head =
    'Motion templates you may use (full-frame designs, at most one per 10 seconds, only where they fit the words): on a "graphic" overlay add "template": {"id": "<id>", "props": {...}}. Fill only these props, with short text from the speech or the request (lists at most 5 items, never invented figures); leave colours out.';
  const lines: string[] = [];
  let len = head.length;
  for (const e of kitChoices(`${prompt} ${transcript}`)) {
    const line = `- ${e.id}: ${e.title} (${contentKeys(e).join(", ")})`;
    if (len + line.length + 1 > cap) break;
    lines.push(line);
    len += line.length + 1;
  }
  return lines.length ? [head, ...lines].join("\n") : null;
}
