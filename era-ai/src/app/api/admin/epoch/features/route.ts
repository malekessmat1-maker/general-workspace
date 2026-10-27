import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccount } from "@/lib/account";
import { EPOCH_FEATURES } from "@/lib/epoch/features";
import { jsonError, readJson, sameOrigin } from "@/lib/http";
import { serverRpc, supabaseServer } from "@/lib/supabase/server";

const customerSchema = z.string().trim().min(3).max(320);
const bodySchema = z.object({
  customer: customerSchema,
  // null: follow EPOCH_FEATURES again; [] turns every feature off for this customer
  features: z.array(z.enum(EPOCH_FEATURES)).max(EPOCH_FEATURES.length).nullable(),
});

async function resolveCustomer(customer: string): Promise<string | null> {
  if (z.uuid().safeParse(customer).success) return customer;
  const supabase = await supabaseServer();
  const { data } = await supabase.from("profiles").select("id").ilike("email", customer.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

/** One customer's Epoch mode and feature override (`?customer=` id or email). Admins only. */
export async function GET(req: Request) {
  const account = await getAccount();
  if (!account?.isAdmin) return jsonError(404, "Not found.");
  const parsed = customerSchema.safeParse(new URL(req.url).searchParams.get("customer") ?? "");
  if (!parsed.success) return jsonError(400, "Give an email or account id.");
  const userId = await resolveCustomer(parsed.data);
  if (!userId) return jsonError(404, "No customer with that id or email.");
  try {
    const user = await serverRpc<{ mode: string | null; features: string[] | null } | null>("server_epoch_user", { p_user_id: userId });
    return NextResponse.json({ userId, mode: user?.mode ?? null, features: user?.features ?? null }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return jsonError(503, "Couldn't read it. Is the Epoch features migration applied?");
  }
}

/** Sets one customer's Epoch features (to try them on real accounts first). Admins only. */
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
  const userId = await resolveCustomer(parsed.data.customer);
  if (!userId) return jsonError(404, "No customer with that id or email.");
  try {
    await serverRpc("server_epoch_set_features", { p_user_id: userId, p_features: parsed.data.features });
  } catch (err) {
    return jsonError(500, (err as Error).message.includes("not found") ? "No customer with that id." : "The features couldn't be saved. Is the Epoch features migration applied?");
  }
  console.info(JSON.stringify({ evt: "epoch_features_set", by: account.id, user: userId, features: parsed.data.features }));
  return NextResponse.json({ ok: true, userId, features: parsed.data.features });
}
