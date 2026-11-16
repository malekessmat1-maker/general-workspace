import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { formatPrice, getPackage, categoryLabel } from "@/lib/catalog";
import { Stat, Panel, Empty } from "@/components/portal/ui";
import { getTrialItem } from "@/lib/trial";
import { PageHead } from "@/components/admin/Table";

export const metadata = { title: "Analytics" };

// Months and days follow Cairo time, so "this month" matches the calendar the team uses.
const TZ = "Africa/Cairo";
const LOCAL = (col: string) => `(${col} at time zone '${TZ}')`;
const MONTH_START = `date_trunc('month', now() at time zone '${TZ}')`;
const DAY_START = `date_trunc('day', now() at time zone '${TZ}')`;

const pct = (a: number, b: number) => (b > 0 ? `${((a / b) * 100).toFixed(1)}%` : "—");
const num = (n: number) => new Intl.NumberFormat("en-US").format(n);

function targetLabel(t: string) {
  if (t.startsWith("choose:")) {
    const p = getPackage(t.slice(7));
    return p ? `Choose · ${categoryLabel(p.category)} ${p.name}` : `Choose · ${t.slice(7)}`;
  }
  if (t.startsWith("try:add:")) return `Try page · add ${getTrialItem(t.slice(8))?.name.toLowerCase() ?? t.slice(8)}`;
  return (
    {
      "contact:call": "Contact POWER (call)",
      "contact:whatsapp": "WhatsApp",
      "nav:pricing": "Pricing link",
      "nav:contact": "Contact link",
      "cta:try:nav": "Try us out (top bar)",
      "cta:try:float": "Try us out (floating button)",
      "cta:try:menu": "Try us out (phone menu)",
      "try:checkout": "Try page · continue to payment",
    } as Record<string, string>
  )[t] ?? t;
}

export default async function AnalyticsPage() {
  await requireStaffPage(["admin"]);

  const [traffic] = await q<{
    views_all: number; views_month: number; visitors_all: number; visitors_month: number; visitors_today: number;
    clicks_all: number; clicks_month: number; choose_all: number; choose_month: number;
  }>(
    `select
       count(*) filter (where type = 'view')::int as views_all,
       count(*) filter (where type = 'view' and ${LOCAL("created_at")} >= ${MONTH_START})::int as views_month,
       count(distinct visitor) filter (where type = 'view')::int as visitors_all,
       count(distinct visitor) filter (where type = 'view' and ${LOCAL("created_at")} >= ${MONTH_START})::int as visitors_month,
       count(distinct visitor) filter (where type = 'view' and ${LOCAL("created_at")} >= ${DAY_START})::int as visitors_today,
       count(*) filter (where type = 'click')::int as clicks_all,
       count(*) filter (where type = 'click' and ${LOCAL("created_at")} >= ${MONTH_START})::int as clicks_month,
       count(*) filter (where type = 'click' and target like 'choose:%')::int as choose_all,
       count(*) filter (where type = 'click' and target like 'choose:%' and ${LOCAL("created_at")} >= ${MONTH_START})::int as choose_month
     from site_events`,
  );

  const [sales] = await q<{
    buyers_all: number; buyers_month: number; revenue_all: number; revenue_month: number;
    demo_all: number; started_all: number; started_month: number;
  }>(
    `select
       count(*) filter (where payment_status = 'paid')::int as buyers_all,
       count(*) filter (where payment_status = 'paid' and ${LOCAL("paid_at")} >= ${MONTH_START})::int as buyers_month,
       coalesce(sum(amount_egp) filter (where payment_status in ('paid', 'offline') and currency = 'USD'), 0)::float8 as revenue_all,
       coalesce(sum(amount_egp) filter (where payment_status in ('paid', 'offline') and currency = 'USD' and ${LOCAL("coalesce(paid_at, created_at)")} >= ${MONTH_START}), 0)::float8 as revenue_month,
       count(*) filter (where payment_status = 'demo_paid')::int as demo_all,
       count(*)::int as started_all,
       count(*) filter (where ${LOCAL("created_at")} >= ${MONTH_START})::int as started_month
     from orders where payment_status <> 'offline'`,
  );

  const daily = await q<{ day: string; visitors: number; buyers: number }>(
    `with days as (
       select generate_series(${DAY_START} - interval '29 days', ${DAY_START}, interval '1 day') as day
     )
     select to_char(d.day, 'YYYY-MM-DD') as day,
       (select count(distinct visitor) from site_events e where e.type = 'view' and date_trunc('day', ${LOCAL("e.created_at")}) = d.day)::int as visitors,
       (select count(*) from orders o where o.payment_status = 'paid' and date_trunc('day', ${LOCAL("o.paid_at")}) = d.day)::int as buyers
     from days d order by d.day`,
  );

  const monthly = await q<{ month: string; revenue: number; buyers: number }>(
    `with months as (
       select generate_series(${MONTH_START} - interval '5 months', ${MONTH_START}, interval '1 month') as month
     )
     select to_char(m.month, 'Mon YYYY') as month,
       coalesce((select sum(amount_egp) from orders o where o.payment_status = 'paid' and date_trunc('month', ${LOCAL("o.paid_at")}) = m.month), 0)::float8 as revenue,
       (select count(*) from orders o where o.payment_status = 'paid' and date_trunc('month', ${LOCAL("o.paid_at")}) = m.month)::int as buyers
     from months m order by m.month`,
  );

  const clicks = await q<{ target: string; month: number; total: number }>(
    `select target,
       count(*) filter (where ${LOCAL("created_at")} >= ${MONTH_START})::int as month,
       count(*)::int as total
     from site_events where type = 'click' and target is not null
     group by target order by total desc limit 12`,
  );

  const referrers = await q<{ source: string; visitors: number }>(
    `select coalesce(referrer, 'Direct / unknown') as source, count(distinct visitor)::int as visitors
     from site_events where type = 'view' and ${LOCAL("created_at")} >= ${MONTH_START}
     group by 1 order by visitors desc limit 8`,
  );

  const devices = await q<{ device: string; visitors: number }>(
    `select coalesce(device, 'unknown') as device, count(distinct visitor)::int as visitors
     from site_events where type = 'view' and ${LOCAL("created_at")} >= ${MONTH_START}
     group by 1 order by visitors desc`,
  );

  const packages = await q<{ package_id: string; buyers: number; revenue: number }>(
    `select package_id, count(*)::int as buyers, coalesce(sum(amount_egp), 0)::float8 as revenue
     from orders where payment_status = 'paid' group by package_id order by revenue desc`,
  );

  const maxVisitors = Math.max(1, ...daily.map((d) => d.visitors));
  const maxRevenue = Math.max(1, ...monthly.map((m) => m.revenue));
  const monthName = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: TZ }).format(new Date());

  return (
    <>
      <PageHead eyebrow="Studio · admin only" title={<>Analytics</>} />

      <p className="eyebrow mb-3">{monthName} · this month</p>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Revenue this month" value={formatPrice(sales.revenue_month)} hint={`${num(sales.buyers_month)} paid ${sales.buyers_month === 1 ? "order" : "orders"}`} />
        <Stat label="Visitors this month" value={num(traffic.visitors_month)} hint={`${num(traffic.views_month)} page views · ${num(traffic.visitors_today)} today`} />
        <Stat label="Clicks this month" value={num(traffic.clicks_month)} hint={`${num(traffic.choose_month)} on a "Choose" plan button`} />
        <Stat label="Buyers this month" value={num(sales.buyers_month)} hint={`Conversion ${pct(sales.buyers_month, traffic.visitors_month)} of visitors`} />
      </div>

      <p className="eyebrow mb-3 mt-8">All time</p>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat accent label="Total revenue" value={formatPrice(sales.revenue_all)} hint={sales.demo_all ? `${num(sales.demo_all)} demo payments not counted` : "Only payments confirmed by Kashier count"} />
        <Stat label="Total visitors" value={num(traffic.visitors_all)} hint={`${num(traffic.views_all)} page views`} />
        <Stat label="Total clicks" value={num(traffic.clicks_all)} hint={`${num(traffic.choose_all)} on "Choose" · ${num(sales.started_all)} checkouts started`} />
        <Stat label="Total buyers" value={num(sales.buyers_all)} hint={`Conversion ${pct(sales.buyers_all, traffic.visitors_all)} of visitors`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel eyebrow="Last 30 days" title="Daily visitors">
          {traffic.visitors_all ? (
            <div>
              <div className="flex h-44 items-end gap-[3px]" role="img" aria-label="Unique visitors per day for the last 30 days">
                {daily.map((d) => (
                  <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.visitors} visitors, ${d.buyers} buyers`}>
                    <div className="w-full rounded-t-[3px] bg-ink/85 transition-colors group-hover:bg-crimson" style={{ height: `${Math.max(d.visitors ? 4 : 1, (d.visitors / maxVisitors) * 100)}%` }} />
                    {d.buyers > 0 && <span className="absolute -top-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-crimson" />}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-stone">
                <span>{daily[0]?.day}</span>
                <span>● day with a purchase</span>
                <span>Today</span>
              </div>
            </div>
          ) : (
            <Empty>No visits recorded yet. Visits start counting as soon as people open the site.</Empty>
          )}
        </Panel>

        <Panel eyebrow="Last 6 months" title="Revenue by month">
          <ul className="space-y-3">
            {monthly.map((m) => (
              <li key={m.month}>
                <div className="flex items-baseline justify-between text-[13px]">
                  <span className="font-medium">{m.month}</span>
                  <span className="font-mono">{formatPrice(m.revenue)} <span className="text-stone">· {m.buyers}</span></span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-line/60">
                  <div className="h-2 rounded-full bg-crimson" style={{ width: `${(m.revenue / maxRevenue) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel eyebrow="What people click" title="Top clicks">
          {clicks.length ? (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left font-mono text-[10px] uppercase tracking-[0.14em] text-stone">
                  <th className="pb-2 font-normal">Button</th>
                  <th className="pb-2 text-right font-normal">This month</th>
                  <th className="pb-2 text-right font-normal">All time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {clicks.map((c) => (
                  <tr key={c.target}>
                    <td className="py-2.5">{targetLabel(c.target)}</td>
                    <td className="py-2.5 text-right font-mono">{num(c.month)}</td>
                    <td className="py-2.5 text-right font-mono">{num(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>No clicks yet. Plan buttons, Contact POWER and WhatsApp are counted.</Empty>
          )}
        </Panel>

        <Panel eyebrow="Sales" title="Revenue by plan">
          {packages.length ? (
            <ul className="divide-y divide-line/70">
              {packages.map((p) => {
                const pkg = getPackage(p.package_id);
                return (
                  <li key={p.package_id} className="flex items-center justify-between gap-3 py-2.5 text-[13px]">
                    <span>{pkg ? `${categoryLabel(pkg.category)} ${pkg.name}` : p.package_id}</span>
                    <span className="font-mono">{formatPrice(p.revenue)} <span className="text-stone">· {p.buyers} sold</span></span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>No paid orders yet.</Empty>
          )}
        </Panel>

        <Panel eyebrow="This month" title="Where visitors come from">
          {referrers.length ? (
            <ul className="divide-y divide-line/70">
              {referrers.map((r) => (
                <li key={r.source} className="flex items-center justify-between py-2.5 text-[13px]">
                  <span className="truncate">{r.source}</span>
                  <span className="font-mono">{num(r.visitors)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No visits this month yet.</Empty>
          )}
        </Panel>

        <Panel eyebrow="This month" title="Phone vs desktop">
          {devices.length ? (
            <ul className="divide-y divide-line/70">
              {devices.map((d) => (
                <li key={d.device} className="flex items-center justify-between py-2.5 text-[13px] capitalize">
                  <span>{d.device}</span>
                  <span className="font-mono">
                    {num(d.visitors)} <span className="text-stone">· {pct(d.visitors, traffic.visitors_month)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No visits this month yet.</Empty>
          )}
        </Panel>
      </div>

      <p className="mt-6 text-[12px] text-stone">
        Visitors are counted anonymously (a random browser id, no names, emails or IP addresses). Revenue counts payments confirmed by Kashier; demo payments are left out. Months follow Cairo time.
      </p>
    </>
  );
}
