import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage, projectScope } from "@/lib/server/staff";
import { pipelineConnected } from "@/lib/server/boost";
import { stageOptions } from "@/lib/server/stage-options";
import { PRODUCTION_STAGES, STAGE_LABEL } from "@/lib/catalog";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { ActionSelect } from "@/components/admin/Actions";

export const metadata = { title: "BOOST pipeline" };

export default async function PipelinePage() {
  const user = await requireStaffPage(undefined, "/admin/pipeline");
  const scope = projectScope(user, 1);
  const rows = await q<{ id: string; title: string; stage: string; simulated: boolean; released: boolean; asset_id: string | null; project_id: string; project_title: string; editor: string | null; updated_at: string }>(
    `select d.id, d.title, d.stage, d.simulated, d.released, d.asset_id, d.project_id, p.title as project_title, u.name as editor, d.updated_at
     from deliverables d join projects p on p.id = d.project_id left join users u on u.id = p.assigned_editor_id
     where ${scope.sql} order by d.updated_at desc limit 400`,
    scope.params,
  );

  return (
    <>
      <PageHead eyebrow="BOOST" title="Production pipeline">
        <div className="max-w-md text-[12px] leading-relaxed text-stone">
          {pipelineConnected() ? (
            <Chip tone="green" dot>External pipeline connected — webhook updates move cards automatically</Chip>
          ) : (
            <p>
              <Chip tone="dashed">Manual mode</Chip> No automated editing pipeline is connected. BOOST detects uploads and tracks stages; the team moves work forward here.
            </p>
          )}
        </div>
      </PageHead>
      <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
        {PRODUCTION_STAGES.map((stage) => {
          const cards = rows.filter((r) => r.stage === stage);
          return (
            <section key={stage} aria-label={STAGE_LABEL[stage]} className="w-[280px] shrink-0 snap-start rounded-[22px] bg-mist/70 p-2.5">
              <header className="flex items-center justify-between px-2 pb-2.5 pt-1">
                <h2 className={`text-[12px] font-semibold ${stage === "revision_requested" ? "text-crimson" : ""}`}>{STAGE_LABEL[stage]}</h2>
                <span className="font-mono text-[11px] text-stone">{cards.length}</span>
              </header>
              <ul className="space-y-2">
                {cards.map((c) => (
                  <li key={c.id} className="rounded-2xl bg-white p-3 hairline">
                    <Link href={`/admin/projects/${c.project_id}`} className="block text-[13px] font-medium leading-snug hover:underline">
                      {c.title}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-stone">{c.project_title}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {c.editor ? <Chip>{c.editor}</Chip> : <Chip tone="amber">Unassigned</Chip>}
                      {c.asset_id && <Chip tone="ink">Output attached</Chip>}
                      {c.simulated && <Chip tone="dashed">sample</Chip>}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      {stage === "delivered" ? (
                        <span className="text-[11px] text-stone">Released {fmtDate(c.updated_at)}</span>
                      ) : (
                        <ActionSelect url={`/api/admin/deliverables/${c.id}`} field="stage" extra={{ action: "move" }} value={c.stage} options={stageOptions(user, c.stage)} label={`Move ${c.title}`} />
                      )}
                    </div>
                  </li>
                ))}
                {!cards.length && <li className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-[11px] text-stone">Empty</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
