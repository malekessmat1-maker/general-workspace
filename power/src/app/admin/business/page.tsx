import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { BUSINESS_STATUSES } from "@/lib/business";
import { formatPrice } from "@/lib/catalog";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";
import { ActionSelect } from "@/components/admin/Actions";

export const metadata = { title: "Business requests" };
export const dynamic = "force-dynamic";

export default async function BusinessRequestsPage() {
  await requireStaffPage(["admin", "pm"], "/admin/business");
  const rows = await q<{ id: string; name: string; company: string | null; email: string; phone: string | null; services: string; details: string | null; estimate_min: number; estimate_max: number; status: string; created_at: string }>(
    `select * from business_applications order by created_at desc limit 500`,
  );
  const open = rows.filter((r) => r.status === "new").length;
  return (
    <>
      <PageHead eyebrow="Businesses" title="Business requests">
        <p className="max-w-2xl text-[13px] text-stone">Applications from the For businesses page, with the price range the business saw. Email them back with a quote inside that range.</p>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-2 text-[12px]">
        <Chip tone={open ? "crimson" : undefined}>{open} new</Chip>
        <Chip>{rows.length} total</Chip>
      </div>
      <Table head={["Business", "Wants", "Range shown", "Status", "Received"]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id} className="align-top hover:bg-paper/60">
            <td>
              <p className="font-medium">{r.company || r.name}</p>
              <p className="text-[11.5px] text-stone">
                {r.company ? `${r.name} · ` : ""}
                <a href={`mailto:${r.email}`} className="underline underline-offset-2">
                  {r.email}
                </a>
                {r.phone ? ` · ${r.phone}` : ""}
              </p>
            </td>
            <td className="max-w-md">
              <ul className="space-y-0.5 text-[12.5px]">
                {r.services.split("\n").map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
              {r.details && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-paper p-2.5 text-[12px] text-char">{r.details}</p>}
            </td>
            <td className="whitespace-nowrap font-mono text-[12px] font-semibold">
              {formatPrice(r.estimate_min)}
              <br />– {formatPrice(r.estimate_max)}
            </td>
            <td>
              <ActionSelect url={`/api/admin/business/${r.id}`} field="status" value={r.status} options={BUSINESS_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} label={`Status for ${r.name}`} />
            </td>
            <td className="whitespace-nowrap text-stone">{fmtDate(r.created_at, true)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
