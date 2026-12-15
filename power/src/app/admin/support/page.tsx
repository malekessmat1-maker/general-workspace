import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";
import { ActionSelect } from "@/components/admin/Actions";

export const metadata = { title: "Support" };

export default async function SupportPage() {
  await requireStaffPage(["admin", "pm"], "/admin/support");
  const rows = await q<{ id: string; subject: string; body: string; status: string; created_at: string; name: string | null; email: string | null; project_id: string | null; project_title: string | null }>(
    `select s.id, s.subject, s.body, s.status, s.created_at, u.name, u.email, p.id as project_id, p.title as project_title
     from support_requests s left join users u on u.id = s.user_id left join projects p on p.id = s.project_id
     order by (s.status = 'resolved'), s.created_at desc limit 300`,
  );
  return (
    <>
      <PageHead eyebrow="Clients" title="Support requests" />
      {rows.length ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((r) => (
            <li key={r.id} className={`rounded-[22px] bg-white p-5 hairline ${r.status === "resolved" ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold tracking-[-0.02em]">{r.subject}</p>
                  <p className="mt-0.5 text-[11px] text-stone">
                    {r.name} · {r.email ? <a href={`mailto:${r.email}`} className="underline underline-offset-2">{r.email}</a> : "—"} · {fmtDate(r.created_at, true)}
                  </p>
                </div>
                <ActionSelect
                  url={`/api/admin/support/${r.id}`}
                  field="status"
                  value={r.status}
                  label="Request status"
                  options={[
                    { value: "open", label: "Open" },
                    { value: "in_progress", label: "In progress" },
                    { value: "resolved", label: "Resolved" },
                  ]}
                />
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[13px] leading-relaxed text-char">{r.body}</p>
              {r.project_id && (
                <Link href={`/admin/projects/${r.project_id}`} className="mt-3 inline-block text-[12px] font-medium underline underline-offset-4">
                  {r.project_title}
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-[22px] border border-dashed border-line p-10 text-center text-[13px] text-stone">No support requests.</p>
      )}
    </>
  );
}
