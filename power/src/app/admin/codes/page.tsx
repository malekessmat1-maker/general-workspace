import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { PACKAGES, categoryLabel, getPackage } from "@/lib/catalog";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";
import { ActionSelect } from "@/components/admin/Actions";

export const metadata = { title: "Client codes" };
export const dynamic = "force-dynamic";

export default async function CodesPage() {
  await requireStaffPage(["admin", "pm"], "/admin/codes");
  const rows = await q<{ lookup: string; label: string; package_id: string | null; project_id: string | null; portal_code: string | null; claimed_at: string | null }>(
    `select c.lookup, c.label, c.package_id, c.project_id, p.portal_code, c.claimed_at from client_codes c left join projects p on p.id = c.project_id order by c.label`,
  );
  const used = rows.filter((r) => r.project_id).length;
  const ready = rows.filter((r) => r.package_id && !r.project_id).length;
  const options = [{ value: "", label: "Not activated" }, ...PACKAGES.map((p) => ({ value: p.id, label: `${categoryLabel(p.category)} ${p.name}` }))];
  return (
    <>
      <PageHead eyebrow="BOOSTER" title="Client codes">
        <p className="max-w-2xl text-[13px] text-stone">
          Pre-issued codes from your code sheet, listed by number. The codes themselves aren't stored here, only a secure fingerprint. Pick a package to activate a code, then give the client that row's code. It opens their own BOOSTER portal on first use.
        </p>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-2 text-[12px]">
        <Chip tone="green">{used} in use</Chip>
        <Chip tone="amber">{ready} activated, unused</Chip>
        <Chip>{rows.length - used - ready} not activated</Chip>
      </div>
      <Table head={["#", "Package", "Status", "Portal"]} empty={!rows.length}>
        {rows.map((r) => {
          const pkg = getPackage(r.package_id);
          return (
            <tr key={r.lookup} className="hover:bg-paper/60">
              <td className="font-mono font-medium">{r.label}</td>
              <td>
                {r.project_id ? (
                  pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : r.package_id
                ) : (
                  <ActionSelect url={`/api/admin/codes/${r.lookup}`} field="packageId" value={r.package_id ?? ""} options={options} label={`Package for code ${r.label}`} nullable />
                )}
              </td>
              <td>{r.project_id ? <Chip tone="green">In use since {fmtDate(r.claimed_at)}</Chip> : r.package_id ? <Chip tone="amber">Ready</Chip> : <Chip>Not activated</Chip>}</td>
              <td>
                {r.project_id ? (
                  <Link href={`/portal/projects/${r.project_id}`} className="font-mono text-[12px] hover:underline">
                    {r.portal_code} →
                  </Link>
                ) : (
                  <span className="text-stone">—</span>
                )}
              </td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
