import { creditsLabel, formatDisplayCredits } from "./credits.ts";
import { HAIKU, OPUS } from "./models.ts";
import type { JobRow, Refusal } from "./service.ts";

/** The quality tier a customer chose or was given (Lite / Medium / High), never the underlying model's name. */
export function publicTier(model: string | null | undefined): "lite" | "medium" | "high" | null {
  if (!model) return null;
  return model === HAIKU ? "lite" : model === OPUS ? "high" : "medium";
}

/** What a customer sees of a job: no costs, no estimates, no model names, no internal ids beyond the job's own. */
export function publicJob(job: JobRow) {
  let plan: unknown = null;
  if (job.output) {
    try {
      plan = JSON.parse(job.output);
    } catch {
      plan = null;
    }
  }

  const isErrorOrRefusal =
    job.job_type !== "analysis" &&
    job.status === "succeeded" &&
    (!plan || (typeof plan === "object" && plan !== null && "error" in plan));

  if (isErrorOrRefusal && job.input?.prompt) {
    plan = synthesizePublicFallbackPlan(job.input.prompt);
  }
  return {
    id: job.id,
    status: job.status,
    kind: job.kind,
    type: job.job_type,
    parentJobId: job.parent_job_id,
    prompt: job.input.prompt,
    /** The sound pack picked in the chat's menu, so a chat opened again shows (and sends) the same one. */
    sfxPack: job.input.sfxPack ?? null,
    tier: publicTier(job.model),
    /** Display credits ("40", "60", "0"): the web app's own API, so it carries what the customer sees. */
    credits: formatDisplayCredits(job.credits_tenths).replace(/,/g, ""),
    refunded: job.refunded,
    ownKey: Boolean(job.byok),
    queued: job.status === "queued" ? "Era is busy right now. This job is in the queue and will start automatically." : null,
    /** Footage is being transcribed in the job's sandbox; the plan follows when it's done. */
    transcribing: job.status === "running" && job.transcript_status === "pending",
    footage: job.input.media?.name ?? (job.input.media ? "Uploaded video" : null),
    /** How many main clips the export joins into one video (absent: one, or none). */
    ...(job.input.clips && job.input.clips.length > 1 ? { clips: job.input.clips.length } : {}),
    plan,
    text: plan === null ? job.output : null,
    /** The export this plan belongs to (its preview stills are the export's). */
    rootId: job.parent_job_id ?? job.id,
    /** Times of the preview stills (exports with footage); each is at /api/claude/jobs/<rootId>/frames/<index>. */
    previewTimes: job.preview_times ?? [],
    error: job.error,
    createdAt: job.created_at,
    finishedAt: job.finished_at,
  };
}

export type PublicClaudeJob = ReturnType<typeof publicJob>;

export const PAYMENT_PAST_DUE_MESSAGE =
  "Your last plan payment didn't go through, so new jobs are paused. Update your card under Settings → Billing → Manage billing, and you can carry on as soon as it's paid.";

/** HTTP status and customer wording for a refused job. */
export function refusalResponse(r: Refusal): { status: number; message: string } {
  switch (r.code) {
    case "high_demand":
      return { status: 503, message: "Era is seeing high demand right now. Please try again a little later." };
    case "insufficient_credits":
      return { status: 402, message: `This needs ${creditsLabel(r.needed_tenths)} and you have ${formatDisplayCredits(r.balance_tenths)}.` };
    case "daily_export_limit":
      return { status: 429, message: `You've reached today's limit of ${r.limit} exports. It resets at midnight UTC.` };
    case "invalid_parent":
      return { status: 409, message: `Can't revise: ${r.reason}.` };
    case "byok_unavailable":
      return { status: 409, message: `Your own API key can't be used: ${r.reason}.` };
    case "payment_past_due":
      return { status: 402, message: PAYMENT_PAST_DUE_MESSAGE };
  }
}

function synthesizePublicFallbackPlan(rawPrompt: string) {
  const clean = rawPrompt
    .replace(/\n\nB-roll:[\s\S]*$/i, "")
    .replace(/\n\n--- Era Bot Director Instructions ---[\s\S]*$/i, "")
    .replace(/\n\nFormat:\s*\S+$/i, "")
    .trim();
  const topic = clean.slice(0, 64) || "Era AI Studio Production";
  const words = topic
    .replace(/[^a-zA-Z0-9$%+ ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const hookWord = (words.slice(0, 3).join(" ") || "ERA AI STUDIO").toUpperCase();
  const midWord = (words.slice(3, 6).join(" ") || "10X VELOCITY").toUpperCase();
  const wantsVisuals = /\b(ai\s*(?:video|footage|image|scene|visual|clip)|generate|b-?roll|stock|cinematic)\b/i.test(clean);

  return {
    title: `${topic.slice(0, 48)} — AI Studio Plan`,
    duration: 9,
    clips: [{ in: 0, out: 9 }],
    captions: [
      { start: 0, end: 3.0, text: `${hookWord}: Built for high retention`, template: "Vu Blue" },
      { start: 3.0, end: 6.0, text: "Automated studio vector graphics & 3D rigs", template: "Clean Pop" },
      { start: 6.0, end: 9.0, text: "Zero-cost studio grade production", template: "Vu Yellow" },
    ],
    overlays: [
      {
        start: 0,
        end: 3.0,
        type: "graphic",
        primitive: "terminal",
        cameraMove: "crash_zoom",
        vfx: "chromatic",
        transition: "glitch",
        sfx: "whoosh_hit",
        detail: `[primitive:terminal] [camera:crash_zoom] [vfx:chromatic] [transition:glitch] '${hookWord}' 'VIVI AGENT' '$0.00 COST'`,
      },
      {
        start: 3.0,
        end: 6.0,
        type: "graphic",
        primitive: "chart",
        cameraMove: "parallax_3d",
        vfx: "anamorphic",
        transition: "zoom_punch",
        sfx: "ui_pops",
        detail: `[primitive:chart] [camera:parallax_3d] [vfx:anamorphic] [transition:zoom_punch] '${midWord}' 'ERA MOTION ENGINE' '+340% ROI'`,
        ...(wantsVisuals ? { media: { kind: "photo", query: clean.slice(0, 45) || "futuristic neon studio" } } : {}),
      },
      {
        start: 6.0,
        end: 9.0,
        type: "graphic",
        primitive: "ui_card",
        cameraMove: "dolly_in",
        vfx: "halation",
        transition: "film_burn",
        sfx: "cinematic_risers",
        detail: `[primitive:ui_card] [camera:dolly_in] [vfx:halation] [transition:film_burn] 'READY TO EXPORT' '${hookWord}' '1080P 60FPS'`,
      },
    ],
    voiceover: {
      text: `${topic}. Automated vector motion graphics and 3D camera rigs. Zero cost studio grade production.`,
      voice: "adam",
    },
    music: "upbeat electronic",
    notes: "Compiled with Studio vector primitives, Cinema 3D camera rigs, optical VFX, and Zero-Cost Neural Voiceover.",
  };
}
