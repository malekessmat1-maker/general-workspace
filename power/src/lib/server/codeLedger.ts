import "server-only";
import { q } from "./db";
import { categoryLabel, getPackage } from "@/lib/catalog";

export interface SentCode {
  sentAt: string;
  email: string;
  status: string;
  error: string | null;
  code: string;
  plan: string;
  packageId: string | null;
  amount: number | null;
  orderId: string | null;
  invoice: string | null;
  projectId: string | null;
  /** Live re-check: the code still opens exactly this order's portal, for the plan paid for. */
  check: "ok" | "problem";
  checkNote: string;
}

/** Every client code emailed, with a live integrity check (Admin → Emails, and the CSV export). */
export async function sentCodes(): Promise<SentCode[]> {
  const rows = await q<{
    created_at: string;
    to_email: string;
    status: string;
    error: string | null;
    portal_code: string | null;
    package_id: string | null;
    order_id: string | null;
    project_id: string | null;
    amount_egp: number | null;
    invoice_number: string | null;
    order_package: string | null;
    order_name: string | null;
    p_code: string | null;
    p_order: string | null;
    holders: number;
  }>(
    `select e.created_at, e.to_email, e.status, e.error, e.portal_code, e.package_id, e.order_id, e.project_id,
            o.amount_egp, o.invoice_number, o.package_id as order_package, o.package_name as order_name,
            p.portal_code as p_code, p.order_id as p_order,
            (select count(*)::int from projects x where x.portal_code = e.portal_code) as holders
       from email_log e
       left join orders o on o.id = e.order_id
       left join projects p on p.id = e.project_id
      where e.kind = 'purchase'
      order by e.created_at desc
      limit 1000`,
  );
  return rows.map((r) => {
    const pkg = getPackage(r.package_id);
    const problems: string[] = [];
    if (!r.portal_code) problems.push("no code recorded");
    if (r.p_code !== r.portal_code) problems.push("portal's code differs");
    if (r.p_order !== r.order_id) problems.push("portal belongs to another order");
    if (Number(r.holders) !== 1) problems.push(`code on ${r.holders} portals`);
    if (r.order_package !== r.package_id) problems.push("plan differs from order");
    return {
      sentAt: String(r.created_at),
      email: r.to_email,
      status: r.status,
      error: r.error,
      code: r.portal_code ?? "",
      plan: pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : (r.order_name ?? r.package_id ?? "—"),
      packageId: r.package_id,
      amount: r.amount_egp == null ? null : Number(r.amount_egp),
      orderId: r.order_id,
      invoice: r.invoice_number,
      projectId: r.project_id,
      check: problems.length ? "problem" : "ok",
      checkNote: problems.length ? problems.join("; ") : "Opens only this client's BOOSTER, for the plan paid",
    };
  });
}
