import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { removeStored } from "@/lib/storage/results";
import { adminSetProjectStatus } from "@/lib/data";

const bodySchema = z.object({ status: z.enum(["queued", "in_production", "delivered", "cancelled"]), deliveryUrl: z.string().url().max(2000).nullable().optional() });

/**
 * Sets a studio project's status (admins only; the database checks it again). When a project is
 * delivered with its finished video, the customer's source footage is deleted right away.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/projects/[ref]/status">) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  const { ref } = await ctx.params;
  let body;
  try {
    body = bodySchema.safeParse(await readJson(req, 4_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!body.success) return jsonError(400, "Invalid status.");
  const result = await adminSetProjectStatus(ref, body.data.status, body.data.deliveryUrl ?? null);
  if (result.error !== null) return jsonError(400, result.error);
  let deleted = 0;
  if (body.data.status === "delivered") {
    const data = result.project;
    const files = (Array.isArray(data?.files) ? data.files : []) as { key?: string }[];
    if (data?.delivery_url && files.length) {
      deleted = await removeStored(String(data.user_id), files.map((f) => f.key ?? "").filter(Boolean));
    }
  }
  return NextResponse.json({ ok: true, deletedFootage: deleted });
}
