import "server-only";
import { one } from "./db";
import { AuthError, type SessionUser } from "./auth";

export interface ProjectRow {
  id: string;
  order_id: string;
  client_id: string;
  title: string;
  brief: string | null;
  notes: string | null;
  videos_total: number;
  videos_used: number;
  assigned_editor_id: string | null;
  publishing_status: string;
  created_at: string;
}

/** Server-enforced project authorization. Clients: own projects. Editors: assigned. Admin/PM: all. */
export async function getAuthorizedProject(user: SessionUser, projectId: string) {
  const p = await one<ProjectRow>(`select * from projects where id = $1`, [projectId]);
  if (!p) throw new AuthError(403, "Project not found or not accessible");
  const ok =
    user.role === "admin" ||
    user.role === "pm" ||
    (user.role === "editor" && p.assigned_editor_id === user.id) ||
    (user.role === "client" && p.client_id === user.id);
  if (!ok) throw new AuthError(403, "Project not found or not accessible");
  return p;
}
