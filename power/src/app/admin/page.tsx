import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage, isManager, projectScope } from "@/lib/server/staff";
import { formatPrice } from "@/lib/catalog";
import { revenue } from "@/lib/server/revenue";
import { stageLabel } from "@/lib/portal";
import { Stat, Panel, Empty, Chip, fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";

export const metadata = { title: "Overview" };

export default async function AdminOverview() {
  const user = await requireStaffPage(undefined, "/admin");
  const manager = isManager(user);
  const scope = projectScope(user, 1);

  const [counts] = await q<{ projects: number; in_production: number; review: number; revisions: number; footage: number }>(
    `select
       (select count(*)::int from projects p where ${scope.sql}) as projects,
       (select count(*)::int from deliverables d join projects p on p.id = d.project_id where ${scope.sql} and d.stage in ('queued','analyzing','in_production')) as in_production,
       (select count(*)::int from deliverables d join projects p on p.id = d.project_id where ${scope.sql} and d.stage = 'quality_review') as review,
       (select count(*)::int from deliverables d join projects p on p.id = d.project_id where ${scope.sql} and d.stage = 'revision_requested') as revisions,
       (select count(*)::int from assets a join projects p on p.id = a.project_id where ${scope.sql} and a.kind = 'footage' and a.created_at > now() - interval '7 days') as footage`,
    scope.params,
  );
  const money = manager
    ? (
        await q<{ revenue: number; demo: number; clients: number; orders: number; support: number }>(
          `select
             coalesce((select sum(amount_egp) from orders where payment_status = 'paid'), 0)::float8 as revenue,
             coalesce((select sum(amount_egp) from orders where payment_status = 'demo_paid'), 0)::float8 as demo,
             (select count(*)::int from users where role = 'client') as clients,
             (select count(*)::int from orders) as orders,
             (select count(*)::int from support_requests where status <> 'resolved') as support`,
        )
      )[0]
    : null;

  const rev = manager ? await revenue() : null;

  const queue = await q<{ id: string; title: string; stage: string; project_id: string; project_title: string; updated_at: string }>(
    `select d.id, d.title, d.stage, d.project_id, p.title as project_title, d.updated_at
     from deliverables d join projects p on p.id = d.project_id
     where ${scope.sql} and d.stage in ('quality_review','revision_requested','approved')
     order by d.updated_at asc limit 12`,
    scope.params,
  );
  const events = await q<{ id: string; stage: string; message: string; actor: string; simulated: boolean; created_at: string; project_id: string; project_title: string }>(
    `select e.id, e.stage, e.message, e.actor, e.simulated, e.created_at, e.project_id, p.title as project_title
     from pipeline_events e join projects p on p.id = e.project_id where ${scope.sql} order by e.created_at desc limit 14`,
    scope.params,
  );

  return (
    <>
      <PageHead eyebrow={`Studio · ${user.role}`} title={<>Good to see you, <span className="font-bold">{user.name.split(" ")[0]}</span>.</>} />
      {manager && money && rev && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat accent label={`Revenue · ${rev.monthLabel}`} value={formatPrice(rev.month)} hint={`${rev.monthOrders} paid order${rev.monthOrders === 1 ? "" : "s"} this month`} />
          <Stat label="Revenue · all time" value={formatPrice(rev.total)} hint={money.demo ? `${formatPrice(money.demo)} in demo payments — not revenue` : "Card payments + packages activated with a client code"} />
          <Stat label="Orders" value={money.orders} hint={`${money.clients} client accounts`} />
          <Stat label="Open support" value={money.support} hint={<Link href="/admin/support" className="underline underline-offset-2">View requests</Link>} />
        </div>
      )}
      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={user.role === "editor" ? "Assigned projects" : "Projects"} value={counts.projects} />
        <Stat label="In production" value={counts.in_production} />
        <Stat label="Awaiting review" value={counts.review} />
        <Stat label="Revisions open" value={counts.revisions} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <Panel eyebrow="Queue" title="Needs attention" action={<Link href="/admin/pipeline" className="text-[12px] font-medium underline underline-offset-4">Pipeline board</Link>}>
          {queue.length ? (
            <ul className="divide-y divide-line/70">
              {queue.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link href={`/admin/projects/${d.project_id}`} className="block truncate text-[14px] font-medium hover:underline">
                      {d.title}
                    </Link>
                    <p className="truncate text-[12px] text-stone">
                      {d.project_title} · since {fmtDate(d.updated_at)}
                    </p>
                  </div>
                  <Chip tone={d.stage === "revision_requested" ? "crimson" : d.stage === "approved" ? "green" : "amber"}>{stageLabel(d.stage)}</Chip>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Queue is clear.</Empty>
          )}
        </Panel>
        <Panel eyebrow="BOOST" title="Recent activity">
          {events.length ? (
            <ul className="space-y-3">
              {events.map((e) => (
                <li key={e.id} className="text-[12px]">
                  <p className="leading-snug">
                    <span className="font-medium">{stageLabel(e.stage)}</span> — {e.message}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-stone">
                    <Link href={`/admin/projects/${e.project_id}`} className="hover:underline">{e.project_title}</Link> · {e.actor} · {fmtDate(e.created_at, true)}
                    {e.simulated && " · simulated"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No activity yet.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
