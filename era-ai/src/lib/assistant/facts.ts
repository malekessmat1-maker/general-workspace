import { FREE_REVISIONS_PER_EXPORT, formatDisplayCredits } from "../claude/credits.ts";
import type { JobRow } from "../claude/service.ts";
import { parseEpochMediaRef } from "../epoch/media-ref.ts";

/**
 * VIVI's fact sheet for one chat: everything Era actually knows about the customer's edit (what was attached, which
 * planner ran, what the plan contains, what it cost), read from the job rows and Era's engine run. VIVI answers
 * questions about the edit only from this sheet, so an answer can never claim something the edit didn't do.
 * Pure: no I/O (the server loads the rows, lib/assistant/load.ts), so it runs in tests too.
 */

/** The parts of an Epoch run the sheet reads (lib/epoch/planner.ts EpochRun, plus fields a newer engine may add). */
export type RunFacts = {
  used?: boolean | null;
  status?: string | null;
  created_by?: string | null;
  epoch_timeline_id?: string | null;
  error?: string | null;
  reference_used?: boolean | null;
  referenceUsed?: boolean | null;
  reference_reason?: string | null;
  referenceReason?: string | null;
} | null;

export type Planner = "epoch-editor" | "epoch-model" | "era" | "manual" | null;

export type PlanSummary = {
  title: string | null;
  duration: number | null;
  clipCount: number;
  captionCount: number;
  captionStyles: string[];
  overlays: { text: number; zoom: number; broll: number; graphic: number; other: number };
  graphicKinds: string[];
  transitions: number;
  cameraMoves: number;
  sfx: number;
  music: string | null;
  voiceover: boolean;
  notes: string | null;
};

export type JobFacts = {
  jobId: string;
  exportId: string;
  status: string;
  type: string;
  prompt: string;
  footage: string[];
  extraVideos: string[];
  photos: string[];
  reference: { attached: boolean; name: string | null; used: boolean; reason: string | null };
  planner: Planner;
  /** Era's own editing engine should have planned this but didn't, so the backup planner did (a simpler edit). */
  fellBack: boolean;
  plan: PlanSummary | null;
  /** The planner answered with a chat reply instead of a plan. */
  reply: string | null;
  revisionsUsed: number;
  freeRevisionsLeft: number;
  /** Display credits charged across the chat (refunded jobs excluded), and for the latest job. */
  creditsCharged: string;
  latestCredits: string;
  refunded: boolean;
  dna: { id: string | null; name: string } | null;
  error: string | null;
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const bool = (...vals: unknown[]): boolean | null => {
  for (const v of vals) if (typeof v === "boolean") return v;
  return null;
};

function parsePlan(output: string | null): Obj | null {
  if (!output) return null;
  try {
    const p = JSON.parse(output) as unknown;
    return isObj(p) ? p : null;
  } catch {
    return null;
  }
}

/** The customer's own words: the chat appends directives, DNA and format blocks after a blank line. */
export function userWords(prompt: string): string {
  const first = prompt.split(/\n\n(?:--- Era Bot|Format:|ERA DNA|B-roll:|Requested |Reference Video|Attached prompt|Additional prompt|Transitions to use|SFX slot|Cinema Camera|Optical VFX)/)[0];
  return first.trim().slice(0, 600);
}

function dnaFrom(job: JobRow, plan: Obj | null): JobFacts["dna"] {
  const input = job.input as unknown as Obj;
  const name = str(input.dnaName) ?? str(plan?.dnaName) ?? (job.input.prompt.match(/ERA DNA — “([^”]{1,80})”/)?.[1] ?? null);
  if (!name) return null;
  return { id: str(input.dnaId) ?? str(plan?.dnaId), name };
}

function plannerFrom(job: JobRow, plan: Obj | null, run: RunFacts): Planner {
  if (job.input.manual) return "manual";
  const notes = str(plan?.notes) ?? "";
  if (/^Planned by Epoch's model/.test(notes) || (run?.used && run.created_by === "brain")) return "epoch-model";
  if (/^Planned by Epoch's editor/.test(notes) || run?.used) return "epoch-editor";
  return plan ? "era" : null;
}

/** The engine's own tracks are stored as an internal link name: customers see plain words instead. */
const musicName = (m: string | null): string | null => (m && parseEpochMediaRef(m) ? "a track picked to fit the cut" : m);

function summarise(plan: Obj): PlanSummary {
  const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.filter(isObj) : []);
  const clips = arr(plan.clips);
  const captions = arr(plan.captions);
  const overlays = arr(plan.overlays);
  const counts = { text: 0, zoom: 0, broll: 0, graphic: 0, other: 0 };
  const kinds = new Set<string>();
  let transitions = 0;
  let cameraMoves = 0;
  let sfx = 0;
  for (const c of clips) if (Array.isArray(c.fx)) transitions += c.fx.length; // accents on the cuts themselves
  for (const o of overlays) {
    const t = str(o.type) ?? "other";
    if (t === "text" || t === "zoom" || t === "broll" || t === "graphic") counts[t]++;
    else counts.other++;
    if (t === "graphic") kinds.add(str(o.primitive) ?? "graphic");
    if (str(o.transition)) transitions++;
    if (str(o.cameraMove)) cameraMoves++;
    if (str(o.sfx)) sfx++;
  }
  const styles = [...new Set(captions.map((c) => str(c.template)).filter((s): s is string => Boolean(s)))];
  const clipSeconds = clips.reduce((s, c) => s + Math.max(0, Number(c.out) - Number(c.in) || 0), 0);
  const duration = typeof plan.duration === "number" && plan.duration > 0 ? plan.duration : clipSeconds > 0 ? Math.round(clipSeconds * 10) / 10 : null;
  return {
    title: str(plan.title),
    duration,
    clipCount: clips.length,
    captionCount: captions.length,
    captionStyles: styles.slice(0, 6),
    overlays: counts,
    graphicKinds: [...kinds].slice(0, 8),
    transitions,
    cameraMoves,
    sfx,
    music: musicName(str(plan.music)),
    voiceover: isObj(plan.voiceover) && Boolean(str(plan.voiceover.text)),
    notes: str(plan.notes)?.slice(0, 1_500) ?? null,
  };
}

/** Plain wording for a stored job error: no stack traces, no service names. */
export function plainError(error: string | null): string | null {
  if (!error) return null;
  const e = error.trim();
  if (/credit|balance/i.test(e) && e.length < 200) return e;
  if (e.length > 200 || /\b(epoch|modal|convex|supabase|anthropic|claude|openai|cloudflare|llama|sandbox|ffmpeg|stack|exception|typeerror|http\s*\d{3}|econn|timeout)\b/i.test(e)) {
    return /timeout|timed out|too long/i.test(e) ? "it took too long and was stopped" : "something went wrong on Era's side while it was being made";
  }
  return e;
}

/**
 * Builds the sheet. `thread` is the export and its revisions, oldest first (the customer's own, already checked);
 * `jobId` the job asked about (default: the latest); `run` Era's engine run for that job, if any.
 */
export function buildFacts(thread: readonly JobRow[], run: RunFacts = null, jobId?: string): JobFacts | null {
  if (!thread.length) return null;
  const job = (jobId && thread.find((j) => j.id === jobId)) || thread[thread.length - 1];
  const root = thread.find((j) => j.job_type === "export") ?? thread[0];
  const planObj = parsePlan(job.output);
  const reply = str(planObj?.reply);
  const isPlan = Boolean(planObj && !planObj.error && !reply && Array.isArray(planObj.clips));

  // Attachments: the job's own, then the export's (a revision may carry none of its own).
  const atts = [...(job.input.attachments ?? []), ...(job.id === root.id ? [] : (root.input.attachments ?? []))];
  const ref = atts.find((a) => a.kind === "reference" || (a.role === "reference" && a.kind === "video"));
  const refInPrompt = /Reference Video Edit Structure:/.test(job.input.prompt) || /Reference Video Edit Structure:/.test(root.input.prompt);
  const refUsed =
    bool(planObj?.referenceUsed, planObj?.reference_used, run?.referenceUsed, run?.reference_used, (job.input as unknown as Obj).referenceUsed) ?? false;
  const refReason = str(planObj?.referenceReason) ?? str(planObj?.reference_reason) ?? str(run?.referenceReason) ?? str(run?.reference_reason);

  const footage = [
    ...(root.input.clips?.length ? root.input.clips.map((c, i) => c.name ?? `Clip ${i + 1}`) : root.input.media ? [root.input.media.name ?? "Uploaded video"] : []),
  ];
  const revisions = thread.filter((j) => j.job_type === "revision" && j.status !== "failed" && j.status !== "cancelled");
  const charged = thread.filter((j) => !j.refunded).reduce((s, j) => s + (j.credits_tenths || 0), 0);

  return {
    jobId: job.id,
    exportId: root.id,
    status: job.status,
    type: job.job_type,
    prompt: userWords(job.input.prompt),
    footage,
    extraVideos: [...new Set(atts.filter((a) => a.kind === "video" && a.role !== "reference").map((a) => a.name))],
    photos: [...new Set(atts.filter((a) => a.kind === "photo").map((a) => a.name))],
    reference: {
      attached: Boolean(ref) || refInPrompt,
      name: ref?.name ?? null,
      used: refUsed,
      reason: refReason,
    },
    planner: plannerFrom(job, planObj, run),
    fellBack: Boolean(str(planObj?.plannerFallbackReason)),
    plan: isPlan && planObj ? summarise(planObj) : null,
    reply,
    revisionsUsed: revisions.length,
    freeRevisionsLeft: Math.max(0, FREE_REVISIONS_PER_EXPORT - revisions.length),
    creditsCharged: formatDisplayCredits(charged),
    latestCredits: formatDisplayCredits(job.refunded ? 0 : job.credits_tenths || 0),
    refunded: job.refunded,
    dna: dnaFrom(job, planObj),
    error: job.status === "failed" || job.status === "cancelled" ? (plainError(job.error) ?? "it didn't finish") : planObj?.error ? plainError(String(planObj.error)) : null,
  };
}

// ── Grounded answers ───────────────────────────────────────────────────────────────────────────────────────────────

const plannerName = (p: Planner): string =>
  p === "epoch-editor" || p === "epoch-model" ? "Era's editing engine" : p === "manual" ? "you, by hand in the editor" : "Era's planner";

const n = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;

/** One line on what the plan contains. */
export function describePlan(p: PlanSummary): string {
  const parts: string[] = [];
  if (p.duration) parts.push(`${Math.round(p.duration)}s long`);
  if (p.clipCount) parts.push(n(p.clipCount, "cut"));
  parts.push(p.captionCount ? `${n(p.captionCount, "caption")}${p.captionStyles.length ? ` (${p.captionStyles.join(", ")})` : ""}` : "no captions");
  const o = p.overlays;
  if (o.graphic) parts.push(`${n(o.graphic, "motion graphic")}${p.graphicKinds.length && p.graphicKinds.some((k) => k !== "graphic") ? ` (${p.graphicKinds.filter((k) => k !== "graphic").join(", ").replace(/_/g, " ")})` : ""}`);
  if (o.text) parts.push(n(o.text, "text title"));
  if (o.zoom) parts.push(n(o.zoom, "zoom"));
  if (o.broll) parts.push(n(o.broll, "b-roll cutaway"));
  if (p.transitions) parts.push(n(p.transitions, "transition"));
  if (p.sfx) parts.push(n(p.sfx, "sound effect"));
  parts.push(p.music ? `music: ${p.music}` : "no music");
  if (p.voiceover) parts.push("a voiceover");
  return parts.join(", ");
}

const onlyCaptions = (p: PlanSummary) =>
  p.captionCount > 0 && p.overlays.graphic + p.overlays.text + p.overlays.zoom + p.overlays.broll + p.overlays.other === 0;

/** The free-text part of the plan's notes, without the "Planned by …" stamp. */
const notesText = (p: PlanSummary | null) => p?.notes?.replace(/^Planned by Epoch's (editor|model)\.\s*/, "").trim() || null;

function referenceAnswer(f: JobFacts): string {
  if (!f.reference.attached) {
    return "No reference video is attached to this edit, so nothing was copied from one. Add it with the Reference video button and tell me what to take from it (pacing, captions, look).";
  }
  const named = f.reference.name ? `Your reference video (“${f.reference.name}”)` : "Your reference video";
  if (f.reference.used) {
    return `${named} was used for this edit${f.reference.reason ? `: ${f.reference.reason}` : "."}`;
  }
  const why = f.reference.reason ?? "the editing engine didn't receive it, so its pacing, captions and look weren't copied";
  return `${named} was attached, but this edit did not use it: ${why}. I'm sorry that wasn't clear. If you want it matched, ask for a change like “match the pacing and captions of my reference” — I'll tell you before anything is charged.`;
}

const FELL_BACK = "Era's main editing engine wasn't available for this one, so the backup planner made it. That usually means a simpler edit than you should get.";

function explainAnswer(f: JobFacts): string {
  if (f.reply) return `This message got an answer instead of an edit: “${f.reply.slice(0, 300)}”. Tell me the edit you want (for example “add captions and cut the pauses”) and I'll plan it.`;
  if (!f.plan) return statusAnswer(f);
  const p = f.plan;
  const lines = [`This edit was planned by ${plannerName(f.planner)}. It has ${describePlan(p)}.`];
  if (f.fellBack) lines.push(FELL_BACK);
  if (onlyCaptions(p)) {
    lines.push(
      "It's captions only because the plan didn't add any graphics, zooms or b-roll" +
        (/caption|subtitle|كابشن/i.test(f.prompt) && !/graphic|motion|zoom|b-?roll|animation/i.test(f.prompt) ? " — your message asked for captions and nothing more." : "."),
    );
  }
  const notes = notesText(p);
  if (notes) lines.push(`The planner's notes: ${notes}`);
  if (f.reference.attached && !f.reference.used) lines.push(referenceAnswer(f));
  lines.push(changeHint(f));
  return lines.join(" ");
}

function changeHint(f: JobFacts): string {
  return f.freeRevisionsLeft > 0
    ? `Want something different? Tell me the change — you have ${n(f.freeRevisionsLeft, "free change")} left on this video.`
    : "Want something different? Tell me the change — your free changes on this video are used, so each one now costs credits (I'll confirm first).";
}

function statusAnswer(f: JobFacts): string {
  if (f.status === "queued") return "Your edit is in the queue and will start automatically — nothing more is charged while it waits.";
  if (f.status === "running") return "Your edit is being made right now. It shows up here the moment it's ready.";
  if (f.error) return `This edit didn't finish: ${f.error}.${f.refunded ? " Your credits were returned." : ""} You can send it again or change the request.`;
  if (f.reply) return `That message got an answer rather than an edit: “${f.reply.slice(0, 300)}”.`;
  if (f.plan) return `Your edit is ready: ${describePlan(f.plan)}.`;
  return "This edit finished, but there's no plan to show for it. Try sending the request again.";
}

function creditsAnswer(f: JobFacts): string {
  const charged = f.creditsCharged === "0" ? "nothing so far" : `${f.creditsCharged} credits in total`;
  return `This chat has cost ${charged}${f.refunded ? " (the latest job was refunded)" : ""}. ${f.revisionsUsed ? `You've made ${n(f.revisionsUsed, "change")}; ` : ""}${f.freeRevisionsLeft > 0 ? `${n(f.freeRevisionsLeft, "free change")} left on this video.` : "your free changes on this video are used, so each change now costs credits."} Questions like this one are always free.`;
}

function graphicsAnswer(f: JobFacts): string {
  if (!f.plan) return statusAnswer(f);
  const p = f.plan;
  const o = p.overlays;
  if (!o.graphic && !o.text && !o.zoom && !o.broll) return `This edit has no motion graphics, titles, zooms or b-roll — ${describePlan(p)}. Ask me to add them (for example “add animated stat callouts and punch-in zooms”).`;
  return `This edit has ${describePlan(p)}.`;
}

function styleAnswer(f: JobFacts): string {
  if (!f.plan) return statusAnswer(f);
  const p = f.plan;
  const bits = [`It was planned by ${plannerName(f.planner)}.`];
  if (f.fellBack) bits.push(FELL_BACK);
  bits.push(p.captionStyles.length ? `Caption style: ${p.captionStyles.join(", ")}.` : p.captionCount ? "Captions use the default style." : "There are no captions.");
  if (f.dna) bits.push(`Your DNA “${f.dna.name}” was sent with the request.`);
  if (f.reference.attached) bits.push(f.reference.used ? "Your reference video was used." : "Your reference video was attached but not used.");
  return bits.join(" ");
}

export type JobTopic = "reference" | "explain" | "credits" | "revisions" | "graphics" | "style" | "status" | "error" | "dna" | "footage" | "change";

const TOPICS: readonly [JobTopic, RegExp][] = [
  ["reference", /\b(ref|refs|reference[sd]?|referen\w*|example video|sample video)\b|ريفرنس|الريفرنس|مرجع|المرجع|الفيديو اللي (بعت|ارسلت|رفعت)/i],
  ["error", /\b(wrong|error|errors|fail(ed|s|ing)?|broke|broken|didn'?t work|not working|doesn'?t work|stuck|bug)\b|غلط|مشكل|باظ|بايظ|مش شغال|فشل|عطل/i],
  ["credits", /\b(charged?|spent|spend|pay|paid|cost|costs|credits?|refund(ed)?)\b|اتخصم|خصم|دفعت|رصيد|كريدت|كريديت|بكام/i],
  ["revisions", /\b(revisions?|changes? left|free changes?|how many changes|changes? remaining)\b|تعديلات|تعديل/i],
  ["explain", /\b(only captions?|just captions?|captions? only|why (is|was|did|does)\b.*\b(like (this|that)|simple|basic|plain|boring|short|so)|what did you (do|make|change|edit)|summar\w*|explain|like this|kda|keda|kedah|kida)\b|ليه.*(كده|كدا|كدة)|عملت (ايه|إيه)|بس كابشن|كابشن بس/i],
  ["graphics", /\b(graphics?|overlays?|motion|animations?|animated|b-?roll|zooms?|transitions?|sfx|sound effects?|music|titles?|effects?)\b|جرافيك|موشن|مؤثرات|موسيقى|مزيكا|انيميشن/i],
  ["style", /\b(style|styles|planner|engine|look|template|font|who (made|planned|edited))\b|ستايل|شكل|مين عمل/i],
  ["dna", /\bdna\b/i],
  ["footage", /\b(footage|my (video|clip|clips|file)|which (video|clip|file))\b|الفيديو بتاعي|ملفي/i],
  ["status", /\b(status|ready|done|finished|still|taking (so )?long|progress|when will)\b|خلص|جاهز|لسه/i],
];

const CAN_CHANGE = /^(can|could|may) (i|we|you)\b.*\b(change|make|add|remove|swap|use|turn|replace|fix|edit|redo)\b|^(is it possible|momken)\b|^ممكن (اغير|أغير|تغير|نغير|تعدل|اعدل)/i;

export function jobTopics(message: string): JobTopic[] {
  const m = message.trim();
  const out: JobTopic[] = TOPICS.filter(([, re]) => re.test(m)).map(([t]) => t);
  if (CAN_CHANGE.test(m)) out.unshift("change");
  // "how much is the Studio plan" is a pricing question, not about this edit.
  if (out.includes("credits") && /\b(plan|plans|pricing|subscription|monthly)\b|باقة|الباقات|اشتراك/i.test(m) && !/\b(this|that|my|it|charged|spent)\b/i.test(m)) {
    return out.filter((t) => t !== "credits");
  }
  return out;
}

/**
 * A grounded answer to a question about the customer's edit, or null when the question isn't about it (the FAQ or the
 * model answers those). With no job, questions about "the edit" get an honest "there's nothing yet".
 */
export function answerFromFacts(message: string, facts: JobFacts | null): string | null {
  const topics = jobTopics(message);
  if (!topics.length) return null;
  const about = topics.filter((t) => t !== "credits" || facts);
  if (!about.length) return null;
  if (!facts) {
    if (topics.includes("reference")) return "There's no edit in this chat yet, so no reference video has been used. Attach your footage, add the reference with the Reference video button, and tell me what to take from it.";
    if (topics.some((t) => t === "explain" || t === "status" || t === "error" || t === "graphics" || t === "footage")) {
      return "There's no edit in this chat yet. Attach your footage and tell me the edit you want — I'll explain exactly what I made once it's ready.";
    }
    return null;
  }
  const out: string[] = [];
  const add = (s: string) => {
    if (!out.includes(s)) out.push(s);
  };
  for (const t of topics.slice(0, 3)) {
    if (t === "reference") add(referenceAnswer(facts));
    else if (t === "explain") add(explainAnswer(facts));
    else if (t === "credits" || t === "revisions") add(creditsAnswer(facts));
    else if (t === "graphics") add(graphicsAnswer(facts));
    else if (t === "style") add(styleAnswer(facts));
    else if (t === "status" || t === "error") add(statusAnswer(facts));
    else if (t === "dna") add(facts.dna ? `Your DNA “${facts.dna.name}” was sent with this edit's request.` : "No DNA was used for this edit. Pick one from your DNA library before you send, and it goes with the request.");
    else if (t === "footage") add(facts.footage.length ? `This edit uses ${facts.footage.map((x) => `“${x}”`).join(", ")}${facts.extraVideos.length ? `, plus ${facts.extraVideos.map((x) => `“${x}”`).join(", ")}` : ""}.` : "No footage is attached to this edit — it was made as a fully animated piece.");
    else if (t === "change") add(`Yes — tell me exactly what to change and I'll do it. ${changeHint(facts).replace(/^Want something different\? Tell me the change — /, "")}`.replace(/\s+/g, " "));
  }
  // An explanation already covers the reference and the plan; don't repeat the reference line on its own.
  if (out.length > 1 && topics.includes("explain") && topics.includes("reference")) return explainAnswer(facts);
  return out.join("\n\n");
}

/** The sheet as compact text for the language model's grounding (no ids, no costs beyond display credits). */
export function factsText(x: JobFacts | null): string {
  if (!x) return "No edit exists in this chat yet.";
  const lines = [
    `Status: ${x.status} (${x.type})`,
    `Customer's request: ${x.prompt || "(none)"}`,
    `Footage: ${x.footage.join(", ") || "none"}`,
    x.extraVideos.length ? `Extra videos: ${x.extraVideos.join(", ")}` : null,
    x.photos.length ? `Photos: ${x.photos.join(", ")}` : null,
    `Reference video: ${x.reference.attached ? `attached${x.reference.name ? ` (${x.reference.name})` : ""}; ${x.reference.used ? "USED" : `NOT USED (${x.reference.reason ?? "the editing engine didn't receive it"})`}` : "none attached"}`,
    `Planned by: ${plannerName(x.planner)}${x.fellBack ? " (the main engine wasn't available; this is the simpler backup)" : ""}`,
    x.plan ? `Plan: ${describePlan(x.plan)}` : "Plan: none",
    notesText(x.plan) ? `Planner notes: ${notesText(x.plan)}` : null,
    x.reply ? `The planner replied instead of planning: ${x.reply.slice(0, 300)}` : null,
    `Changes made: ${x.revisionsUsed}; free changes left: ${x.freeRevisionsLeft}`,
    `Credits charged in this chat: ${x.creditsCharged}`,
    x.dna ? `DNA used: ${x.dna.name}` : "DNA: none",
    x.error ? `Problem: ${x.error}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}
