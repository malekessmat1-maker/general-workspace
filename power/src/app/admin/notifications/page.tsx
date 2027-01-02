import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { getSetting, notifyChannels, telegramConfig } from "@/lib/server/notify";
import { PhoneAlerts } from "@/components/admin/PhoneAlerts";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";

export const metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  await requireStaffPage(["admin", "pm"], "/admin/notifications");
  const rows = await q<{ id: string; project_id: string | null; kind: string; message: string; delivered_to: string | null; created_at: string }>(
    `select id, project_id, kind, message, delivered_to, created_at from notifications order by created_at desc limit 200`,
  );
  const channels = await notifyChannels();
  const [bot, token, tg] = await Promise.all([getSetting("telegram_bot"), getSetting("telegram_token"), telegramConfig()]);
  return (
    <>
      <PageHead eyebrow="BOOSTER" title="Notifications">
        <p className="text-[13px] text-stone">
          Phone delivery:{" "}
          {channels.length ? channels.map((c) => <Chip key={c} tone="green">{c}</Chip>) : <Chip tone="amber">not set up yet — use Phone alerts below</Chip>}
        </p>
      </PageHead>
      <PhoneAlerts bot={bot} hasToken={Boolean(token)} connected={Boolean(tg)} fromEnv={Boolean(process.env.TELEGRAM_BOT_TOKEN)} />
      <ol className="space-y-2">
        {rows.length ? (
          rows.map((n) => (
            <li key={n.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-white p-4 hairline">
              <div className="min-w-0">
                <p className="text-[13.5px]">{n.message}</p>
                <p className="mt-1 font-mono text-[10.5px] text-stone">
                  {n.kind} · {fmtDate(n.created_at, true)} · {n.delivered_to ? `sent to ${n.delivered_to}` : "stored only"}
                </p>
              </div>
              {n.project_id && (
                <Link href={`/portal/projects/${n.project_id}`} className="shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium hairline hover:bg-paper">
                  Open BOOSTER →
                </Link>
              )}
            </li>
          ))
        ) : (
          <li className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-stone">No notifications yet.</li>
        )}
      </ol>
    </>
  );
}
