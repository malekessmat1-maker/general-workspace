import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getAccount } from "@/lib/account";
import { getBoxLauncher } from "@/lib/box";
import { claudeRpc } from "@/lib/claude/server";
import { epochAdminStatus } from "@/lib/epoch/server";
import { recentDays } from "@/lib/ops/metrics";
import { STEPS, THRESHOLDS, summarize, type Step } from "@/lib/ops/metrics-core";

export const metadata: Metadata = { title: "Admin · Status", robots: { index: false } };
export const dynamic = "force-dynamic";

type OpenJob = { id: string; status: string; created_at: string; started_at: string | null; stuck: boolean; transcript_status?: string | null };

const secs = (ms: number | null | undefined) => (ms === null || ms === undefined ? "—" : ms < 10_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.round(ms / 1000)} s`);
const LABEL: Record<Step, string> = { upload: "Upload", transcribe: "Transcribe", plan: "Plan", render: "Render", edit: "Whole edit (submit → plan)" };

async function boxUsage() {
  try {
    const launcher = getBoxLauncher();
    return launcher.usage ? await launcher.usage() : null;
  } catch {
    return null;
  }
}

/** The edit pipeline at a glance: volume, speed per step, failures, stuck jobs, Era Box spend and engine health. */
export default async function AdminStatusPage() {
  const account = await getAccount();
  if (!account?.isAdmin) notFound();
  const [days, overview, epoch, box] = await Promise.all([
    recentDays(7),
    claudeRpc<{ open: OpenJob[] }>("server_claude_admin_overview", { p_limit: 20 }).catch(() => null),
    epochAdminStatus().catch(() => null),
    boxUsage(),
  ]);
  const stats = days.map(summarize);
  const today = stats[0];
  const week = summarize({ day: "7 days", events: days.flatMap((d) => d.events), alerts: {} });
  const open = overview?.open ?? [];
  const stuck = open.filter((j) => j.stuck);

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Admin</Eyebrow>
      <h1 className="t-h1 mt-5">Status</h1>
      <p className="t-lead mt-4">
        Edits, speed and failures over the last 7 days (UTC).{" "}
        <Link href="/admin" className="underline">Back to admin</Link>
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-4">
        <Card title="Edits today" value={String(today.edits)} note={today.failedEdits ? `${today.failedEdits} failed` : "none failed"} />
        <Card title="Edits, 7 days" value={String(week.edits)} note={week.failedEdits ? `${week.failedEdits} failed` : "none failed"} />
        <Card title="Stuck jobs" value={String(stuck.length)} note={`${open.length} open`} />
        <Card title="Era Box spend" value={box ? `$${box.usd.toFixed(2)}` : "—"} note={box ? `${box.month} · budget $${box.budget_usd.toFixed(0)}` : "not reported"} />
      </div>

      <section className="mt-10">
        <h2 className="t-h3">Speed per step (successful runs)</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 pr-4">Step</th>
                <th className="py-2 pr-4">Today avg</th>
                <th className="py-2 pr-4">Today p90</th>
                <th className="py-2 pr-4">7-day avg</th>
                <th className="py-2 pr-4">7-day p90</th>
                <th className="py-2 pr-4">Runs / failed (7 days)</th>
                <th className="py-2 pr-4">Alert above</th>
              </tr>
            </thead>
            <tbody>
              {STEPS.map((step) => {
                const t = today.steps.find((s) => s.step === step);
                const w = week.steps.find((s) => s.step === step);
                const limit = THRESHOLDS[step];
                return (
                  <tr key={step} className="border-t border-line">
                    <td className="py-2 pr-4">{LABEL[step]}</td>
                    <td className="py-2 pr-4">{secs(t?.avgMs)}</td>
                    <td className="py-2 pr-4">{secs(t?.p90Ms)}</td>
                    <td className="py-2 pr-4">{secs(w?.avgMs)}</td>
                    <td className="py-2 pr-4">{secs(w?.p90Ms)}</td>
                    <td className="py-2 pr-4">{w?.count ?? 0} / {w?.failed ?? 0}</td>
                    <td className="py-2 pr-4">{limit ? secs(limit) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="t-h3">Edits per day</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 pr-4">Day</th>
                <th className="py-2 pr-4">Edits</th>
                <th className="py-2 pr-4">Failed</th>
                <th className="py-2 pr-4">Avg whole edit</th>
                <th className="py-2 pr-4">Avg render</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="py-2 pr-4">{d.day}</td>
                  <td className="py-2 pr-4">{d.edits}</td>
                  <td className="py-2 pr-4">{d.failedEdits}</td>
                  <td className="py-2 pr-4">{secs(d.steps.find((s) => s.step === "edit")?.avgMs)}</td>
                  <td className="py-2 pr-4">{secs(d.steps.find((s) => s.step === "render")?.avgMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="t-h3">Recent failures</h2>
        {week.failures.length ? (
          <ul className="mt-4 space-y-2 text-sm">
            {week.failures.slice(0, 30).map((f, i) => (
              <li key={`${f.job}-${i}`} className="frame bg-surface p-3">
                <span className="text-muted">{f.at.replace("T", " ").slice(0, 19)}</span> · {LABEL[f.step]} · job {f.job}
                {f.error ? <div className="mt-1">{f.error}</div> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">No failures in the last 7 days.</p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="t-h3">Stuck jobs</h2>
        {stuck.length ? (
          <ul className="mt-4 space-y-2 text-sm">
            {stuck.map((j) => (
              <li key={j.id} className="frame bg-surface p-3">
                job {j.id} · {j.status}
                {j.transcript_status ? ` · transcript ${j.transcript_status}` : ""} · started {j.started_at?.replace("T", " ").slice(0, 19) ?? "—"}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-muted">None. A job still running 50 minutes after it started is closed and refunded automatically.</p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="t-h3">Editing engine</h2>
        <p className="mt-4 text-sm">
          {epoch?.configured ? `Mode ${epoch.mode} · ${epoch.healthy ? "healthy" : "not answering"}` : "Not configured."}
        </p>
        {epoch?.configured && (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <Card
              title="Training examples collected"
              value={epoch.training?.era ? String(epoch.training.era.training_examples) : "—"}
              note={epoch.training?.era ? `kept ${epoch.training.era.outcomes.kept ?? 0} · changed ${epoch.training.era.outcomes.changed ?? 0} · abandoned ${epoch.training.era.outcomes.abandoned ?? 0}` : "not reported"}
            />
            <Card
              title="Edits being followed"
              value={epoch.training?.era ? String(epoch.training.era.usable_exports) : "—"}
              note={epoch.training?.era ? `${epoch.training.era.users} customers · ${epoch.training.era.claude_exports} left out (other planner)` : "not reported"}
            />
            <Card
              title="Exported-draft examples"
              value={epoch.training ? String(epoch.training.examples) : "—"}
              note="edits of the engine's drafts, as exported"
            />
          </div>
        )}
      </section>
    </div>
  );
}

function Card({ title, value, note }: { title: string; value: string; note: string }) {
  return (
    <div className="frame bg-surface p-5">
      <div className="text-sm text-muted">{title}</div>
      <div className="mt-2 text-3xl font-semibold">{value}</div>
      <div className="mt-1 text-sm text-muted">{note}</div>
    </div>
  );
}
