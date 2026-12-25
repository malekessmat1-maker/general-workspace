import { q } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { fmtDate } from "@/components/portal/ui";
import { PageHead, Table } from "@/components/admin/Table";
import { ActionSelect } from "@/components/admin/Actions";

export const metadata = { title: "Team & roles" };

const ROLES = [
  { value: "admin", label: "Admin" },
  { value: "pm", label: "Project manager" },
  { value: "editor", label: "Editor" },
  { value: "client", label: "Client" },
];

export default async function TeamPage() {
  const me = await requireStaffPage(["admin"], "/admin/team");
  const users = await q<{ id: string; name: string; email: string; role: string; created_at: string; assigned: number }>(
    `select u.id, u.name, u.email, u.role, u.created_at, (select count(*)::int from projects p where p.assigned_editor_id = u.id) as assigned
     from users u order by case u.role when 'admin' then 0 when 'pm' then 1 when 'editor' then 2 else 3 end, u.name`,
  );
  return (
    <>
      <PageHead eyebrow="Access control" title="Team & roles">
        <p className="max-w-sm text-[12px] text-stone">Roles are enforced on the server for every page and API call. Changes apply on the user&apos;s next request.</p>
      </PageHead>
      <Table head={["User", "Role", "Assigned projects", "Joined"]} empty={!users.length}>
        {users.map((u) => (
          <tr key={u.id}>
            <td>
              <p className="font-medium">{u.name}{u.id === me.id && <span className="ml-2 text-[11px] text-stone">(you)</span>}</p>
              <p className="text-[11px] text-stone">{u.email}</p>
            </td>
            <td>{u.id === me.id ? <span className="text-[12px] uppercase">{u.role}</span> : <ActionSelect url={`/api/admin/users/${u.id}`} field="role" value={u.role} options={ROLES} label={`Role for ${u.name}`} />}</td>
            <td className="font-mono">{u.assigned}</td>
            <td className="whitespace-nowrap text-stone">{fmtDate(u.created_at)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
