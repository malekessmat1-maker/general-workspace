"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CLAUDE_PLANS, formatCredits } from "@/lib/claude/credits";

export type ClaudeGovernor = {
  month: string; day: string; ceiling_usd: number | null; month_spend_usd: number; reserved_usd: number; used_ratio: number | null;
  days_remaining: number; daily_cap_usd: number | null; today_used_usd: number; mode: "normal" | "low_balance" | "stopped"; stop_reason: string | null;
};
type ModelRow = { model: string; jobs: number; cost_usd: number; input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number };
type UsageRow = {
  created_at: string; job_id: string; email: string | null; kind: string; job_type: string; model: string; input_tokens: number; output_tokens: number;
  cache_creation_input_tokens: number; cache_read_input_tokens: number; cost_usd: number; cost_estimated: boolean; outcome: string;
};
type OpenJob = { id: string; status: "queued" | "running"; kind: string; job_type: string; model: string; est_cost_usd: number; credits_tenths: number; created_at: string; started_at: string | null; email: string | null; stuck: boolean; transcript_status?: string | null };
export type CostPerExport = {
  exports: number; avg_cost_usd: number | null; total_cost_usd: number; avg_revisions: number | null;
  by_model: { model: string; exports: number; avg_cost_usd: number }[]; by_kind: { kind: string; exports: number; avg_cost_usd: number }[];
};
export type ClaudeOverview = { governor: ClaudeGovernor; ceiling_updated: { at: string; by: string } | null; by_model: ModelRow[]; recent: UsageRow[]; open: OpenJob[] };

const usd = (n: number | null | undefined, digits = 2) => (n === null || n === undefined ? "—" : `$${Number(n).toFixed(digits)}`);
const MODE = { normal: "Normal", low_balance: "LOW_BALANCE_MODE: Opus jobs are queued", stopped: "Stopped: every call is refused (“high demand”)" } as const;

/** Spend ceiling, governor state, usage log and the operator actions for Claude. */
/** Share of input served from the cache: reads over all input (uncached, cache writes and reads). */
const hitRatio = (input: number, read: number, write: number) => {
  const total = Number(input) + Number(read) + Number(write);
  return total > 0 ? `${Math.round((Number(read) / total) * 100)}%` : "—";
};

export function AdminClaude({ overview, costs }: { overview: ClaudeOverview; costs?: CostPerExport | null }) {
  const router = useRouter();
  const g = overview.governor;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [ceiling, setCeiling] = useState(g.ceiling_usd ? String(g.ceiling_usd) : "");

  async function post(body: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/claude", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json()) as { error?: string; message?: string };
      setMessage(res.ok ? data.message ?? "Done." : data.error ?? "Failed");
      router.refresh();
    } catch {
      setMessage("Network error");
    } finally {
      setBusy(false);
    }
  }

  function form(e: React.FormEvent<HTMLFormElement>, build: (f: FormData) => Record<string, unknown>) {
    e.preventDefault();
    void post(build(new FormData(e.currentTarget)));
  }

  const pct = g.used_ratio === null ? null : Math.round(Number(g.used_ratio) * 1000) / 10;
  const btn = "rounded-full border border-line-strong px-3 py-1.5 text-xs disabled:opacity-40";
  const field = "rounded-md border border-line bg-bg px-3 py-1.5 text-sm";

  return (
    <div className="mt-8 grid gap-8">
      <section aria-labelledby="claude-governor" className="frame bg-surface p-5">
        <h2 id="claude-governor" className="font-medium">Spend governor · {MODE[g.mode]}</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div><dt className="text-muted">Ceiling this month</dt><dd>{usd(g.ceiling_usd)}{overview.ceiling_updated ? ` · set by ${overview.ceiling_updated.by}` : ""}</dd></div>
          <div><dt className="text-muted">Spent this month</dt><dd>{usd(g.month_spend_usd, 4)} + {usd(g.reserved_usd, 4)} in flight{pct !== null ? ` · ${pct}%` : ""}</dd></div>
          <div><dt className="text-muted">Today (UTC)</dt><dd>{usd(g.today_used_usd, 4)} of a {usd(g.daily_cap_usd)} cap · {g.days_remaining} days left</dd></div>
        </dl>
        <p className="mt-3 text-xs text-muted">
          At 70% of the ceiling Opus jobs are queued (or run on Sonnet if the customer allows it); at 100% every call is refused. Today’s cap is
          (ceiling − spent) ÷ days left × 1.5. In-flight calls count at their worst-case cost.
        </p>
        <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={(e) => form(e, () => ({ action: "set_ceiling", ceilingUsd: Number(ceiling) }))}>
          <label htmlFor="ceiling" className="text-sm">SPEND_CEILING_USD</label>
          <input id="ceiling" inputMode="decimal" value={ceiling} onChange={(e) => setCeiling(e.target.value)} className={`${field} w-32`} />
          <button type="submit" disabled={busy || !(Number(ceiling) > 0)} className={btn}>Save ceiling</button>
          {message && <span className="text-xs text-muted" role="status">{message}</span>}
        </form>
      </section>

      <section aria-labelledby="claude-cost-export" className="frame bg-surface p-5">
        <h2 id="claude-cost-export" className="font-medium">Cost per export · this month</h2>
        {!costs ? (
          <p className="mt-2 text-sm text-muted">Not available until supabase/migrations/20261022120000_claude_cost.sql is applied.</p>
        ) : (
          <>
            <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
              <div><dt className="text-muted">Average per export</dt><dd>{usd(costs.avg_cost_usd, 4)} <span className="text-muted">incl. its revisions</span></dd></div>
              <div><dt className="text-muted">Exports</dt><dd>{costs.exports} · {costs.avg_revisions ?? 0} revisions each on average</dd></div>
              <div><dt className="text-muted">Total</dt><dd>{usd(costs.total_cost_usd, 4)}</dd></div>
            </dl>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted">
              {costs.by_model.map((m) => <li key={m.model}><span className="font-mono">{m.model}</span> · {m.exports} × {usd(m.avg_cost_usd, 4)}</li>)}
              {costs.by_kind.map((k) => <li key={k.kind}>{k.kind} · {k.exports} × {usd(k.avg_cost_usd, 4)}</li>)}
            </ul>
            <p className="mt-2 text-xs text-muted">Era’s key only: jobs on a customer’s own key are left out.</p>
          </>
        )}
      </section>

      <section aria-labelledby="claude-credits" className="frame bg-surface p-5">
        <h2 id="claude-credits" className="font-medium">Credits</h2>
        <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => form(e, (f) => ({
          action: "grant_plan", customer: f.get("customer"), plan: f.get("plan"), kind: f.get("kind"),
          fromPlan: f.get("kind") === "upgrade" ? f.get("fromPlan") : undefined, paymentRef: f.get("paymentRef"),
        }))}>
          <input name="customer" placeholder="Customer email or id" required className={field} />
          <select name="plan" aria-label="Plan" className={field} defaultValue="sequence">
            {CLAUDE_PLANS.map((p) => (
              <option key={p.id} value={p.id}>{p.name} · ${p.priceUsd}/month · {formatCredits(p.creditsTenths)} credits</option>
            ))}
          </select>
          <select name="kind" aria-label="Payment" className={field} defaultValue="initial">
            <option value="initial">First month</option>
            <option value="renewal">Renewal (unused plan credits expire)</option>
            <option value="upgrade">Upgrade (grants the difference)</option>
          </select>
          <select name="fromPlan" aria-label="Upgraded from (upgrades only)" className={field} defaultValue="take">
            {CLAUDE_PLANS.map((p) => (
              <option key={p.id} value={p.id}>from {p.name}</option>
            ))}
          </select>
          <input name="paymentRef" placeholder="Payment reference" required className={field} />
          <button type="submit" disabled={busy} className={btn}>Grant plan credits</button>
        </form>
        <p className="mt-1 text-xs text-muted">Each payment reference grants once, so recording the same payment twice adds nothing. “from” is used only for upgrades.</p>
        <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={(e) => form(e, (f) => ({ action: "adjust", customer: f.get("customer"), credits: Number(f.get("credits")), reason: f.get("reason") }))}>
          <input name="customer" placeholder="Customer email or id" required className={field} />
          <input name="credits" placeholder="± credits (e.g. 1.5)" required inputMode="decimal" className={`${field} w-40`} />
          <input name="reason" placeholder="Reason" required className={field} />
          <button type="submit" disabled={busy} className={btn}>Adjust</button>
        </form>
      </section>

      <section aria-labelledby="claude-transcriber" className="frame bg-surface p-5">
        <h2 id="claude-transcriber" className="font-medium">Transcription sandbox</h2>
        <p className="mt-1 text-sm text-muted">
          Footage is transcribed in a Vercel Sandbox with faster-whisper (small; medium for Arabic). Preparing saves a sandbox with both models
          installed, so jobs start at once instead of installing first (about 20 s). Takes under a minute; run it again after changing the transcriber.
        </p>
        <button type="button" disabled={busy} onClick={() => void post({ action: "prepare_transcriber" })} className={`${btn} mt-3`}>Prepare transcriber</button>
      </section>

      <section aria-labelledby="claude-renderer" className="frame bg-surface p-5">
        <h2 id="claude-renderer" className="font-medium">Render sandbox</h2>
        <p className="mt-1 text-sm text-muted">
          Plans are rendered in a Vercel Sandbox (ffmpeg cuts, Remotion draws). Preparing saves a sandbox with Chrome, Remotion, ffmpeg and the
          composition bundle installed, so renders start at once instead of installing first (a few minutes). Run it again after changing the renderer.
        </p>
        <button type="button" disabled={busy} onClick={() => void post({ action: "prepare_renderer" })} className={`${btn} mt-3`}>Prepare renderer</button>
      </section>

      <section aria-labelledby="claude-open" className="frame bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="claude-open" className="font-medium">Queued and running · {overview.open.length}</h2>
          <button type="button" disabled={busy || g.mode !== "normal"} onClick={() => void post({ action: "run_queue" })} className={btn}>Start queued jobs</button>
        </div>
        {overview.open.length === 0 ? <p className="mt-2 text-sm text-muted">Nothing queued or running.</p> : (
          <ul className="mt-3 border-t border-line text-sm">
            {overview.open.map((j) => {
              const stuck = j.stuck;
              return (
                <li key={j.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-2.5">
                  <span className="font-mono text-xs text-muted">{j.status}{j.transcript_status === "pending" ? " · transcribing" : ""}{stuck ? " · stuck?" : ""}</span>
                  <span>{j.email ?? "—"}</span>
                  <span className="text-ink-2">{j.kind} · {j.job_type} · {j.model}</span>
                  <span className="text-muted">worst case {usd(j.est_cost_usd, 4)} · {j.credits_tenths / 10} cr</span>
                  {j.status === "queued" && <button type="button" disabled={busy} className={btn} onClick={() => { const r = prompt("Reason for cancelling (credits are returned):"); if (r) void post({ action: "cancel_job", jobId: j.id, reason: r }); }}>Cancel &amp; refund…</button>}
                  {stuck && <button type="button" disabled={busy} className={btn} onClick={() => { const r = prompt("This books the job at its worst-case cost and refunds the customer. Reason:"); if (r) void post({ action: "fail_stuck", jobId: j.id, reason: r }); }}>Close as failed…</button>}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="claude-usage" className="frame bg-surface p-5">
        <h2 id="claude-usage" className="font-medium">This month by model</h2>
        {overview.by_model.length === 0 ? <p className="mt-2 text-sm text-muted">No calls yet this month.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted"><tr><th className="py-1.5 pr-4 font-normal">Model</th><th className="pr-4 font-normal">Jobs</th><th className="pr-4 font-normal">Cost</th><th className="pr-4 font-normal">Input</th><th className="pr-4 font-normal">Cache read</th><th className="pr-4 font-normal">Cache write</th><th className="pr-4 font-normal">Cache hit</th><th className="font-normal">Output</th></tr></thead>
              <tbody>
                {overview.by_model.map((m) => (
                  <tr key={m.model} className="border-t border-line"><td className="py-1.5 pr-4 font-mono text-xs">{m.model}</td><td className="pr-4">{m.jobs}</td><td className="pr-4">{usd(m.cost_usd, 4)}</td><td className="pr-4">{m.input_tokens}</td><td className="pr-4">{m.cache_read_input_tokens}</td><td className="pr-4">{m.cache_creation_input_tokens}</td><td className="pr-4">{hitRatio(m.input_tokens, m.cache_read_input_tokens, m.cache_creation_input_tokens)}</td><td>{m.output_tokens}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <h3 className="mt-6 text-sm font-medium">Recent calls (claude_usage)</h3>
        {overview.recent.length === 0 ? <p className="mt-2 text-sm text-muted">None yet.</p> : (
          <ul className="mt-2 border-t border-line text-xs">
            {overview.recent.map((u) => (
              <li key={u.job_id} className="flex flex-wrap gap-x-4 gap-y-1 border-b border-line py-2">
                <span className="font-mono text-muted">{new Date(u.created_at).toISOString().replace("T", " ").slice(0, 16)}</span>
                <span>{u.email ?? "—"}</span>
                <span className="text-ink-2">{u.kind} · {u.job_type} · {u.model}</span>
                <span>{u.outcome}</span>
                <span className="text-muted">in {u.input_tokens} · cache r/w {u.cache_read_input_tokens}/{u.cache_creation_input_tokens} ({hitRatio(u.input_tokens, u.cache_read_input_tokens, u.cache_creation_input_tokens)} hit) · out {u.output_tokens}</span>
                <span>{usd(u.cost_usd, 4)}{u.cost_estimated ? " (worst case booked)" : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
