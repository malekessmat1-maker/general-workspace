import "server-only";
import { one } from "./db";
import { AuthError, type SessionUser } from "./auth";
import { getAuthorizedProject } from "./access";

export interface AssetRow {
  id: string;
  project_id: string;
  uploaded_by: string;
  kind: string;
  filename: string;
  mime: string | null;
  size_bytes: string | number | null;
  storage_key: string | null;
  url: string | null;
  folder: string;
  status: string;
  upload_id: string | null;
  part_size: number | null;
  part_count: number | null;
  created_at: string;
}

/**
 * Loads an asset only if the user may see it. Clients may never read a deliverable
 * file unless its deliverable has been released to them.
 */
export async function getAuthorizedAsset(user: SessionUser, assetId: string) {
  const a = await one<AssetRow>(`select * from assets where id = $1`, [assetId]);
  if (!a) throw new AuthError(403, "File not found or not accessible");
  const project = await getAuthorizedProject(user, a.project_id);
  if (user.role === "client" && a.kind === "deliverable") {
    const released = await one(`select 1 from deliverables where asset_id = $1 and released = true`, [a.id]);
    if (!released) throw new AuthError(403, "File not found or not accessible");
  }
  return { asset: a, project };
}
