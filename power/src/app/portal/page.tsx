import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Download, Film, Image as ImageIcon, Link2 } from "lucide-react";
import { getUser, isStaff } from "@/lib/server/auth";
import { clientDashboard } from "@/lib/server/portal-data";
import { formatPrice, getPackage } from "@/lib/catalog";
import { AGREEMENT_LABEL, PAYMENT_LABEL, PUBLISHING_LABEL, type PublishingStatus } from "@/lib/portal";
import { PortalShell } from "@/components/portal/Shell";
import { Chip, Empty, Meter, Panel, fmtDate } from "@/components/portal/ui";
import { StageTrack } from "@/components/portal/StageTrack";
import { SupportForm } from "@/components/portal/SupportForm";
import { formatBytes, formatTimecode, revisionWhen } from "@/lib/uploads";

export const metadata: Metadata = { title: "Client portal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/portal");
  if (isStaff(user)) redirect("/admin");
  const { projects, deliverables, revisions, assets, orders } = await clientDashboard(user);
  // BOOSTER is only for clients with a client code: a website account on its own doesn't open it.
  if (projects.length === 0) redirect("/login?mode=code");

  const released = deliverables.filter((d) => d.released);
  const awaiting = released.filter((d) => d.stage === "delivered" && !d.client_approved_at);
  const inProgress = deliverables.filter((d) => !d.released || d.stage === "revision_requested");
  const footage = assets.filter((a) => a.kind === "footage");
  const refs = assets.filter((a) => a.kind !== "footage");
  const projectTitle = new Map(projects.map((p) => [p.id, p.title]));

  return (
    <PortalShell user={user}>
      <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Client portal</p>
          <h1 className="display mt-3 text-[44px] sm:text-[60px]">
            Hello, <span className="font-bold">{user.name.split(" ")[0]}</span>.
          </h1>
          <p className="mt-3 max-w-xl text-[15px] text-stone">Everything in production for you — uploads, progress, deliveries and billing — in one place.</p>
        </div>
        <div className="flex gap-3">
          <SummaryPill n={awaiting.length} label="awaiting your feedback" hot={awaiting.length > 0} />
          <SummaryPill n={inProgress.length} label="in production" />
        </div>
      </div>

      {projects.length === 0 ? (
        <Panel title="No active projects yet">
          <p className="text-[14px] text-stone">Choose a plan to get started. The moment your payment clears, your private BOOSTER workspace appears here — and we email you your client code and invoice.</p>
          <Link href="/#pricing" className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[13px] font-medium text-white">
            Find your plan <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Panel>
      ) : (
        <section aria-labelledby="projects-h" className="mb-8">
          <h2 id="projects-h" className="sr-only">Active projects</h2>
          <div className="grid gap-4 lg:grid-cols-2">
            {projects.map((p) => {
              const pkg = getPackage(p.package_id);
              const ds = deliverables.filter((d) => d.project_id === p.id);
              return (
                <Link key={p.id} href={`/portal/projects/${p.id}`} className="group relative overflow-hidden rounded-[28px] bg-ink p-6 text-white transition hover:-translate-y-0.5 sm:p-7">
                  <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-crimson/40 blur-[90px] transition group-hover:bg-crimson/55" />
                  <div className="relative">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/50">
                          {p.category === "long" ? "Long-form" : "Short-form"} · {p.package_name}
                        </p>
                        <h3 className="mt-2 text-[22px] font-semibold leading-tight tracking-[-0.03em]">{p.title}</h3>
                      </div>
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/10 transition group-hover:bg-white group-hover:text-ink">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                    <div className="mt-6 grid gap-5 sm:grid-cols-2">
                      <div className="[&_.text-stone]:text-white/55 [&_.text-char]:text-white/70 [&_.text-ink]:text-white [&_.bg-mist]:bg-white/10">
                        <Meter used={p.videos_used} total={p.videos_total} label="Videos delivered" />
                      </div>
                      <div className="text-[12px] text-white/60">
                        <p>{ds.filter((d) => !d.released).length} in production · {ds.filter((d) => d.released).length} delivered</p>
                        {pkg?.managedPosting && <p className="mt-1">Publishing: {PUBLISHING_LABEL[p.publishing_status as PublishingStatus] ?? p.publishing_status}</p>}
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Panel eyebrow="Needs you" title="Videos awaiting feedback">
            {awaiting.length ? (
              <ul className="divide-y divide-line/70">
                {awaiting.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium">{d.title}</p>
                      <p className="text-[12px] text-stone">{projectTitle.get(d.project_id)} · released {fmtDate(d.updated_at)}</p>
                    </div>
                    <Link href={`/portal/projects/${d.project_id}#deliveries`} className="inline-flex h-9 shrink-0 items-center rounded-full bg-crimson px-4 text-[12px] font-medium text-white">
                      Review
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing waiting on you right now.</Empty>
            )}
          </Panel>

          <Panel eyebrow="Live" title="Production progress">
            {inProgress.length ? (
              <ul className="space-y-4">
                {inProgress.map((d) => (
                  <li key={d.id}>
                    <div className="mb-2 flex items-baseline justify-between gap-3">
                      <p className="truncate text-[14px] font-medium">{d.title}</p>
                      <span className="shrink-0 text-[11px] text-stone">{projectTitle.get(d.project_id)}</span>
                    </div>
                    <StageTrack stage={d.stage} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No videos in production. Upload footage in your workspace to start.</Empty>
            )}
          </Panel>

          <Panel eyebrow="Library" title="Completed videos">
            {released.length ? (
              <ul className="divide-y divide-line/70">
                {released.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium">{d.title}</p>
                      <p className="text-[12px] text-stone">
                        {d.client_approved_at ? "Approved" : d.stage === "revision_requested" ? "Revision in progress" : "Delivered"} · {fmtDate(d.updated_at)}
                        {d.simulated && " · sample data"}
                      </p>
                    </div>
                    {d.asset_id && d.asset_status === "ready" ? (
                      <a href={`/api/assets/${d.asset_id}/download`} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-paper px-3.5 text-[12px] font-medium hover:bg-mist">
                        <Download className="h-3.5 w-3.5" /> Download
                      </a>
                    ) : (
                      <span className="text-[11px] text-stone">No file attached</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Completed videos will appear here once released.</Empty>
            )}
          </Panel>

          <Panel eyebrow="History" title="Your revision requests">
            {revisions.length ? (
              <ul className="space-y-3">
                {revisions.map((r) => (
                  <li key={r.id} className="flex gap-3 text-[13px]">
                    <span className="h-6 shrink-0 rounded-full bg-mist px-2 font-mono text-[11px] leading-6">{revisionWhen(r)}</span>
                    <div className="min-w-0">
                      <p>{r.body}</p>
                      <p className="mt-0.5 text-[11px] text-stone">
                        {r.deliverable_title} · {fmtDate(r.created_at)} · {r.status === "resolved" ? "Resolved" : "Open"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No revision requests yet.</Empty>
            )}
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel eyebrow="Assets" title="Uploads">
            <div className="mb-4 grid grid-cols-2 gap-2">
              <MiniStat icon={<Film className="h-4 w-4" />} n={footage.length} label="Footage files" />
              <MiniStat icon={<ImageIcon className="h-4 w-4" />} n={refs.length} label="References" />
            </div>
            {assets.length ? (
              <ul className="space-y-2">
                {assets.slice(0, 6).map((a) => (
                  <li key={a.id} className="flex items-center gap-2 text-[12px]">
                    {a.kind === "link" ? <Link2 className="h-3.5 w-3.5 text-stone" /> : a.kind === "footage" ? <Film className="h-3.5 w-3.5 text-stone" /> : <ImageIcon className="h-3.5 w-3.5 text-stone" />}
                    <span className="min-w-0 flex-1 truncate">{a.filename}</span>
                    <span className="shrink-0 font-mono text-stone">{a.kind === "link" ? "link" : a.status === "ready" ? formatBytes(a.size_bytes) : a.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No uploads yet.</Empty>
            )}
          </Panel>

          <Panel eyebrow="Billing" title="Invoices & agreements">
            {orders.length ? (
              <ul className="space-y-3">
                {orders.map((o) => {
                  const pay = PAYMENT_LABEL[o.payment_status] ?? { label: o.payment_status, tone: "neutral" as const };
                  const agr = AGREEMENT_LABEL[o.agreement_status] ?? { label: o.agreement_status, tone: "neutral" as const };
                  return (
                    <li key={o.id} className="rounded-2xl bg-paper p-3.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-[13px] font-medium">
                          {o.category === "long" ? "Long-form " : o.category === "short" ? "Short-form " : ""}{o.package_name}
                        </p>
                        <p className="font-mono text-[13px] font-semibold">{formatPrice(o.amount_egp)}</p>
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-stone">
                        #{o.id.slice(-8).toUpperCase()} · {fmtDate(o.created_at)}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Chip tone={pay.tone}>{pay.label}</Chip>
                        <Chip tone={agr.tone}>{agr.label}</Chip>
                        {(o.payment_status === "paid" || o.payment_status === "demo_paid") && (
                          <Link href={`/invoice/${o.id}`} className="ml-auto text-[12px] font-medium text-crimson underline underline-offset-2">
                            Invoice
                          </Link>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>No invoices yet.</Empty>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-stone">Every paid order comes with an invoice, also emailed to you.</p>
          </Panel>

          <Panel eyebrow="Support" title="Talk to the team">
            <SupportForm projectId={projects[0]?.id} />
          </Panel>
        </div>
      </div>
    </PortalShell>
  );
}

function SummaryPill({ n, label, hot }: { n: number; label: string; hot?: boolean }) {
  return (
    <div className={`rounded-[20px] px-4 py-3 ${hot ? "bg-crimson text-white" : "bg-white hairline"}`}>
      <p className="text-[26px] font-semibold leading-none tracking-[-0.04em]">{n}</p>
      <p className={`mt-1 text-[11px] ${hot ? "text-white/80" : "text-stone"}`}>{label}</p>
    </div>
  );
}

function MiniStat({ icon, n, label }: { icon: React.ReactNode; n: number; label: string }) {
  return (
    <div className="rounded-2xl bg-paper p-3">
      <span className="text-stone">{icon}</span>
      <p className="mt-2 text-[20px] font-semibold leading-none tracking-[-0.03em]">{n}</p>
      <p className="mt-1 text-[11px] text-stone">{label}</p>
    </div>
  );
}
