import { ProviderRejected } from "../video/provider.ts";
import { withMargin, type BillableOperation, type SpendingDecision } from "./capabilities.ts";
import type { Rpc } from "./rpc.ts";
import type { BillableProvider, ProviderArtifact } from "./provider.ts";
import { isWholeUnits } from "./units.ts";

/**
 * Runs billable provider work against the ledger:
 *
 *   reserve the enforceable maximum (with the block, freeze, shortfall and
 *   one-active-job checks, atomically) → claim → send with the provider's cap →
 *   bind the provider job → follow it → record job-specific usage → settle
 *   (charge actual usage, release the rest).
 *
 * Safety rules, all deterministic:
 *  - nothing is sent for a provider/operation without an enforceable maximum, except
 *    under the owner-approved capped-risk policy (estimate_margin): a floor is set
 *    aside before sending and raised to the provider's estimate plus the margin as
 *    soon as it replies; if the customer can't cover that (or the daily limit would
 *    be passed) the still-queued job is cancelled at once and the customer is told
 *    they're out of credits;
 *  - a request is sent only after its reservation is committed;
 *  - an outcome that may have reached the provider is never re-sent automatically
 *    (submission_uncertain keeps the reservation until it is reconciled);
 *  - funds are released only on settlement with authoritative usage, a clear
 *    refusal, or an operator decision — never because a timer ran out;
 *  - non-integer or conflicting usage is never rounded or guessed: it is flagged.
 */

export type Operation = {
  id: string;
  user_id: string;
  state: string;
  kind: BillableOperation;
  provider: string;
  project_ref: string | null;
  provider_job_id: string | null;
  max_generation: number;
  max_export: number;
  cost_control: "provider_cap" | "guaranteed_max" | "estimate_margin";
  request: Record<string, unknown>;
  stop_requested_at: string | null;
  stop_code: "customer" | "operator" | "funding_reversed" | "out_of_credits" | "daily_limit" | null;
  margin_percent: number | null;
  provider_estimate: Record<string, unknown> | null;
  result: { key: string; size: number } | null;
  partial_result: { key: string; size: number } | null;
  reservations: { unit: string; amount: number; consumed: number; released: number; status: string }[];
};

export type StartInput = {
  userId: string;
  clientRequestId: string;
  projectRef: string | null;
  parentOperationId: string | null;
  kind: BillableOperation;
  provider: string;
  request: Record<string, unknown>;
  /** A new chat: its project is created with the operation, only if the operation opens. */
  newProject?: { title: string; prompt: string; aspect: string; duration_seconds: number } | null;
};

export type Refusal =
  | { ok: false; code: "spending_path_disabled"; reason: string }
  | { ok: false; code: "no_enforceable_maximum"; reason: string }
  | { ok: false; code: "insufficient_allowance"; generation: { available: number; required: number }; export: { available: number; required: number } }
  | { ok: false; code: "account_frozen" | "shortfall_open" | "submissions_blocked"; reason: string | null }
  | { ok: false; code: "active_job"; operationId: string }
  | { ok: false; code: "daily_limit"; limit: number; committed: number }
  | { ok: false; code: "project_not_found" | "parent_not_found" };

export type StartOutcome = { ok: true; operation: Operation; duplicate: boolean } | Refusal;

export type OrchestratorDeps = {
  rpc: Rpc;
  providers: Record<string, BillableProvider | undefined>;
  spending: (provider: string, operation: BillableOperation) => SpendingDecision;
  /** Copies a provider file into Era's private storage; returns its size, or null if it couldn't be copied. */
  saveArtifact?: (key: string, artifact: ProviderArtifact) => Promise<number | null>;
  notify?: (subject: string, body: string) => Promise<void>;
  now?: () => Date;
};

const ACTOR = "system:orchestrator";
type Json = Record<string, unknown>;

const num = (v: unknown) => Number(v);
const toOperation = (o: Json): Operation => ({
  ...(o as unknown as Operation),
  max_generation: num(o.max_generation),
  max_export: num(o.max_export),
  reservations: ((o.reservations as Json[]) ?? []).map((r) => ({ unit: String(r.unit), amount: num(r.amount), consumed: num(r.consumed), released: num(r.released), status: String(r.status) })),
});

export function createOrchestrator(deps: OrchestratorDeps) {
  const { rpc } = deps;
  const now = () => deps.now?.() ?? new Date();
  const notify = (subject: string, body: string) => deps.notify?.(subject, body).catch(() => undefined);
  const get = async (id: string) => {
    const o = await rpc<Json | null>("server_billing_operation", { p_operation_id: id });
    return o ? toOperation(o) : null;
  };
  const outcome = (id: string, kind: "accepted" | "rejected" | "retry_later" | "uncertain", extra: { jobId?: string; retryAt?: Date; detail?: string; actor?: string } = {}) =>
    rpc<Json>("server_billing_submission_outcome", {
      p_operation_id: id,
      p_outcome: kind,
      p_provider_job_id: extra.jobId ?? null,
      p_retry_at: extra.retryAt ?? null,
      p_detail: extra.detail ?? null,
      p_actor: extra.actor ?? ACTOR,
    });

  /**
   * The enforceable maximum for a request (for estimate_margin: the floor set aside
   * before sending), or why there isn't one.
   */
  function quote(provider: string, kind: BillableOperation, request: Record<string, unknown>):
    | { ok: true; generation: number; export: number; control: string; marginPercent: number | null; dailyLimit: number | null }
    | Extract<Refusal, { code: "spending_path_disabled" | "no_enforceable_maximum" }> {
    const decision = deps.spending(provider, kind);
    if (!decision.ok) return { ok: false, code: "spending_path_disabled", reason: decision.reason };
    const adapter = deps.providers[provider];
    if (!adapter) return { ok: false, code: "spending_path_disabled", reason: `No billable adapter is configured for ${provider}.` };
    const max = adapter.maxCost(kind, request);
    if (!max || !isWholeUnits(max.generation) || !isWholeUnits(max.export) || max.generation + max.export === 0) {
      return { ok: false, code: "no_enforceable_maximum", reason: "This request's maximum cost can't be bounded." };
    }
    const c = decision.control;
    return {
      ok: true,
      generation: max.generation,
      export: max.export,
      control: c.kind,
      marginPercent: c.kind === "estimate_margin" ? c.marginPercent : null,
      dailyLimit: c.kind === "estimate_margin" ? c.dailyLimit : null,
    };
  }

  /**
   * estimate_margin: the provider replied with its own estimate. Set aside the
   * estimate plus the margin, or stop the job at once (it is still queued, and
   * queued jobs cancel instantly) when the customer can't cover it or the daily
   * limit would be passed. With no estimate, nothing can be set aside: it is stopped too.
   */
  async function trueUp(op: Operation, accepted: { providerJobId: string; estimate?: { generation: number; export: number } | null; providerBalance?: number | null }) {
    const adapter = deps.providers[op.provider];
    const decision = deps.spending(op.provider, op.kind);
    const margin = op.margin_percent ?? (decision.ok && decision.control.kind === "estimate_margin" ? decision.control.marginPercent : null);
    const dailyLimit = decision.ok && decision.control.kind === "estimate_margin" ? decision.control.dailyLimit : null;
    const est = accepted.estimate;
    const cancelAtProvider = () => adapter?.cancel?.(accepted.providerJobId).catch(() => undefined);
    if (!est || !isWholeUnits(est.generation) || !isWholeUnits(est.export) || margin === null || dailyLimit === null) {
      await rpc("server_billing_request_stop", { p_operation_id: op.id, p_reason: "The provider gave no estimate, so nothing could be set aside", p_actor: ACTOR, p_code: "operator" });
      await cancelAtProvider();
      await notify("Capped-risk job stopped: no estimate", `Operation ${op.id} (${op.provider}) was accepted without a usable estimate${dailyLimit === null ? " (capped-risk mode is now off)" : ""}, so it was cancelled at once.`);
      return;
    }
    const r = await rpc<Json>("server_billing_true_up", {
      p_operation_id: op.id,
      p_max_generation: withMargin(est.generation, margin),
      p_max_export: withMargin(est.export, margin),
      p_estimate: { generation: est.generation, export: est.export, margin_percent: margin },
      p_balance_before: accepted.providerBalance ?? null,
      p_daily_limit: dailyLimit,
      p_actor: ACTOR,
    });
    if (!r.ok && r.cancel) await cancelAtProvider();
    if (!r.ok && r.code === "daily_limit") {
      await notify("Daily spending limit reached", `${op.provider}: ${String(r.committed)} of ${String(r.limit)} credits are committed today. New jobs are refused until tomorrow (UTC) or until you raise the limit.`);
    }
  }

  async function submit(id: string): Promise<Operation | null> {
    const claim = await rpc<Json>("server_billing_begin_submit", { p_operation_id: id, p_actor: ACTOR });
    if (!claim.ok) return get(id);
    const op = toOperation(claim.operation as Json);
    const adapter = deps.providers[op.provider];
    const decision = deps.spending(op.provider, op.kind);
    if (!adapter || !decision.ok) {
      // Nothing was sent: release it.
      await outcome(id, "rejected", { detail: "spending path disabled before sending" });
      return get(id);
    }
    try {
      const accepted = await adapter.submit(op.kind, op.request, { generation: op.max_generation, export: op.max_export }, op.id);
      await outcome(id, "accepted", { jobId: accepted.providerJobId });
      if (op.cost_control === "estimate_margin") {
        const bound = await get(id);
        if (bound) await trueUp(bound, accepted);
      }
    } catch (err) {
      if (err instanceof ProviderRejected) {
        if (err.retryable) {
          const wait = Math.max(30, err.retryAfterSeconds ?? 60);
          await outcome(id, "retry_later", { retryAt: new Date(now().getTime() + wait * 1000), detail: `${err.status} ${err.code}` });
        } else {
          await outcome(id, "rejected", { detail: `${err.status} ${err.code}` });
          if (err.status === 401 || err.status === 402 || err.status === 403) await notify("Provider refused a billable job", `Operation ${id}: ${err.status} ${err.code}. Check the provider account.`);
        }
      } else {
        // It may have reached the provider. Keep the reservation; never re-send automatically.
        await outcome(id, "uncertain", { detail: (err as Error).message?.slice(0, 300) ?? "unknown error" });
        await notify("Billable job outcome unknown", `Operation ${id} may or may not have reached ${op.provider}. Its reservation is kept. Reconcile it in /admin → Billing.`);
      }
    }
    return get(id);
  }

  async function deliver(op: Operation, artifact: ProviderArtifact | null | undefined, suffix: "" | "-partial") {
    if (!artifact || !deps.saveArtifact) return null;
    const key = `results/${op.user_id}/${op.id}${suffix}.mp4`;
    const size = await deps.saveArtifact(key, artifact).catch(() => null);
    return size && size > 0 ? { key, size } : null;
  }

  /** Reads the provider's state for a running/stopping/finished job, records usage and settles when possible. */
  async function refresh(id: string): Promise<Operation | null> {
    let op = await get(id);
    if (!op || !op.provider_job_id || !["running", "stopping", "completed", "failed", "canceled", "reconciling"].includes(op.state)) return op;
    const adapter = deps.providers[op.provider];
    if (!adapter) return op;
    let status;
    try {
      status = await adapter.status(op.provider_job_id, op.request);
    } catch {
      return op; // reading status is always safe to repeat later
    }
    if (op.state === "stopping" && adapter.cancel && !["completed", "failed", "canceled"].includes(status.state)) {
      await adapter.cancel(op.provider_job_id).catch(() => undefined);
    }
    for (const u of status.usage) {
      if (!isWholeUnits(u.quantity)) {
        await rpc("server_billing_report_incident", {
          p_kind: "non_integer_usage",
          p_severity: "critical",
          p_user_id: op.user_id,
          p_freeze: false,
          p_details: { operation: op.id, unit: u.unit, quantity: String(u.quantity), note: "Usage that isn't a whole number of units was not recorded or rounded." },
          p_dedupe_key: `non-integer:${op.id}:${u.unit}:${u.ref}`,
        });
        continue;
      }
      await rpc("server_billing_record_usage", {
        p_operation_id: op.id,
        p_unit: u.unit,
        p_mode: u.mode,
        p_source: "provider_job",
        p_source_ref: `${op.provider_job_id}:${u.ref}`,
        p_quantity: u.quantity,
        p_final: u.final,
        p_actor: ACTOR,
      });
    }
    if (["completed", "failed", "canceled"].includes(status.state) && ["running", "stopping"].includes(op.state)) {
      const result = status.state === "completed" ? await deliver(op, status.result, "") : null;
      if (status.state === "completed" && status.result && deps.saveArtifact && !result) return op; // copy failed: try again next time
      const partial = status.state !== "completed" ? await deliver(op, status.partial, "-partial") : null;
      await rpc("server_billing_set_terminal", {
        p_operation_id: op.id,
        p_status: status.state,
        p_result: result,
        p_partial: partial,
        p_actor: ACTOR,
        p_provider_balance: status.providerBalance ?? null,
      });
    }
    op = await get(id);
    if (op && ["completed", "failed", "canceled", "reconciling"].includes(op.state)) {
      const settled = await rpc<Json>("server_billing_settle", { p_operation_id: op.id, p_actor: ACTOR });
      if (settled.cap_breach) {
        await notify("CRITICAL: provider charge above the enforceable maximum", `Operation ${op.id} (${op.provider}) used more than it reserved. All new submissions were stopped automatically. See /admin → Billing.`);
      }
      if (settled.overrun) {
        await notify("A job cost more than was set aside", `Operation ${op.id} (${op.provider}) cost more than its estimate plus the safety margin. The customer was charged only what was set aside; the rest is yours to cover or recover. New jobs are paused until you lift the stop in /admin → Billing.`);
      }
      op = await get(id);
    }
    return op;
  }

  return {
    quote,
    submit,
    refresh,

    /** Reserves the enforceable maximum (or, capped risk, the floor), then sends the job. Refusals change nothing. */
    async start(input: StartInput): Promise<StartOutcome> {
      const q = quote(input.provider, input.kind, input.request);
      if (!q.ok) return q;
      const r = await rpc<Json>("server_billing_open_operation", {
        p_user_id: input.userId,
        p_client_request_id: input.clientRequestId,
        p_project_ref: input.projectRef,
        p_parent_operation_id: input.parentOperationId,
        p_kind: input.kind,
        p_provider: input.provider,
        p_cost_control: q.control,
        p_max_generation: q.generation,
        p_max_export: q.export,
        p_request: input.request,
        p_actor: ACTOR,
        p_daily_limit: q.dailyLimit,
        p_margin_percent: q.marginPercent,
        p_new_project: input.newProject ?? null,
      });
      if (!r.ok) {
        const code = String(r.code);
        if (code === "daily_limit") return { ok: false, code, limit: Number(r.limit), committed: Number(r.committed) };
        if (code === "insufficient_allowance") {
          return { ok: false, code, generation: r.generation as { available: number; required: number }, export: r.export as { available: number; required: number } };
        }
        if (code === "active_job") return { ok: false, code, operationId: String(r.operation_id) };
        if (code === "account_frozen" || code === "shortfall_open" || code === "submissions_blocked") return { ok: false, code, reason: (r.reason as string | null) ?? null };
        return { ok: false, code: code as "project_not_found" | "parent_not_found" };
      }
      const op = toOperation(r.operation as Json);
      if (r.duplicate) return { ok: true, operation: op, duplicate: true };
      return { ok: true, operation: (await submit(op.id)) ?? op, duplicate: false };
    },

    /** Stops a job. Running jobs show "stopping" until the provider confirms; their reservation is kept meanwhile. */
    async stop(id: string, reason: string, actor: string, code: Operation["stop_code"] = null): Promise<Operation | null> {
      const op = await get(id);
      if (!op) return null;
      const r = await rpc<Json>("server_billing_request_stop", { p_operation_id: id, p_reason: reason, p_actor: actor, p_code: code });
      const adapter = deps.providers[op.provider];
      if (r.cancel && op.provider_job_id && adapter?.cancel) await adapter.cancel(op.provider_job_id).catch(() => undefined);
      return get(id);
    },

    /** Uncertain submission: look it up in the provider's records. Found → bound and followed; not found → stays for a person. */
    async reconcile(id: string): Promise<Operation | null> {
      const op = await get(id);
      if (!op || op.state !== "submission_uncertain") return op;
      const adapter = deps.providers[op.provider];
      if (!adapter?.findBySubmissionKey) return op;
      const found = await adapter.findBySubmissionKey(op.id).catch(() => null);
      if (found) {
        await outcome(id, "accepted", { jobId: found.providerJobId, detail: "found in the provider's records" });
        return refresh(id);
      }
      return op;
    },

    /** Background work: send due jobs, flag interrupted sends, follow running jobs, settle finished ones. */
    async sweep(limit = 25) {
      const due = await rpc<{ submit: string[]; stale_submitting: string[]; follow: string[]; settle: string[] }>("server_billing_due", { p_limit: limit });
      const counts = { submitted: 0, uncertain: 0, followed: 0 };
      for (const id of due.submit) {
        await submit(id);
        counts.submitted++;
      }
      for (const id of due.stale_submitting) {
        // A worker died mid-send: we can't know whether it arrived.
        await outcome(id, "uncertain", { detail: "interrupted while sending" });
        await notify("Billable job interrupted while sending", `Operation ${id}: reservation kept, never re-sent automatically. Reconcile it in /admin → Billing.`);
        counts.uncertain++;
      }
      for (const id of [...due.follow, ...due.settle]) {
        await refresh(id);
        counts.followed++;
      }
      return counts;
    },
  };
}

export type Orchestrator = ReturnType<typeof createOrchestrator>;
