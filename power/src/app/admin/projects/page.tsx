import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage, projectScope } from "@/lib/server/staff";
import { PUBLISHING_LABEL, type PublishingStatus } from "@/lib/portal";
import { getPackage } from "@/lib/catalog";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";

export const metadata = { title: "Projects" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ notfound?: string }> }) {
  const { notfound } = await searchParams;
  const user = await requireStaffPage(undefined, "/admin/projects");
  const scope = projectScope(user, 1);
  const rows = await q<{ id: string; title: string; portal_code: string | null; client: string; editor: string | null; package_id: string; videos_used: number; videos_total: number; publishing_status: string; active: number; review: number; created_at: string }>(
    `select p.id, p.title, p.portal_code, c.name as client, e.name as editor, o.package_id, p.videos_used, p.videos_total, p.publishing_status, p.created_at,
       (select count(*)::int from deliverables d where d.project_id = p.id and d.stage not in ('delivered')) as active,
       (select count(*)::int from deliverables d where d.project_id = p.id and d.stage = 'quality_review') as review
     from projects p join users c on c.id = p.client_id join orders o on o.id = p.order_id left join users e on e.id = p.assigned_editor_id
     where ${scope.sql} order by p.created_at desc`,
    scope.params,
  );
  return (
    <>
      <PageHead eyebrow="Production" title={user.role === "editor" ? "Your projects" : "Projects"}>
        <form action="/admin/find" className="flex gap-2">
          <input name="code" placeholder="Find by portal code — PWR-…" aria-label="Portal code" className="h-10 w-64 rounded-full border border-line bg-white px-4 font-mono text-[12.5px]" />
          <button className="h-10 rounded-full bg-ink px-4 text-[12.5px] font-medium text-white">Open BOOSTER</button>
        </form>
        {notfound && <p role="alert" className="mt-2 text-[12.5px] text-crimson">No client portal found for “{notfound}”.</p>}
      </PageHead>
      <Table head={["Project", "Portal code", "Client", "Package", "Editor", "Quota", "Active", "Publishing", "Created"]} empty={!rows.length}>
        {rows.map((r) => {
          const pkg = getPackage(r.package_id);
          const pct = r.videos_total ? r.videos_used / r.videos_total : 0;
          return (
            <tr key={r.id} className="hover:bg-paper/60">
              <td>
                <Link href={`/admin/projects/${r.id}`} className="font-medium hover:underline">{r.title}</Link>
              </td>
              <td>{r.portal_code ? <Link href={`/portal/projects/${r.id}`} className="font-mono text-[12px] hover:underline">{r.portal_code}</Link> : "—"}</td>
              <td className="text-char">{r.client}</td>
              <td>{pkg ? `${pkg.category === "long" ? "Long" : "Short"} · ${pkg.name}` : r.package_id}</td>
              <td>{r.editor ?? <Chip tone="amber">Unassigned</Chip>}</td>
              <td>
                <span className={`font-mono ${pct >= 1 ? "text-crimson" : pct >= 0.75 ? "text-[#8a5a00]" : ""}`}>{r.videos_used}/{r.videos_total}</span>
              </td>
              <td>
                {r.active} {r.review > 0 && <Chip tone="amber">{r.review} to review</Chip>}
              </td>
              <td className="text-stone">{pkg?.managedPosting ? PUBLISHING_LABEL[r.publishing_status as PublishingStatus] ?? r.publishing_status : "—"}</td>
              <td className="whitespace-nowrap text-stone">{fmtDate(r.created_at)}</td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
