import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { PACKAGES, categoryLabel, getPackage } from "@/lib/catalog";
import { Chip } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { CodeSheet } from "@/components/admin/CodeSheet";

export const metadata = { title: "Client codes" };
export const dynamic = "force-dynamic";

export default async function CodesPage() {
  await requireStaffPage(["admin", "pm"], "/admin/codes");
  const rows = await q<{ lookup: string; label: string; package_id: string | null; project_id: string | null; portal_code: string | null; claimed_at: string | null; sealed: boolean; code_plain: string | null; order_id: string | null }>(
    `select c.lookup, c.label, c.package_id, c.project_id, p.portal_code, c.claimed_at, (c.code_cipher is not null or c.code_plain is not null) as sealed, c.code_plain, c.order_id
     from client_codes c left join projects p on p.id = c.project_id order by c.label`,
  );
  const used = rows.filter((r) => r.project_id).length;
  const ready = rows.filter((r) => r.package_id && !r.project_id).length;
  const free = rows.filter((r) => !r.package_id && !r.project_id && r.code_plain).length;
  const auto = rows.filter((r) => r.order_id).length;
  const options = [{ value: "", label: "Not activated" }, ...PACKAGES.map((p) => ({ value: p.id, label: `${categoryLabel(p.category)} ${p.name}` }))];
  return (
    <>
      <PageHead eyebrow="BOOSTER" title="Client codes">
        <p className="max-w-2xl text-[13px] text-stone">
          Every code opens its own, separate BOOSTER portal. Pick a package to activate a code, then give the client that row&apos;s code: their portal is created the first time they use it. Only admins and project managers can see this page.
        </p>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-2 text-[12px]">
        <Chip tone="green">{used} in use</Chip>
        <Chip tone="amber">{ready} activated, unused</Chip>
        <Chip>{rows.length - used - ready} not activated</Chip>
        <Chip tone={free ? undefined : "crimson"}>{free} free for new clients</Chip>
        {auto > 0 && <Chip>{auto} given automatically at checkout</Chip>}
      </div>
      <p className="mb-4 max-w-3xl rounded-2xl bg-white px-4 py-3 text-[13px] text-stone hairline">
        <span className="font-medium text-ink">Automatic:</span> every client who pays online gets the next free code here (P001, P002, …) as their portal code. When the free codes run out, a new one is created for each new client (P101, P102, …) and appears in this list. You can still activate a code by hand for clients who pay you directly.
      </p>
      <CodeSheet
        options={options}
        known={Object.fromEntries(rows.filter((r) => r.code_plain).map((r) => [r.lookup, r.code_plain!]))}
        rows={rows.map((r) => {
          const pkg = getPackage(r.package_id);
          return {
            lookup: r.lookup,
            label: r.label,
            packageId: r.package_id,
            packageLabel: pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : null,
            projectId: r.project_id,
            portalCode: r.portal_code,
            claimedAt: r.claimed_at ? String(r.claimed_at) : null,
            sealed: Boolean(r.sealed),
          };
        })}
      />
    </>
  );
}
