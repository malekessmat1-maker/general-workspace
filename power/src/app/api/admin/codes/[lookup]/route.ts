import { NextResponse } from "next/server";
import { z } from "zod";
import { q, one } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { handle, HttpError } from "@/lib/server/http";
import { getPackage } from "@/lib/catalog";

/** Admin/PM: activate a pre-issued client code with a package (or deactivate it before first use). */
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ lookup: string }> }) => {
  await requireUser(["admin", "pm"]);
  const { lookup } = await ctx.params;
  const { packageId } = z.object({ packageId: z.string().max(40).nullable() }).parse(await req.json());
  if (packageId && !getPackage(packageId)) throw new HttpError(400, "Unknown package");
  const row = await one<{ project_id: string | null }>(`select project_id from client_codes where lookup = $1`, [lookup]);
  if (!row) throw new HttpError(404, "Code not found");
  if (row.project_id) throw new HttpError(409, "This code is already in use — its package can't change.");
  await q(`update client_codes set package_id = $2, assigned_at = case when $2::text is null then null else now() end where lookup = $1`, [lookup, packageId]);
  return NextResponse.json({ ok: true });
});
