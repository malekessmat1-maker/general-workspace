import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { gmailStatus } from "@/lib/server/email";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { EmailSetup } from "@/components/admin/EmailSetup";

export const metadata = { title: "Emails" };
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { welcome: "Welcome", purchase: "Purchase · code + invoice", test: "Test" };

export default async function EmailsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string }> }) {
  await requireStaffPage(["admin"], "/admin/emails");
  const sp = await searchParams;
  const status = await gmailStatus();
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://powerstudios.online").replace(/\/$/, "");
  const rows = await q<{ id: string; kind: string; to_email: string; subject: string; status: string; error: string | null; created_at: string }>(
    `select id, kind, to_email, subject, status, error, created_at from email_log order by created_at desc limit 200`,
  );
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
      <h2 className="mb-3 mt-8 text-[15px] font-medium">Sent emails</h2>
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
