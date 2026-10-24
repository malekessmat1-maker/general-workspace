import type { Metadata } from "next";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getUser, isStaff, AuthError } from "@/lib/server/auth";
import { projectWorkspace } from "@/lib/server/portal-data";
import { maxUploadBytes, storageMode } from "@/lib/server/storage";
import { pipelineConnected } from "@/lib/server/boost";
import { getPackage } from "@/lib/catalog";
import { AGREEMENT_LABEL, PAYMENT_LABEL, PUBLISHING_LABEL, stageLabel, type PublishingStatus } from "@/lib/portal";
import { PortalShell } from "@/components/portal/Shell";
import { Chip, Empty, Meter, Panel, fmtDate } from "@/components/portal/ui";
import { StageTrack } from "@/components/portal/StageTrack";
import { Uploader } from "@/components/portal/Uploader";
import { FileBrowser } from "@/components/portal/FileBrowser";
import { LinkForm } from "@/components/portal/LinkForm";
import { TextSave } from "@/components/portal/TextSave";
import { DeliverableReview } from "@/components/portal/DeliverableReview";
import { SupportForm } from "@/components/portal/SupportForm";

export const metadata: Metadata = { title: "Project workspace", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) redirect(`/login?next=/portal/projects/${encodeURIComponent(id)}`);

  let data;
  try {
    data = await projectWorkspace(user, id);
  } catch (e) {
    if (e instanceof AuthError) notFound();
    throw e;
  }
  const { project, order, assets, deliverables, revisions, events } = data;
  const pkg = getPackage(order?.package_id);
  const staff = isStaff(user);
  const visibleAssets = assets.filter((a) => a.kind !== "deliverable");
  const folders = Array.from(new Set(["General", ...visibleAssets.map((a) => a.folder)]));
  const released = deliverables.filter((d) => d.released);
  const inProduction = deliverables.filter((d) => !d.released);
  const mode = storageMode();
  const pay = order ? PAYMENT_LABEL[order.payment_status] : null;
  const agr = order ? AGREEMENT_LABEL[order.agreement_status] : null;

  return (
    <PortalShell user={user} crumbs={[{ label: project.title }]}>
      {staff && (
        <p className="mb-4 rounded-2xl bg-ink px-4 py-2.5 text-[12px] text-white/80">
          You're viewing the client's workspace as staff.{" "}
          <Link href={`/admin/projects/${project.id}`} className="font-medium text-white underline underline-offset-4">
            Open in studio
          </Link>
        </p>
      )}

      <header className="mb-8 grid gap-6 lg:grid-cols-[1fr_380px] lg:items-end">
        <div>
          <p className="eyebrow">{pkg ? `${pkg.category === "long" ? "Long-form" : "Short-form"} · ${pkg.name} · ${pkg.videoLabel}` : "Project"}</p>
          <h1 className="display mt-3 text-[38px] sm:text-[52px]">{project.title}</h1>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {pay && <Chip tone={pay.tone}>{pay.label}</Chip>}
            {agr && <Chip tone={agr.tone}>Agreement: {agr.label}</Chip>}
            {pkg?.managedPosting && <Chip tone="ink">Publishing: {PUBLISHING_LABEL[project.publishing_status as PublishingStatus] ?? project.publishing_status}</Chip>}
            {data.editor && <Chip>Editor: {data.editor.name}</Chip>}
          </div>
        </div>
        <div className="rounded-[24px] bg-white p-5 hairline">
          <Meter used={project.videos_used} total={project.videos_total} label="Videos delivered from your package" />
          <p className="mt-3 text-[12px] text-stone">
            {inProduction.length} in production · {released.length} released
          </p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel eyebrow="Repository" title="Upload footage & assets">
            {mode === "unconfigured" ? (
              <p role="alert" className="rounded-2xl bg-[#fbf1dc] p-4 text-[13px] text-[#8a5a00]">
                Uploads are temporarily unavailable: file storage hasn't been configured for this environment yet. Please contact the POWER team.
              </p>
            ) : (
              <Uploader projectId={project.id} folders={folders} maxGb={Math.round(maxUploadBytes() / 1024 ** 3)} />
            )}
            {mode === "local" && <p className="mt-3 text-[11px] text-stone">Development storage: files are saved on this machine (.data/uploads). Configure S3/R2 for production.</p>}
          </Panel>

          <Panel eyebrow="Files" title="Your files">
            <FileBrowser
              folders={folders}
              files={visibleAssets.map((a) => ({
                id: a.id,
                kind: a.kind,
                filename: a.filename,
                size_bytes: a.size_bytes,
                folder: a.folder,
                status: a.status,
                url: a.url,
                created_at: String(a.created_at),
                canDelete: staff || a.uploaded_by === user.id,
              }))}
            />
            <div className="mt-5 border-t border-line/70 pt-5">
              <p className="mb-2 text-[13px] font-medium">Add a reference video link</p>
              <LinkForm projectId={project.id} />
            </div>
          </Panel>

          <section id="deliveries" className="scroll-mt-24">
            <div className="mb-3 flex items-end justify-between px-1">
              <div>
                <p className="eyebrow">Deliveries</p>
                <h2 className="mt-1.5 text-[18px] font-semibold tracking-[-0.03em]">Review & download</h2>
              </div>
            </div>
            {released.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {released.map((d) => (
                  <DeliverableReview
                    key={d.id}
                    canApprove={user.role === "client"}
                    d={{
                      id: d.id,
                      title: d.title,
                      stage: d.stage,
                      client_approved_at: d.client_approved_at ? String(d.client_approved_at) : null,
                      asset: d.asset_id && d.asset_filename ? { id: d.asset_id, filename: d.asset_filename, status: d.asset_status ?? "" } : null,
                      revisions: revisions
                        .filter((r) => r.deliverable_id === d.id && (staff || r.author_role === "client"))
                        .map((r) => ({ ...r, created_at: String(r.created_at) })),
                    }}
                  />
                ))}
              </div>
            ) : (
              <Empty>No deliveries yet. Released videos appear here with a preview player, timecoded comments and downloads.</Empty>
            )}
          </section>

          <Panel eyebrow="In production" title="Production status">
            {inProduction.length ? (
              <ul className="space-y-4">
                {inProduction.map((d) => (
                  <li key={d.id}>
                    <p className="mb-2 text-[14px] font-medium">{d.title}</p>
                    <StageTrack stage={d.stage} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing in production yet.</Empty>
            )}
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel eyebrow="Creative brief" title="Brief">
            <TextSave
              url={`/api/projects/${project.id}`}
              field="brief"
              label="Creative brief"
              initial={project.brief ?? ""}
              placeholder="Goals, audience, tone, pacing, must-include moments, things to avoid…"
              rows={7}
            />
          </Panel>
          <Panel eyebrow="Notes" title="Notes for the team">
            <TextSave url={`/api/projects/${project.id}`} field="notes" label="Notes" initial={project.notes ?? ""} placeholder="Anything else we should know." rows={4} />
          </Panel>
          <Panel
            eyebrow="BOOST"
            title="Project timeline"
            action={!pipelineConnected() ? <Chip tone="dashed">Manual production</Chip> : <Chip tone="green" dot>Pipeline connected</Chip>}
          >
            {events.length ? (
              <ol className="relative space-y-4 border-l border-line pl-4">
                {events.slice(0, 30).map((e) => (
                  <li key={e.id} className="relative">
                    <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white ${e.stage === "revision_requested" ? "bg-crimson" : "bg-ink"}`} />
                    <p className="text-[12px] font-medium">{stageLabel(e.stage)}</p>
                    <p className="text-[12px] leading-snug text-char">{e.message}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-stone">
                      {e.actor} · {fmtDate(e.created_at, true)}
                      {e.simulated && " · simulated"}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>Activity will appear here.</Empty>
            )}
          </Panel>
          <Panel eyebrow="Support" title="Need help?">
            <SupportForm projectId={project.id} />
          </Panel>
        </aside>
      </div>
    </PortalShell>
  );
}
