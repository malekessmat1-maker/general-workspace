import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { serverRpc } from "@/lib/supabase/server";
import { jsonError } from "@/lib/http";

/**
 * The end-to-end probe's helper (scripts/probe/run.mjs drives a real edit as the probe account through the public API).
 * POST { action: "topup" } with `Authorization: Bearer $PROBE_SECRET` keeps the probe account (PROBE_USER_ID) at
 * PROBE_CREDITS credits (default 400) so it can keep editing. It can only ever touch that one account. Answers 404
 * unless both PROBE_SECRET and PROBE_USER_ID are set, so the route doesn't exist on deployments without a probe.
 */
export async function POST(req: Request) {
  const secret = process.env.PROBE_SECRET;
  const userId = process.env.PROBE_USER_ID;
  if (!secret || !userId) return jsonError(404, "Not found.");
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return jsonError(401, "Unauthorized.");
  const body = (await req.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "topup") return jsonError(400, "Unknown action.");
  const target = Math.min(Math.max(Number(process.env.PROBE_CREDITS ?? 400), 0), 2000) * 10;
  const wallet = await serverRpc<{ balance_tenths: number }>("server_claude_wallet", { p_user_id: userId });
  const delta = target - (wallet.balance_tenths ?? 0);
  if (delta <= 0) return NextResponse.json({ ok: true, balance: wallet.balance_tenths / 10, added: 0 });
  const r = await serverRpc<{ balance_tenths: number }>("server_claude_admin_adjust", { p_user_id: userId, p_delta_tenths: delta, p_actor: "ops-probe", p_reason: "end-to-end probe account top-up" });
  return NextResponse.json({ ok: true, balance: r.balance_tenths / 10, added: delta / 10 });
}
