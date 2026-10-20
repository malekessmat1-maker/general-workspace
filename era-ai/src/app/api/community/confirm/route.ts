import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, limit, readJson, sameOrigin } from "@/lib/http";
import { currentUser, serverRpc } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Cross-site request blocked.");
  const throttle = limit(req, "community-confirm", 10);
  if (throttle) return throttle;
  const user = await currentUser();
  if (!user) return jsonError(401, "Sign in to confirm checkout.");
  const parsed = z.object({ sessionId: z.string().regex(/^cs_[a-zA-Z0-9_]{8,}$/) }).safeParse(await readJson(req, 1024).catch(() => null));
  if (!parsed.success) return jsonError(400, "Invalid session.");
  if (!process.env.STRIPE_SECRET_KEY) return jsonError(503, "Payment verification is unavailable.");
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions/" + encodeURIComponent(parsed.data.sessionId), {
    headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, "Stripe-Version": "2024-06-20" }, cache: "no-store",
  }).catch(() => null);
  if (!res?.ok) return jsonError(503, "Couldn't verify payment.");
  const s = await res.json() as { id: string; payment_status: string; amount_total: number; currency: string; client_reference_id?: string; metadata?: Record<string, string> };
  const m = s.metadata ?? {};
  if (s.payment_status !== "paid" || s.currency !== "usd" || m.kind !== "community_template"
    || m.buyer_id !== user.id || s.client_reference_id !== user.id
    || !z.uuid().safeParse(m.template_id).success || Number(m.agreed_cents) !== s.amount_total) {
    return jsonError(403, "No matching verified template payment was found.");
  }
  try {
    await serverRpc("server_community_complete_purchase", {
      p_session_id: s.id, p_template_id: m.template_id, p_buyer_id: user.id,
      p_paid_cents: s.amount_total, p_agreed_cents: Number(m.agreed_cents),
    });
  } catch (e) {
    console.error("[community] paid checkout verification failed", (e as Error).message);
    return jsonError(503, "Payment verified, but access isn't ready. Contact support with your receipt.");
  }
  return NextResponse.json({ ok: true });
}
