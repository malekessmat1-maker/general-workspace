/**
 * Edit signals for Era's own editing engine: what customers keep and what they change (Epoch keeps them only for
 * customers who allow it: Settings → "Help improve Era's editor"). Pure helpers; the sending is in ./server.ts.
 *
 * Each signal belongs to one export (the chat's first plan; revisions and hand edits point back to it):
 *   plan      the export's plan finished (with the request: prompt, style, transcript, footage key)
 *   revision  a change asked for in words, with the new plan
 *   manual    a change made by hand in the editor: what changed, and the edited timeline
 *   render    the customer asked for the video
 *   download  they downloaded it
 *   delete    they deleted it (Epoch then deletes what it kept of it)
 *
 * No media is ever sent: text, numbers, and the footage's storage key (to keep one piece of footage in one split).
 * Every signal says which planner made its plan; Epoch's dataset drops anything a hosted model planned.
 */

export type SignalKind = "plan" | "revision" | "manual" | "render" | "download" | "delete";
export type PlannerSource = "epoch" | "claude" | "manual" | "unknown";

export type TrainingSignal = {
  export_id: string;
  job_id?: string;
  kind: SignalKind;
  planner: PlannerSource;
  epoch_timeline_id?: string;
  document: Record<string, unknown>;
};

/** What Epoch accepts per event (brain/era_signals.py MAX_DOCUMENT_BYTES), with room for the envelope. */
export const MAX_SIGNAL_BYTES = 700 * 1024;
const MAX_TRANSCRIPT_CHARS = 60_000;

/**
 * EU/EEA, the UK and Switzerland: "Help improve Era's editor" starts off there (consent first). Elsewhere it starts on,
 * and anyone can turn it off in Settings. Countries are ISO 3166-1 alpha-2, as Cloudflare's CF-IPCountry sends them.
 */
export const CONSENT_FIRST = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL",
  "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "UK", "CH",
]);

/** The terms version recorded when the setting starts on by default (shown on the Privacy page). */
export const DEFAULT_ON_TERMS = "2026-11-22-default";

/** Whether the setting may start on for a customer in this country. Unknown country: off (the cautious choice). */
export function defaultOnFor(country: string | null | undefined): boolean {
  const c = (country ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === "XX" || c === "T1") return false;
  return !CONSENT_FIRST.has(c);
}

type JobLike = {
  id: string;
  job_type: string;
  parent_job_id: string | null;
  kind: string;
  status: string;
  output: string | null;
  byok?: boolean;
  input: {
    prompt?: string;
    transcript?: unknown;
    media?: { key: string } | null;
    clips?: { key: string }[];
    durationSeconds?: number;
    epoch?: Record<string, unknown> | null;
    manual?: { from?: unknown; spec?: unknown } | null;
    sampleId?: string;
  };
};

/** Which planner made a finished job's plan: its own run record says Epoch; tokens spent say Claude. */
export function plannerOf(job: JobLike, opts: { epochUsed: boolean; tokensSpent: boolean }): PlannerSource {
  if (job.input.manual) return "manual";
  if (opts.epochUsed) return "epoch";
  if (opts.tokensSpent || job.byok) return "claude";
  return "unknown";
}

function parseJson(text: string | null): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The signal for a plan that just finished (an export, a revision, or a hand edit), or null when it isn't one. */
export function planSignal(job: JobLike, planner: PlannerSource, epochTimelineId?: string | null): TrainingSignal | null {
  if (job.status !== "succeeded" || (job.job_type !== "export" && job.job_type !== "revision")) return null;
  const exportId = job.parent_job_id ?? job.id;
  const base = { export_id: exportId, job_id: job.id, planner, ...(epochTimelineId ? { epoch_timeline_id: epochTimelineId } : {}) };
  if (job.input.manual) {
    const spec = job.input.manual.spec;
    return { ...base, kind: "manual", planner: "manual", document: { spec, from: job.input.manual.from ?? null, note: job.input.prompt ?? null } };
  }
  const plan = parseJson(job.output);
  if (job.job_type === "revision") return { ...base, kind: "revision", document: { prompt: job.input.prompt ?? "", plan } };
  const transcript = typeof job.input.transcript === "string" ? job.input.transcript.slice(0, MAX_TRANSCRIPT_CHARS) : undefined;
  const footage = job.input.media?.key ?? null;
  return {
    ...base,
    kind: "plan",
    document: {
      prompt: job.input.prompt ?? "",
      style: (job.input.epoch?.style as string | undefined) ?? job.input.sampleId ?? job.kind,
      ...(transcript ? { transcript } : {}),
      ...(typeof job.input.durationSeconds === "number" ? { duration_seconds: job.input.durationSeconds } : {}),
      ...(footage ? { footage_key: footage } : {}),
      clips: job.input.clips?.length ?? (footage ? 1 : 0),
      plan,
    },
  };
}

/** True when the signal is small enough to send as it is. */
export function fits(signal: TrainingSignal): boolean {
  return JSON.stringify(signal).length <= MAX_SIGNAL_BYTES;
}

/** Shrinks an oversized signal: the transcript goes first, then the plan/spec itself (the event still counts). */
export function trimmed(signal: TrainingSignal): TrainingSignal {
  if (fits(signal)) return signal;
  const without = (doc: Record<string, unknown>, keys: string[]) => Object.fromEntries(Object.entries(doc).filter(([k]) => !keys.includes(k)));
  const lighter = { ...signal, document: { ...without(signal.document, ["transcript"]), transcript_dropped: true } };
  if (fits(lighter)) return lighter;
  return { ...signal, document: { ...without(lighter.document, ["plan", "spec"]), too_large: true } };
}
