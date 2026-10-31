import "server-only";
import { redirect } from "next/navigation";
import { getUser, STAFF_ROLES, type Role, type SessionUser } from "./auth";

/** Page guard for /admin. Non-staff never see studio pages; role-restricted pages bounce to the overview. */
export async function requireStaffPage(roles: Role[] = STAFF_ROLES, next = "/admin"): Promise<SessionUser> {
  const user = await getUser();
  if (!user) redirect(`/admin-login?next=${encodeURIComponent(next)}`);
  if (!STAFF_ROLES.includes(user.role)) redirect("/portal");
  if (!roles.includes(user.role)) redirect("/admin");
  return user;
}

export const isManager = (u: SessionUser) => u.role === "admin" || u.role === "pm";

/** SQL filter for projects visible to this staff member (alias `p`). */
export function projectScope(u: SessionUser, paramIndex: number): { sql: string; params: unknown[] } {
  if (u.role === "editor") return { sql: `p.assigned_editor_id = $${paramIndex}`, params: [u.id] };
  return { sql: "true", params: [] };
}
