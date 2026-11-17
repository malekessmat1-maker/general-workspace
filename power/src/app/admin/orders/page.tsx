import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { formatPrice, formatMoney, categoryLabel } from "@/lib/catalog";
import { revenue } from "@/lib/server/revenue";
import { AGREEMENT_LABEL, PAYMENT_LABEL } from "@/lib/portal";
import { Chip, Stat, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";
import { RefundButton } from "@/components/admin/RefundButton";

export const metadata = { title: "Orders & revenue" };

export default async function OrdersPage() {
  await requireStaffPage(["admin", "pm"], "/admin/orders");
  const rows = await q<{ id: string; name: string; email: string; brand: string | null; category: string; package_name: string; amount_egp: number; payment_status: string; payment_provider: string | null; payment_mode: string; agreement_status: string; created_at: string; currency: string }>(
    `select id, name, email, brand, category, package_name, amount_egp, payment_status, payment_provider, payment_mode, agreement_status, created_at, currency from orders order by created_at desc limit 500`,
  );
  const rev = await revenue();
  const sum = (s: string) => rows.filter((r) => r.payment_status === s).reduce((n, r) => n + (r.currency === "USD" ? r.amount_egp : 0), 0);
  return (
    <>
      <PageHead eyebrow="Commerce" title="Orders & revenue" />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label={`Revenue · ${rev.monthLabel}`} value={formatPrice(rev.month)} hint={`${rev.monthOrders} paid order${rev.monthOrders === 1 ? "" : "s"} this month (Cairo time)`} />
        <Stat label="Revenue · all time" value={formatPrice(rev.total)} hint={`${rev.totalOrders} paid orders · card payments + client-code packages`} />
        <Stat label="Demo payments" value={formatPrice(sum("demo_paid"))} hint="Development mode — no money moved" />
        <Stat label="Pending / failed" value={`${rows.filter((r) => r.payment_status === "pending").length} / ${rows.filter((r) => r.payment_status === "failed").length}`} />
      </div>
      <Table head={["Order", "Customer", "Package", "Amount", "Payment", "Agreement", "Date", ""]} empty={!rows.length}>
        {rows.map((r) => {
          const pay = PAYMENT_LABEL[r.payment_status] ?? { label: r.payment_status, tone: "neutral" as const };
          const agr = AGREEMENT_LABEL[r.agreement_status] ?? { label: r.agreement_status, tone: "neutral" as const };
          return (
            <tr key={r.id}>
              <td className="font-mono text-[11px]">#{r.id.slice(-8).toUpperCase()}</td>
              <td>
                <p className="font-medium">{r.name || r.email || "—"}</p>
                <p className="text-[11px] text-stone">{r.email}{r.brand ? ` · ${r.brand}` : ""}</p>
              </td>
              <td>{r.category === "trial" || r.category === "business" ? r.package_name : `${categoryLabel(r.category as "long" | "short")} ${r.package_name}`}</td>
              <td className="font-mono font-semibold">{formatMoney(r.amount_egp, r.currency)}</td>
              <td>
                <Chip tone={pay.tone}>{pay.label}</Chip>
                {r.payment_provider && <p className="mt-1 text-[10px] text-stone">{r.payment_provider} · {r.payment_mode}</p>}
              </td>
              <td><Chip tone={agr.tone}>{agr.label}</Chip></td>
              <td className="whitespace-nowrap text-stone">{fmtDate(r.created_at)}</td>
              <td>{r.payment_status === "paid" && <RefundButton orderId={r.id} />}</td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
