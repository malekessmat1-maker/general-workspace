import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { removeStored } from "@/lib/storage/results";
import { supabaseServer } from "@/lib/supabase/server";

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
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("admin_set_project_status", { p_ref: ref, p_status: body.data.status, p_delivery_url: body.data.deliveryUrl ?? null });
  if (error) return jsonError(400, error.message);
  let deleted = 0;
  if (body.data.status === "delivered") {
    const { data } = await supabase.from("projects").select("user_id, files, delivery_url").eq("ref", ref).maybeSingle();
    const files = (Array.isArray(data?.files) ? data.files : []) as { key?: string }[];
    if (data?.delivery_url && files.length) {
      deleted = await removeStored(String(data.user_id), files.map((f) => f.key ?? "").filter(Boolean));
    }
  }
  return NextResponse.json({ ok: true, deletedFootage: deleted });
}
