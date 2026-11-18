import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { fmtDate } from "@/components/portal/ui";
import { PageHead } from "@/components/admin/Table";

export const metadata = { title: "Free videos" };
export const dynamic = "force-dynamic";

/** Applications from "Apply for a free video". Each one is also emailed to contact@powerstudios.online. */
export default async function FreeVideosPage() {
  await requireStaffPage(["admin", "pm"], "/admin/free-videos");
  const rows = await q<{ id: string; name: string; email: string; channel: string | null; platform: string | null; idea: string; footage_link: string | null; created_at: string }>(
    `select id, name, email, channel, platform, idea, footage_link, created_at from free_video_applications order by created_at desc limit 500`,
  );
  return (
    <>
      <PageHead eyebrow="Leads" title="Free video applications">
        <p className="max-w-2xl text-[13px] text-stone">Every application is also emailed to contact@powerstudios.online — reply to that email to answer the applicant directly.</p>
      </PageHead>
      <ol className="space-y-3">
        {rows.length ? (
          rows.map((r) => (
            <li key={r.id} className="rounded-2xl bg-white p-5 hairline">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[15px] font-medium">{r.name}</p>
                  <p className="text-[12.5px] text-stone">
                    <a href={`mailto:${r.email}?subject=${encodeURIComponent("Your free video application — POWER Studios")}`} className="underline underline-offset-2">
                      {r.email}
                    </a>
                    {r.platform ? ` · ${r.platform}` : ""}
                    {r.channel ? ` · ${r.channel}` : ""}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-stone">{fmtDate(r.created_at, true)}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[13.5px] leading-relaxed">{r.idea}</p>
              {r.footage_link && (
                <a href={r.footage_link} target="_blank" rel="noreferrer" className="mt-2 inline-block break-all text-[12.5px] text-crimson underline">
                  {r.footage_link}
                </a>
              )}
            </li>
          ))
        ) : (
          <li className="rounded-2xl border border-dashed border-line p-8 text-center text-[13px] text-stone">No applications yet.</li>
        )}
      </ol>
    </>
  );
}
