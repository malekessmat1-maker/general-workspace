import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { epochAdminStatus } from "@/lib/epoch/server";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { serverRpc, supabaseServer } from "@/lib/supabase/server";

const bodySchema = z.object({
  customer: z.string().trim().min(3).max(320),
  // null: follow EPOCH_MODE again
  mode: z.enum(["off", "shadow", "on"]).nullable(),
});

/** Epoch's state for /admin: configured, reachable, the default mode and the last 30 days of runs. Admins only. */
export async function GET() {
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  return NextResponse.json(await epochAdminStatus(), { headers: { "Cache-Control": "private, no-store" } });
}

/** Puts one customer (account id or email) on a planner mode, to try Epoch on real accounts first. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  let parsed;
  try {
    parsed = bodySchema.safeParse(await readJson(req, 2_000));
  } catch {
    return jsonError(400, "Invalid request body.");
  }
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  let userId: string | null = parsed.data.customer;
  if (!z.uuid().safeParse(userId).success) {
    const supabase = await supabaseServer();
    const { data } = await supabase.from("profiles").select("id").ilike("email", userId.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle();
    userId = (data?.id as string | undefined) ?? null;
  }
  if (!userId) return jsonError(404, "No customer with that id or email.");
  try {
    await serverRpc("server_epoch_set_mode", { p_user_id: userId, p_mode: parsed.data.mode });
  } catch (err) {
    return jsonError(500, (err as Error).message.includes("not found") ? "No customer with that id." : "The mode couldn't be saved.");
  }
  console.info(JSON.stringify({ evt: "epoch_mode_set", by: account.id, user: userId, mode: parsed.data.mode }));
  return NextResponse.json({ ok: true, userId, mode: parsed.data.mode });
}
