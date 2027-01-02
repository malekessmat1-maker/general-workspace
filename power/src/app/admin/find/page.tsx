import { redirect } from "next/navigation";
import { one } from "@/lib/server/db";
import { requireStaffPage } from "@/lib/server/staff";
import { normalizePortalCode } from "@/lib/server/booster";

/** /admin/find?code=PWR-… → that client's BOOSTER. */
export default async function FindPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  await requireStaffPage(undefined, "/admin");
  const { code } = await searchParams;
  const c = code ? normalizePortalCode(code) : null;
  const p = c ? await one<{ id: string }>(`select id from projects where portal_code = $1`, [c]) : null;
  redirect(p ? `/portal/projects/${p.id}` : `/admin/projects?notfound=${encodeURIComponent(code ?? "")}`);
}
