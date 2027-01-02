import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { formatPrice } from "@/lib/catalog";
import { fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";

export const metadata = { title: "Clients" };

export default async function ClientsPage() {
  await requireStaffPage(["admin", "pm"], "/admin/clients");
  const rows = await q<{ id: string; name: string; email: string; created_at: string; projects: number; orders: number; paid: number; demo: number; brand: string | null }>(
    `select u.id, u.name, u.email, u.created_at,
       (select count(*)::int from projects p where p.client_id = u.id) as projects,
       (select count(*)::int from orders o where o.user_id = u.id) as orders,
       coalesce((select sum(amount_egp) from orders o where o.user_id = u.id and o.payment_status = 'paid'), 0)::float8 as paid,
       coalesce((select sum(amount_egp) from orders o where o.user_id = u.id and o.payment_status = 'demo_paid'), 0)::float8 as demo,
       (select brand from orders o where o.user_id = u.id order by created_at desc limit 1) as brand
     from users u where u.role = 'client' order by u.created_at desc`,
  );
  return (
    <>
      <PageHead eyebrow="Accounts" title="Clients" />
      <Table head={["Client", "Brand", "Projects", "Orders", "Paid", "Demo", "Since"]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>
              <p className="font-medium">{r.name}</p>
              <p className="text-[11px] text-stone">{r.email}</p>
            </td>
            <td>{r.brand ?? "—"}</td>
            <td className="font-mono">{r.projects}</td>
            <td className="font-mono">{r.orders}</td>
            <td className="font-mono font-semibold">{formatPrice(r.paid)}</td>
            <td className="font-mono text-stone">{r.demo ? formatPrice(r.demo) : "—"}</td>
            <td className="whitespace-nowrap text-stone">{fmtDate(r.created_at)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
