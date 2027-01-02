import Link from "next/link";
import { q } from "@/lib/server/db";
import { requireStaffPage, projectScope } from "@/lib/server/staff";
import { formatBytes } from "@/lib/uploads";
import { Chip, fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";

export const metadata = { title: "Incoming footage" };

export default async function FootagePage() {
  const user = await requireStaffPage(undefined, "/admin/footage");
  const scope = projectScope(user, 1);
  const rows = await q<{ id: string; filename: string; kind: string; size_bytes: number | null; status: string; folder: string; created_at: string; project_id: string; project_title: string; uploader: string }>(
    `select a.id, a.filename, a.kind, a.size_bytes::float8 as size_bytes, a.status, a.folder, a.created_at, p.id as project_id, p.title as project_title, u.name as uploader
     from assets a join projects p on p.id = a.project_id join users u on u.id = a.uploaded_by
     where ${scope.sql} and a.kind in ('footage','reference','link') order by a.created_at desc limit 300`,
    scope.params,
  );
  return (
    <>
      <PageHead eyebrow="Inputs" title="Incoming footage" />
      <Table head={["File", "Project", "Type", "Size", "Status", "Uploaded", ""]} empty={!rows.length}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="max-w-[280px]">
              <p className="truncate font-medium">{r.filename}</p>
              <p className="text-[11px] text-stone">{r.folder} · by {r.uploader}</p>
            </td>
            <td><Link href={`/admin/projects/${r.project_id}`} className="hover:underline">{r.project_title}</Link></td>
            <td className="capitalize">{r.kind}</td>
            <td className="font-mono">{r.kind === "link" ? "—" : formatBytes(r.size_bytes)}</td>
            <td><Chip tone={r.status === "ready" ? "green" : r.status === "failed" ? "red" : "amber"}>{r.status === "uploading" ? "Incomplete" : r.status}</Chip></td>
            <td className="whitespace-nowrap text-stone">{fmtDate(r.created_at, true)}</td>
            <td>{r.status === "ready" && <a href={`/api/assets/${r.id}/download`} className="text-[12px] font-medium underline underline-offset-4">{r.kind === "link" ? "Open" : "Download"}</a>}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
