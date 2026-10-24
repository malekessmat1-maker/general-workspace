import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { AGREEMENT_LABEL } from "@/lib/portal";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";

export const metadata = { title: "Agreements" };

export default async function AgreementsPage() {
  await requireStaffPage(["admin", "pm"], "/admin/agreements");
  const rows = await q<{ id: string; name: string; email: string; package_name: string; category: string; agreement_status: string; agreement_provider: string | null; agreement_reference: string | null; agreement_signer_name: string | null; agreement_signed_at: string | null }>(
    `select id, name, email, package_name, category, agreement_status, agreement_provider, agreement_reference, agreement_signer_name, agreement_signed_at
     from orders where agreement_status <> 'none' order by coalesce(agreement_signed_at, created_at) desc`,
  );
  return (
    <>
      <PageHead eyebrow="Legal" title="Service agreements">
        <p className="max-w-sm text-[12px] text-stone">Only agreements completed through a connected e-signature provider show as “Signed”. Demo signatures are not legally verified.</p>
      </PageHead>
      <Table head={["Order", "Customer", "Package", "Status", "Signer", "Provider / reference", "Signed"]} empty={!rows.length}>
        {rows.map((r) => {
          const a = AGREEMENT_LABEL[r.agreement_status] ?? { label: r.agreement_status, tone: "neutral" as const };
          return (
            <tr key={r.id}>
              <td className="font-mono text-[11px]">#{r.id.slice(-8).toUpperCase()}</td>
              <td>
                <p className="font-medium">{r.name}</p>
                <p className="text-[11px] text-stone">{r.email}</p>
              </td>
              <td>{r.category === "long" ? "Long-form" : "Short-form"} {r.package_name}</td>
              <td><Chip tone={a.tone}>{a.label}</Chip></td>
              <td>{r.agreement_signer_name ?? "—"}</td>
              <td className="text-[11px] text-stone">{r.agreement_provider ?? "—"}{r.agreement_reference ? ` · ${r.agreement_reference}` : ""}</td>
              <td className="whitespace-nowrap text-stone">{fmtDate(r.agreement_signed_at, true)}</td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
