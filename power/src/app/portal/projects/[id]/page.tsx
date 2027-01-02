import type { Metadata } from "next";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { ExternalLink, LifeBuoy, Lock, Mail, Sparkles } from "lucide-react";
import { SUPPORT_EMAIL } from "@/lib/refundPolicy";
import { getUser, isStaff, AuthError } from "@/lib/server/auth";
import { projectWorkspace } from "@/lib/server/portal-data";
import { maxUploadBytes, storageMode } from "@/lib/server/storage";
import { ensurePortalCode, getStyleTest, listStyleImages, progressSnapshot, syncProgressNodes } from "@/lib/server/booster";
import { categoryLabel, featuresFor, getPackage, FEATURES } from "@/lib/catalog";
import { CAPTION_STYLES, EDIT_LEVELS, MOTION_TYPES, optionName } from "@/lib/styleOptions";
import { PortalShell } from "@/components/portal/Shell";
import { Empty, Panel, fmtDate } from "@/components/portal/ui";
import { Uploader } from "@/components/portal/Uploader";
import { FileBrowser } from "@/components/portal/FileBrowser";
import { DeliverableReview } from "@/components/portal/DeliverableReview";
import { SupportForm } from "@/components/portal/SupportForm";
import { BoosterTabs, type BoosterTab } from "@/components/booster/BoosterTabs";
import { StyleTest } from "@/components/booster/StyleTest";
import { StyleImages } from "@/components/booster/StyleImages";
import { BoosterLive } from "@/components/booster/BoosterLive";
import { ProgressSection } from "@/components/booster/ProgressSection";
import { LinkDrop } from "@/components/booster/LinkDrop";
import { CopyCode, ResetStyleTest } from "@/components/booster/small";

export const metadata: Metadata = { title: "BOOSTER", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function BoosterPage({ params }: { params: Promise<{ id: string }> }) {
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
  const { project, order, assets, deliverables, revisions } = data;
  const packageId = order?.package_id ?? "";
  const pkg = getPackage(packageId);
  const features = featuresFor(packageId);
  await syncProgressNodes(project.id, packageId);
  const [code, style, progress, styleImagesRaw] = await Promise.all([ensurePortalCode(project.id), getStyleTest(project.id), progressSnapshot(project.id), listStyleImages(project.id)]);
  const styleImages = styleImagesRaw.map((i) => ({ id: i.id, kind: i.kind, filename: i.filename, mime: i.mime }));
  const brandImages = styleImages.filter((i) => i.kind === "brand");
  const refDbImages = styleImages.filter((i) => i.kind === "reference");
  const staff = isStaff(user);
  const styleDone = !!style?.completed_at;
  const locked = !staff && !styleDone;

  const files = assets.filter((a) => a.kind !== "deliverable");
  const refImages = files.filter((a) => a.folder === "Style test references" && a.status === "ready");
  const folders = Array.from(new Set(["General", ...files.map((a) => a.folder)]));
  const completed = deliverables.filter((d) => d.released);
  const remaining = Math.max(0, project.videos_total - project.videos_used);
  const inProgress = deliverables.filter((d) => !d.released).length;
  const mode = storageMode();
  const maxGb = Math.round(maxUploadBytes() / 1024 ** 3);
  const initial: BoosterTab = staff ? "progress" : !styleDone ? "style" : "uploads";

  const styleSummary = style && (
    <dl className="grid gap-3 sm:grid-cols-2">
      <Answer label="Editing level" value={optionName(EDIT_LEVELS, style.editing_level)} />
      <Answer label="Captions" value={optionName(CAPTION_STYLES, style.captions)} />
      <Answer label="Motion graphics" value={optionName(MOTION_TYPES, style.motion_graphics)} />
      {(() => {
        let n: Record<string, string> = {};
        try {
          n = style.custom_notes ? JSON.parse(style.custom_notes) : {};
        } catch {}
        const rows = [["editing", "Custom editing level"], ["captions", "Custom captions"], ["motion", "Custom motion graphics"], ["extra", "Anything else"]].filter(([k]) => n[k]);
        return rows.map(([k, label]) => (
          <div key={k} className="rounded-2xl bg-ink p-4 text-white sm:col-span-2">
            <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-crimson-soft">{label} — in their words</dt>
            <dd className="mt-1.5 whitespace-pre-wrap text-[14px]">{n[k]}</dd>
          </div>
        ));
      })()}
      <Answer label="Sound effects" value={style.sfx == null ? "—" : style.sfx ? "Yes, wants sound effects" : "No sound effects"} />
      <Answer label="Animations" value={style.animations == null ? "—" : style.animations ? (features.includes("animations") ? "Yes, wants animations" : "Yes — not in package, send a quote") : "No animations"} />
      <Answer
        label="References"
        value={
          style.reference_mode === "links" ? (
            <ul className="space-y-1">
              {(style.reference_links ?? "").split("\n").filter(Boolean).map((l) => (
                <li key={l}>
                  <a href={l} target="_blank" rel="noreferrer noopener" className="break-all text-crimson underline underline-offset-2">
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <>
              {refDbImages.length + refImages.length} reference image{refDbImages.length + refImages.length === 1 ? "" : "s"}
              {refDbImages.length > 0 && (
                <div className="mt-3">
                  <StyleImages projectId={project.id} kind="reference" initial={styleImages} label="" hint="" readOnly />
                </div>
              )}
              {refImages.length > 0 && <span className="block text-[12px] font-normal text-stone">{refImages.length} more in the folder “Style test references”</span>}
            </>
          )
        }
      />
      <div className="rounded-2xl bg-paper p-4 sm:col-span-2">
        <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">Brand visuals</dt>
        <dd className="mt-1.5 text-[14px] font-medium text-ink">
          {brandImages.length ? (
            <StyleImages projectId={project.id} kind="brand" initial={styleImages} label="Add more brand images" hint="Logo, colours, fonts" readOnly={staff} />
          ) : (
            "No brand images uploaded"
          )}
        </dd>
      </div>
      <Answer label="Status" value={style.completed_at ? `Completed ${fmtDate(style.completed_at, true)}` : "Reset — waiting for the client"} />
    </dl>
  );

  return (
    <PortalShell user={user} crumbs={[{ label: `BOOSTER · ${code}` }]}>
      <BoosterLive projectId={project.id} version={progress.version} />
      {staff && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-3 text-[12.5px] text-white/80">
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-crimson px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white">Admin</span>
            You're inside this client's BOOSTER. Only the POWER team sees admin controls.
          </span>
          <Link href={`/admin/projects/${project.id}`} className="font-medium text-white underline underline-offset-4">
            Open in studio
          </Link>
        </div>
      )}

      <header className="relative mb-8 overflow-hidden rounded-[32px] bg-ink p-6 text-white sm:p-9">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-crimson/40 blur-[90px]" />
        <div className="relative grid gap-6 lg:grid-cols-[1fr_340px] lg:items-end">
          <div>
            <p className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/60">
              <Sparkles className="h-3.5 w-3.5 text-crimson" /> POWER → BOOSTER
            </p>
            <h1 className="display mt-3 text-[44px] sm:text-[64px]">BOOSTER</h1>
            <p className="mt-2 text-[14px] text-white/65">
              {pkg ? `${categoryLabel(pkg.category)} ${pkg.name} · ${pkg.videoLabel}` : "Client workspace"} · includes {features.map((f) => FEATURES[f].label.toLowerCase()).join(", ")}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-[12px] text-white/55">Your portal code</span>
              <CopyCode code={code!} dark />
              {!staff && (
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`BOOSTER support — ${code}`)}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-crimson px-3.5 py-1.5 text-[13px] font-medium text-white transition hover:brightness-110"
                >
                  <LifeBuoy className="h-3.5 w-3.5" /> Support
                </a>
              )}
            </div>
          </div>
          <div className="rounded-[22px] bg-white/[0.06] p-5 ring-1 ring-white/10" aria-label="Video tracker">
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: "Paid for", value: project.videos_total },
                { label: "Completed", value: project.videos_used },
                { label: "Still to do", value: remaining, accent: true },
              ].map((x) => (
                <div key={x.label} className="rounded-2xl bg-white/[0.06] px-2 py-3">
                  <p className={`font-mono text-[24px] font-semibold leading-none ${x.accent ? "text-crimson" : ""}`}>{x.value}</p>
                  <p className="mt-1.5 text-[11px] text-white/55">{x.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={project.videos_total} aria-valuenow={project.videos_used} aria-label="Videos completed">
              <div className="h-full rounded-full bg-crimson transition-[width] duration-700" style={{ width: `${Math.min(100, (project.videos_used / Math.max(1, project.videos_total)) * 100)}%` }} />
            </div>
            <p className="mt-3 text-[12px] text-white/55">
              {inProgress ? `${inProgress} in progress right now · ` : ""}
              {remaining === 0 ? "Every video in your package is done." : "Follow every part of your edit live in Progress."}
            </p>
          </div>
        </div>
      </header>

      {progress.updates[0] && (
        <div className="-mt-4 mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-white px-4 py-3 hairline">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-ink text-white">
            <Mail className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-crimson">{staff ? "Your latest message to the client" : "Latest message from POWER"}</p>
            <p className="truncate text-[13.5px] text-ink">{progress.updates[0].message}</p>
          </div>
          {progress.updates[0].link && (
            <a href={progress.updates[0].link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[12.5px] font-medium text-white">
              <ExternalLink className="h-3.5 w-3.5" /> Open link
            </a>
          )}
          <a href="#progress" className="text-[12.5px] font-medium text-stone underline underline-offset-2 hover:text-ink">
            All messages
          </a>
        </div>
      )}

      <BoosterTabs
        initial={initial}
        locked={locked}
        badges={{ completed: completed.length || undefined, uploads: files.length || undefined, style: styleDone ? "✓" : undefined }}
        panels={{
          style: staff ? (
            <Panel eyebrow="Style test" title={styleDone ? "What the client picked" : "Client hasn't finished the style test yet"} action={style ? <ResetStyleTest projectId={project.id} /> : undefined}>
              {style ? styleSummary : <Empty>Their picks appear here as soon as they finish. Uploads stay locked for them until then.</Empty>}
            </Panel>
          ) : styleDone ? (
            <Panel eyebrow="Style test" title="Your style is locked in">
              {styleSummary}
              <p className="mt-4 text-[12.5px] text-stone">Want to change something? Tell us in the Uploads tab's notes or message POWER — we'll update it for you.</p>
            </Panel>
          ) : (
            <StyleTest projectId={project.id} hasAnimations={features.includes("animations")} refImageCount={refImages.length} images={styleImages} />
          ),

          uploads: locked ? (
            <div className="relative overflow-hidden rounded-[28px] bg-white p-10 text-center hairline sm:p-16">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-ink text-white shadow-[0_18px_40px_-16px_rgba(227,23,55,0.7)]">
                <Lock className="h-7 w-7" />
              </div>
              <h2 className="display mt-6 text-[32px] sm:text-[40px]">Finish the style test first</h2>
              <p className="mx-auto mt-3 max-w-md text-[14px] text-stone">Pick your captions, motion graphics and references so we edit in your style from the very first cut. Uploads unlock the moment you finish.</p>
              {/* Plain anchor: a native hash change switches the BOOSTER tab. */}
              <a href="#style" className="mt-7 inline-flex h-12 items-center rounded-full bg-crimson px-6 text-[14px] font-medium text-white">
                Start the style test
              </a>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
              <div className="space-y-4">
                <Panel eyebrow="Upload" title="Send us your footage">
                  {mode === "unconfigured" ? (
                    <p role="alert" className="rounded-2xl bg-[#fbf1dc] p-4 text-[13px] text-[#8a5a00]">
                      Uploads are temporarily unavailable: file storage hasn't been configured yet. Send a Dropbox or Google Drive link below instead.
                    </p>
                  ) : (
                    <Uploader projectId={project.id} folders={folders} maxGb={maxGb} label="Drop footage, audio, images, PDFs or a .zip" />
                  )}
                </Panel>
                <Panel eyebrow="Too big?" title="Zip it, or send a link">
                  <p className="mb-4 text-[13px] text-stone">
                    Huge folder? Compress it into a <span className="font-medium text-ink">.zip</span> and upload it above (up to {maxGb} GB, resumable), or share a Dropbox / Google Drive / WeTransfer link here.
                  </p>
                  <LinkDrop projectId={project.id} />
                </Panel>
                <Panel eyebrow="Files" title={staff ? "Client uploads — download here" : "Everything you've sent"}>
                  <FileBrowser
                    folders={folders}
                    files={files.map((a) => ({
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
                </Panel>
              </div>
              <aside className="space-y-4">
                <Panel eyebrow="Support" title="Questions?">
                  <SupportForm projectId={project.id} />
                </Panel>
              </aside>
            </div>
          ),

          progress: <ProgressSection projectId={project.id} initial={progress} staff={staff} />,

          completed: (
            <div className="space-y-4">
              {staff && (
                <Panel eyebrow="Admin · Completed" title="Upload a finished edit for the client">
                  <p className="mb-3 text-[12.5px] text-stone">
                    {project.videos_used} of {project.videos_total} videos completed · <span className="font-medium text-ink">{remaining} still to do</span>
                  </p>
                  {mode === "unconfigured" ? (
                    <p className="text-[13px] text-[#8a5a00]">Storage isn't configured yet.</p>
                  ) : remaining === 0 ? (
                    <p className="rounded-2xl bg-[#fbf1dc] p-3 text-[13px] text-[#8a5a00]">This client has received every video they paid for. Raise their total in the studio (Projects → this client → Package quota) to deliver more.</p>
                  ) : (
                    <Uploader projectId={project.id} folders={["Completed"]} completed maxGb={maxGb} label="Drop the edited video" hint="Released to the client as soon as the upload finishes · counts 1 video from their package" compact />
                  )}
                </Panel>
              )}
              {completed.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {completed.map((d) => (
                    <DeliverableReview
                      key={d.id}
                      canApprove={user.role === "client"}
                      staff={staff}
                      d={{
                        id: d.id,
                        title: d.title,
                        stage: d.stage,
                        client_approved_at: d.client_approved_at ? String(d.client_approved_at) : null,
                        asset: d.asset_id && d.asset_filename ? { id: d.asset_id, filename: d.asset_filename, status: d.asset_status ?? "" } : null,
                        revisions: revisions
                          .filter((r) => r.deliverable_id === d.id)
                          .map((r) => ({ ...r, created_at: String(r.created_at), responded_at: r.responded_at ? String(r.responded_at) : null })),
                      }}
                    />
                  ))}
                </div>
              ) : (
                <Empty>{staff ? "Nothing delivered yet. Upload the first edit above." : "Your finished videos land here, ready to watch and download."}</Empty>
              )}
            </div>
          ),
        }}
      />
    </PortalShell>
  );
}

function Answer({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-paper p-4">
      <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-stone">{label}</dt>
      <dd className="mt-1.5 text-[14px] font-medium text-ink">{value}</dd>
    </div>
  );
}
