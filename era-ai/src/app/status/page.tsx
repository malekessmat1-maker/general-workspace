import type { Metadata } from "next";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { onConvex } from "@/lib/backend";
import { currentChecks, SERVICE_LABEL, statusHistory, type ServiceId, type State } from "@/lib/status/checks";

export const metadata: Metadata = { title: "System status", description: "Live status of Era AI’s rendering, editing, voiceovers and uploads, with the last 90 days of incidents." };
export const dynamic = "force-dynamic";

const DAYS = 90;
/** Monitoring started this day: earlier days have no data and are shown as such, not as uptime. */
const SINCE = Date.UTC(2026, 10, 22);
const TONE: Record<State, { dot: string; label: string }> = {
  operational: { dot: "bg-[#16a34a]", label: "Operational" },
  degraded: { dot: "bg-[#f59e0b]", label: "Degraded" },
  down: { dot: "bg-[#dc2626]", label: "Down" },
};
const ORDER: ServiceId[] = ["render", "planning", "voice", "uploads"];

type Incident = { service: ServiceId; state: "degraded" | "down"; summary: string; started_at: string; resolved_at: string | null };

/** The worst state each of the last 90 days had, from the incident history (oldest first). */
function dayBars(service: ServiceId, incidents: Incident[]): ("ok" | "degraded" | "down" | "none")[] {
  const out: ("ok" | "degraded" | "down" | "none")[] = [];
  const now = Date.now();
  for (let i = DAYS - 1; i >= 0; i--) {
    const start = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate()) - i * 86_400_000;
    const end = start + 86_400_000;
    if (end <= SINCE) {
      out.push("none");
      continue;
    }
    let worst: "ok" | "degraded" | "down" = "ok";
    for (const inc of incidents) {
      if (inc.service !== service) continue;
      const s = Date.parse(inc.started_at);
      const e = inc.resolved_at ? Date.parse(inc.resolved_at) : now;
      if (s < end && e > start) worst = inc.state === "down" ? "down" : worst === "down" ? "down" : "degraded";
    }
    out.push(worst);
  }
  return out;
}

function uptime(service: ServiceId, incidents: Incident[]): string {
  const now = Date.now();
  const window = Math.max(3_600_000, Math.min(DAYS * 86_400_000, now - SINCE));
  let down = 0;
  for (const inc of incidents) {
    if (inc.service !== service || inc.state !== "down") continue;
    const s = Math.max(Date.parse(inc.started_at), now - window);
    const e = inc.resolved_at ? Date.parse(inc.resolved_at) : now;
    if (e > s) down += e - s;
  }
  return `${(100 * (1 - down / window)).toFixed(2)}%`;
}

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) + " UTC";
function lasted(a: string, b: string | null): string {
  const ms = (b ? Date.parse(b) : Date.now()) - Date.parse(a);
  const m = Math.max(1, Math.round(ms / 60_000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

/** Live checks of every service (refreshed every minute) and the incident history. */
export default async function StatusPage() {
  const [checks, history] = await Promise.all([currentChecks(), onConvex() ? statusHistory() : Promise.resolve(null)]);
  const incidents = (history?.incidents ?? []) as Incident[];
  const overall: State = checks.some((c) => c.state === "down") ? "down" : checks.some((c) => c.state === "degraded") ? "degraded" : "operational";
  const headline = overall === "operational" ? "All systems operational" : overall === "degraded" ? "Some systems are slower than usual" : "Some systems are down";
  const byId = new Map(checks.map((c) => [c.service, c]));

  return (
    <div className="container-era max-w-3xl pb-20 pt-10 md:pt-14">
      <Eyebrow>Status</Eyebrow>
      <h1 className="t-h1 mt-4">System status</h1>
      <div className="mt-8 flex items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
        <span className={`size-3 rounded-full ${TONE[overall].dot}`} aria-hidden />
        <p className="font-medium">{headline}</p>
        <p className="ms-auto text-xs text-muted">Checked {when(new Date().toISOString())}</p>
      </div>

      <ul className="mt-6 divide-y divide-line rounded-2xl border border-line">
        {ORDER.map((id) => {
          const c = byId.get(id);
          const state = c?.state ?? "operational";
          const bars = dayBars(id, incidents);
          return (
            <li key={id} className="px-5 py-4">
              <div className="flex items-center gap-3">
                <span className={`size-2.5 rounded-full ${TONE[state].dot}`} aria-hidden />
                <p className="font-medium">{SERVICE_LABEL[id]}</p>
                <p className="ms-auto text-sm text-muted">{TONE[state].label}{c?.latency_ms != null ? ` · ${c.latency_ms} ms` : ""}</p>
              </div>
              <div className="mt-3 flex h-7 gap-[2px]" role="img" aria-label={`${SERVICE_LABEL[id]}, last ${DAYS} days: ${uptime(id, incidents)} uptime`}>
                {bars.map((b, i) => (
                  <span key={i} title={b === "none" ? "No data (before monitoring began)" : undefined}
                    className={`flex-1 rounded-[2px] ${b === "none" ? "bg-line" : b === "ok" ? "bg-[#16a34a]/70" : b === "degraded" ? "bg-[#f59e0b]" : "bg-[#dc2626]"}`} />
                ))}
              </div>
              <p className="mt-1.5 flex justify-between text-xs text-muted"><span>{DAYS} days ago</span><span>{uptime(id, incidents)} uptime since monitoring began</span><span>Today</span></p>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-12 font-display text-xl font-semibold tracking-tight">Incidents</h2>
      {incidents.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No incidents in the last {DAYS} days.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {incidents.slice(0, 50).map((inc, i) => (
            <li key={i} className="rounded-xl border border-line px-4 py-3">
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`size-2 rounded-full ${TONE[inc.state].dot}`} aria-hidden />
                <span className="font-medium">{SERVICE_LABEL[inc.service] ?? inc.service} {inc.state === "down" ? "unavailable" : "degraded"}</span>
                <span className="text-muted">{inc.resolved_at ? `Resolved · lasted ${lasted(inc.started_at, inc.resolved_at)}` : `Ongoing · ${lasted(inc.started_at, null)} so far`}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{inc.summary}</p>
              <p className="mt-1 text-xs text-muted">Started {when(inc.started_at)}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-10 text-sm text-muted">Every service is checked every few minutes with a real request. Questions? <a className="underline" href="/support">Contact support</a>.</p>
    </div>
  );
}
