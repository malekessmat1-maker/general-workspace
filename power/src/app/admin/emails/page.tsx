import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { gmailStatus } from "@/lib/server/email";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { EmailSetup } from "@/components/admin/EmailSetup";
import { sentCodes } from "@/lib/server/codeLedger";
import { formatPrice } from "@/lib/catalog";

export const metadata = { title: "Emails" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { welcome: "Welcome", purchase: "Purchase · code + invoice", test: "Test", free_video: "Free video application → POWER", free_video_confirm: "Free video · confirmation", outreach: "Outreach" };

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  await requireStaffPage(["admin"], "/admin/emails");
  const sp = await searchParams;
  const status = await gmailStatus();
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://powerstudios.online").replace(/\/$/, "");
  const rows = await q<{ id: string; kind: string; to_email: string; subject: string; status: string; error: string | null; created_at: string }>(
    `select id, kind, to_email, subject, status, error, created_at from email_log order by created_at desc limit 200`,
  );
  const codes = await sentCodes();
  const problems = codes.filter((c) => c.check === "problem" || c.status === "blocked").length;
  return (
    <>
      <PageHead eyebrow="Automatic" title="Emails">
        <p className="max-w-2xl text-[13px] text-stone">
          Sent automatically from <span className="font-medium text-ink">contact@powerstudios.online</span>: a welcome email when someone signs up, and a “Welcome to BOOSTER” email with
          their client code and invoice when they pay.
        </p>
      </PageHead>
      {sp.connected && <p className="mb-4 rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">Gmail connected — automatic emails are on.</p>}
      {sp.error && <p className="mb-4 rounded-2xl bg-crimson/10 px-4 py-3 text-[13px] text-crimson">{sp.error}</p>}
      <EmailSetup
        hasClient={status.hasClient}
        connected={status.connected}
        sender={status.sender}
        clientFromEnv={Boolean(process.env.GOOGLE_CLIENT_ID)}
        redirectUri={`${site}/api/auth/google/callback`}
        origin={site}
      />
      <section aria-labelledby="codes-sent" className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="codes-sent" className="text-[15px] font-medium">Client codes sent</h2>
            <p className="mt-1 max-w-3xl text-[12.5px] text-stone">
              Every code emailed after a payment: who got it, for which plan and order. Before each email the code is tested through the real login — it must open that client&apos;s own BOOSTER for
              the plan they paid for, or the email is held and you get an alert. The check below re-runs every time you open this page.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Chip tone={problems ? "crimson" : "green"}>{problems ? `${problems} need attention` : `${codes.length} sent · all checks OK`}</Chip>
            <a href="/api/admin/emails/codes" className="inline-flex h-9 items-center rounded-full bg-ink px-4 text-[12.5px] font-medium text-white">
              Download CSV
            </a>
          </div>
        </div>
        <div className="overflow-x-auto rounded-2xl bg-white hairline">
          <table className="w-full min-w-[900px] text-left text-[12.5px]">
            <thead className="border-b border-line font-mono text-[10px] uppercase tracking-[0.12em] text-stone">
              <tr>
                {["Sent", "Customer", "Plan", "Amount", "Client code", "Order · Invoice", "Email", "Code check"].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-normal">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {codes.length ? (
                codes.map((c, i) => (
                  <tr key={`${c.orderId}-${i}`} className="border-b border-line/60 last:border-0">
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px] text-stone">{fmtDate(c.sentAt, true)}</td>
                    <td className="px-3 py-2.5">{c.email}</td>
                    <td className="px-3 py-2.5">{c.plan}</td>
                    <td className="px-3 py-2.5">{c.amount == null ? "—" : formatPrice(c.amount)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono font-medium">{c.code}</td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-stone">
                      {c.orderId}
                      {c.invoice && <span className="block">{c.invoice}</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <Chip tone={c.status === "sent" ? "green" : c.status === "not_configured" ? "amber" : "crimson"}>{c.status === "not_configured" ? "Gmail off" : c.status}</Chip>
                      {c.status === "blocked" && c.error && <span className="mt-1 block text-[11px] text-crimson">{c.error}</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={c.check === "ok" ? "text-emerald-700" : "font-medium text-crimson"}>{c.check === "ok" ? "✓ " : "⚠ "}{c.checkNote}</span>
                      {c.projectId && (
                        <a href={`/portal/projects/${c.projectId}`} className="block text-[11px] text-stone underline">
                          Open this BOOSTER
                        </a>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-stone">No codes sent yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <h2 className="mb-3 mt-8 text-[15px] font-medium">All emails</h2>
      <ol className="space-y-2">
        {rows.length ? (
          rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl bg-white p-4 hairline">
              <div className="min-w-0">
                <p className="text-[13.5px]">
                  <span className="font-medium">{KIND[r.kind] ?? r.kind}</span> → {r.to_email}
                </p>
                <p className="mt-1 truncate text-[12.5px] text-stone">{r.subject}</p>
                {r.error && <p className="mt-1 text-[12px] text-crimson">{r.error}</p>}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10.5px] text-stone">{fmtDate(r.created_at, true)}</span>
                <Chip tone={r.status === "sent" ? "green" : r.status === "not_configured" ? "amber" : "crimson"}>{r.status === "not_configured" ? "Gmail not connected" : r.status}</Chip>
              </div>
            </li>
          ))
        ) : (
          <li className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-stone">No emails yet.</li>
        )}
      </ol>
    </>
  );
}
