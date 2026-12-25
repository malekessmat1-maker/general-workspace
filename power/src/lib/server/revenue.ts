import "server-only";
import { one } from "./db";

export interface Revenue {
  month: number;
  total: number;
  monthOrders: number;
  totalOrders: number;
  monthLabel: string;
}

/**
 * Confirmed revenue: card payments the provider confirmed ('paid') plus packages sold offline and activated with a
 * client code ('offline' — the code is only activated once POWER has the money). This calendar month in Cairo time,
 * and all time. In US dollars (orders from before the switch, in EGP, aren't added in).
 */
export async function revenue(): Promise<Revenue> {
  const r = await one<{ month: number; total: number; month_orders: number; total_orders: number }>(
    `select
       coalesce(sum(amount_egp) filter (where date_trunc('month', coalesce(paid_at, created_at) at time zone 'Africa/Cairo') = date_trunc('month', now() at time zone 'Africa/Cairo')), 0)::float8 as month,
       coalesce(sum(amount_egp), 0)::float8 as total,
       (count(*) filter (where date_trunc('month', coalesce(paid_at, created_at) at time zone 'Africa/Cairo') = date_trunc('month', now() at time zone 'Africa/Cairo')))::int as month_orders,
       count(*)::int as total_orders
     from orders where payment_status in ('paid', 'offline') and currency = 'USD'`,
  );
  const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Cairo" }).format(new Date());
  return { month: r?.month ?? 0, total: r?.total ?? 0, monthOrders: r?.month_orders ?? 0, totalOrders: r?.total_orders ?? 0, monthLabel };
}
