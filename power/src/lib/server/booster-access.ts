import "server-only";
import { one } from "./db";
import { requireUser, isStaff, AuthError } from "./auth";
import { getAuthorizedProject } from "./access";

/** Loads a project the caller may access plus its package id. `staffOnly` limits it to the POWER team. */
export async function boosterProject(projectId: string, opts: { staffOnly?: boolean } = {}) {
  const user = await requireUser();
  if (opts.staffOnly && !isStaff(user)) throw new AuthError(403, "Only the POWER team can do that");
  const project = await getAuthorizedProject(user, projectId);
  const o = await one<{ package_id: string }>(`select package_id from orders where id = $1`, [project.order_id]);
  return { user, project, packageId: o?.package_id ?? "" };
}
