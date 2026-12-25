import { z } from "zod";

/**
 * One prompt, every step: reads what the customer asked for (and whether they attached footage) and says which of
 * Era's tools it needs — an edit, AI video clips, a voiceover — so nobody has to pick a mode first.
 *
 * Pure and browser-safe (no SDK import): the server route (app/api/studio/plan) asks the AI for this plan with
 * `planRequest`, checks the answer with `parseStudioPlan`, and falls back to `rulePlan` when the call fails or is off.
 * Customers only ever see the step labels below, never which service made them.
 */

export const STUDIO_ASPECTS = ["9:16", "16:9", "1:1"] as const;
export type StudioAspect = (typeof STUDIO_ASPECTS)[number];

/** At most this many AI clips from one prompt (also the number of AI shots a customer may have in progress). */
export const MAX_PLAN_CLIPS = 3;
export const MAX_CLIP_PROMPT = 600;
export const MAX_VOICEOVER_CHARS = 1_200;
export const MAX_PLAN_PROMPT = 4_000;

const clipSchema = z.object({
  prompt: z.string().trim().min(3).max(MAX_CLIP_PROMPT),
  seconds: z.number().int().min(1).max(30),
  aspect: z.enum(STUDIO_ASPECTS),
});

export const studioPlanSchema = z.object({
  edit: z.boolean(),
  aiClips: z.array(clipSchema).max(MAX_PLAN_CLIPS),
  voiceover: z.object({ text: z.string().trim().min(1).max(MAX_VOICEOVER_CHARS), language: z.string().trim().min(2).max(12) }).nullable(),
});

export type StudioClip = z.infer<typeof clipSchema>;
export type StudioPlan = z.infer<typeof studioPlanSchema>;
export type PlanContext = { hasFootage: boolean; aspect?: string | null };

/** The JSON schema the AI answers in (kept in step with studioPlanSchema). */
export const STUDIO_PLAN_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["edit", "aiClips", "voiceover"],
  properties: {
    edit: { type: "boolean" },
    aiClips: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["prompt", "seconds", "aspect"],
        properties: { prompt: { type: "string" }, seconds: { type: "integer" }, aspect: { type: "string", enum: [...STUDIO_ASPECTS] } },
      },
    },
    voiceover: {
      anyOf: [
        { type: "null" },
        { type: "object", additionalProperties: false, required: ["text", "language"], properties: { text: { type: "string" }, language: { type: "string" } } },
      ],
    },
  },
} as const;

export const STUDIO_PLAN_SYSTEM = `You turn a video request into a short work plan for Era, a video studio. Answer with JSON only.
Fields:
- edit: true when Era must edit or assemble a video: the customer attached footage, or asks for a finished video, an edit, captions, motion graphics, a cut, or wants AI clips/voiceover placed into a video. false only when they want just the AI clip(s) or just the voiceover on their own.
- aiClips: one entry per AI-generated video shot they ask for ("two AI shots of a sunset" = 2 entries). prompt: a vivid visual description of that one shot (subject, setting, light, camera), in English, no on-screen text. seconds: 5 unless they ask for longer (10). aspect: the video's shape (9:16 for TikTok/Reels/Shorts/vertical, 16:9 for YouTube/wide, 1:1 for square). Never more than ${MAX_PLAN_CLIPS}. Empty when they don't ask for generated footage.
- voiceover: when they ask for a voiceover, narration or someone to say something: text = the exact words to speak (write a short script if they only describe it), language = its BCP-47 code ("en", "ar", "es"…). null otherwise.
Do not invent clips or a voiceover the customer didn't ask for.`;

/** The AI request for a plan: small, cheap, structured output. `model` comes from the caller (the server's model list). */
export function planRequest(model: string, prompt: string, ctx: PlanContext) {
  const text = [
    `Footage attached: ${ctx.hasFootage ? "yes" : "no"}`,
    `Video shape chosen: ${toStudioAspect(ctx.aspect)}`,
    `Request:\n${prompt.slice(0, MAX_PLAN_PROMPT)}`,
  ].join("\n");
  return {
    model,
    max_tokens: 700,
    system: STUDIO_PLAN_SYSTEM,
    output_config: { effort: "low" as const, format: { type: "json_schema" as const, schema: STUDIO_PLAN_JSON_SCHEMA as unknown as Record<string, unknown> } },
    messages: [{ role: "user" as const, content: text }],
  };
}

/** "4:5" and anything unknown become vertical, the shape most of Era's videos are. */
export function toStudioAspect(aspect: string | null | undefined): StudioAspect {
  return (STUDIO_ASPECTS as readonly string[]).includes(aspect ?? "") ? (aspect as StudioAspect) : aspect === "16:9" ? "16:9" : "9:16";
}

/** The AI's answer as a checked plan, or null when it isn't one (then the rules decide). */
export function parseStudioPlan(raw: unknown, ctx: PlanContext): StudioPlan | null {
  let value = raw;
  if (typeof raw === "string") {
    const m = /\{[\s\S]*\}/.exec(raw);
    if (!m) return null;
    try {
      value = JSON.parse(m[0]);
    } catch {
      return null;
    }
  }
  // Trim before checking, so a long script or one clip too many doesn't throw the whole plan away.
  if (value && typeof value === "object") {
    const v = value as Record<string, unknown>;
    value = {
      ...v,
      aiClips: Array.isArray(v.aiClips)
        ? v.aiClips.slice(0, MAX_PLAN_CLIPS).map((c) => (c && typeof c === "object" ? { ...c, prompt: String((c as { prompt?: unknown }).prompt ?? "").slice(0, MAX_CLIP_PROMPT) } : c))
        : v.aiClips,
      voiceover:
        v.voiceover && typeof v.voiceover === "object"
          ? { ...(v.voiceover as object), text: String((v.voiceover as { text?: unknown }).text ?? "").slice(0, MAX_VOICEOVER_CHARS) }
          : v.voiceover ?? null,
    };
  }
  const parsed = studioPlanSchema.safeParse(value);
  return parsed.success ? normalizePlan(parsed.data, ctx) : null;
}

/** Footage always means an edit; a plan with nothing in it is an edit of the prompt (motion graphics). */
export function normalizePlan(plan: StudioPlan, ctx: PlanContext): StudioPlan {
  const aiClips = plan.aiClips.slice(0, MAX_PLAN_CLIPS).map((c) => ({ ...c, seconds: c.seconds > 7 ? 10 : 5 }));
  const edit = ctx.hasFootage || plan.edit || (!aiClips.length && !plan.voiceover);
  return { edit, aiClips, voiceover: plan.voiceover };
}

// ── the rules, when the AI can't be asked ──────────────────────────────────

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, couple: 2, pair: 2, three: 3, few: 3, several: 3, four: 4, five: 5 };
const CLIP_NOUN = String.raw`(?:ai\s+)?(?:shots?|clips?|scenes?|b-?rolls?|videos?|footage|cutaways?)`;
const CLIP_REQUEST = new RegExp(
  String.raw`\b(?:ai[\s-]*(?:generated\s+)?(?:shots?|clips?|scenes?|videos?|footage|b-?roll)|generate\s+(?:an?\s+|some\s+|\w+\s+)?(?:ai\s+)?(?:videos?|clips?|shots?|scenes?|footage|b-?roll)|(?:make|create)\s+(?:an?\s+)?ai\s+(?:videos?|clips?|shots?)|text[\s-]*to[\s-]*video)\b`,
  "i",
);
const VOICE_REQUEST = /\b(voice[\s-]*overs?|vo\b|narrat\w*|narrator|say(?:s|ing)?\b|speak\w*|read(?:s|ing)?\s+(?:out|aloud)|text[\s-]*to[\s-]*speech|tts)\b/i;
const EDIT_REQUEST = /\b(edit|cut|trim|captions?|subtitles?|tiktok|reels?|shorts?|youtube|motion\s+graphics?|transitions?|montage|assemble|combine|put\s+(?:it|them)\s+together|(?:video|explainer)\s+(?:about|explaining))\b/i;
const NO_VOICE = /\b(no|without)\s+(?:a\s+)?(voice[\s-]*over|narration)\b/i;

function clipCount(prompt: string): number {
  const m = new RegExp(String.raw`\b(\d+|${Object.keys(NUMBER_WORDS).join("|")})\s+(?:(?:short|quick|cinematic|generated|more|extra)\s+)*${CLIP_NOUN}`, "i").exec(prompt);
  if (!m) return 1;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS[m[1].toLowerCase()] ?? 1;
  return Math.max(1, Math.min(MAX_PLAN_CLIPS, n));
}

/** What the clip shows: the words after "of …" / "showing …", up to the next clause. */
function clipSubject(prompt: string): string {
  const after = CLIP_REQUEST.exec(prompt);
  const tail = after ? prompt.slice(after.index + after[0].length) : prompt;
  const m = /\b(?:of|showing|with|featuring)\s+([^.;,\n]+?)(?=\s+(?:and\s+(?:a\s+|add\s+)?(?:voice|narrat|then|make|add|put)|then\b)|[.;,\n]|$)/i.exec(tail);
  const subject = (m?.[1] ?? tail.split(/[.;\n]/)[0] ?? "").trim();
  return (subject.length >= 3 ? subject : prompt.trim()).slice(0, MAX_CLIP_PROMPT);
}

/** The words to speak: a quoted line, or what follows "saying" / "that says". */
function voiceText(prompt: string): string | null {
  const m = /\b(?:say(?:s|ing)?|narrat\w*|voice[\s-]*over|reads?)\b[^"“'‘]{0,40}["“'‘]([^"”'’]{2,})["”'’]/i.exec(prompt) ?? /["“]([^"”]{2,})["”]/.exec(prompt);
  if (m) return m[1].trim().slice(0, MAX_VOICEOVER_CHARS);
  const said = /\b(?:saying|that says|which says|to say)\s*:?\s+([^\n]+)/i.exec(prompt);
  return said ? said[1].trim().replace(/[.\s]+$/, "").slice(0, MAX_VOICEOVER_CHARS) || null : null;
}

/** Arabic script means an Arabic voiceover; everything else English (the AI plan reads the language properly). */
function voiceLanguage(text: string): string {
  return /[؀-ۿ]/.test(text) ? "ar" : "en";
}

/** A plan from simple word rules: used when the AI call fails, times out or is switched off. */
export function rulePlan(prompt: string, ctx: PlanContext): StudioPlan {
  const p = prompt.slice(0, MAX_PLAN_PROMPT);
  const aspect = toStudioAspect(ctx.aspect);
  const wantsClips = CLIP_REQUEST.test(p);
  const aiClips: StudioClip[] = wantsClips
    ? Array.from({ length: clipCount(p) }, () => ({ prompt: clipSubject(p), seconds: /\b10\s*s(?:ec(?:ond)?s?)?\b/i.test(p) ? 10 : 5, aspect }))
    : [];
  const wantsVoice = VOICE_REQUEST.test(p) && !NO_VOICE.test(p);
  const text = wantsVoice ? voiceText(p) : null;
  const voiceover = wantsVoice && text ? { text, language: voiceLanguage(text) } : null;
  const edit = ctx.hasFootage || EDIT_REQUEST.test(p) || (!aiClips.length && !voiceover);
  return normalizePlan({ edit, aiClips, voiceover }, ctx);
}

// ── what the customer can use, and what the plan looks like to them ──────────

export type StudioAbilities = {
  /** AI clips are on for this customer, and the quality tier their plan allows (null: none). */
  clips: { tier: "premium" | "ultra"; durations: { seconds: number; credits: number }[]; aspects: string[] } | null;
  /** Voiceovers are included with their plan. */
  voiceover: boolean;
  /** Era's edits are on. */
  edit: boolean;
  /** Why clips aren't available (an upgrade line), when that's the reason. */
  clipsNote?: string | null;
  voiceoverNote?: string | null;
};

export type StepId = "clips" | "voiceover" | "edit";
export type PlannedStep = { id: StepId; label: string; credits: number | null };
export type GatedPlan = { plan: StudioPlan; steps: PlannedStep[]; skipped: { id: StepId; reason: string }[]; clipTier: "premium" | "ultra" | null };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The clip length the customer's tier offers that's closest to what the plan asked for. */
export function clipSeconds(asked: number, durations: readonly { seconds: number }[]): number {
  if (!durations.length) return asked;
  return durations.reduce((best, d) => (Math.abs(d.seconds - asked) < Math.abs(best - asked) ? d.seconds : best), durations[0].seconds);
}

/** Keeps the steps this customer can run, says plainly why the others are left out, and prices the clips. */
export function gatePlan(plan: StudioPlan, can: StudioAbilities): GatedPlan {
  const steps: PlannedStep[] = [];
  const skipped: GatedPlan["skipped"] = [];
  let aiClips = plan.aiClips;
  if (aiClips.length) {
    if (can.clips) {
      const tier = can.clips;
      aiClips = aiClips.map((c) => ({ ...c, seconds: clipSeconds(c.seconds, tier.durations), aspect: tier.aspects.includes(c.aspect) ? c.aspect : (tier.aspects[0] as StudioAspect) ?? c.aspect }));
      const credits = aiClips.reduce((sum, c) => sum + (tier.durations.find((d) => d.seconds === c.seconds)?.credits ?? 0), 0);
      steps.push({ id: "clips", label: `Make ${plural(aiClips.length, "AI clip", "AI clips")}`, credits });
    } else {
      skipped.push({ id: "clips", reason: can.clipsNote || "AI video clips aren’t available on your account yet, so Era will skip them." });
      aiClips = [];
    }
  }
  let voiceover = plan.voiceover;
  if (voiceover) {
    if (can.voiceover) steps.push({ id: "voiceover", label: "Make the voiceover", credits: 0 });
    else {
      skipped.push({ id: "voiceover", reason: can.voiceoverNote || "Voiceovers aren’t included with your plan, so Era will skip it." });
      voiceover = null;
    }
  }
  let edit = plan.edit;
  if (edit) {
    if (can.edit) steps.push({ id: "edit", label: aiClips.length || voiceover ? "Edit it all together" : "Edit your video", credits: null });
    else {
      skipped.push({ id: "edit", reason: "Editing isn’t switched on right now." });
      edit = false;
    }
  }
  return { plan: { edit, aiClips, voiceover }, steps, skipped, clipTier: aiClips.length && can.clips ? can.clips.tier : null };
}

/** Whether the plan is just an edit (then the chat runs it as before, with no extra confirmation). */
export function isPlainEdit(plan: StudioPlan): boolean {
  return plan.edit && !plan.aiClips.length && !plan.voiceover;
}
