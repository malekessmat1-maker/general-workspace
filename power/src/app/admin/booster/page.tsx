import { q } from "@/lib/server/db";
import { requireStaffPage, projectScope } from "@/lib/server/staff";
import { categoryLabel, getPackage } from "@/lib/catalog";
import { PageHead } from "@/components/admin/Table";
import { BoosterSearch } from "@/components/admin/BoosterSearch";

export const metadata = { title: "BOOSTER portals" };
export const dynamic = "force-dynamic";

/** Every client's BOOSTER, searchable by portal code: open one to see exactly what the client sees, with admin controls. */
export default async function BoosterPortalsPage() {
  const user = await requireStaffPage(undefined, "/admin/booster");
  const scope = projectScope(user, 1);
  const rows = await q<{ id: string; portal_code: string | null; label: string | null; client: string; email: string; package_id: string; videos_used: number; videos_total: number; style_done: boolean; open_revisions: number; created_at: string }>(
    `select p.id, p.portal_code, cc.label, c.name as client, c.email, o.package_id, p.videos_used, p.videos_total, p.created_at,
       exists (select 1 from style_tests s where s.project_id = p.id and s.completed_at is not null) as style_done,
       (select count(*)::int from revisions r join deliverables d on d.id = r.deliverable_id where d.project_id = p.id and r.status <> 'resolved') as open_revisions
     from projects p join users c on c.id = p.client_id join orders o on o.id = p.order_id
     left join client_codes cc on cc.project_id = p.id
     where ${scope.sql} order by p.created_at desc`,
    scope.params,
  );
  return (
    <>
      <PageHead eyebrow="Clients" title="BOOSTER portals">
        <p className="max-w-2xl text-[13px] text-stone">Each client has their own, private BOOSTER. Search by the start of their portal code to jump straight in: you see their style test, uploads, progress, messages and finished videos, with admin controls.</p>
      </PageHead>
      <BoosterSearch
        rows={rows.map((r) => {
          const pkg = getPackage(r.package_id);
          return {
            id: r.id,
            code: r.portal_code,
            label: r.label,
            client: r.client,
            email: r.email,
            pkg: pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : r.package_id,
            used: r.videos_used,
            total: r.videos_total,
            styleDone: Boolean(r.style_done),
            openRevisions: r.open_revisions,
            started: String(r.created_at),
          };
        })}
      />
    </>
  );
}
