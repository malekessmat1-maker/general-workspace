"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Json = Record<string, unknown>;
export type AdminOverview = {
  controls: { submissions_blocked: boolean; reason: string; updated_by: string; updated_at: string };
  incidents: { id: string; kind: string; severity: string; email: string | null; blocks_account: boolean; details: Json; created_at: string }[];
  shortfalls: { id: string; email: string | null; unit: string; amount: number; cause: string; created_at: string }[];
  frozen: { user_id: string; email: string; reason: string | null; since: string | null }[];
  operations: { id: string; email: string; state: string; provider: string; provider_job_id: string | null; max_generation: number; max_export: number; updated_at: string; detail: string | null }[];
  events: { id: string; provider: string; event_name: string; status: string; attempts: number; last_error: string | null; received_at: string }[];
  payment_failures: { id: string; email: string | null; reason: string; attempt: number; amount_cents: number | null; currency: string | null; code: string | null; final: boolean; next_retry_at: string | null; occurred_at: string }[];
  past_due: { email: string; plan_id: string | null; status: string; payment_method_status: string; since: string | null }[];
  provider_checks: { day: string; provider: string; checks: number; expected: number; observed: number; unexplained: number }[];
  overruns: { operation_id: string; email: string; provider: string; generation: number; export: number; estimate: { generation?: number; margin_percent?: number } | null; at: string }[];
};

const btn = "rounded-full border border-line-strong px-3 py-1.5 text-xs disabled:opacity-40";
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "—");

/** Operator tools for billing. Every change asks for a reason, which is recorded with your email. */
export function AdminBilling({ overview }: { overview: AdminOverview }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function run(body: Json, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json()) as Json;
      setMessage(res.ok ? JSON.stringify(data).slice(0, 400) : String(data.error ?? "Failed"));
      router.refresh();
    } catch {
      setMessage("Network error");
    } finally {
      setBusy(false);
    }
  }
  const withReason = (label: string, body: Json, confirmText?: string) => {
    const reason = prompt(`${label}\n\nReason (recorded with your email):`);
    if (reason && reason.trim().length >= 3) void run({ ...body, reason: reason.trim() }, confirmText);
  };

  const c = overview.controls;
  return (
    <div className="grid gap-6">
      <div className={`frame flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${c.submissions_blocked ? "border-danger" : ""}`}>
        <div className="text-sm">
          <p className="font-medium">{c.submissions_blocked ? "Emergency stop is ON — no new billable jobs are sent" : "New billable jobs are allowed"}</p>
          <p className="text-muted">{c.reason} · {c.updated_by} · {when(c.updated_at)}</p>
          <p className="mt-1 text-xs text-muted">The stop blocks new submissions only. Jobs already running at a provider stop only if that provider honours cancellation.</p>
        </div>
        <button
          type="button"
          disabled={busy}
          className={btn}
          onClick={() =>
            withReason(c.submissions_blocked ? "Allow new billable jobs again" : "Emergency stop: block every new billable job", { action: "set_controls", blocked: !c.submissions_blocked },
              c.submissions_blocked ? "Only lift the stop once the cause is understood. Continue?" : undefined)
          }
        >
          {c.submissions_blocked ? "Lift the stop…" : "Emergency stop…"}
        </button>
      </div>

      <Section title={`Incidents (${overview.incidents.length})`} empty="No open incidents.">
        {overview.incidents.map((i) => (
          <li key={i.id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-start">
            <span className={`md:col-span-3 font-mono text-xs ${i.severity === "critical" ? "text-danger" : "text-muted"}`}>{i.kind}{i.blocks_account ? " · freezes account" : ""}<br />{when(i.created_at)}</span>
            <span className="md:col-span-2 truncate">{i.email ?? "—"}</span>
            <span className="md:col-span-5 break-words text-xs text-ink-2">{String(i.details.note ?? "")} {JSON.stringify({ ...i.details, note: undefined }).slice(0, 300)}</span>
            <span className="md:col-span-2"><button type="button" disabled={busy} className={btn} onClick={() => withReason("Resolve this incident", { action: "resolve_incident", id: i.id })}>Resolve…</button></span>
          </li>
        ))}
      </Section>

      <Section title={`Shortfalls (${overview.shortfalls.length})`} empty="No unresolved shortfalls.">
        {overview.shortfalls.map((s) => (
          <li key={s.id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-4 truncate">{s.email}</span>
            <span className="md:col-span-4 font-mono text-xs">{s.amount} {s.unit === "export" ? "export quarter-min" : "credits"} · {s.cause} · {when(s.created_at)}</span>
            <span className="md:col-span-4"><button type="button" disabled={busy} className={btn} onClick={() => withReason("Mark this shortfall resolved (e.g. paid by invoice, written off, deducted)", { action: "resolve_shortfall", id: s.id })}>Resolve…</button></span>
          </li>
        ))}
      </Section>

      <Section title={`Frozen accounts (${overview.frozen.length})`} empty="No frozen accounts.">
        {overview.frozen.map((f) => (
          <li key={f.user_id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-4 truncate">{f.email}</span>
            <span className="md:col-span-5 text-xs text-ink-2">{f.reason} · {when(f.since)}</span>
            <span className="md:col-span-3"><button type="button" disabled={busy} className={btn} onClick={() => withReason("Unfreeze (needs every shortfall and blocking incident resolved first)", { action: "unfreeze", userId: f.user_id })}>Unfreeze…</button></span>
          </li>
        ))}
      </Section>

      <Section title={`Jobs needing a decision (${overview.operations.length})`} empty="No billable jobs need attention.">
        {overview.operations.map((o) => (
          <li key={o.id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-3 font-mono text-xs">{o.state}<br />{o.id.slice(0, 8)} · {when(o.updated_at)}</span>
            <span className="md:col-span-2 truncate">{o.email}</span>
            <span className="md:col-span-3 font-mono text-xs text-muted">{o.provider_job_id ? `${o.provider}: ${o.provider_job_id}` : "no provider job id"} · max {o.max_generation} cr / {o.max_export} q</span>
            <span className="flex flex-wrap gap-1.5 md:col-span-4">
              <button type="button" disabled={busy} className={btn} onClick={() => void run({ action: "refresh", operationId: o.id })}>Check</button>
              {o.state === "submission_uncertain" && <button type="button" disabled={busy} className={btn} onClick={() => void run({ action: "reconcile", operationId: o.id })}>Look up</button>}
              {["submission_uncertain", "submitting"].includes(o.state) && !o.provider_job_id && (
                <button type="button" disabled={busy} className={btn} onClick={() => withReason("Release: you checked the provider's records and this job is NOT there", { action: "release_unsent", operationId: o.id }, "Releasing returns the reservation. If the job did reach the provider, its charges would be unfunded. Continue?")}>Release…</button>
              )}
              <button
                type="button"
                disabled={busy}
                className={btn}
                onClick={() => {
                  const g = prompt("Final generation credits used (from the provider's records):");
                  const e = g === null ? null : prompt("Final export quarter-minutes used (0 if none):", "0");
                  if (g === null || e === null || !/^\d+$/.test(g.trim()) || !/^\d+$/.test(e.trim())) return;
                  withReason("Settle with these figures", { action: "settle_manual", operationId: o.id, generation: Number(g), export: Number(e) });
                }}
              >
                Settle by hand…
              </button>
              {["running", "reserved"].includes(o.state) && <button type="button" disabled={busy} className={btn} onClick={() => withReason("Stop this job", { action: "stop", operationId: o.id })}>Stop…</button>}
            </span>
          </li>
        ))}
      </Section>

      <Section title={`Payment events waiting (${overview.events.length})`} empty="Every payment event has been processed.">
        {overview.events.map((e) => (
          <li key={e.id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12">
            <span className="md:col-span-4 font-mono text-xs">{e.provider} · {e.event_name} · {e.status}</span>
            <span className="md:col-span-5 text-xs text-ink-2">{e.attempts} attempts · {e.last_error ?? ""}</span>
            <span className="md:col-span-3 text-xs text-muted">{when(e.received_at)}</span>
          </li>
        ))}
      </Section>

      <Section title={`Jobs that cost more than was set aside, last 30 days (${overview.overruns.length})`} empty="No overruns.">
        {overview.overruns.map((o) => (
          <li key={o.operation_id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-4 truncate">{o.email}</span>
            <span className="md:col-span-5 font-mono text-xs">
              {o.provider} · +{o.generation} credits{o.export ? ` · +${o.export} export q` : ""} above the set-aside
              {o.estimate?.generation !== undefined ? ` (estimate ${o.estimate.generation} + ${o.estimate.margin_percent ?? 0}%)` : ""}
            </span>
            <span className="md:col-span-3 text-xs text-muted">{when(o.at)} · yours to cover or recover</span>
          </li>
        ))}
      </Section>

      <Section title="Daily cross-check: provider balance against what Era recorded (last 30 days)" empty="No checks yet — they run as jobs finish.">
        {overview.provider_checks.map((c) => (
          <li key={`${c.day}-${c.provider}`} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-3 font-mono text-xs">{c.day} · {c.provider}</span>
            <span className="md:col-span-6 font-mono text-xs">{c.checks} checks · recorded {c.expected} · balance moved {c.observed}</span>
            <span className={`md:col-span-3 font-mono text-xs ${Number(c.unexplained) > 0 ? "text-danger" : "text-muted"}`}>{Number(c.unexplained) > 0 ? `${c.unexplained} unexplained` : "matches"}</span>
          </li>
        ))}
      </Section>

      <Section title={`Failed payments, last 30 days (${overview.payment_failures.length})`} empty="No failed payments in the last 30 days.">
        {overview.payment_failures.map((f) => (
          <li key={f.id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-4 truncate">{f.email ?? "—"}</span>
            <span className="md:col-span-5 font-mono text-xs">
              {f.reason} · attempt {f.attempt}
              {f.amount_cents !== null ? ` · ${(f.amount_cents / 100).toFixed(2)} ${f.currency ?? ""}` : ""}
              {f.code ? ` · ${f.code}` : ""} · {f.final ? "no more retries" : `next try ${when(f.next_retry_at)}`}
            </span>
            <span className="md:col-span-3 text-xs text-muted">{when(f.occurred_at)}</span>
          </li>
        ))}
      </Section>

      <Section title={`Plans with an unpaid renewal (${overview.past_due.length})`} empty="No plans are past due.">
        {overview.past_due.map((d, i) => (
          <li key={`${d.email}-${i}`} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
            <span className="md:col-span-4 truncate">{d.email}</span>
            <span className="md:col-span-5 font-mono text-xs">{d.plan_id ?? "unknown plan"} · {d.status} · payment method {d.payment_method_status}</span>
            <span className="md:col-span-3 text-xs text-muted">failed {when(d.since)}</span>
          </li>
        ))}
      </Section>

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} className={btn} onClick={() => void run({ action: "retry_events" })}>Retry payment events now</button>
        <button type="button" disabled={busy} className={btn} onClick={() => void run({ action: "check_invariants" })}>Check ledger consistency</button>
        <button
          type="button"
          disabled={busy}
          className={btn}
          onClick={() => {
            // Dispute webhooks normally record this automatically; this is for one that was missed.
            const provider = prompt("Payment provider name, as Era records it (e.g. the name in the events list):");
            const ref = provider ? prompt("The provider's id of the payment that was charged back:") : null;
            if (provider && ref) withReason("Record a chargeback (revokes its unused credits; spent credits become a shortfall)", { action: "chargeback", provider: provider.trim(), paymentRef: ref.trim() });
          }}
        >
          Record chargeback…
        </button>
        <button
          type="button"
          disabled={busy}
          className={btn}
          onClick={() => {
            const userId = prompt("Customer account id (uuid):");
            const unit = userId ? prompt("Unit: generation or export", "generation") : null;
            const amount = unit ? prompt("Amount (negative to remove; export in quarter-minutes):") : null;
            if (!userId || !unit || !amount || !/^-?\d+$/.test(amount.trim()) || !["generation", "export"].includes(unit.trim())) return;
            withReason("Adjust allowance", { action: "adjust", userId: userId.trim(), unit: unit.trim(), amount: Number(amount) });
          }}
        >
          Adjust allowance…
        </button>
      </div>
      {message && <p aria-live="polite" className="break-words font-mono text-xs text-muted">{message}</p>}
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section>
      <h3 className="font-medium">{title}</h3>
      {children.length ? <ul className="mt-2 border-t border-line">{children}</ul> : <p className="mt-1 text-sm text-muted">{empty}</p>}
    </section>
  );
}
