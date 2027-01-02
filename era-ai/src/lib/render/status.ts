/**
 * Render statuses and what a customer sees of a render. The database (server_claude_render_*)
 * enforces the same rules under a row lock; these pure versions are what the app and tests use.
 *
 *   queued ──▶ rendering ──▶ done ──(24 h)──▶ expired
 *     │            │
 *     └────────────┴──▶ failed
 *
 * One render per plan (an export or one of its revisions). Starting again while it is queued,
 * rendering or done returns the same render. A failed or expired render starts again on the same
 * row, for free (the export credit already paid for it), up to MAX_ATTEMPTS times.
 */

export const RENDER_STATUSES = ["queued", "rendering", "done", "failed", "expired"] as const;
export type RenderStatus = (typeof RENDER_STATUSES)[number];

/** How long a finished video is kept. */
export const RENDER_RETENTION_HOURS = 24;
/** Free starts per plan (the first render and its retries). */
export const MAX_ATTEMPTS = 5;
/** A render still "rendering" after this long has died without reporting (the sandbox stops at 45). */
export const STUCK_AFTER_MINUTES = 50;

const NEXT: Record<RenderStatus, readonly RenderStatus[]> = {
  queued: ["rendering", "done", "failed"],
  rendering: ["done", "failed"],
  done: ["expired"],
  failed: ["queued"],
  expired: ["queued"],
};

export function canTransition(from: RenderStatus, to: RenderStatus): boolean {
  return NEXT[from].includes(to);
}

export type RenderRow = {
  id: string;
  user_id: string;
  plan_job_id: string;
  export_id: string;
  status: RenderStatus;
  attempt: number;
  progress: number | null;
  mock: boolean;
  output_key: string | null;
  output_bytes: number | null;
  duration_s: number | null;
  aspect: string | null;
  error: string | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  expires_at: string | null;
};

/** A done render whose file is past its retention time counts as expired, even before the sweep deletes it. */
export function effectiveStatus(row: Pick<RenderRow, "status" | "expires_at">, now: Date = new Date()): RenderStatus {
  if (row.status === "done" && row.expires_at && new Date(row.expires_at).getTime() <= now.getTime()) return "expired";
  return row.status;
}

export type StartDecision = { action: "reuse" } | { action: "start" } | { action: "refuse"; reason: string };

/** What a click on "Render video" does, given the plan's existing render (if any). */
export function startDecision(existing: Pick<RenderRow, "status" | "expires_at" | "attempt"> | null, now: Date = new Date()): StartDecision {
  if (!existing) return { action: "start" };
  const status = effectiveStatus(existing, now);
  if (status === "queued" || status === "rendering" || status === "done") return { action: "reuse" };
  if (existing.attempt >= MAX_ATTEMPTS) return { action: "refuse", reason: `This plan has been rendered ${MAX_ATTEMPTS} times. Ask for a change to render a new version.` };
  return { action: "start" };
}

/** What the customer sees of a render: no keys, no sandbox names. */
export function publicRender(row: RenderRow, now: Date = new Date()) {
  const status = effectiveStatus(row, now);
  const file = status === "done" && !row.mock && row.output_key ? `/api/claude/renders/${row.id}/file` : null;
  return {
    id: row.id,
    jobId: row.plan_job_id,
    exportId: row.export_id,
    status,
    progress: status === "done" ? 1 : status === "rendering" || status === "queued" ? Math.max(0, Math.min(1, row.progress ?? 0)) : null,
    attempt: row.attempt,
    /** Rendering again after the last try failed (an automatic retry, or the customer's). */
    retrying: (status === "queued" || status === "rendering") && row.attempt > 1,
    canRetry: (status === "failed" || status === "expired") && row.attempt < MAX_ATTEMPTS,
    /** Simulated (MOCK_CLAUDE): no sandbox ran and there is no file. */
    mock: row.mock,
    videoUrl: file,
    downloadUrl: file ? `${file}?download=1` : null,
    bytes: row.output_bytes,
    duration: row.duration_s,
    aspect: row.aspect,
    error: status === "failed" ? row.error ?? "The render failed." : null,
    expiresAt: status === "done" ? row.expires_at : null,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  };
}

export type PublicRender = ReturnType<typeof publicRender>;

/** Overall progress from the sandbox's stages, so the bar never goes backwards. */
export const STAGE_WEIGHTS = { download: [0, 0.1], cut: [0.1, 0.25], render: [0.25, 0.95], upload: [0.95, 1] } as const;
export function stageProgress(stage: keyof typeof STAGE_WEIGHTS, fraction: number): number {
  const [a, b] = STAGE_WEIGHTS[stage];
  return Math.round((a + (b - a) * Math.max(0, Math.min(1, fraction))) * 1000) / 1000;
}
