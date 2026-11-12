import "server-only";
import { one } from "./db";

export interface Revenue {
  month: number;
  total: number;
  monthOrders: number;
  totalOrders: number;
  monthLabel: string;
}

/** Provider-confirmed revenue (payment_status = 'paid'): this calendar month in Cairo time, and all time. */
export async function revenue(): Promise<Revenue> {
  const r = await one<{ month: number; total: number; month_orders: number; total_orders: number }>(
    `select
       coalesce(sum(amount_egp) filter (where date_trunc('month', coalesce(paid_at, created_at) at time zone 'Africa/Cairo') = date_trunc('month', now() at time zone 'Africa/Cairo')), 0)::float8 as month,
       coalesce(sum(amount_egp), 0)::float8 as total,
       (count(*) filter (where date_trunc('month', coalesce(paid_at, created_at) at time zone 'Africa/Cairo') = date_trunc('month', now() at time zone 'Africa/Cairo')))::int as month_orders,
       count(*)::int as total_orders
     from orders where payment_status = 'paid'`,
  );
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Cairo" }).format(new Date());
  return { month: r?.month ?? 0, total: r?.total ?? 0, monthOrders: r?.month_orders ?? 0, totalOrders: r?.total_orders ?? 0, monthLabel };
}
