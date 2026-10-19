import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Sparkles, Upload } from "lucide-react";
import { AdminBilling, type AdminOverview } from "@/components/account/AdminBilling";
import { AdminStatus } from "@/components/account/AdminStatus";
import { AdminVideoJob } from "@/components/account/AdminVideoJob";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { getLook } from "@/content/looks";
import { getAccount } from "@/lib/account";
import { briefSchema, briefSummary } from "@/lib/brief";
import { retentionSchema, retentionSummary } from "@/lib/retention";
import { formatBytes } from "@/lib/storage/config";
import { formatDate, formatDuration } from "@/lib/format";
import { billingPlans, billingReady } from "@/lib/billing/server";
import { cappedRiskConfig } from "@/lib/billing/capabilities";
import { serverRpc, supabaseServer } from "@/lib/supabase/server";
import { providerHealth } from "@/lib/video/config";
import { attentionJobs } from "@/lib/video/supabase-store";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

type Row = {
  ref: string; mode: string; title: string; prompt: string; look_id: string | null; aspect: string; duration_seconds: number;
  credits: number; priority: boolean; status: string; delivery_url: string | null; created_at: string;
  files: { key: string; name: string; size: number }[]; brief: unknown; profiles: { email: string } | null;
};

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const account = await getAccount();
  if (!account?.isAdmin) notFound();
  const { status } = await searchParams;
  const supabase = await supabaseServer();
  let query = supabase
    .from("projects")
    .select("ref, mode, title, prompt, look_id, aspect, duration_seconds, credits, priority, status, delivery_url, created_at, files, brief, profiles(email)")
    .is("deleted_at", null)
    .order("priority", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(200);
  if (typeof status === "string" && status) query = query.eq("status", status);
  else query = query.in("status", ["queued", "in_production"]);
  const { data } = await query;
  let rows = (data ?? []) as unknown as Row[];
  // Chat videos made on plan credits aren't manual work: they're followed in Billing below.
  if (!(typeof status === "string" && status) && rows.length) {
    const chat = await serverRpc<{ ref: string }[]>("server_billing_project_refs", { p_refs: rows.map((r) => r.ref) }).catch(() => []);
    const skip = new Set((chat ?? []).map((c) => c.ref));
    rows = rows.filter((r) => !skip.has(r.ref));
  }
  const { count: users } = await supabase.from("profiles").select("id", { count: "exact", head: true });
  const health = providerHealth();
  const attention = health.mode !== "off" ? await attentionJobs().catch(() => null) : [];
  const ledger = await billingReady();
  const overview = ledger ? await serverRpc<AdminOverview>("server_billing_admin_overview", { p_limit: 100 }).catch(() => null) : null;
  const capped = cappedRiskConfig(process.env);
  const motionvidToday = ledger ? await serverRpc<{ committed: number; day: string }>("server_billing_provider_today", { p_provider: "motionvid" }).catch(() => null) : null;
  const plans = billingPlans();

  return (
    <div className="container-era pb-24 pt-10 md:pt-14">
      <Eyebrow>Admin</Eyebrow>
      <h1 className="t-h1 mt-5">Production queue</h1>
      <p className="t-lead mt-4">
        {rows.length} project{rows.length === 1 ? "" : "s"} shown · {users ?? 0} accounts. Priority jobs are listed first.{" "}
        <a href="/admin/claude" className="underline">Claude spend and credits</a>
      </p>
      <section aria-labelledby="video-provider" className="frame mt-8 bg-surface p-5">
        <h2 id="video-provider" className="font-medium">Instant generation · {health.mode === "off" ? "off" : health.mode}{health.acceptingNewJobs ? " · live" : health.ready ? " · following existing jobs only (new jobs blocked)" : ""}{health.webhooks ? " · webhooks on" : ""}</h2>
        {health.problems.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-ink-2">
            {health.problems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        {attention === null && <p className="mt-3 text-sm text-danger">Couldn’t load video jobs — has the video jobs migration been applied?</p>}
        {attention && attention.length > 0 && (
          <ul className="mt-4 border-t border-line">
            {attention.map((j) => (
              <li key={j.id} className="grid gap-2 border-b border-line py-3 text-sm md:grid-cols-12 md:items-center">
                <span className="font-mono text-xs text-muted md:col-span-3">{j.projectRef} v{j.version} · {j.status}</span>
                <span className="truncate md:col-span-4">{j.prompt}</span>
                <span className="font-mono text-xs text-muted md:col-span-2">{j.providerJobId ? `${j.provider}: ${j.providerJobId}` : "not sent / unknown"}</span>
                <span className="md:col-span-3"><AdminVideoJob id={j.id} canResubmit={j.status === "needs_attention" && !j.providerJobId} /></span>
              </li>
            ))}
          </ul>
        )}
        {attention && attention.length === 0 && health.mode !== "off" && <p className="mt-2 text-sm text-muted">No video jobs need attention.</p>}
      </section>

      <section aria-labelledby="billing-admin" className="frame mt-8 bg-surface p-5">
        <h2 id="billing-admin" className="font-medium">Billing · {ledger ? "ledger installed" : "ledger not installed (migration not applied)"}</h2>
        <p className="mt-1 text-sm text-ink-2">
          Plans ready to sell: {plans.filter((p) => p.ready).map((p) => p.name).join(", ") || "none"}.{" "}
          {plans.some((p) => !p.ready) && <>Missing: {plans.filter((p) => !p.ready).map((p) => `${p.name} (${p.missing.join(", ")})`).join("; ")}.</>}
        </p>
        <p className="mt-2 text-sm text-ink-2">
          Motionvid capped risk: {capped.on ? `on · estimate + ${capped.marginPercent}% set aside · daily limit ${capped.dailyLimit} credits${motionvidToday ? ` · ${motionvidToday.committed} committed today (UTC)` : ""}` : `off (${capped.reason})`}
        </p>
        <div className="mt-4">{overview ? <AdminBilling overview={overview} /> : <p className="text-sm text-muted">Operator tools appear once the billing migration is applied. See docs/billing/operator-guide.md.</p>}</div>
      </section>

      <nav aria-label="Filter" className="mt-8 flex flex-wrap gap-2 text-sm">
        {[["", "Open"], ["queued", "Queued"], ["in_production", "In production"], ["delivered", "Delivered"], ["cancelled", "Cancelled"]].map(([v, l]) => (
          <a key={v} href={v ? `/admin?status=${v}` : "/admin"} aria-current={(status ?? "") === v ? "page" : undefined} className="rounded-full border border-line px-3.5 py-2 aria-[current=page]:bg-ink aria-[current=page]:text-bg">
            {l}
          </a>
        ))}
      </nav>
      <ul className="mt-8 border-t border-line-strong">
        {rows.map((p) => (
          <li key={p.ref} className="grid gap-4 border-b border-line py-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">
                {p.mode === "generate" ? <Sparkles className="size-3.5" aria-hidden /> : <Upload className="size-3.5" aria-hidden />}
                {p.ref} · {formatDate(p.created_at)} · {p.profiles?.email}
                {p.priority && <span className="rounded-full bg-accent px-2 py-0.5 text-on-accent">PRIORITY</span>}
              </p>
              <h2 className="mt-1.5 text-lg font-medium">{p.title}</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-ink-2">{p.prompt}</p>
              <p className="mt-2 text-sm text-muted">
                {p.mode === "generate" ? "Generate" : "Edit"} · {getLook(p.look_id)?.name ?? "Custom"} · {p.aspect} · {formatDuration(p.duration_seconds)} · {p.credits} cr
              </p>
              {p.files?.length > 0 && (
                <ul className="mt-3 space-y-1 text-sm">
                  {p.files.map((f) => (
                    <li key={f.key}>
                      <a className="underline underline-offset-4" href={`/api/files?project=${p.ref}&key=${encodeURIComponent(f.key)}`}>{f.name}</a>{" "}
                      <span className="text-muted">({formatBytes(f.size)})</span>
                    </li>
                  ))}
                </ul>
              )}
              {p.brief != null && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer text-muted">Style brief & plan</summary>
                  <RetentionText brief={p.brief} />
                  <BriefText brief={p.brief} />
                  <pre className="mt-2 overflow-x-auto rounded bg-surface p-3 font-mono text-xs">{JSON.stringify(p.brief, null, 2)}</pre>
                </details>
              )}
            </div>
            <div className="lg:col-span-4 lg:col-start-9">
              <AdminStatus projectRef={p.ref} status={p.status} deliveryUrl={p.delivery_url} />
            </div>
          </li>
        ))}
        {rows.length === 0 && <li className="py-10 text-muted">Nothing here.</li>}
      </ul>
    </div>
  );
}

/** Editor-readable brief (old single-type briefs are upgraded on parse). */
function RetentionText({ brief }: { brief: unknown }) {
  const raw = brief && typeof brief === "object" ? (brief as { retention?: unknown }).retention : undefined;
  const parsed = raw === undefined ? null : retentionSchema.safeParse(raw);
  if (!parsed?.success) return null;
  return <p className="mt-2 whitespace-pre-line rounded border-l-2 border-accent bg-surface p-3 text-sm">{retentionSummary(parsed.data)}</p>;
}

function BriefText({ brief }: { brief: unknown }) {
  const parsed = briefSchema.safeParse(brief);
  if (!parsed.success) return null;
  return <p className="mt-2 whitespace-pre-line rounded bg-surface p-3 text-sm">{briefSummary(parsed.data)}</p>;
}
