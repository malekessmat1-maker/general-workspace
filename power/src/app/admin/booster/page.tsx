import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage, projectScope } from "@/lib/server/staff";
import { categoryLabel, getPackage } from "@/lib/catalog";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";

export const metadata = { title: "BOOSTER portals" };
export const dynamic = "force-dynamic";

/** Every client's BOOSTER, one click away: open it to see exactly what the client sees, with admin controls. */
export default async function BoosterPortalsPage() {
  const user = await requireStaffPage(undefined, "/admin/booster");
  const scope = projectScope(user, 1);
  const rows = await q<{ id: string; title: string; portal_code: string | null; client: string; email: string; package_id: string; videos_used: number; videos_total: number; style_done: boolean; open_revisions: number; created_at: string }>(
    `select p.id, p.title, p.portal_code, c.name as client, c.email, o.package_id, p.videos_used, p.videos_total, p.created_at,
       exists (select 1 from style_tests s where s.project_id = p.id and s.completed_at is not null) as style_done,
       (select count(*)::int from revisions r join deliverables d on d.id = r.deliverable_id where d.project_id = p.id and r.status <> 'resolved') as open_revisions
     from projects p join users c on c.id = p.client_id join orders o on o.id = p.order_id
     where ${scope.sql} order by p.created_at desc`,
    scope.params,
  );
  return (
    <>
      <PageHead eyebrow="Clients" title="BOOSTER portals">
        <p className="max-w-2xl text-[13px] text-stone">Each client has their own BOOSTER. Open one to see their style test, uploads, progress nodes and finished videos. Node changes you make there show up live for the client.</p>
        <form action="/admin/find" className="mt-3 flex gap-2">
          <input name="code" placeholder="Open by portal code — PWR-…" aria-label="Portal code" className="h-10 w-64 rounded-full border border-line bg-white px-4 font-mono text-[12.5px]" />
          <button className="h-10 rounded-full bg-ink px-4 text-[12.5px] font-medium text-white">Open BOOSTER</button>
        </form>
      </PageHead>
      <Table head={["Client", "Portal code", "Package", "Videos", "Style test", "Revisions", "Started", ""]} empty={!rows.length}>
        {rows.map((r) => {
          const pkg = getPackage(r.package_id);
          return (
            <tr key={r.id} className="hover:bg-paper/60">
              <td>
                <p className="font-medium">{r.client}</p>
                <p className="text-[11px] text-stone">{r.email}</p>
              </td>
              <td className="font-mono text-[12px]">{r.portal_code ?? "—"}</td>
              <td>{pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : r.package_id}</td>
              <td className="font-mono">
                {r.videos_used}/{r.videos_total}
              </td>
              <td>{r.style_done ? <Chip tone="green">Done</Chip> : <Chip tone="amber">Waiting</Chip>}</td>
              <td>{r.open_revisions ? <Chip tone="crimson">{r.open_revisions} open</Chip> : <span className="text-stone">—</span>}</td>
              <td className="whitespace-nowrap text-stone">{fmtDate(r.created_at)}</td>
              <td>
                <Link href={`/portal/projects/${r.id}`} className="inline-flex h-8 items-center rounded-full bg-ink px-3 text-[12px] font-medium text-white">
                  Open BOOSTER →
                </Link>
              </td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
