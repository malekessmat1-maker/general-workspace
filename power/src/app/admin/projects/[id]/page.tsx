import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { q } from "@/lib/server/db";
import { AuthError } from "@/lib/server/auth";
import { requireStaffPage, isManager } from "@/lib/server/staff";
import { projectWorkspace } from "@/lib/server/portal-data";
import { stageOptions } from "@/lib/server/stage-options";
import { maxUploadBytes, storageMode } from "@/lib/server/storage";
import { getPackage, formatPrice } from "@/lib/catalog";
import { AGREEMENT_LABEL, PAYMENT_LABEL, PUBLISHING_LABEL, PUBLISHING_STATUSES, STAGE_TONE, stageLabel } from "@/lib/portal";
import { formatBytes, formatTimecode, revisionWhen } from "@/lib/uploads";
import { Chip, Empty, Meter, Panel, fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { ActionButton, ActionSelect, NewDeliverable, QuotaAdjust, RequestChanges } from "@/components/admin/Actions";
import { Uploader } from "@/components/portal/Uploader";
import { FileBrowser } from "@/components/portal/FileBrowser";

export const metadata = { title: "Project" };

export default async function AdminProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireStaffPage(undefined, `/admin/projects/${id}`);
  let data;
  try {
    data = await projectWorkspace(user, id);
  } catch (e) {
    if (e instanceof AuthError) notFound();
    throw e;
  }
  const { project, order, assets, deliverables, revisions, events, editor, client } = data;
  const manager = isManager(user);
  const pkg = getPackage(order?.package_id);
  const editors = manager ? await q<{ id: string; name: string; role: string }>(`select id, name, role from users where role in ('editor','pm','admin') order by role, name`) : [];
  const inputFiles = assets.filter((a) => a.kind !== "deliverable");
  const folders = Array.from(new Set(["General", ...inputFiles.map((a) => a.folder)]));
  const uploadsOk = storageMode() !== "unconfigured";
  const pay = order ? PAYMENT_LABEL[order.payment_status] : null;
  const agr = order ? AGREEMENT_LABEL[order.agreement_status] : null;

  return (
    <>
      <p className="mb-3 text-[12px] text-stone">
        <Link href="/admin/projects" className="hover:text-ink">Projects</Link> / <span className="text-ink">{project.title}</span>
      </p>
      <PageHead eyebrow={pkg ? `${pkg.category === "long" ? "Long-form" : "Short-form"} · ${pkg.name} · ${formatPrice(pkg.price)}` : "Project"} title={project.title}>
        <Link href={`/portal/projects/${project.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[12px] font-medium hairline hover:bg-mist">
          Client view <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </PageHead>

      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[22px] bg-white p-5 hairline">
          <p className="eyebrow">Client</p>
          <p className="mt-2 text-[15px] font-semibold">{client?.name}</p>
          <p className="text-[12px] text-stone">{client?.email}</p>
          {order?.brand && <p className="mt-1 text-[12px] text-stone">{order.brand}{order.platform ? ` · ${order.platform}` : ""}</p>}
          <div className="mt-3 flex flex-wrap gap-1">
            {pay && <Chip tone={pay.tone}>{pay.label}</Chip>}
            {agr && <Chip tone={agr.tone}>{agr.label}</Chip>}
          </div>
        </div>
        <div className="rounded-[22px] bg-white p-5 hairline">
          <p className="eyebrow">Assigned editor</p>
          {manager ? (
            <div className="mt-3">
              <ActionSelect
                url={`/api/admin/projects/${project.id}`}
                field="assignedEditorId"
                nullable
                value={project.assigned_editor_id ?? ""}
                label="Assign editor"
                options={[{ value: "", label: "Unassigned" }, ...editors.map((e) => ({ value: e.id, label: `${e.name} (${e.role})` }))]}
              />
            </div>
          ) : (
            <p className="mt-2 text-[15px] font-semibold">{editor?.name ?? "Unassigned"}</p>
          )}
        </div>
        <div className="rounded-[22px] bg-white p-5 hairline">
          <Meter used={project.videos_used} total={project.videos_total} label="Package quota" />
          {manager && (
            <div className="mt-3">
              <QuotaAdjust projectId={project.id} used={project.videos_used} total={project.videos_total} />
            </div>
          )}
        </div>
        <div className="rounded-[22px] bg-white p-5 hairline">
          <p className="eyebrow">Publishing</p>
          {pkg?.managedPosting ? (
            manager ? (
              <div className="mt-3">
                <ActionSelect
                  url={`/api/admin/projects/${project.id}`}
                  field="publishingStatus"
                  value={project.publishing_status}
                  label="Publishing status"
                  options={PUBLISHING_STATUSES.map((s) => ({ value: s as string, label: s === "not_applicable" ? "Not started" : PUBLISHING_LABEL[s] }))}
                />
              </div>
            ) : (
              <p className="mt-2 text-[14px] font-medium">{PUBLISHING_LABEL[project.publishing_status as keyof typeof PUBLISHING_LABEL] ?? project.publishing_status}</p>
            )
          ) : (
            <p className="mt-2 text-[13px] text-stone">Not included in this package — the client publishes delivered files.</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <Panel eyebrow="Review" title="Deliverables" action={<span className="font-mono text-[11px] text-stone">{deliverables.length}</span>}>
            <div className="mb-4">
              <NewDeliverable projectId={project.id} />
            </div>
            {deliverables.length ? (
              <ul className="space-y-3">
                {deliverables.map((d) => {
                  const dRevs = revisions.filter((r) => r.deliverable_id === d.id);
                  return (
                    <li key={d.id} className="rounded-[20px] bg-paper p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold">{d.title}</p>
                          <p className="mt-0.5 text-[11px] text-stone">
                            Updated {fmtDate(d.updated_at, true)}
                            {d.released && " · released to client"}
                            {d.client_approved_at && " · client approved"}
                            {d.simulated && " · sample data"}
                          </p>
                        </div>
                        <Chip tone={STAGE_TONE[d.stage] ?? "neutral"}>{stageLabel(d.stage)}</Chip>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                        {d.asset_id ? (
                          <a href={`/api/assets/${d.asset_id}/download`} className="inline-flex h-8 items-center rounded-full bg-white px-3 font-medium hairline hover:bg-mist">
                            Output: {d.asset_filename} {d.asset_status !== "ready" && `(${d.asset_status})`}
                          </a>
                        ) : (
                          <span className="text-stone">No output file yet</span>
                        )}
                      </div>
                      {d.stage !== "delivered" && (
                        <div className="mt-3 flex flex-wrap items-start gap-2">
                          <ActionSelect url={`/api/admin/deliverables/${d.id}`} field="stage" extra={{ action: "move" }} value={d.stage} options={stageOptions(user, d.stage)} label={`Move ${d.title}`} />
                          {manager && d.stage === "quality_review" && (
                            <ActionButton url={`/api/admin/deliverables/${d.id}`} body={{ action: "approve" }}>Approve</ActionButton>
                          )}
                          {manager && d.stage === "approved" && (
                            <ActionButton url={`/api/admin/deliverables/${d.id}`} body={{ action: "release" }} tone="crimson" confirmText={`Release “${d.title}” to the client portal?`}>
                              Release to client
                            </ActionButton>
                          )}
                          {["quality_review", "approved"].includes(d.stage) && <RequestChanges deliverableId={d.id} />}
                        </div>
                      )}
                      {d.stage === "delivered" && <div className="mt-3"><RequestChanges deliverableId={d.id} /></div>}
                      {!d.released && uploadsOk && (
                        <details className="mt-3">
                          <summary className="cursor-pointer text-[12px] font-medium text-char">{d.asset_id ? "Replace output file" : "Upload output file"}</summary>
                          <div className="mt-2">
                            <Uploader projectId={project.id} folders={["Deliverables"]} deliverableId={d.id} maxGb={Math.round(maxUploadBytes() / 1024 ** 3)} label="Drop the rendered output" compact />
                          </div>
                        </details>
                      )}
                      {dRevs.length > 0 && (
                        <ul className="mt-3 space-y-2 border-t border-line pt-3">
                          {dRevs.map((r) => (
                            <li key={r.id} className="flex items-start gap-2 text-[12px]">
                              <span className="h-5 shrink-0 rounded-full bg-white px-2 font-mono text-[10px] leading-5 hairline">{revisionWhen(r)}</span>
                              <div className="min-w-0 flex-1">
                                <p className={r.status === "resolved" ? "text-stone line-through" : ""}>{r.body}</p>
                                {r.response && <p className="mt-1 rounded-lg bg-ink px-2 py-1 text-[11.5px] text-white">POWER: {r.response}</p>}
                                <p className="text-[10px] text-stone">
                                  {r.author_name} ({r.author_role}) · {fmtDate(r.created_at, true)}
                                </p>
                              </div>
                              <ActionButton url={`/api/admin/revisions/${r.id}`} body={{ status: r.status === "resolved" ? "open" : "resolved" }} tone="light">
                                {r.status === "resolved" ? "Reopen" : "Resolve"}
                              </ActionButton>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty>No deliverables yet. Footage uploads create them automatically, or add one above.</Empty>
            )}
          </Panel>

          <Panel eyebrow="Inputs" title="Client footage & references">
            <FileBrowser
              folders={folders}
              files={inputFiles.map((a) => ({
                id: a.id,
                kind: a.kind,
                filename: a.filename,
                size_bytes: a.size_bytes,
                folder: a.folder,
                status: a.status,
                url: a.url,
                created_at: String(a.created_at),
                canDelete: manager,
              }))}
            />
            <p className="mt-3 text-[11px] text-stone">
              {inputFiles.filter((a) => a.kind === "footage").length} footage files · {formatBytes(inputFiles.reduce((n, a) => n + Number(a.size_bytes ?? 0), 0))} total
            </p>
          </Panel>
        </div>

        <aside className="space-y-4">
          <Panel eyebrow="Brief" title="Creative brief">
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-char">{project.brief || <span className="text-stone">No brief yet.</span>}</p>
            {project.notes && (
              <>
                <p className="eyebrow mt-4">Client notes</p>
                <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-char">{project.notes}</p>
              </>
            )}
            {order && (
              <dl className="mt-4 space-y-1.5 border-t border-line/70 pt-4 text-[12px]">
                <Row k="Has footage" v={order.has_footage ? "Yes" : "No — needs ideas & scripts"} />
                <Row k="Content type" v={order.content_type ?? ""} />
                <Row k="Style" v={order.style_notes ?? ""} />
                <Row k="Reference links" v={order.reference_links ?? ""} />
                <Row k="Requirements" v={order.requirements ?? ""} />
                {order.script_topic && <Row k="Script topic" v={order.script_topic} />}
                {order.script_audience && <Row k="Audience" v={order.script_audience} />}
                {order.script_goals && <Row k="Script goals" v={order.script_goals} />}
              </dl>
            )}
          </Panel>
          <Panel eyebrow="BOOST" title="Pipeline log">
            {events.length ? (
              <ol className="relative space-y-3 border-l border-line pl-4">
                {events.map((e) => (
                  <li key={e.id} className="relative text-[12px]">
                    <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-white ${e.stage === "revision_requested" ? "bg-crimson" : "bg-ink"}`} />
                    <p className="font-medium">{stageLabel(e.stage)}</p>
                    <p className="leading-snug text-char">{e.message}</p>
                    <p className="font-mono text-[10px] text-stone">
                      {e.actor} · {fmtDate(e.created_at, true)}
                      {e.simulated && " · simulated"}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>No events.</Empty>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2">
      <dt className="text-stone">{k}</dt>
      <dd className="break-words">{v || "—"}</dd>
    </div>
  );
}
