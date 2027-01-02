/**
 * Pure parts of the edit pipeline's metrics (lib/ops/metrics.ts): the event shape, the daily rollup and the
 * alert rules. No I/O here, so it is unit-tested directly (tests/ops-metrics.test.ts).
 */

export const STEPS = ["upload", "transcribe", "plan", "render", "edit"] as const;
export type Step = (typeof STEPS)[number];

/** One step of one edit: how long it took and whether it worked. No customer content beyond ids. */
export type OpsEvent = {
  at: string;
  step: Step;
  job: string;
  ms: number;
  ok: boolean;
  /** The failure message shown to the customer (already free of their content). */
  error?: string | null;
  clips?: number;
};

/** The day's record (R2: ops/metrics/<YYYY-MM-DD>.json). */
export type DayRecord = { day: string; events: OpsEvent[]; alerts: Record<string, string> };

/** At most this many events are kept per day (oldest dropped). */
export const MAX_EVENTS_PER_DAY = 5000;

export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);
export const emptyDay = (day: string): DayRecord => ({ day, events: [], alerts: {} });

export function addEvent(rec: DayRecord, ev: OpsEvent): DayRecord {
  const events = [...rec.events, ev];
  return { ...rec, events: events.length > MAX_EVENTS_PER_DAY ? events.slice(events.length - MAX_EVENTS_PER_DAY) : events };
}

/** Slow-step thresholds (ms): an alert goes out when a step takes longer. */
export const THRESHOLDS: Partial<Record<Step, number>> = {
  transcribe: 60_000,
  plan: 90_000,
  render: 5 * 60_000,
  edit: 3 * 60_000,
};

/** The same kind of alert goes out at most once in this window. */
export const ALERT_WINDOW_MS = 30 * 60_000;

/** What an event should alert about, as a stable kind ("failed:render", "slow:edit"), or null. */
export function alertKind(ev: OpsEvent): string | null {
  if (!ev.ok) return `failed:${ev.step}`;
  const limit = THRESHOLDS[ev.step];
  return limit !== undefined && ev.ms > limit ? `slow:${ev.step}` : null;
}

/** Whether an alert of `kind` may go out now (none of the same kind in the window, per this day's record). */
export function mayAlert(rec: DayRecord, kind: string, now = Date.now()): boolean {
  const last = rec.alerts[kind];
  return !last || now - Date.parse(last) >= ALERT_WINDOW_MS;
}

export const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export function alertText(ev: OpsEvent, kind: string): { subject: string; text: string } {
  const what = kind.startsWith("failed:") ? `${ev.step} failed` : `${ev.step} was slow (${secs(ev.ms)}, limit ${secs(THRESHOLDS[ev.step] ?? 0)})`;
  return {
    subject: `[Era ops] ${what}`,
    text: [
      `Step: ${ev.step}`,
      `Job: ${ev.job}`,
      `Time: ${secs(ev.ms)}`,
      ev.clips ? `Clips: ${ev.clips}` : null,
      ev.error ? `Error: ${ev.error}` : null,
      `At: ${ev.at}`,
      "",
      "More on /admin/status. Further alerts of this kind are held for 30 minutes.",
    ].filter((l) => l !== null).join("\n"),
  };
}

export type StepStats = { step: Step; count: number; failed: number; avgMs: number | null; p90Ms: number | null };
export type DayStats = { day: string; edits: number; failedEdits: number; steps: StepStats[]; failures: { at: string; step: Step; job: string; error: string | null }[] };

export function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

/** Per-day, per-step numbers for the status page. Averages and p90 are over successful steps only. */
export function summarize(rec: DayRecord): DayStats {
  const steps = STEPS.map((step): StepStats => {
    const all = rec.events.filter((e) => e.step === step);
    const ok = all.filter((e) => e.ok).map((e) => e.ms).sort((a, b) => a - b);
    return {
      step,
      count: all.length,
      failed: all.length - ok.length,
      avgMs: ok.length ? Math.round(ok.reduce((s, v) => s + v, 0) / ok.length) : null,
      p90Ms: percentile(ok, 90),
    };
  });
  const edits = rec.events.filter((e) => e.step === "edit");
  return {
    day: rec.day,
    edits: edits.length,
    failedEdits: edits.filter((e) => !e.ok).length,
    steps,
    failures: rec.events.filter((e) => !e.ok).slice(-50).reverse().map((e) => ({ at: e.at, step: e.step, job: e.job, error: e.error ?? null })),
  };
}

/** Milliseconds between two ISO times, or null when either is missing/invalid or the span is negative. */
export function spanMs(from: string | null | undefined, to: string | null | undefined): number | null {
  if (!from || !to) return null;
  const ms = Date.parse(to) - Date.parse(from);
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}
